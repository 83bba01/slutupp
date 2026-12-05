import { GET as campaignProfileImage } from '../../../kampanj/[slug]/profilbild/route';
import { readCampaignProfileImage } from '../../../../lib/campaign-image';
import { seedStagingCampaign } from '../../../../lib/staging-demo-campaign';
import { saveCampaignUpdate, unsubscribeCampaignUpdates } from '../../../../lib/campaign-updates';
import { GET as campaignSignaturePdf } from '../../../kampanj/[slug]/hantera/underskrifter/[id]/route';
import { pdfDirectory, storedSignaturePdf } from '../../../../lib/signature-pdf-files';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { contactCampaign } from '../../../../lib/campaign-contact';
import { createCampaignReport, createCommentReport } from '../../../../lib/comment-reports';
import { readFile } from 'node:fs/promises';
import nodemailer from 'nodemailer';
import { confirmCampaignPublication, matchesKey, publishCampaign, requestCampaignPublication } from '../../../../lib/campaigns';
import { createCampaignSession, editCampaign, redeemLink, removeEditor, requestManagement, requestOwnerAction, sessionAccess } from '../../../../lib/campaign-access';
import { archiveCampaign, requestSignatures, setCampaignImage } from '../../../../lib/campaign-tools';
import { db } from '../../../../lib/db';
import { campaignPublicationEmail, confirmationEmail } from '../../../../lib/mail';
import { confirmSignature, requestSignature } from '../../../../lib/signatures';

export async function POST(request: Request) {
  try {
    return await runSmoke(request);
  } catch (error) {
    const assertions = new Set([
      'Invalid publication email',
      'Management email missing',
      'Campaign publication must create an owner session',
      'Campaign creation must preserve the initial status and links',
      'Campaign owner could not reopen the campaign',
      'Campaign editing must save rich text and its format',
      'Reused publication link must not create another session',
      'Owner link must be single-use',
      'Editor access missing',
      'Unpublishing must preserve management access and invalidate the old publication link',
      'Signature request notification is missing the requester or admin link',
      'An editor could not request signatures for a draft',
      'The campaign owner could not republish the draft',
      'Editor session was not revoked',
      'Unconfirmed Swish change was exposed',
      'Confirmed Swish change was not stored',
      'Invalid confirmation email',
      'Missing confirmation link',
      'Pending signature was counted',
      'Signature verification failed',
      'Campaign image was not stored',
      'Campaign profile image upload or public route failed',
      'Signature request limit must be shared by all managers of the campaign',
      'Campaign update limit or initial mail queue failed',
      'Editing must preserve the original mail queue',
      'Campaign update formatting must preserve supported markup and discard unsupported tags',
      'A released signature PDF must require access',
      'Signature PDF generation or download headers failed',
      'The mailing worker must provide a working unsubscribe token',
      'Campaign reporting or duplicate protection failed',
      'Public comment report or duplicate protection failed',
      'A hidden comment accepted a report',
      'Wrong campaign contact recipient',
      'Campaign contact flow failed',
      'Archived campaign still grants access',
    ]);
    const result = error instanceof Error && assertions.has(error.message)
      ? error.message
      : error && typeof error === 'object' && 'code' in error && /^P[0-9]{4}$/.test(String(error.code))
        ? String(error.code) : 'Unexpected smoke test failure';
    return Response.json({ smokeFailure: result }, { status: 500 });
  }
}

async function runSmoke(request: Request) {
  const keyPath = process.env.STAGING_SMOKE_KEY_PATH;
  const key = keyPath ? await readFile(keyPath, 'utf8').catch(() => undefined) : undefined;
  if (process.env.SLUTUPP_STAGING !== '1' || !matchesKey(request.headers.get('authorization') ?? '', key?.trim())) {
    return new Response(null, { status: 404 });
  }

  const category = await db().category.findUniqueOrThrow({ where: { slug: 'demokrati' } });
  if (new URL(request.url).searchParams.get('fixture') === '1') {
    return Response.json({ signatures: await seedStagingCampaign(category.id) });
  }
  const input = {
    title: 'SlutUpps testkampanj',
    organizerName: 'SlutUpp',
    recipient: 'SlutUpps testmiljö',
    body: 'Här kan du prova hur en underskrift registreras och bekräftas via e-post.',
    categoryIds: [category.id],
  };
  if (!await db().campaign.findUnique({ where: { slug: 'testkampanj' }, select: { id: true } })) {
    await publishCampaign({ ...input, slug: 'testkampanj' });
  }

  if (!await db().campaign.findUnique({ where: { slug: 'publik-demo' }, select: { id: true } })) {
    await publishCampaign({ ...input, slug: 'publik-demo', title: 'Publik testkampanj', visibility: 'public' });
  }

  const mail = nodemailer.createTransport({ jsonTransport: true });
  const { categoryIds, title, organizerName, recipient, body } = input;
  const locationAddress = 'Sveavägen 10, Stockholm';
  const websiteUrl = 'https://example.invalid/campaign';
  let publicationToken: string | null = null;
  const campaign = await requestCampaignPublication(
    { categoryIds, title, organizerName, recipient, body, locationAddress, websiteUrl, initialStatus: 'closed' },
    'staging-smoke@example.invalid',
    async (email, title, token) => {
      const result = await mail.sendMail(campaignPublicationEmail(email, title, token));
      const link = String(JSON.parse(String(result.message)).text).match(/^https?:\/\/\S+$/m)?.[0];
      if (!link || new URL(link).pathname !== '/kampanj/bekrafta') throw new Error('Invalid publication email');
      publicationToken = new URL(link).searchParams.get('token');
    },
  );
  let pdfId: string | undefined;
  try {
    async function capture(send: (captureMail: (message: ReturnType<typeof confirmationEmail>) => Promise<void>) => Promise<void>) {
      let token: string | null = null;
      await send(async message => {
        const link = message.text.match(/^https?:\/\/\S+$/m)?.[0];
        if (link) token = new URL(link).searchParams.get('token');
      });
      if (!token) throw new Error('Management email missing');
      return token;
    }

    let publicationSession = '';
    if (campaign.status !== 'draft' || campaign.locationAddress !== locationAddress || !publicationToken ||
        await confirmCampaignPublication(publicationToken, async (tx, id, email) => {
          publicationSession = await createCampaignSession(tx, id, email);
        }) !== campaign.slug ||
        (await sessionAccess(campaign.slug, publicationSession))?.role !== 'owner') {
      throw new Error('Campaign publication must create an owner session');
    }
    const published = await db().campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    if (published.status !== 'closed' || !published.closedAt || published.websiteUrl !== websiteUrl) {
      throw new Error('Campaign creation must preserve the initial status and links');
    }
    const formattedBody = '<p><u>Kampanjtext</u></p>';
    if (!await editCampaign(campaign.slug, publicationSession, { title, organizerName, recipient, body: formattedBody, bodyIsHtml: true, locationAddress },
        categoryIds, { status: 'published', visibility: 'hidden' })) {
      throw new Error('Campaign owner could not reopen the campaign');
    }
    const revisedCampaign = await db().campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    if (!revisedCampaign.bodyIsHtml || revisedCampaign.body !== formattedBody) {
      throw new Error('Campaign editing must save rich text and its format');
    }
    await confirmCampaignPublication(publicationToken, async () => {
      throw new Error('Reused publication link must not create another session');
    });
    const ownerEmail = 'staging-smoke@example.invalid';
    const editorEmail = 'staging-editor@example.invalid';
    const ownerLink = await capture(send => requestManagement(campaign.slug, ownerEmail, send));
    const owner = await redeemLink(ownerLink);
    if (!owner || !('session' in owner) || !owner.session || await redeemLink(ownerLink)) {
      throw new Error('Owner link must be single-use');
    }
    const ownerSession = owner.session;
    const invitation = await capture(send => requestOwnerAction(campaign.slug, ownerSession, 'invite', editorEmail, send));
    const editor = await redeemLink(invitation);
    if (!editor || !('session' in editor) || !editor.session ||
        (await sessionAccess(campaign.slug, editor.session))?.role !== 'editor') {
      throw new Error('Editor access missing');
    }
    const editable = { title, organizerName, recipient, body, locationAddress };
    if (!await editCampaign(campaign.slug, ownerSession, editable, categoryIds, { status: 'draft', visibility: 'hidden' }) ||
        (await sessionAccess(campaign.slug, ownerSession))?.campaign.status !== 'draft' ||
        (await sessionAccess(campaign.slug, editor.session))?.role !== 'editor' ||
        await confirmCampaignPublication(publicationToken) !== null) {
      throw new Error('Unpublishing must preserve management access and invalidate the old publication link');
    }
    const editorRequest = 'Editor requests a printout';
    if (await requestSignatures(campaign.slug, editor.session, editorRequest, async mail => {
      if (!mail.text.includes(editorEmail) || !mail.text.includes('/admin/signature-requests')) {
        throw new Error('Signature request notification is missing the requester or admin link');
      }
    }) === 'denied' || !await db().signatureRequest.findFirst({ where: {
      campaignId: campaign.id, email: editorEmail, message: editorRequest,
    } })) {
      throw new Error('An editor could not request signatures for a draft');
    }
    if (!await editCampaign(campaign.slug, ownerSession, editable, categoryIds, { status: 'published', visibility: 'hidden' }) ||
        (await sessionAccess(campaign.slug, ownerSession))?.campaign.status !== 'published') {
      throw new Error('The campaign owner could not republish the draft');
    }
    await removeEditor(campaign.slug, ownerSession, editorEmail);
    if (await sessionAccess(campaign.slug, editor.session)) throw new Error('Editor session was not revoked');

    const swish = await capture(send => requestOwnerAction(campaign.slug, ownerSession, 'swish', '+46701234567', send));
    const beforeSwish = await db().campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    if (beforeSwish.swishPhoneNumber || beforeSwish.swishQr) throw new Error('Unconfirmed Swish change was exposed');
    const samplePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMQdzYRdzZhgFAADyICOUnhoPcAAAAASUVORK5CYII=', 'base64');
    await redeemLink(swish, async () => samplePng);
    const afterSwish = await db().campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    if (afterSwish.swishPhoneNumber !== '+46701234567' || !afterSwish.swishQr ||
        !Buffer.from(afterSwish.swishQr).equals(samplePng)) throw new Error('Confirmed Swish change was not stored');

    let confirmationLink: URL | undefined;
    const fields = {
      firstName: 'Test', lastName: 'Undertecknare', email: 'staging-smoke@example.invalid',
      postalCode: '112 21', countryCode: 'SE', comment: 'Testkommentar',
      emailUpdatesOptIn: false,
    };
    await requestSignature(campaign.slug, fields, async (email, title, token) => {
      const result = await mail.sendMail(confirmationEmail(email, title, token));
      const message = JSON.parse(String(result.message));
      const link = String(message.text).match(/^https?:\/\/\S+$/m)?.[0];
      if (!link || message.to?.[0]?.address !== fields.email) throw new Error('Invalid confirmation email');
      confirmationLink = new URL(link);
    });
    const token = confirmationLink?.searchParams.get('token');
    if (!token || confirmationLink?.pathname !== '/bekrafta') throw new Error('Missing confirmation link');

    const before = await db().campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    if (before.confirmedSignatureCount !== 0 || before.publicCommentCount !== 0) throw new Error('Pending signature was counted');

    const results = await Promise.all([confirmSignature(token), confirmSignature(token)]);
    const repeated = await confirmSignature(token);
    const after = await db().campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    const signature = await db().signature.findUniqueOrThrow({
      where: { campaignId_email: { campaignId: campaign.id, email: fields.email } },
    });
    if (!results.includes('confirmed') || !results.includes('already-confirmed') ||
      repeated !== 'already-confirmed' || after.confirmedSignatureCount !== 1 || after.publicCommentCount !== 1 ||
      signature.status !== 'confirmed' || signature.comment !== fields.comment ||
      signature.postalCode !== fields.postalCode || signature.countryCode !== fields.countryCode) {
      throw new Error('Signature verification failed');
    }

    const cover = new File([samplePng], 'smoke.png', { type: 'image/png' });
    if (!await setCampaignImage(campaign.slug, publicationSession, cover) ||
        !await db().campaignImage.findUnique({ where: { campaignId: campaign.id }, select: { campaignId: true } })) {
      throw new Error('Campaign image was not stored');
    }

    const profileForm = new FormData();
    profileForm.set('profileImage', cover);
    const profile = await readCampaignProfileImage(profileForm);
    if (!profile || !await editCampaign(campaign.slug, publicationSession, editable, categoryIds,
      { status: 'published', visibility: 'hidden' }, profile)) {
      throw new Error('Campaign profile image upload or public route failed');
    }
    const profileResponse = await campaignProfileImage(request, { params: Promise.resolve({ slug: campaign.slug }) });
    if (profileResponse.status !== 200 || profileResponse.headers.get('content-type') !== 'image/webp' ||
        !Buffer.from(await profileResponse.arrayBuffer()).equals(profile)) {
      throw new Error('Campaign profile image upload or public route failed');
    }

    if (await requestSignatures(campaign.slug, publicationSession, 'Smoke test handover', async () => {}) !== 'limited') {
      throw new Error('Signature request limit must be shared by all managers of the campaign');
    }

    await db().signature.update({ where: { id: signature.id }, data: { emailUpdatesOptIn: true } });
    if (await saveCampaignUpdate(campaign.slug, publicationSession, { title: 'Update', body: 'Original text', mail: true }) !== 'queued' ||
        await saveCampaignUpdate(campaign.slug, publicationSession, { title: 'Too early', body: 'Second update', mail: true }) !== 'limited') {
      throw new Error('Campaign update limit or initial mail queue failed');
    }
    const update = await db().campaignUpdate.findFirstOrThrow({ where: { campaignId: campaign.id } });
    if (await saveCampaignUpdate(campaign.slug, publicationSession, { id: update.id, title: 'Edited', body: '<h3>Edited</h3><p><strong><u>Edited text</u></strong></p><img alt="Excluded">', bodyIsHtml: true, mail: false }) !== 'saved' ||
        await db().campaignUpdate.count({ where: { campaignId: campaign.id, mailRequested: true } }) !== 1) {
      throw new Error('Editing must preserve the original mail queue');
    }
    const formattedUpdate = await db().campaignUpdate.findUniqueOrThrow({ where: { id: update.id } });
    if (!formattedUpdate.bodyIsHtml || formattedUpdate.body !== '<h3>Edited</h3><p><strong><u>Edited text</u></strong></p>') {
      throw new Error('Campaign update formatting must preserve supported markup and discard unsupported tags');
    }

    const printout = await db().signatureRequest.findFirstOrThrow({
      where: { campaignId: campaign.id, email: editorEmail },
    });
    pdfId = printout.id;
    await db().signatureRequest.update({ where: { id: printout.id }, data: {
      pdfQueuedAt: new Date(), releaseNotifiedAt: new Date(),
    } });
    let job = printout;
    for (let attempt = 0; attempt < 20 && !job.pdfReadyAt && !job.pdfFailedAt; attempt += 1) {
      await delay(700);
      job = await db().signatureRequest.findUniqueOrThrow({ where: { id: printout.id } });
    }
    if (!job.pdfReadyAt || !job.releasedAt) return Response.json({ pdf: job.pdfFailedAt ? 'render-failed' : 'worker-timeout' }, { status: 500 });
    const pdfRequest = new Request('https://tstv2.slutupp.se/kampanj/' + campaign.slug +
      '/hantera/underskrifter/' + printout.id + '?download=1');
    const anonymousPdf = await campaignSignaturePdf(pdfRequest, {
      params: Promise.resolve({ slug: campaign.slug, id: printout.id }),
    });
    if (anonymousPdf.status !== 404) throw new Error('A released signature PDF must require access');
    const pdf = await storedSignaturePdf(pdfRequest, { ...job, campaign }, ownerEmail);
    if (!pdf.headers.get('cache-control')?.includes('no-store') ||
        !pdf.headers.get('content-disposition')?.startsWith('attachment') ||
        Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString() !== '%PDF-') {
      throw new Error('Signature PDF generation or download headers failed');
    }

    let mailRecipient = await db().signature.findUniqueOrThrow({ where: { id: signature.id } });
    for (let attempt = 0; attempt < 12 && !mailRecipient.updateUnsubscribeToken; attempt += 1) {
      await delay(500);
      mailRecipient = await db().signature.findUniqueOrThrow({ where: { id: signature.id } });
    }
    if (!mailRecipient.updateUnsubscribeToken || !await unsubscribeCampaignUpdates(mailRecipient.updateUnsubscribeToken) ||
        (await db().signature.findUniqueOrThrow({ where: { id: signature.id } })).emailUpdatesOptIn) {
      throw new Error('The mailing worker must provide a working unsubscribe token');
    }

    const reporter = { reporterName: 'Test Reporter', reporterEmail: 'reporter@example.invalid' };
    const campaignReport = { ...reporter, reason: 'Campaign review test' };
    if (!await createCampaignReport(campaign.slug, campaignReport) ||
        !await createCampaignReport(campaign.slug, campaignReport) ||
        await db().campaignReport.count({ where: { campaignId: campaign.id, ...reporter } }) !== 1) {
      throw new Error('Campaign reporting or duplicate protection failed');
    }

    const commentReport = { ...reporter, reason: 'Test report' };
    if (!signature.commentVisible ||
        !await createCommentReport(campaign.slug, signature.id, commentReport) ||
        !await createCommentReport(campaign.slug, signature.id, commentReport) ||
        await db().commentReport.count({ where: { signatureId: signature.id, ...reporter } }) !== 1) {
      throw new Error('Public comment report or duplicate protection failed');
    }
    await db().$transaction(async tx => {
      await tx.campaign.update({ where: { id: campaign.id }, data: { publicCommentCount: { decrement: 1 } } });
      await tx.signature.update({ where: { id: signature.id }, data: { commentVisible: false } });
    });
    if (await createCommentReport(campaign.slug, signature.id, { ...reporter, reason: 'Hidden comment' })) {
      throw new Error('A hidden comment accepted a report');
    }

    const contact = { senderName: 'Test Sender', senderEmail: 'contact@example.invalid', message: 'Test contact message' };
    const contactResult = await contactCampaign(campaign.slug, contact, async mail => {
      if (mail.to !== ownerEmail || mail.replyTo !== contact.senderEmail || !mail.text.includes(contact.message)) {
        throw new Error('Wrong campaign contact recipient');
      }
    });
    if (contactResult !== 'sent' || await contactCampaign(campaign.slug, contact, async () => {}) !== 'limited' ||
        !await db().campaignContact.findFirst({ where: { campaignId: campaign.id, delivery: 'sent' }, select: { id: true } })) {
      throw new Error('Campaign contact flow failed');
    }

    if (!await archiveCampaign(campaign.slug, publicationSession) ||
        await sessionAccess(campaign.slug, publicationSession) ||
        await confirmSignature(token) !== 'invalid') {
      throw new Error('Archived campaign still grants access');
    }

    return Response.json({ campaign: 'email-confirmed', access: 'verified', archive: 'verified', reports: 'verified', contact: 'verified', mail: 'captured', before: 0, after: 1 });
  } finally {
    if (pdfId) await rm(join(pdfDirectory(), pdfId + '.pdf'), { force: true });
    await db().$transaction([
      db().signature.deleteMany({ where: { campaignId: campaign.id } }),
      db().campaignCategory.deleteMany({ where: { campaignId: campaign.id } }),
      db().campaign.delete({ where: { id: campaign.id } }),
    ]);
  }
}
