import { db } from '../../../../lib/db';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const image = await db().campaignImage.findFirst({
    where: { campaign: { slug: (await params).slug, status: { in: ['published', 'closed'] } } },
    select: { content: true },
  });
  if (!image) return new Response(null, { status: 404 });
  return new Response(Buffer.from(image.content), { headers: {
    'Content-Type': 'image/webp', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}
