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
  title: string; organizerName: string; recipient: string; body: string;
  locationAddress: string | null;
}, categoryIds: number[]) {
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

    for (const key of Object.keys(settings) as (keyof typeof settings)[]) {
      if (campaign[key] !== settings[key]) await logChange(tx, found.id, access.email, key, campaign[key], settings[key]);
    }
    const before = campaign.categories.map(item => item.category.name).sort().join(', ');
    const after = categories.map(item => item.name).sort().join(', ');
    if (before !== after) {
      await tx.campaignCategory.deleteMany({ where: { campaignId: found.id } });
      await tx.campaignCategory.createMany({ data: categories.map(category => ({ campaignId: found.id, categoryId: category.id })) });
      await logChange(tx, found.id, access.email, 'categories', before, after);
    }
    await tx.campaign.update({ where: { id: found.id }, data: {
      ...settings, ...campaignStatusUpdate(campaign.status, settings.status),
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
    const recent = await tx.signatureRequest.findFirst({ where: { campaignId, email: access.email }, orderBy: { requestedAt: 'desc' } });
    if (recent && (Date.now() - +recent.requestedAt < 60000 || (recent.message === message && !recent.notifiedAt))) {
      return recent;
    }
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
  const record = await db().signatureRequest.findUnique({
    where: { id },
    select: {
      requestedAt: true, campaign: { select: {
        slug: true, title: true, status: true, owner: { select: { email: true } },
        editors: { where: { acceptedAt: { not: null } }, select: { email: true } },
      } },
    },
  });
  if (!record || record.campaign.status === 'archived') return 'invalid';

  const now = new Date();
  await db().signatureRequest.updateMany({
    where: { id, releasedAt: null, campaign: { status: { not: 'archived' } } },
    data: { releasedAt: now },
  });
  const claimed = await db().signatureRequest.updateMany({
    where: {
      id, releasedAt: { not: null }, releaseNotifiedAt: null, campaign: { status: { not: 'archived' } },
      OR: [{ releaseNotificationStartedAt: null }, { releaseNotificationStartedAt: { lt: new Date(+now - 300000) } }],
    },
    data: { releaseNotificationStartedAt: now },
  });
  if (!claimed.count) return 'already-released';

  const { campaign } = record;
  const link = new URL('/kampanj/' + encodeURIComponent(campaign.slug) + '/hantera#begar-utskrift',
    process.env.APP_URL ?? 'https://tstv2.slutupp.se');
  const requested = record.requestedAt.toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' });
  try {
    await sendMail({
      from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>',
      to: campaign.owner.email,
      bcc: campaign.editors.map(({ email }) => email).filter(email => email !== campaign.owner.email),
      subject: 'Underskrifterna är tillgängliga för ”' + campaign.title + '”',
      text: `PDF-filen för ”${campaign.title}” är klar. Den innehåller de underskrifter som var bekräftade när begäran kom in ${requested}.

Öppna kampanjens hanteringssida och välj Skriv ut eller Ladda ner PDF. Logga in med din e-postadress om du inte redan har en aktiv session.

${link}`,
    });
  } catch {
    await db().signatureRequest.updateMany({
      where: { id, releaseNotificationStartedAt: now }, data: { releaseNotificationStartedAt: null },
    });
    return 'mail-failed';
  }
  await db().signatureRequest.updateMany({
    where: { id, releaseNotificationStartedAt: now },
    data: { releaseNotifiedAt: new Date(), releaseNotificationStartedAt: null },
  });
  return 'released';
}
