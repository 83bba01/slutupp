import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { Prisma } from '../generated/prisma/client';
import { db } from './db';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function matchesKey(value: string, key: string | undefined) {
  if (!key) return false;
  const submitted = Buffer.from(value);
  const expected = Buffer.from(key);
  return submitted.length === expected.length && timingSafeEqual(submitted, expected);
}

type CampaignInput = {
  slug: string;
  title: string;
  organizerName: string;
  recipient: string;
  body: string;
  categoryIds: number[];
  locationAddress?: string;
  visibility?: 'hidden' | 'public';
};

async function createCampaign(input: CampaignInput, email: string, publication?: { publicationTokenHash: string; publicationExpiresAt: Date }) {
  const { categoryIds, ...campaign } = input;
  if (!categoryIds.length || await db().category.count({ where: { id: { in: categoryIds } } }) !== categoryIds.length) {
    throw new Error('Välj minst en giltig kategori.');
  }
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
          ...campaign, shortCode, ownerId: owner.id, status: publication ? 'draft' : 'published',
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

export async function confirmCampaignPublication(token: string, onPublished?: (slug: string, email: string) => Promise<void>) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const publicationTokenHash = tokenHash(token);

  const result = await db().$transaction(async tx => {
    const now = new Date();
    const published = await tx.campaign.updateMany({
      where: { publicationTokenHash, status: 'draft', publicationExpiresAt: { gt: now } },
      data: { status: 'published', publishedAt: now, publicationExpiresAt: null },
    });
    const campaign = await tx.campaign.findUnique({
      where: { publicationTokenHash }, select: { slug: true, status: true, owner: { select: { email: true } } },
    });
    return campaign?.status === 'published' ? { campaign, newlyPublished: !!published.count } : null;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  if (result?.newlyPublished && onPublished) await onPublished(result.campaign.slug, result.campaign.owner.email).catch(() => undefined);
  return result?.campaign.slug ?? null;
}
