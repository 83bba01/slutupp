import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import { redirect } from 'next/navigation';
import { createCampaignSession, sessionCookie } from '../../../lib/campaign-access';
import { confirmCampaignPublication } from '../../../lib/campaigns';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { referrer: 'no-referrer' as const };

export default async function ApproveCampaign({ searchParams }: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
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
          locationAddress: true,
          visibility: true,
          categories: { select: { category: { select: { name: true } } } },
        },
      })
    : null;

  async function approve() {
    'use server';
    let session = '';
    const slug = await confirmCampaignPublication(typeof token === 'string' ? token : '', async (tx, campaignId, email) => {
      session = await createCampaignSession(tx, campaignId, email);
    });
    if (!slug) redirect('/kampanj/bekrafta');
    const campaignPath = '/kampanj/' + encodeURIComponent(slug);
    if (!session) redirect(campaignPath);
    (await cookies()).set(sessionCookie(slug), session, {
      httpOnly: true, secure: true, sameSite: 'lax', maxAge: 7200, path: '/',
    });
    redirect(campaignPath + '/hantera');
  }

  return <main>
    <h1>Godkänn din kampanj</h1>
    {campaign ? <>
      <article>
        <h2>{campaign.title}</h2>
        <dl>
          <dt>Bakom kampanjen</dt><dd>{campaign.organizerName}</dd>
          <dt>Mottagare</dt><dd>{campaign.recipient}</dd>
          {campaign.locationAddress && <><dt>Plats</dt><dd>{campaign.locationAddress}</dd></>}
          <dt>Kategorier</dt><dd>{campaign.categories.map(({ category }) => category.name).join(', ')}</dd>
          <dt>Synlighet</dt><dd>{campaign.visibility === 'public' ? 'Publik' : 'Endast med länk'}</dd>
        </dl>
        <h3>Kampanjtext</h3>
        <p className="campaign-body">{campaign.body}</p>
      </article>
      <form action={approve}><button type="submit">Godkänn och publicera</button></form>
    </> : <p>Länken är ogiltig, har gått ut eller har redan använts. <a href="/kampanj/skapa">Skapa en ny kampanj</a>.</p>}
  </main>;
}
