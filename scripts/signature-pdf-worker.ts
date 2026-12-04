import { processCampaignUpdateMail } from '../lib/campaign-update-mail';
import { createHash } from 'node:crypto';
import { readdir, rm, stat } from 'node:fs/promises';
import { setPriority } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createDbClient, db } from '../lib/db';
import { pdfDirectory, pdfRetentionMs, writeSignaturePdf } from '../lib/signature-pdf-files';
import { notifySignaturePdfReady } from '../lib/signature-pdf-notification';
import { signaturePdfCampaign, signatureRequestPdf } from '../lib/signature-request-pdf';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required for the PDF worker');
const lockName = 'slutupp-pdf-' + createHash('sha256').update(new URL(databaseUrl).pathname).digest('hex').slice(0, 32);
const lockClient = createDbClient();
let nextCleanup = 0;
process.on('disconnect', () => process.exit(0));
try { setPriority(10); } catch { /* Hosting may disallow priority changes. */ }

async function cleanup() {
  const cutoff = Date.now() - pdfRetentionMs;
  const entries = await readdir(pdfDirectory()).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  for (const entry of entries) {
    if (!/^[a-z0-9]+\.pdf(?:\.tmp)?$/.test(entry)) continue;
    const path = join(pdfDirectory(), entry);
    const info = await stat(path);
    if (info.mtimeMs <= cutoff || entry.endsWith('.tmp')) await rm(path, { force: true });
  }
  await db().signaturePdfAccess.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 90 * 86400000) } } });
}

async function generateNext() {
  const job = await db().signatureRequest.findFirst({
    where: { pdfQueuedAt: { not: null }, pdfReadyAt: null, pdfFailedAt: null, campaign: { status: { not: 'archived' } } },
    orderBy: [{ pdfQueuedAt: 'asc' }, { id: 'asc' }],
    select: { id: true, requestedAt: true, releasedAt: true, campaign: { select: signaturePdfCampaign } },
  });
  if (!job) return;
  try {
    const signal = AbortSignal.timeout(180000);
    const pdf = await signatureRequestPdf(new Request('https://localhost/', { signal }), job.requestedAt, job.campaign);
    if (!pdf.body) throw new Error('Missing PDF stream');
    await writeSignaturePdf(job.id, pdf.body, signal);
    const now = new Date();
    await db().signatureRequest.updateMany({
      where: { id: job.id, campaign: { status: { not: 'archived' } } },
      data: { pdfReadyAt: now, releasedAt: job.releasedAt ?? now },
    });
  } catch (error) {
    console.error('PDF worker render failed', error instanceof Error ? error.name : 'unknown');
    await db().signatureRequest.updateMany({ where: { id: job.id, pdfReadyAt: null }, data: { pdfFailedAt: new Date() } });
  }
}

async function run() {
  for (;;) {
    try {
      await lockClient.$transaction(async lockConnection => {
        const [result] = await lockConnection.$queryRaw<{ acquired: bigint | number | null }[]>`SELECT GET_LOCK(${lockName}, 0) AS acquired`;
        if (Number(result?.acquired) !== 1) return;
        try {
          if (Date.now() >= nextCleanup) {
            await cleanup();
            nextCleanup = Date.now() + 3600000;
          }
          await generateNext();
          const job = await db().signatureRequest.findFirst({
            where: { pdfReadyAt: { gt: new Date(Date.now() - pdfRetentionMs) }, releaseNotifiedAt: null,
              campaign: { status: { not: 'archived' } },
              OR: [{ releaseNotificationStartedAt: null }, { releaseNotificationStartedAt: { lt: new Date(Date.now() - 300000) } }] },
            orderBy: { pdfReadyAt: 'asc' }, select: { id: true },
          });
          if (job) await notifySignaturePdfReady(job.id);
          await processCampaignUpdateMail();
        } finally {
          await lockConnection.$queryRaw`SELECT RELEASE_LOCK(${lockName})`;
        }
      }, { timeout: 240000 });
    } catch (error) {
      console.error('PDF worker cycle failed', error instanceof Error ? error.name : 'unknown',
        error instanceof Error && 'code' in error ? String(error.code) : '');
    }
    await delay(5000);
  }
}

void run();
