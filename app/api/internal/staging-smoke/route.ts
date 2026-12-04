import { readFile } from 'node:fs/promises';
import nodemailer from 'nodemailer';
import { confirmCampaignPublication, matchesKey, publishCampaign, requestCampaignPublication } from '../../../../lib/campaigns';
import { db } from '../../../../lib/db';
import { campaignPublicationEmail, confirmationEmail } from '../../../../lib/mail';
import { confirmSignature, requestSignature } from '../../../../lib/signatures';

export async function POST(request: Request) {
  const keyPath = process.env.STAGING_SMOKE_KEY_PATH;
  const key = keyPath ? await readFile(keyPath, 'utf8').catch(() => undefined) : undefined;
  if (process.env.SLUTUPP_STAGING !== '1' || !matchesKey(request.headers.get('authorization') ?? '', key?.trim())) {
    return new Response(null, { status: 404 });
  }

  const category = await db().category.findUniqueOrThrow({ where: { slug: 'demokrati' } });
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

  const mail = nodemailer.createTransport({ jsonTransport: true });
  const { categoryIds, title, organizerName, recipient, body } = input;
  const locationAddress = 'Sveavägen 10, Stockholm';
  let publicationToken: string | null = null;
  const campaign = await requestCampaignPublication(
    { categoryIds, title, organizerName, recipient, body, locationAddress },
    'staging-smoke@example.invalid',
    async (email, title, token) => {
      const result = await mail.sendMail(campaignPublicationEmail(email, title, token));
      const link = String(JSON.parse(String(result.message)).text).match(/^https?:\/\/\S+$/m)?.[0];
      if (!link || new URL(link).pathname !== '/kampanj/bekrafta') throw new Error('Invalid publication email');
      publicationToken = new URL(link).searchParams.get('token');
    },
  );
  try {
    if (campaign.status !== 'draft' || campaign.locationAddress !== locationAddress || !publicationToken ||
        await confirmCampaignPublication(publicationToken) !== campaign.slug) {
      throw new Error('Campaign publication verification failed');
    }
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
    if (before.confirmedSignatureCount !== 0) throw new Error('Pending signature was counted');

    const results = await Promise.all([confirmSignature(token), confirmSignature(token)]);
    const repeated = await confirmSignature(token);
    const after = await db().campaign.findUniqueOrThrow({ where: { id: campaign.id } });
    const signature = await db().signature.findUniqueOrThrow({
      where: { campaignId_email: { campaignId: campaign.id, email: fields.email } },
    });
    if (!results.includes('confirmed') || !results.includes('already-confirmed') ||
      repeated !== 'already-confirmed' || after.confirmedSignatureCount !== 1 ||
      signature.status !== 'confirmed' || signature.comment !== fields.comment ||
      signature.postalCode !== fields.postalCode || signature.countryCode !== fields.countryCode) {
      throw new Error('Signature verification failed');
    }

    return Response.json({ campaign: 'email-confirmed', mail: 'captured', before: 0, after: 1 });
  } finally {
    await db().$transaction([
      db().signature.deleteMany({ where: { campaignId: campaign.id } }),
      db().campaignCategory.deleteMany({ where: { campaignId: campaign.id } }),
      db().campaign.delete({ where: { id: campaign.id } }),
    ]);
  }
}
