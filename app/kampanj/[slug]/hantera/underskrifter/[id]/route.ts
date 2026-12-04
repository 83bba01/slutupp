import { cookies } from 'next/headers';
import { adminCookie, sessionAccess, sessionCookie } from '../../../../../../lib/campaign-access';
import { adminAccess } from '../../../../../../lib/campaign-tools';
import { db } from '../../../../../../lib/db';
import { signaturePdfCampaign, signatureRequestPdf } from '../../../../../../lib/signature-request-pdf';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const jar = await cookies();
  const isAdmin = Boolean(await adminAccess());
  if (!isAdmin && !await sessionAccess(slug, jar.get(adminCookie)?.value ?? jar.get(sessionCookie(slug))?.value ?? '')) {
    return new Response('PDF-filen finns inte.', { status: 404 });
  }

  const record = await db().signatureRequest.findFirst({
    where: { id, campaign: { slug }, releasedAt: { not: null } },
    select: { requestedAt: true, campaign: { select: signaturePdfCampaign } },
  });
  if (!record) return new Response('PDF-filen finns inte.', { status: 404 });
  return signatureRequestPdf(request, record.requestedAt, record.campaign);
}
