import { canViewCampaignMedia } from '../../../../lib/campaign-media-access';
import { db } from '../../../../lib/db';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const image = await db().campaignProfileImage.findFirst({
    where: { campaign: { slug, status: { in: ['published', 'closed', 'draft'] } } },
    select: { content: true, campaign: { select: { status: true } } },
  });
  if (!image || !await canViewCampaignMedia(slug, image.campaign.status)) return new Response(null, { status: 404 });
  return new Response(Buffer.from(image.content), { headers: {
    'Content-Type': 'image/webp', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}
