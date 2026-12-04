import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client';

let client: PrismaClient | undefined;

export function createDbClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing');
  return new PrismaClient({ adapter: new PrismaMariaDb(url) });
}

export function db() {
  return client ??= createDbClient();
}
