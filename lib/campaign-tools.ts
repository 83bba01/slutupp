import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { prepareCampaignImage } from './campaign-image';
import type { CampaignLinks } from './campaign-fields';
import { adminCookie, campaignStatusUpdate, canManageCampaign, isCampaignAdmin, lock, logChange, sessionAccess, sessionCookie, transaction, type CampaignState } from './campaign-access';
import { db } from './db';
import { sendMail } from './mail';

async function adminSessions(jar: Awaited<ReturnType<typeof cookies>>) {
  const values = jar.getAll().filter(cookie => (cookie.name === adminCookie || /^slutupp-manage-[a-f0-9]{16}$/.test(cookie.name)) && /^[\w-]{43}$/.test(cookie.value)).slice(0, 40);
  if (!values.length) return [];
  const keys = new Map(values.map(cookie => [createHash('sha256').update(cookie.value).digest('hex'), cookie.name]));
  const sessions = await db().campaignCredential.findMany({
    where: { hash: { in: [...keys.keys()] }, purpose: { in: ['session', 'admin-session'] }, expiresAt: { gt: new Date() } },
    select: { email: true, hash: true, purpose: true, campaign: { select: { slug: true } } },
  });
  return sessions.flatMap(session => {
    const name = session.purpose === 'admin-session' ? adminCookie : sessionCookie(session.campaign.slug);
    return isCampaignAdmin(session.email) && keys.get(session.hash) === name ? [{ ...session, name }] : [];
  });
}

export async function adminAccess() {
  return (await adminSessions(await cookies()))[0] ?? null;
}

export async function adminLogout() {
  const jar = await cookies();
  const sessions = await adminSessions(jar);
  await db().campaignCredential.deleteMany({ where: { hash: { in: sessions.map(session => session.hash) } } });
  for (const session of sessions) jar.delete(session.name);
  jar.delete(adminCookie);
}

export async function updateAdminCampaign(slug: string, settings: CampaignLinks & CampaignState & {
  title: string; organizerName: string; recipient: string; body: string; bodyIsHtml?: boolean;
  locationAddress: string | null;
}, categoryIds: number[], profileImage?: Uint8Array<ArrayBuffer> | null) {
  const access = await adminAccess();
  if (!access) return false;
  return transaction(async tx => {
    const found = await tx.campaign.findUnique({ where: { slug }, select: { id: true } });
    if (!found) return false;
    await lock(tx, found.id);
    const credential = await tx.campaignCredential.findUnique({ where: { hash: access.hash }, select: { expiresAt: true } });
    if (!credential || credential.expiresAt <= new Date() || !isCampaignAdmin(access.email)) return false;
    const campaign = await tx.campaign.findUniqueOrThrow({
      where: { id: found.id }, select: { title: true, organizerName: true, recipient: true, body: true,
        facebookPageUrl: true, facebookGroupUrl: true, whatsappGroupUrl: true, telegramGroupUrl: true,
        instagramUrl: true, signalGroupUrl: true, websiteUrl: true, locationAddress: true,
        visibility: true, status: true, publishedAt: true, categories: { select: { category: { select: { id: true, name: true } } } } },
    });
    if (!canManageCampaign(campaign)) return false;
    const categories = await tx.category.findMany({ where: { id: { in: categoryIds } }, select: { id: true, name: true } });
    if (!categories.length || categories.length !== categoryIds.length) return false;

    const { bodyIsHtml = false, ...fields } = settings;
    for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
      if (campaign[key] !== fields[key]) await logChange(tx, found.id, access.email, key, campaign[key], fields[key]);
    }
    const before = campaign.categories.map(item => item.category.name).sort().join(', ');
    const after = categories.map(item => item.name).sort().join(', ');
    if (before !== after) {
      await tx.campaignCategory.deleteMany({ where: { campaignId: found.id } });
      await tx.campaignCategory.createMany({ data: categories.map(category => ({ campaignId: found.id, categoryId: category.id })) });
      await logChange(tx, found.id, access.email, 'categories', before, after);
    }
    if (profileImage !== undefined) {
      if (profileImage) {
        await tx.campaignProfileImage.upsert({
          where: { campaignId: found.id }, create: { campaignId: found.id, content: profileImage }, update: { content: profileImage },
        });
      } else {
        await tx.campaignProfileImage.deleteMany({ where: { campaignId: found.id } });
      }
      await logChange(tx, found.id, access.email, 'profileImage', null, profileImage ? 'Profilbild sparad' : 'Profilbild borttagen');
    }
    await tx.campaign.update({ where: { id: found.id }, data: {
      ...fields, bodyIsHtml, ...campaignStatusUpdate(campaign.status, settings.status),
    } });
    return true;
  });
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
  const content = file ? await prepareCampaignImage(file) : null;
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
    if (!access) return null;
    const campaignId = access.campaign.id;
    const recent = await tx.signatureRequest.findFirst({ where: { campaignId }, orderBy: { requestedAt: 'desc' } });
    if (recent && Date.now() - +recent.requestedAt < 86400000) return 'limited';
    return tx.signatureRequest.create({ data: { campaignId, email: access.email, message } });
  });
  if (!request) return 'denied';
  if (request === 'limited') return 'limited';
  if (request.notifiedAt) return 'sent';
  const recipient = process.env.SIGNATURE_REQUEST_EMAIL?.trim() || process.env.CAMPAIGN_ADMIN_EMAILS?.split(',').map(value => value.trim()).find(Boolean);
  if (!recipient) return 'pending';
  try {
    await send({
      from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>', to: recipient,
      subject: 'SlutUpp signature request',
      text: `A campaign manager requested signatures.\n\nCampaign: ${slug}\nRequested by: ${request.email}\n\n${new URL('/admin/signature-requests#request-' + request.id, process.env.APP_URL ?? 'https://tstv2.slutupp.se')}`,
    });
    await db().signatureRequest.update({ where: { id: request.id }, data: { notifiedAt: new Date() } });
    return 'sent';
  } catch {
    return 'pending';
  }
}

export async function releaseSignatureRequest(id: string) {
  if (!await adminAccess()) return 'invalid';
  const queued = await db().signatureRequest.updateMany({
    where: { id, pdfReadyAt: null, campaign: { status: { not: 'archived' } },
      OR: [{ pdfQueuedAt: null }, { pdfFailedAt: { not: null } }] },
    data: { pdfQueuedAt: new Date(), pdfFailedAt: null },
  });
  return queued.count ? 'queued' : 'unchanged';
}
