import { redirect } from 'next/navigation';
import { requestManagement } from '../../../lib/campaign-access';
import { confirmCampaignPublication } from '../../../lib/campaigns';

export const dynamic = 'force-dynamic';
export const metadata = { referrer: 'no-referrer' as const };

export default async function ApproveCampaign({ searchParams }: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  async function approve() {
    'use server';
    const slug = await confirmCampaignPublication(typeof token === 'string' ? token : '', requestManagement);
    redirect(slug ? '/kampanj/' + encodeURIComponent(slug) : '/kampanj/bekrafta');
  }

  return <main>
    <h1>Godkänn din kampanj</h1>
    {token
      ? <form action={approve}><button type="submit">Godkänn och publicera</button></form>
      : <p>Länken är ogiltig eller har gått ut. <a href="/kampanj/skapa">Skapa kampanj igen</a>.</p>}
  </main>;
}
