import { notFound, redirect } from 'next/navigation';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function ShortLink({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[1-9A-HJ-NP-Za-km-z]{6}$/.test(code)) notFound();
  const campaign = await db().campaign.findUnique({ where: { shortCode: code }, select: { slug: true, status: true } });
  if (!campaign || (campaign.status === 'draft' || campaign.status === 'archived')) notFound();
  redirect('/kampanj/' + encodeURIComponent(campaign.slug));
}
