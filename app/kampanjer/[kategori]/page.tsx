import CampaignList from '../campaign-list';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ kategori: string }> }) {
  const { kategori } = await params;
  const category = await db().category.findUnique({ where: { slug: kategori }, select: { name: true } });
  if (!category) return {};
  const canonical = new URL('/kampanjer/' + encodeURIComponent(kategori), process.env.APP_URL ?? 'https://tstv2.slutupp.se');
  return { title: category.name + ' – Kampanjer på SlutUpp', alternates: { canonical } };
}

export default async function CategoryCampaigns({ params, searchParams }: {
  params: Promise<{ kategori: string }>;
  searchParams: Promise<{ sida?: string; status?: string; q?: string }>;
}) {
  return <CampaignList category={(await params).kategori} searchParams={searchParams} />;
}
