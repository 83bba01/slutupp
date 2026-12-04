import { db } from '../../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const campaign = await db().campaign.findUnique({
    where: { slug: (await params).slug }, select: { status: true, swishQr: true },
  });
  if (!campaign?.swishQr || (campaign.status === 'draft' || campaign.status === 'archived')) return new Response(null, { status: 404 });
  return new Response(Buffer.from(campaign.swishQr), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
