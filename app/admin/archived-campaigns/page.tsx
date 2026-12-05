import { RichTextBody } from '../../../components/rich-text-body';
import { campaignShortCode } from '../../../lib/campaign-search';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/campaign-tools';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function ArchivedCampaigns({ searchParams }: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  if (!await adminAccess()) redirect('/admin/login');
  const params = await searchParams;
  const query = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const shortCode = campaignShortCode(query);
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const campaigns = await db().campaign.findMany({
    where: {
      status: 'archived',
      ...(query ? { OR: [...(shortCode ? [{ shortCode }] : []), { title: { contains: query } }, { organizerName: { contains: query } },
        { slug: { contains: query } }, { owner: { email: { contains: query } } }] } : {}),
    },
    select: { id: true, shortCode: true, title: true, organizerName: true, body: true, bodyIsHtml: true, archivedAt: true, confirmedSignatureCount: true, owner: { select: { email: true } } },
    orderBy: [{ archivedAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 25, take: 26,
  });

  return <main>
    <h1>Archived campaigns</h1>
    <form><label>Search archived campaigns by name or short code<input name="q" defaultValue={query} maxLength={100} /></label><button>Search</button></form>
    {!campaigns.length && <p>No archived campaigns found.</p>}
    {campaigns.slice(0, 25).map(campaign => <article key={campaign.id}>
      <h2>{campaign.title}</h2>
      <p>Organizer: {campaign.organizerName} · Owner: {campaign.owner.email} · Short code: {campaign.shortCode}</p>
      <p>Archived: {campaign.archivedAt?.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })} · Signatures: {campaign.confirmedSignatureCount}</p>
      <details><summary>Campaign text</summary><RichTextBody body={campaign.body} bodyIsHtml={campaign.bodyIsHtml} /></details>
    </article>)}
    {page > 1 && <p><Link href={{ pathname: '/admin/archived-campaigns', query: { q: query, page: page - 1 } }}>Previous page</Link></p>}
    {campaigns.length > 25 && <p><Link href={{ pathname: '/admin/archived-campaigns', query: { q: query, page: page + 1 } }}>Next page</Link></p>}
  </main>;
}
