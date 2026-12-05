import { createHash, randomBytes } from 'node:crypto';
import type { Campaign, Prisma } from '../generated/prisma/client';
import { campaignLinkFields, type CampaignLinks } from './campaign-fields';
import { db } from './db';
import { sendMail } from './mail';
import { generateSwishQr } from './swish';

type Purpose = 'manage' | 'invite' | 'swish' | 'owner-change' | 'owner-accept' | 'admin';
type Store = Prisma.TransactionClient;
export const transaction = <T>(run: (store: Store) => Promise<T>) =>
  db().$transaction(run, { isolationLevel: 'ReadCommitted' });
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
const validToken = (token: string) => /^[\w-]{43}$/.test(token);
export const validEmail = (email: string) => email.length <= 254 && /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(email);

const campaignSelect = {
  id: true, slug: true, status: true, publishedAt: true, owner: { select: { email: true } },
} satisfies Prisma.CampaignSelect;
type CampaignAccess = Prisma.CampaignGetPayload<{ select: typeof campaignSelect }>;

export function isCampaignAdmin(email: string) {
  const admins = process.env.SLUTUPP_STAGING === '1' ? process.env.CAMPAIGN_ADMIN_EMAILS?.split(',').map(value => value.trim().toLowerCase()) : undefined;
  return admins?.includes(email) ?? false;
}

export function canManageCampaign(campaign: Pick<Campaign, 'status' | 'publishedAt'>) {
  return campaign.status !== 'archived' && (campaign.status !== 'draft' || campaign.publishedAt !== null);
}

async function role(store: Store, campaign: CampaignAccess, email: string) {
  if (!canManageCampaign(campaign)) return null;
  if (campaign.owner.email === email) return 'owner' as const;
  const editor = await store.campaignEditor.findUnique({ where: { campaignId_email: { campaignId: campaign.id, email } } });
  if (editor?.acceptedAt) return 'editor' as const;
  return isCampaignAdmin(email) ? 'admin' as const : null;
}

export const sessionCookie = (slug: string) => 'slutupp-manage-' + digest(slug).slice(0, 16);

export async function lock(store: Store, id: string) {
  await store.$queryRaw`SELECT id FROM Campaign WHERE id = ${id} FOR UPDATE`;
}

export async function sessionAccess(slug: string, token: string, store: Store = db(), write = false) {
  if (!validToken(token)) return null;
  let campaign = await store.campaign.findUnique({ where: { slug }, select: campaignSelect });
  if (!campaign) return null;
  if (write) {
    await lock(store, campaign.id);
    campaign = await store.campaign.findUniqueOrThrow({ where: { slug }, select: campaignSelect });
  }
  const credential = await store.campaignCredential.findUnique({ where: { hash: digest(token) } });
  if (!credential || credential.expiresAt <= new Date()) return null;
  if ((credential.purpose === 'admin-session' || (credential.purpose === 'session' && credential.campaignId !== campaign.id)) &&
      isCampaignAdmin(credential.email) &&
      canManageCampaign(campaign)) {
    return { campaign, email: credential.email, role: 'admin' as const, isAdmin: true };
  }
  if (credential.purpose !== 'session' || credential.campaignId !== campaign.id) return null;
  const access = await role(store, campaign, credential.email);
  return access ? { campaign, email: credential.email, role: access, isAdmin: isCampaignAdmin(credential.email) } : null;
}

export async function logChange(store: Store, campaignId: string, actorEmail: string, field: string, before: string | null, after: string | null) {
  await store.campaignChange.create({ data: { campaignId, actorEmail, actorIsAdmin: isCampaignAdmin(actorEmail), field, before, after } });
}

async function link(store: Store, campaignId: string, email: string, purpose: Purpose, value?: string) {
  const now = new Date();
  const previous = await store.campaignCredential.findFirst({
    where: { campaignId, email, purpose, createdAt: { gte: new Date(+now - 60000) } },
  });
  if (previous) return null;
  await store.campaignCredential.deleteMany({ where: { campaignId, email, purpose } });
  const token = newToken();
  await store.campaignCredential.create({
    data: { campaignId, email, purpose, value, hash: digest(token), expiresAt: new Date(+now + (purpose === 'invite' ? 1440 : 20) * 60000) },
  });
  return { token, email, purpose };
}

type MailLink = NonNullable<Awaited<ReturnType<typeof link>>>;
async function deliver(entry: MailLink | null, send: typeof sendMail = sendMail) {
  if (!entry) return;
  const url = new URL(entry.purpose === 'admin' ? '/admin/login' : '/kampanj/atkomst', process.env.APP_URL ?? 'https://tstv2.slutupp.se');
  url.searchParams.set('token', entry.token);
  const subject = {
    admin: 'Sign in to SlutUpp administration', manage: 'Hantera din kampanj på SlutUpp', invite: 'Inbjudan till en kampanj på SlutUpp',
    swish: 'Bekräfta nytt Swish-nummer', 'owner-change': 'Bekräfta ändring av ägarens e-postadress',
    'owner-accept': 'Verifiera din nya ägaradress på SlutUpp',
  }[entry.purpose];
  try {
    await send({ from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>', to: entry.email,
      subject, text: entry.purpose === 'admin' ? `${subject}. Open this single-use link:\n\n${url}` : `${subject}. Öppna länken och godkänn på sidan.\n\n${url}\n\nLänken kan användas en gång.` });
  } catch (error) {
    await db().campaignCredential.deleteMany({ where: { hash: digest(entry.token) } });
    throw error;
  }
}

export async function requestManagement(slug: string, email: string, send?: typeof sendMail) {
  const entry = await transaction(async tx => {
    const found = await tx.campaign.findUnique({ where: { slug }, select: { id: true } });
    if (!found) return null;
    await lock(tx, found.id);
    const campaign = await tx.campaign.findUniqueOrThrow({ where: { slug }, select: campaignSelect });
    if (!await role(tx, campaign, email)) return null;
    return link(tx, campaign.id, email, 'manage');
  });
  await deliver(entry, send);
}

export async function requestOwnerAction(slug: string, session: string, purpose: 'invite' | 'swish' | 'owner-change', value: string, send?: typeof sendMail) {
  const entry = await transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access || (access.role !== 'owner' && !access.isAdmin)) return null;
    const { campaign } = access;
    const email = campaign.owner.email;
    if (purpose === 'invite') {
      if (value === email) return null;
      const editor = await tx.campaignEditor.upsert({
        where: { campaignId_email: { campaignId: campaign.id, email: value } },
        create: { campaignId: campaign.id, email: value }, update: {},
      });
      if (editor.acceptedAt) return null;
      const invitation = await link(tx, campaign.id, value, 'invite');
      if (invitation) await logChange(tx, campaign.id, access.email, 'invitation', null, value);
      return invitation;
    }
    if (purpose === 'owner-change' && value === email) return null;
    if (purpose === 'owner-change') await tx.campaignCredential.deleteMany({ where: { campaignId: campaign.id, purpose: 'owner-accept' } });
    return link(tx, campaign.id, email, purpose, value);
  });
  await deliver(entry, send);
}

export async function removeEditor(slug: string, session: string, email: string) {
  await transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access || (access.role !== 'owner' && !access.isAdmin)) return;
    const campaignId = access.campaign.id;
    const removed = await tx.campaignEditor.deleteMany({ where: { campaignId, email } });
    if (!removed.count) return;
    await tx.campaignCredential.deleteMany({ where: { campaignId, email } });
    await logChange(tx, campaignId, access.email, 'accessRemoved', email, null);
  });
}

export async function revokeSession(slug: string, token: string) {
  if (!validToken(token)) return;
  await db().campaignCredential.deleteMany({ where: { hash: digest(token), purpose: 'session', campaign: { slug } } });
}

export async function inspectLink(token: string) {
  if (!validToken(token)) return null;
  return db().campaignCredential.findFirst({
    where: { hash: digest(token), expiresAt: { gt: new Date() }, purpose: { notIn: ['session', 'admin-session', 'admin'] }, campaign: { status: { not: 'archived' } } },
    include: { campaign: { select: { title: true, slug: true, shortCode: true, status: true } } },
  });
}

export async function redeemLink(token: string, generateQr = generateSwishQr, send?: typeof sendMail) {
  const initial = await inspectLink(token);
  if (!initial || initial.campaign.status === 'archived') return null;
  const message = initial.purpose === 'swish' ? Array.from('Donation SlutUpp: ' + initial.campaign.title).slice(0, 50).join('') : null;
  const qr = message && initial.value && initial.value !== '-' ? await generateQr(initial.value, message) : null;

  const result = await transaction(async tx => {
    const campaignId = initial.campaignId;
    await lock(tx, campaignId);
    const entry = await tx.campaignCredential.findUnique({ where: { hash: initial.hash } });
    if (!entry || entry.expiresAt <= new Date()) return null;
    const campaign = await tx.campaign.findUniqueOrThrow({ where: { id: campaignId }, select: campaignSelect });
    if (!canManageCampaign(campaign)) return null;
    const { email, purpose, value } = entry;

    if (purpose === 'invite') {
      const accepted = await tx.campaignEditor.updateMany({
        where: { campaignId, email, acceptedAt: null }, data: { acceptedAt: new Date() },
      });
      if (!accepted.count) return null;
      await logChange(tx, campaignId, email, 'invitationAccepted', null, email);
    } else if (purpose === 'owner-accept') {
      if (campaign.owner.email !== value) return null;
      const owner = await tx.user.upsert({ where: { email }, update: {}, create: { email } });
      await tx.campaign.update({ where: { id: campaignId }, data: { ownerId: owner.id } });
      await tx.campaignEditor.deleteMany({ where: { campaignId, email } });
      await tx.campaignCredential.deleteMany({ where: { campaignId, OR: [{ email: value }, { purpose: 'owner-accept' }] } });
      await logChange(tx, campaignId, email, 'ownerEmail', value, email);
    } else if (purpose === 'owner-change' || purpose === 'swish') {
      if (campaign.owner.email !== email || !value) return null;
      if (purpose === 'owner-change') {
        const next = await link(tx, campaignId, value, 'owner-accept', email);
        if (!next) return null;
        return { slug: campaign.slug, next, consumed: entry.hash };
      }
      await writeSwish(tx, campaignId, email, value === '-' ? null : value, qr, message);
    } else if (purpose !== 'manage' || !await role(tx, campaign, email)) {
      return null;
    }

    await tx.campaignCredential.deleteMany({ where: { hash: entry.hash } });
    if (purpose === 'swish') return { slug: campaign.slug };
    return { slug: campaign.slug, session: await createCampaignSession(tx, campaignId, email) };
  });
  if (result && 'next' in result && result.next) {
    await deliver(result.next, send);
    await db().campaignCredential.deleteMany({ where: { hash: result.consumed } });
    return { slug: result.slug, sent: true };
  }
  return result;
}

export const editableFields = ['title', 'organizerName', 'recipient', 'body', 'locationAddress'] as const;
export type EditFields = Pick<Campaign, typeof editableFields[number]>;

export async function saveCampaignLinks(slug: string, session: string, links: CampaignLinks) {
  return transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access) return false;
    const campaignId = access.campaign.id;
    const previous = await tx.campaign.findUniqueOrThrow({
      where: { id: campaignId },
      select: { facebookPageUrl: true, facebookGroupUrl: true, instagramUrl: true, whatsappGroupUrl: true,
        telegramGroupUrl: true, signalGroupUrl: true, websiteUrl: true },
    });
    for (const field of campaignLinkFields) {
      if (previous[field] !== links[field]) await logChange(tx, campaignId, access.email, field, previous[field], links[field]);
    }
    await tx.campaign.update({ where: { id: campaignId }, data: links });
    return true;
  });
}

export type CampaignState = { status: 'draft' | 'published' | 'closed'; visibility: 'public' | 'hidden' };

export function campaignStatusUpdate(previous: Campaign['status'], next: CampaignState['status']) {
  if (previous === next) return {};
  return {
    closedAt: next === 'closed' ? new Date() : null,
    ...(next === 'draft' ? { publicationTokenHash: null, publicationExpiresAt: null } : {}),
  };
}

export async function editCampaign(slug: string, session: string, data: EditFields & { bodyIsHtml?: boolean }, categoryIds: number[], ownerData: CampaignState, profileImage?: Uint8Array<ArrayBuffer> | null) {
  return transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access) return false;
    const canChangeStatus = access.role === 'owner' || access.isAdmin;
    const campaignId = access.campaign.id;
    const previous = await tx.campaign.findUniqueOrThrow({
      where: { id: campaignId }, include: { categories: { include: { category: true } } },
    });
    const categories = await tx.category.findMany({ where: { id: { in: categoryIds } }, orderBy: { name: 'asc' } });
    if (!categories.length || categories.length !== categoryIds.length) return false;
    const previousCategories = previous.categories.map(item => item.category.name).sort().join(', ');
    const nextCategories = categories.map(item => item.name).sort().join(', ');
    const { bodyIsHtml = false, ...fields } = data;
    const changes: Partial<Record<typeof editableFields[number] | 'status' | 'visibility', string | null>> = {
      ...fields, ...(canChangeStatus ? ownerData : {}),
    };
    for (const [field, value] of Object.entries(changes)) {
      const oldValue = previous[field as keyof typeof changes];
      if (oldValue !== value) await logChange(tx, campaignId, access.email, field, oldValue, value);
    }
    if (previousCategories !== nextCategories) {
      await logChange(tx, campaignId, access.email, 'categories', previousCategories, nextCategories);
      await tx.campaignCategory.deleteMany({ where: { campaignId } });
      await tx.campaignCategory.createMany({ data: categoryIds.map(categoryId => ({ campaignId, categoryId })) });
    }
    if (profileImage !== undefined) {
      if (profileImage) {
        await tx.campaignProfileImage.upsert({
          where: { campaignId: campaignId }, create: { campaignId: campaignId, content: profileImage }, update: { content: profileImage },
        });
      } else {
        await tx.campaignProfileImage.deleteMany({ where: { campaignId: campaignId } });
      }
      await logChange(tx, campaignId, access.email, 'profileImage', null, profileImage ? 'Profilbild sparad' : 'Profilbild borttagen');
    }
    await tx.campaign.update({ where: { id: campaignId }, data: {
      ...changes, bodyIsHtml,
      ...(canChangeStatus ? campaignStatusUpdate(previous.status, ownerData.status) : {}),
    } as Prisma.CampaignUpdateInput });
    return true;
  });
}

export async function createCampaignSession(store: Store, campaignId: string, email: string) {
  const session = newToken();
  await store.campaignCredential.create({ data: {
    campaignId, email, purpose: 'session', hash: digest(session), expiresAt: new Date(Date.now() + 2 * 3600000),
  } });
  return session;
}

async function writeSwish(store: Store, campaignId: string, email: string, number: string | null, qr: Uint8Array<ArrayBuffer> | null, message: string | null) {
  const previous = await store.campaign.findUniqueOrThrow({ where: { id: campaignId }, select: { swishPhoneNumber: true } });
  await store.campaign.update({ where: { id: campaignId }, data: {
    swishPhoneNumber: number, swishQr: qr, swishMessage: number ? message : null,
  } });
  if (previous.swishPhoneNumber !== number) {
    await logChange(store, campaignId, email, 'swishPhoneNumber', previous.swishPhoneNumber, number);
  }
}

export async function saveAdminSwish(slug: string, session: string, number: string | null) {
  const access = await sessionAccess(slug, session);
  if (!access?.isAdmin) return false;
  const { title } = await db().campaign.findUniqueOrThrow({ where: { id: access.campaign.id }, select: { title: true } });
  const message = number ? Array.from('Donation SlutUpp: ' + title).slice(0, 50).join('') : null;
  const qr = number && message ? await generateSwishQr(number, message) : null;

  return transaction(async tx => {
    const current = await sessionAccess(slug, session, tx, true);
    if (!current?.isAdmin) return false;
    await writeSwish(tx, current.campaign.id, current.email, number, qr, message);
    await tx.campaignCredential.deleteMany({ where: { campaignId: current.campaign.id, purpose: 'swish' } });
    return true;
  });
}

export const adminCookie = 'slutupp-admin';

export async function requestAdminAccess(email: string) {
  if (!isCampaignAdmin(email)) return;
  const entry = await transaction(async tx => {
    const anchor = await tx.campaign.findFirst({ select: { id: true }, orderBy: { id: 'asc' } });
    if (!anchor) return null;
    await lock(tx, anchor.id);
    return link(tx, anchor.id, email, 'admin');
  });
  await deliver(entry);
}

export async function redeemAdminAccess(token: string) {
  if (!validToken(token)) return null;
  return transaction(async tx => {
    const hash = digest(token);
    const entry = await tx.campaignCredential.findUnique({ where: { hash } });
    if (!entry || entry.purpose !== 'admin' || !isCampaignAdmin(entry.email)) return null;
    const consumed = await tx.campaignCredential.deleteMany({ where: { hash, expiresAt: { gt: new Date() } } });
    if (!consumed.count) return null;
    const session = newToken();
    await tx.campaignCredential.create({ data: {
      campaignId: entry.campaignId, email: entry.email, purpose: 'admin-session',
      hash: digest(session), expiresAt: new Date(Date.now() + 7200000),
    } });
    return session;
  });
}
