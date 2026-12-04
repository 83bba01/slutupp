import { randomInt, timingSafeEqual } from 'node:crypto';
import { Prisma } from '../generated/prisma/client';
import { db } from './db';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function matchesKey(value: string, key: string | undefined) {
  if (!key) return false;
  const submitted = Buffer.from(value);
  const expected = Buffer.from(key);
  return submitted.length === expected.length && timingSafeEqual(submitted, expected);
}

export async function publishCampaign(input: {
  slug: string;
  title: string;
  organizerName: string;
  recipient: string;
  body: string;
  categoryIds: number[];
}) {
  const { categoryIds, ...campaign } = input;
  if (!categoryIds.length || await db().category.count({ where: { id: { in: categoryIds } } }) !== categoryIds.length) {
    throw new Error('Välj minst en giltig kategori.');
  }
  const owner = await db().user.upsert({
    where: { email: 'staging-owner@example.invalid' },
    create: { email: 'staging-owner@example.invalid' },
    update: {},
  });

  for (let attempt = 0; attempt < 5; attempt++) {
    const shortCode = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
    try {
      return await db().campaign.create({
        data: {
          ...campaign, shortCode, ownerId: owner.id, status: 'published',
          visibility: 'hidden', publishedAt: new Date(),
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
