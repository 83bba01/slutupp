import Link from 'next/link';
import { db } from '../../lib/db';

export const dynamic = 'force-dynamic';

export default async function CampaignList({ searchParams }: { searchParams: Promise<{ sida?: string; status?: string }> }) {
  const { sida, status } = await searchParams;
  const page = Number(sida ?? '1');
  const current = Number.isSafeInteger(page) && page > 0 && page <= 10000 ? page : 1;
  const campaigns = await db().campaign.findMany({
    where: { status: { in: ['published', 'closed'] }, visibility: 'public' },
    select: { slug: true, title: true, organizerName: true, status: true, confirmedSignatureCount: true },
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }], skip: (current - 1) * 24, take: 25,
  });

  return <main>
    <h1>Kampanjer</h1>
    {status === 'archived' && <p role="status">Kampanjen har arkiverats.</p>}
    <p><Link href="/kampanj/skapa">Skapa kampanj</Link></p>
    {!campaigns.length && <p>Det finns inga publika kampanjer på den här sidan.</p>}
    {campaigns.slice(0, 24).map(campaign => <article key={campaign.slug}>
      <h2><Link href={'/kampanj/' + campaign.slug}>{campaign.title}</Link></h2>
      <p>{campaign.organizerName} · {campaign.confirmedSignatureCount.toLocaleString('sv-SE')} underskrifter{campaign.status === 'closed' && ' · Stängd'}</p>
    </article>)}
    {current > 1 && <p><Link href={'/kampanjer?sida=' + (current - 1)}>Föregående sida</Link></p>}
    {campaigns.length > 24 && <p><Link href={'/kampanjer?sida=' + (current + 1)}>Nästa sida</Link></p>}
  </main>;
}
