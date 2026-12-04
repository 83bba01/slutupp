import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import sharp from 'sharp';
import { adminCookie, isCampaignAdmin, logChange, sessionAccess, sessionCookie, transaction } from './campaign-access';
import { db } from './db';
import { sendMail } from './mail';

export async function adminAccess() {
  const values = (await cookies()).getAll().filter(cookie => (cookie.name === adminCookie || /^slutupp-manage-[a-f0-9]{16}$/.test(cookie.name)) && /^[\w-]{43}$/.test(cookie.value)).slice(0, 40);
  if (!values.length) return null;
  const keys = new Map(values.map(cookie => [createHash('sha256').update(cookie.value).digest('hex'), cookie.name]));
  const sessions = await db().campaignCredential.findMany({
    where: { hash: { in: [...keys.keys()] }, purpose: { in: ['session', 'admin-session'] }, expiresAt: { gt: new Date() } },
    select: { email: true, hash: true, purpose: true, campaign: { select: { slug: true } } },
  });
  return sessions.find(session => isCampaignAdmin(session.email) && keys.get(session.hash) === (session.purpose === 'admin-session' ? adminCookie : sessionCookie(session.campaign.slug))) ?? null;
}

export async function archiveCampaign(slug: string, session: string) {
  return transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access || (access.role !== 'owner' && !access.isAdmin)) return false;
    await tx.campaign.update({ where: { id: access.campaign.id }, data: {
      status: 'archived', archivedAt: new Date(), publicationTokenHash: null, publicationExpiresAt: null,
    } });
    await logChange(tx, access.campaign.id, access.email, 'status', access.campaign.status, 'archived');
    return true;
  });
}

export async function setCampaignImage(slug: string, session: string, file: File | null) {
  const access = await sessionAccess(slug, session);
  if (!access) return false;
  if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024)) return false;
  const content = file ? await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000 })
    .rotate().resize(1600, 1200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer() : null;
  return transaction(async tx => {
    const current = await sessionAccess(slug, session, tx, true);
    if (!current) return false;
    const campaignId = current.campaign.id;
    if (content) {
      await tx.campaignImage.upsert({ where: { campaignId }, create: { campaignId, content }, update: { content } });
    } else {
      const removed = await tx.campaignImage.deleteMany({ where: { campaignId } });
      if (!removed.count) return true;
    }
    await logChange(tx, campaignId, current.email, 'image', null, content ? 'Kampanjbild sparad' : 'Kampanjbild borttagen');
    return true;
  });
}

export async function requestSignatures(slug: string, session: string, message: string, send = sendMail) {
  const request = await transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access || access.role === 'admin') return null;
    const campaignId = access.campaign.id;
    const recent = await tx.signatureRequest.findFirst({ where: { campaignId, email: access.email }, orderBy: { requestedAt: 'desc' } });
    if (recent && (Date.now() - +recent.requestedAt < 60000 || !recent.notifiedAt)) return recent;
    return tx.signatureRequest.create({ data: { campaignId, email: access.email, message } });
  });
  if (!request) return 'denied';
  if (request.notifiedAt) return 'sent';
  const recipient = process.env.SIGNATURE_REQUEST_EMAIL?.trim() || process.env.CAMPAIGN_ADMIN_EMAILS?.split(',').map(value => value.trim()).find(Boolean);
  if (!recipient) return 'pending';
  try {
    await send({
      from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>', to: recipient,
      subject: 'SlutUpp signature request',
      text: `A campaign manager requested signatures.\n\nCampaign: ${slug}\nRequested by: ${request.email}\n\n${new URL('/admin/signature-requests', process.env.APP_URL ?? 'https://tstv2.slutupp.se')}`,
    });
    await db().signatureRequest.update({ where: { id: request.id }, data: { notifiedAt: new Date() } });
    return 'sent';
  } catch {
    return 'pending';
  }
}
