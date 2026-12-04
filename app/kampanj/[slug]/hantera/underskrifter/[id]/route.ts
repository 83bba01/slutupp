import { cookies } from 'next/headers';
import { adminCookie, sessionAccess, sessionCookie } from '../../../../../../lib/campaign-access';
import { adminAccess } from '../../../../../../lib/campaign-tools';
import { db } from '../../../../../../lib/db';
import { storedSignaturePdf } from '../../../../../../lib/signature-pdf-files';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const jar = await cookies();
  const access = await adminAccess() ??
    await sessionAccess(slug, jar.get(adminCookie)?.value ?? jar.get(sessionCookie(slug))?.value ?? '');
  if (!access) return new Response('PDF-filen finns inte.', { status: 404 });

  const record = await db().signatureRequest.findFirst({
    where: { id, campaign: { slug }, releasedAt: { not: null } },
    select: { id: true, pdfReadyAt: true, campaign: { select: { slug: true } } },
  });
  if (!record) return new Response('PDF-filen finns inte.', { status: 404 });
  return storedSignaturePdf(request, record, access.email);
}
