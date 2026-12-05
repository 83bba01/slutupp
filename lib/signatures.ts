import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '../generated/prisma/client';
import { db } from './db';

const expiryMs = 48 * 60 * 60 * 1000;
const resendDelayMs = 5 * 60 * 1000;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export type SignatureFields = {
  firstName: string;
  lastName: string;
  email: string;
  postalCode: string;
  countryCode: string | null;
  comment: string | null;
  emailUpdatesOptIn: boolean;
};

export async function requestSignature(
  slug: string, fields: SignatureFields,
  send: (email: string, title: string, token: string) => Promise<void>,
) {
  const campaign = await db().campaign.findUnique({
    where: { slug }, select: { id: true, title: true, status: true },
  });
  if (campaign?.status !== 'published') throw new Error('Kampanjen tar inte emot underskrifter.');

  const token = randomBytes(32).toString('base64url');
  const verificationTokenHash = hash(token);
  const now = Date.now();
  const verification = { verificationTokenHash, verificationExpiresAt: new Date(now + expiryMs) };
  const key = { campaignId: campaign.id, email: fields.email };
  const data = { ...fields, ...verification, commentVisible: !!fields.comment?.trim() };

  try {
    await db().signature.create({ data: { ...data, campaignId: campaign.id } });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    const updated = await db().signature.updateMany({
      where: {
        ...key, status: 'pending',
        OR: [
          { verificationExpiresAt: null },
          { verificationExpiresAt: { lte: new Date(now + expiryMs - resendDelayMs) } },
        ],
      },
      data,
    });
    if (!updated.count) return;
  }

  try {
    await send(fields.email, campaign.title, token);
  } catch (error) {
    await db().signature.updateMany({
      where: { ...key, status: 'pending', verificationTokenHash },
      data: { verificationTokenHash: null, verificationExpiresAt: null },
    });
    throw error;
  }
}

export async function confirmSignature(token: string): Promise<'confirmed' | 'already-confirmed' | 'invalid'> {
  if (!/^[\w-]{43}$/.test(token)) return 'invalid';
  return db().$transaction(async tx => {
    const verificationTokenHash = hash(token);
    const signature = await tx.signature.findUnique({
      where: { verificationTokenHash }, select: { id: true, campaignId: true, commentVisible: true, comment: true },
    });
    if (!signature) return 'invalid';
    const [campaignStatus] = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM Campaign WHERE id = ${signature.campaignId} FOR UPDATE`;
    if (!campaignStatus || campaignStatus.status === 'archived') return 'invalid';

    const now = new Date();
    const claimed = await tx.signature.updateMany({
      where: { id: signature.id, verificationTokenHash, status: 'pending', verificationExpiresAt: { gt: now } },
      data: { status: 'confirmed', confirmedAt: now, verificationExpiresAt: null },
    });
    if (!claimed.count) {
      const current = await tx.signature.findUnique({ where: { id: signature.id }, select: { status: true } });
      return current?.status === 'confirmed' ? 'already-confirmed' : 'invalid';
    }

    const campaign = await tx.campaign.update({
      where: { id: signature.campaignId },
      data: {
        confirmedSignatureCount: { increment: 1 },
        publicCommentCount: signature.commentVisible && signature.comment !== null ? { increment: 1 } : undefined,
      },
      select: { confirmedSignatureCount: true },
    });
    const threshold = campaign.confirmedSignatureCount;
    if (await tx.milestoneDefinition.findFirst({ where: { threshold, enabled: true } })) {
      await tx.campaignMilestone.createMany({
        data: [{ campaignId: signature.campaignId, threshold, reachedAt: now }],
        skipDuplicates: true,
      });
    }
    return 'confirmed';
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
