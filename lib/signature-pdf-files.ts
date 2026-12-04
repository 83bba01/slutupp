import { constants } from 'node:fs';
import { mkdir, open, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { db } from './db';

export const pdfRetentionMs = 30 * 24 * 60 * 60 * 1000;

export function pdfDirectory() {
  return join(homedir(), '.slutupp', process.env.SLUTUPP_STAGING === '1' ? 'staging' : 'production', 'signature-pdfs');
}

function pdfPath(id: string) {
  if (!/^[a-z0-9]{1,30}$/.test(id)) throw new Error('Invalid PDF identifier');
  return join(pdfDirectory(), id + '.pdf');
}

export async function writeSignaturePdf(id: string, data: ReadableStream<Uint8Array>, signal?: AbortSignal) {
  await mkdir(pdfDirectory(), { recursive: true, mode: 0o700 });
  const path = pdfPath(id);
  const temporary = path + '.tmp';
  await rm(temporary, { force: true });
  const file = await open(temporary, 'wx', 0o600);
  try {
    await pipeline(Readable.fromWeb(data as Parameters<typeof Readable.fromWeb>[0]), file.createWriteStream(), { signal });
    await rename(temporary, path);
  } finally {
    await file.close();
    await rm(temporary, { force: true });
  }
}

export async function storedSignaturePdf(request: Request, record: { id: string; pdfReadyAt: Date | null; campaign: { slug: string } }, email: string) {
  if (!record.pdfReadyAt || Date.now() >= +record.pdfReadyAt + pdfRetentionMs) {
    return new Response('PDF-filen finns inte.', { status: 404 });
  }
  const path = pdfPath(record.id);
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW).catch(() => null);
  if (!file) return new Response('PDF-filen finns inte.', { status: 404 });
  const download = new URL(request.url).searchParams.get('download') === '1';
  try {
    await db().signaturePdfAccess.create({ data: { requestId: record.id, actorEmail: email, download } });
    const details = await file.stat();
    const stream = file.createReadStream();
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { headers: {
      'Content-Type': 'application/pdf', 'Content-Length': String(details.size),
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': (download ? 'attachment' : 'inline') + '; filename="underskrifter-' +
        record.campaign.slug.replace(/[^a-z0-9-]/g, '') + '.pdf"',
    } });
  } catch (error) {
    await file.close();
    throw error;
  }
}
