import Link from 'next/link';
import { notFound } from 'next/navigation';
import { campaignShortCode } from '../../lib/campaign-search';
import { db } from '../../lib/db';

export default async function CampaignList({ searchParams, category = '' }: {
  category?: string;
  searchParams: Promise<{ sida?: string; status?: string; q?: string; kategori?: string }>;
}) {
  const { sida, status, q: input } = await searchParams;
  const page = Number(sida ?? '1');
  const current = Number.isSafeInteger(page) && page > 0 && page <= 10000 ? page : 1;
  const q = typeof input === 'string' ? input.trim().slice(0, 100) : '';
  const shortCode = campaignShortCode(q);
  const [campaigns, goals, categories] = await Promise.all([
    db().campaign.findMany({
      where: {
        status: { in: ['published', 'closed'] }, visibility: 'public',
        ...(q ? { OR: [{ title: { contains: q } }, ...(shortCode ? [{ shortCode }] : [])] } : {}),
        ...(category ? { categories: { some: { category: { slug: category } } } } : {}),
      },
      select: {
        slug: true, title: true, organizerName: true, status: true, confirmedSignatureCount: true,
        image: { select: { campaignId: true } }, profileImage: { select: { campaignId: true } },
        categories: { select: { category: { select: { name: true, slug: true } } }, orderBy: { category: { name: 'asc' } } },
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }], skip: (current - 1) * 24, take: 25,
    }),
    db().milestoneDefinition.findMany({ where: { enabled: true }, select: { threshold: true, switchAt: true }, orderBy: { threshold: 'asc' } }),
    db().category.findMany({ select: { name: true, slug: true }, orderBy: { name: 'asc' } }),
  ]);
  const selectedCategory = categories.find(item => item.slug === category);
  if (category && !selectedCategory) notFound();
  const listUrl = (page: number, selected = category) => ({
    pathname: selected ? '/kampanjer/' + selected : '/kampanjer', query: { ...(q ? { q } : {}), ...(page > 1 ? { sida: page } : {}) },
  });

  return <main className="campaign-list-page">
    <h1>{selectedCategory?.name ?? 'Namninsamlingar'}</h1>
    {status === 'archived' && <p role="status">Kampanjen har arkiverats.</p>}
    <p><Link href="/kampanj/skapa">Skapa kampanj</Link></p>
    <form className="campaign-search" action={listUrl(1).pathname}>
      <label>Sök kampanjer<input type="search" name="q" defaultValue={q} maxLength={100} placeholder="Rubrik eller kortkod" /></label>
      <button>Sök</button>
    </form>
    <nav className="campaign-category-filter" aria-label="Filtrera efter kategori">
      <Link href={listUrl(1, '')} aria-current={!category ? 'page' : undefined}>Alla kategorier</Link>
      {categories.map(item => <Link key={item.slug} href={listUrl(1, item.slug)}
        aria-current={category === item.slug ? 'page' : undefined}>{item.name}</Link>)}
    </nav>
    {(q || category) && <p><Link href="/kampanjer">Rensa sökning och filter</Link></p>}
    <div className="campaign-results">
      {!campaigns.length && <p>{q || category ? 'Inga publika kampanjer matchar din sökning.' : 'Det finns inga publika kampanjer på den här sidan.'}</p>}
      {campaigns.slice(0, 24).map(campaign => {
        const path = '/kampanj/' + encodeURIComponent(campaign.slug);
        const count = campaign.confirmedSignatureCount;
        const goal = goals.find(item => item.switchAt === null || item.switchAt > count);
        return <article className="campaign-list-card" key={campaign.slug}>
          <h2><Link href={path} title={campaign.title}>{campaign.title}</Link></h2>
          <div className="campaign-list-card-details">
            {campaign.image && <Link className="campaign-list-thumbnail" href={path} aria-label={campaign.title}>
              <img className="campaign-list-image" src={path + '/bild'} alt="" loading="lazy" />
            </Link>}
            <div className="campaign-list-card-meta">
              <p className="campaign-byline">
                {campaign.profileImage && <img className="campaign-avatar" src={path + '/profilbild'} alt="" width={28} height={28} loading="lazy" />}
                <span>Av {campaign.organizerName}</span>
              </p>
              <p className="campaign-list-count">
                <strong>{count.toLocaleString('sv-SE')}</strong> {count === 1 ? 'underskrift' : 'underskrifter'}
                {goal && <> · Mål: <strong>{goal.threshold.toLocaleString('sv-SE')}</strong></>}
                {campaign.status === 'closed' && ' · Stängd'}
              </p>
              {goal && <progress aria-label={'Framsteg mot målet för ' + campaign.title}
                value={Math.min(count, goal.threshold)} max={goal.threshold} />}
              {campaign.categories.length > 0 && <ul className="campaign-category-links" aria-label="Kategorier">
                {campaign.categories.map(({ category }) => <li key={category.slug}><Link href={listUrl(1, category.slug)}>{category.name}</Link></li>)}
              </ul>}
            </div>
          </div>
        </article>;
      })}
    </div>
    {current > 1 && <p><Link href={listUrl(current - 1)}>Föregående sida</Link></p>}
    {campaigns.length > 24 && <p><Link href={listUrl(current + 1)}>Nästa sida</Link></p>}
  </main>;
}
