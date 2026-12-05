import { lock, transaction } from './campaign-access';
import { verifyRecaptcha } from './recaptcha';
import { adminAccess } from './campaign-tools';

export const reportAction = 'report_comment';

export const campaignReportAction = 'report_campaign';

export function verifyReportCaptcha(token: string, action = reportAction) {
  return verifyRecaptcha(token, action);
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
