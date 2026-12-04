import { db } from '../../../../lib/db';
import { swishAppLink } from '../../../../lib/swish';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const campaign = await db().campaign.findUnique({
    where: { slug: (await params).slug },
    select: { status: true, swishPhoneNumber: true, swishMessage: true },
  });
  if ((campaign?.status === 'draft' || campaign?.status === 'archived') || !campaign?.swishPhoneNumber || !campaign.swishMessage) {
    return new Response(null, { status: 404 });
  }
  return new Response(null, {
    status: 302,
    headers: { Location: swishAppLink(campaign.swishPhoneNumber, campaign.swishMessage), 'Cache-Control': 'no-store' },
  });
}
