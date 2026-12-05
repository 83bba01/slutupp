import { lock, transaction, validEmail } from './campaign-access';
import { verifyRecaptcha } from './recaptcha';
import { adminAccess } from './campaign-tools';

export const reportAction = 'report_comment';

export const campaignReportAction = 'report_campaign';

export function verifyReportCaptcha(token: string, action = reportAction) {
  return verifyRecaptcha(token, action);
}

export function parseReport(form: FormData) {
  if (typeof form?.get !== 'function') return null;
  const name = form.get('name');
  const email = form.get('email');
  const reason = form.get('reason');
  const token = form.get('captcha');
  if (typeof name !== 'string' || typeof email !== 'string' || typeof reason !== 'string' || typeof token !== 'string') return null;
  const reporterName = name.trim();
  const reporterEmail = email.trim().toLowerCase();
  const message = reason.trim();
  if (!reporterName || reporterName.length > 100 || !validEmail(reporterEmail) || !message || message.length > 1000) return null;
  return { details: { reporterName, reporterEmail, reason: message }, token };
}

type ReportDetails = NonNullable<ReturnType<typeof parseReport>>['details'];

export async function createCommentReport(slug: string, signatureId: string, details: ReportDetails) {
  return transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM Signature WHERE id = ${signatureId} FOR UPDATE`;
    const comment = await tx.signature.findFirst({
      where: { id: signatureId, status: 'confirmed', commentVisible: true, comment: { not: null },
        campaign: { slug, status: { in: ['published', 'closed'] } } },
      select: { id: true },
    });
    if (!comment) return false;
    const existing = await tx.commentReport.findFirst({
      where: { signatureId, reason: details.reason, reporterEmail: details.reporterEmail, status: 'pending' }, select: { id: true },
    });
    if (!existing) await tx.commentReport.create({ data: { signatureId, ...details } });
    return true;
  });
}

export async function createCampaignReport(slug: string, details: ReportDetails) {
  return transaction(async tx => {
    const campaign = await tx.campaign.findUnique({ where: { slug }, select: { id: true } });
    if (!campaign) return false;
    await lock(tx, campaign.id);
    const current = await tx.campaign.findUniqueOrThrow({ where: { id: campaign.id }, select: { status: true } });
    if (current.status !== 'published' && current.status !== 'closed') return false;
    const existing = await tx.campaignReport.findFirst({
      where: { campaignId: campaign.id, reason: details.reason, reporterEmail: details.reporterEmail, reviewedAt: null }, select: { id: true },
    });
    if (!existing) await tx.campaignReport.create({ data: { campaignId: campaign.id, ...details } });
    return true;
  });
}

export async function moderateComment(id: string, action: 'dismiss' | 'hide' | 'restore') {
  const admin = await adminAccess();
  if (!admin) return false;
  return transaction(async tx => {
    const report = await tx.commentReport.findUnique({ where: { id }, select: { signatureId: true, signature: { select: { campaignId: true } } } });
    if (!report) return false;
    await lock(tx, report.signature.campaignId);
    await tx.$queryRaw`SELECT id FROM Signature WHERE id = ${report.signatureId} FOR UPDATE`;
    const credential = await tx.campaignCredential.findUnique({ where: { hash: admin.hash }, select: { expiresAt: true } });
    if (!credential || credential.expiresAt <= new Date()) return false;
    const current = await tx.commentReport.findUnique({ where: { id }, select: { status: true } });
    if ((action === 'restore' && current?.status !== 'hidden') || (action !== 'restore' && current?.status !== 'pending')) return false;
    const reviewed = { reviewedAt: new Date(), reviewedBy: admin.email };

    if (action === 'hide' || action === 'restore') {
      const updated = await tx.signature.updateMany({
        where: { id: report.signatureId, status: 'confirmed', comment: { not: null }, commentVisible: action === 'hide' },
        data: { commentVisible: action === 'restore' },
      });
      if (!updated.count) return false;
      await tx.campaign.update({
        where: { id: report.signature.campaignId },
        data: { publicCommentCount: { increment: action === 'restore' ? 1 : -1 } },
      });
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
