import { adminAccess } from '../../../../../lib/campaign-tools';
import { db } from '../../../../../lib/db';
import { signaturePdfCampaign, signatureRequestPdf } from '../../../../../lib/signature-request-pdf';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await adminAccess()) return new Response('Sign in as an administrator.', { status: 401 });
  const record = await db().signatureRequest.findUnique({
    where: { id: (await params).id },
    select: { requestedAt: true, campaign: { select: signaturePdfCampaign } },
  });
  if (!record) return new Response('Signature request not found.', { status: 404 });
  return signatureRequestPdf(request, record.requestedAt, record.campaign);
}
