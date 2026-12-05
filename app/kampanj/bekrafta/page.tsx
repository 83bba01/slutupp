import { RichTextBody } from '../../../components/rich-text-body';
import { campaignLinkFields, campaignLinkLabels } from '../../../lib/campaign-fields';
import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import { redirect } from 'next/navigation';
import { createCampaignSession, requestOwnerAction, sessionCookie } from '../../../lib/campaign-access';
import { confirmCampaignPublication } from '../../../lib/campaigns';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { referrer: 'no-referrer' as const };

export default async function ApproveCampaign({ searchParams }: {
  searchParams: Promise<{ token?: string; status?: string }>;
}) {
  const { token, status } = await searchParams;
  const campaign = typeof token === 'string' && /^[\w-]{43}$/.test(token)
    ? await db().campaign.findFirst({
        where: {
          publicationTokenHash: createHash('sha256').update(token).digest('hex'),
          publicationExpiresAt: { gt: new Date() },
          status: 'draft',
        },
        select: {
          title: true,
          organizerName: true,
          recipient: true,
          body: true,
          bodyIsHtml: true,
          locationAddress: true,
          visibility: true, editors: { select: { email: true } }, closedAt: true, swishPhoneNumber: true, image: { select: { campaignId: true } },
          facebookPageUrl: true, facebookGroupUrl: true, instagramUrl: true, whatsappGroupUrl: true,
          telegramGroupUrl: true, signalGroupUrl: true, websiteUrl: true,
          categories: { select: { category: { select: { name: true } } } },
        },
      })
    : null;

  async function approve() {
    'use server';
    let session = '';
    const slug = await confirmCampaignPublication(typeof token === 'string' ? token : '', async (tx, campaignId, email) => {
      session = await createCampaignSession(tx, campaignId, email);
    }).catch(() => {
      redirect('/kampanj/bekrafta?' + new URLSearchParams({ token: typeof token === 'string' ? token : '', status: 'failed' }));
    });
    if (!slug) redirect('/kampanj/bekrafta');
    const campaignPath = '/kampanj/' + encodeURIComponent(slug);
    if (!session) redirect(campaignPath);
    (await cookies()).set(sessionCookie(slug), session, {
      httpOnly: true, secure: true, sameSite: 'lax', maxAge: 7200, path: '/',
    });
    const editors = await db().campaignEditor.findMany({
      where: { campaign: { slug }, acceptedAt: null },
      select: { email: true },
    });
    const invitations = await Promise.allSettled(editors.map(({ email }) => requestOwnerAction(slug, session, 'invite', email)));
    const failed = invitations.some(invitation => invitation.status === 'rejected');
    redirect(campaignPath + '/hantera' + (failed ? '?status=invites-failed' : ''));
  }

  return <main>
    <h1>Godkänn din kampanj</h1>
    {campaign ? <>
      {status === 'failed' && <p role="alert">Kampanjen kunde inte publiceras just nu. Försök igen.</p>}
      <article>
        <h2>{campaign.title}</h2>
        <dl>
          <dt>Bakom kampanjen</dt><dd>{campaign.organizerName}</dd>
          <dt>Mottagare</dt><dd>{campaign.recipient}</dd>
          {campaign.locationAddress && <><dt>Plats</dt><dd>{campaign.locationAddress}</dd></>}
          <dt>Kategorier</dt><dd>{campaign.categories.map(({ category }) => category.name).join(', ')}</dd>
          <dt>Status efter godkännande</dt><dd>{campaign.closedAt ? 'Stängd' : 'Öppen'}</dd>
          {campaign.image && <><dt>Kampanjbild</dt><dd>En bild har lagts till</dd></>}
          {campaign.swishPhoneNumber && <><dt>Swish-nummer</dt><dd>{campaign.swishPhoneNumber}</dd></>}
          {campaignLinkFields.map(field => campaign[field] && <div key={field}>
            <dt>{campaignLinkLabels[field][0]}</dt><dd>{campaign[field]}</dd>
          </div>)}
          {!!campaign.editors.length && <><dt>Redaktörer att bjuda in</dt><dd>{campaign.editors.map(({ email }) => email).join(', ')}</dd></>}
          <dt>Synlighet</dt><dd>{campaign.visibility === 'public' ? 'Publik' : 'Endast med länk'}</dd>
        </dl>
        <h3>Kampanjtext</h3>
        <RichTextBody body={campaign.body} bodyIsHtml={campaign.bodyIsHtml} />
      </article>
      <form action={approve}><button type="submit">Godkänn och publicera</button></form>
    </> : <p>Länken är ogiltig, har gått ut eller har redan använts. <a href="/kampanj/skapa">Skapa en ny kampanj</a>.</p>}
  </main>;
}
