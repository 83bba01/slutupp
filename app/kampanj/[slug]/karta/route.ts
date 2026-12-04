import { db } from '../../../../lib/db';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const key = process.env.GOOGLE_MAPS_API;
  if (!key) return new Response(null, { status: 404 });
  const campaign = await db().campaign.findUnique({
    where: { slug: (await params).slug }, select: { locationAddress: true, status: true },
  });
  const address = campaign?.locationAddress?.trim();
  if (!address || !campaign || (campaign.status !== 'published' && campaign.status !== 'closed')) {
    return new Response(null, { status: 404 });
  }
  const query = new URLSearchParams({
    center: address.replaceAll('|', ' '), markers: 'color:red|' + address.replaceAll('|', ' '),
    zoom: '14', size: '640x320', scale: '2', format: 'png', language: 'sv', region: 'se', key,
  });
  try {
    const response = await fetch('https://maps.googleapis.com/maps/api/staticmap?' + query, {
      cache: 'no-store', signal: AbortSignal.timeout(7000),
    });
    if (!response.ok || response.headers.get('x-staticmap-api-warning') ||
      !response.headers.get('content-type')?.startsWith('image/png')) return new Response(null, { status: 502 });
    return new Response(response.body, {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
