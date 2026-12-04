import { adminAccess } from '../../../../../lib/campaign-tools';
import { db } from '../../../../../lib/db';
import { storedSignaturePdf } from '../../../../../lib/signature-pdf-files';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await adminAccess();
  if (!admin) return new Response('Sign in as an administrator.', { status: 401 });
  const record = await db().signatureRequest.findUnique({
    where: { id: (await params).id },
    select: { id: true, pdfReadyAt: true, campaign: { select: { slug: true } } },
  });
  if (!record) return new Response('Signature request not found.', { status: 404 });
  return storedSignaturePdf(request, record, admin.email);
}
