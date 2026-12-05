import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { Prisma } from '../generated/prisma/client';
import type { CampaignLinks } from './campaign-fields';
import { generateSwishQr } from './swish';
import { db } from './db';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function matchesKey(value: string, key: string | undefined) {
  if (!key) return false;
  const submitted = Buffer.from(value);
  const expected = Buffer.from(key);
  return submitted.length === expected.length && timingSafeEqual(submitted, expected);
}

type CampaignInput = Partial<CampaignLinks> & {
  slug: string;
  title: string;
  organizerName: string;
  recipient: string;
  body: string;
  bodyIsHtml?: boolean;
  categoryIds: number[];
  locationAddress?: string;
  visibility?: 'hidden' | 'public';
  initialStatus?: 'published' | 'closed';
  image?: Uint8Array<ArrayBuffer>;
  profileImage?: Uint8Array<ArrayBuffer>;
  editorEmails?: string[];
  swishPhoneNumber?: string;
};

async function createCampaign(input: CampaignInput, email: string, publication?: { publicationTokenHash: string; publicationExpiresAt: Date }) {
  const { categoryIds, initialStatus = 'published', image, profileImage, editorEmails, swishPhoneNumber, ...campaign } = input;
  if (!categoryIds.length || await db().category.count({ where: { id: { in: categoryIds } } }) !== categoryIds.length) {
    throw new Error('Välj minst en giltig kategori.');
  }
  const swishMessage = swishPhoneNumber ? Array.from('Donation SlutUpp: ' + campaign.title).slice(0, 50).join('') : null;
  const swishQr = !publication && swishPhoneNumber && swishMessage ? await generateSwishQr(swishPhoneNumber, swishMessage) : null;
  const owner = await db().user.upsert({
    where: { email: email },
    create: { email: email },
    update: {},
  });

  for (let attempt = 0; attempt < 5; attempt++) {
    const shortCode = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
    try {
      return await db().campaign.create({
        data: {
          ...campaign, shortCode, ownerId: owner.id, status: publication ? 'draft' : initialStatus,
          closedAt: initialStatus === 'closed' ? new Date() : null,
          swishPhoneNumber, swishMessage, swishQr,
          image: image ? { create: { content: image } } : undefined,
          profileImage: profileImage ? { create: { content: profileImage } } : undefined,
          editors: editorEmails?.length ? { create: editorEmails.map(email => ({ email })) } : undefined,
          visibility: campaign.visibility ?? 'hidden', publishedAt: publication ? null : new Date(),
          ...publication,
          categories: { create: categoryIds.map(categoryId => ({ categoryId })) },
        },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      if (await db().campaign.findUnique({ where: { slug: campaign.slug }, select: { id: true } })) {
        throw new Error('Kampanjadressen används redan.');
      }
    }
  }
  throw new Error('Det gick inte att skapa en kortlänk.');
}

export function publishCampaign(input: CampaignInput) {
  return createCampaign(input, 'staging-owner@example.invalid');
}

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function requestCampaignPublication(
  input: Omit<CampaignInput, 'slug'>,
  email: string,
  send: (email: string, title: string, token: string) => Promise<void>,
) {
  const titleSlug = input.title.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')
    .slice(0, 170).replace(/^-|-$/g, '') || 'kampanj';
  const recent = await db().campaign.findFirst({
    where: { owner: { email }, createdAt: { gte: new Date(Date.now() - 60_000) }, publicationTokenHash: { not: null } },
    select: { id: true },
  });
  if (recent) throw new Error('Try again in one minute.');

  const token = randomBytes(32).toString('base64url');
  const campaign = await createCampaign(
    { ...input, slug: titleSlug + '-' + randomBytes(5).toString('hex') },
    email,
    { publicationTokenHash: tokenHash(token), publicationExpiresAt: new Date(Date.now() + 172_800_000) },
  );
  try {
    await send(email, input.title, token);
  } catch (error) {
    await db().campaign.updateMany({
      where: { id: campaign.id, status: 'draft' },
      data: { publicationTokenHash: null, publicationExpiresAt: null },
    });
    throw error;
  }
  return campaign;
}

export async function confirmCampaignPublication(token: string, onPublished?: (tx: Prisma.TransactionClient, campaignId: string, email: string) => Promise<void>) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const publicationTokenHash = tokenHash(token);

  const campaign = await db().campaign.findUnique({
    where: { publicationTokenHash },
    select: { id: true, slug: true, status: true, closedAt: true, publicationExpiresAt: true,
      swishPhoneNumber: true, swishMessage: true, owner: { select: { email: true } } },
  });
  if (!campaign) return null;
  if (campaign.status === 'published' || campaign.status === 'closed') return campaign.slug;
  if (campaign.status !== 'draft' || !campaign.publicationExpiresAt || campaign.publicationExpiresAt <= new Date()) return null;
  const swishQr = campaign.swishPhoneNumber && campaign.swishMessage
    ? await generateSwishQr(campaign.swishPhoneNumber, campaign.swishMessage) : null;

  return db().$transaction(async tx => {
    const now = new Date();
    const published = await tx.campaign.updateMany({
      where: { publicationTokenHash, status: 'draft', publicationExpiresAt: { gt: now } },
      data: { status: campaign.closedAt ? 'closed' : 'published', closedAt: campaign.closedAt ? now : null,
        publishedAt: now, publicationExpiresAt: null, swishQr },
    });
    if (published.count && onPublished) await onPublished(tx, campaign.id, campaign.owner.email);
    if (!published.count) return null;
    return campaign.slug;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
