import { lock, transaction } from './campaign-access';
import { adminAccess } from './campaign-tools';

export const reportAction = 'report_comment';

export const campaignReportAction = 'report_campaign';

export async function verifyReportCaptcha(token: string, action = reportAction) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!process.env.RECAPTCHA_SITE_KEY || !secret || !token || token.length > 4096) return false;
  try {
    const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!response.ok) return false;
    const verified = await response.json();
    const hostname = new URL(process.env.APP_URL ?? 'https://tstv2.slutupp.se').hostname;
    return verified.success === true && verified.action === action &&
      verified.hostname === hostname && typeof verified.score === 'number' && verified.score >= 0.5;
  } catch {
    return false;
  }
}

export async function createCommentReport(slug: string, signatureId: string, reason: string) {
  return transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM Signature WHERE id = ${signatureId} FOR UPDATE`;
    const comment = await tx.signature.findFirst({
      where: { id: signatureId, status: 'confirmed', commentVisible: true, comment: { not: null },
        campaign: { slug, status: { in: ['published', 'closed'] } } },
      select: { id: true },
    });
    if (!comment) return false;
    const existing = await tx.commentReport.findFirst({
      where: { signatureId, reason, status: 'pending' }, select: { id: true },
    });
    if (!existing) await tx.commentReport.create({ data: { signatureId, reason } });
    return true;
  });
}

export async function createCampaignReport(slug: string, reason: string) {
  return transaction(async tx => {
    const campaign = await tx.campaign.findUnique({ where: { slug }, select: { id: true } });
    if (!campaign) return false;
    await lock(tx, campaign.id);
    const current = await tx.campaign.findUniqueOrThrow({ where: { id: campaign.id }, select: { status: true } });
    if (current.status !== 'published' && current.status !== 'closed') return false;
    const existing = await tx.campaignReport.findFirst({
      where: { campaignId: campaign.id, reason, reviewedAt: null }, select: { id: true },
    });
    if (!existing) await tx.campaignReport.create({ data: { campaignId: campaign.id, reason } });
    return true;
  });
}

export async function moderateComment(id: string, action: 'dismiss' | 'hide' | 'restore') {
  const admin = await adminAccess();
  if (!admin) return false;
  return transaction(async tx => {
    const report = await tx.commentReport.findUnique({ where: { id }, select: { signatureId: true } });
    if (!report) return false;
    await tx.$queryRaw`SELECT id FROM Signature WHERE id = ${report.signatureId} FOR UPDATE`;
    const credential = await tx.campaignCredential.findUnique({ where: { hash: admin.hash }, select: { expiresAt: true } });
    if (!credential || credential.expiresAt <= new Date()) return false;
    const current = await tx.commentReport.findUnique({ where: { id }, select: { status: true } });
    if ((action === 'restore' && current?.status !== 'hidden') || (action !== 'restore' && current?.status !== 'pending')) return false;
    const reviewed = { reviewedAt: new Date(), reviewedBy: admin.email };

    if (action === 'hide' || action === 'restore') {
      const updated = await tx.signature.updateMany({
        where: { id: report.signatureId, status: 'confirmed', comment: { not: null } },
        data: { commentVisible: action === 'restore' },
      });
      if (!updated.count) return false;
      await tx.commentReport.updateMany({
        where: { signatureId: report.signatureId, status: action === 'hide' ? 'pending' : 'hidden' },
        data: { ...reviewed, status: action === 'hide' ? 'hidden' : 'restored' },
      });
    } else {
      await tx.commentReport.update({ where: { id }, data: { ...reviewed, status: 'dismissed' } });
    }
    return true;
  });
}
