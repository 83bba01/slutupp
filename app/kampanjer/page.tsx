import { permanentRedirect } from 'next/navigation';
import CampaignList from './campaign-list';

export const dynamic = 'force-dynamic';

export default async function Campaigns({ searchParams }: {
  searchParams: Promise<{ sida?: string; status?: string; q?: string; kategori?: string }>;
}) {
  const params = await searchParams;
  if (typeof params.kategori === 'string' && /^[a-z0-9-]{1,100}$/.test(params.kategori)) {
    const query = new URLSearchParams();
    if (typeof params.q === 'string' && params.q) query.set('q', params.q);
    if (typeof params.sida === 'string' && params.sida) query.set('sida', params.sida);
    permanentRedirect('/kampanjer/' + params.kategori + (query.size ? '?' + query : ''));
  }
  return <CampaignList searchParams={searchParams} />;
}
