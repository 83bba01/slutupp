import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../../../../generated/prisma/client';

export const dynamic = 'force-dynamic';

let prisma: PrismaClient | undefined;

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };

  try {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error('DATABASE_URL is missing');

    prisma ??= new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });
    await prisma.campaign.findFirst({ select: { id: true } });
    await prisma.signature.findFirst({ select: { id: true } });
    const category = await prisma.category.findUnique({ where: { slug: 'demokrati' } });
    const milestone = await prisma.milestoneDefinition.findUnique({ where: { threshold: 500000 } });
    if (!category || !milestone) throw new Error('Initial data is missing');

    return Response.json({ database: 'ok' }, { headers });
  } catch {
    return Response.json({ database: 'unavailable' }, { status: 503, headers });
  }
}
