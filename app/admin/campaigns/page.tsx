import { canManageCampaign } from '../../../lib/campaign-access';
import { campaignShortCode } from '../../../lib/campaign-search';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/campaign-tools';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function Campaigns({ searchParams }: {
  searchParams: Promise<{ q?: string; status?: string; visibility?: string; category?: string; page?: string }>;
}) {
  if (!await adminAccess()) redirect('/admin/login');
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const status = params.status === 'draft' || params.status === 'published' || params.status === 'closed' ? params.status : undefined;
  const visibility = params.visibility === 'public' || params.visibility === 'hidden' ? params.visibility : undefined;
  const categoryId = Number(params.category);
  const category = Number.isSafeInteger(categoryId) && categoryId > 0 ? categoryId : undefined;
  const shortCode = campaignShortCode(q);
  const requested = Number(params.page);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 10000 ? requested : 1;
  const [campaigns, categories] = await Promise.all([
    db().campaign.findMany({
      where: {
        status: status ?? { not: 'archived' }, visibility,
        ...(category ? { categories: { some: { categoryId: category } } } : {}),
        ...(q ? { OR: [...(shortCode ? [{ shortCode }] : []), { title: { contains: q } }, { organizerName: { contains: q } }, { slug: { contains: q } }] } : {}),
      },
      select: { slug: true, shortCode: true, title: true, organizerName: true, status: true, publishedAt: true, visibility: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 25, take: 26,
    }),
    db().category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);
  const pageLink = (next: number) => ({ pathname: '/admin/campaigns', query: { q, status, visibility, category, page: next } });

  return <main>
    <h1>Campaigns</h1>
    <form>
      <label>Search by title, organizer or short code<input name="q" defaultValue={q} maxLength={100} /></label>
      <label>Status<select name="status" defaultValue={status ?? ''}><option value="">All statuses</option>
        <option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option>
      </select></label>
      <label>Visibility<select name="visibility" defaultValue={visibility ?? ''}><option value="">All visibility settings</option>
        <option value="public">Public</option><option value="hidden">Only with link</option>
      </select></label>
      <label>Category<select name="category" defaultValue={category ?? ''}><option value="">All categories</option>
        {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button>Apply filters</button>
    </form>
    {!campaigns.length && <p>No campaigns found.</p>}
    {campaigns.slice(0, 25).map(campaign => <article key={campaign.slug}>
      <h2>{campaign.title}</h2>
      <p>{campaign.organizerName} · {campaign.shortCode} · {campaign.status} · {campaign.visibility === 'public' ? 'Public' : 'Only with link'}</p>
      {canManageCampaign(campaign) && <Link href={'/admin/campaigns/' + campaign.slug}>Edit settings</Link>}
    </article>)}
    {page > 1 && <p><Link href={pageLink(page - 1)}>Previous page</Link></p>}
    {campaigns.length > 25 && <p><Link href={pageLink(page + 1)}>Next page</Link></p>}
  </main>;
}
