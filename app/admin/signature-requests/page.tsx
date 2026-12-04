import { pdfRetentionMs } from '../../../lib/signature-pdf-files';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess, releaseSignatureRequest } from '../../../lib/campaign-tools';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function SignatureRequests({ searchParams }: { searchParams: Promise<{ page?: string; result?: string }> }) {
  if (!await adminAccess()) redirect('/admin/login');
  const query = await searchParams;
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const requests = await db().signatureRequest.findMany({
    include: { campaign: { select: { title: true, slug: true, status: true, confirmedSignatureCount: true, owner: { select: { email: true } } } } },
    orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 25, take: 26,
  });
  async function release(form: FormData) {
    'use server';
    if (!await adminAccess()) redirect('/admin/login');
    const id = String(form.get('id') ?? '');
    const result = await releaseSignatureRequest(id);
    redirect('/admin/signature-requests?' + new URLSearchParams({ page: String(page), result }) + '#request-' + encodeURIComponent(id));
  }

  return <main>
    <h1>Signature requests</h1>
    {query.result && <p role="status">{query.result === 'queued' ? 'PDF queued. The campaign team will be notified when it is ready.'
      : query.result === 'unchanged' ? 'This request is already queued or released.'
      : 'The PDF could not be queued.'}</p>}
    {!requests.length && <p>No signature requests yet.</p>}
    {requests.slice(0, 25).map(request => {
      const pdf = '/admin/signature-requests/' + request.id + '/pdf';
      const available = request.pdfReadyAt && Date.now() < +request.pdfReadyAt + pdfRetentionMs;
      return <article key={request.id} id={'request-' + request.id}>
        <h2>{request.campaign.title}</h2>
        <p>Requested by: {request.email} · Owner: {request.campaign.owner.email}</p>
        <p>Requested: {request.requestedAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</p>
        <p>Confirmed signatures: {request.campaign.confirmedSignatureCount.toLocaleString('en-GB')} · {request.notifiedAt ? 'Notification sent' : 'Notification pending'}</p>
        <p className="campaign-body">{request.message}</p>
        {request.releasedAt && <p>Released: {request.releasedAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</p>}
        <p>{request.pdfFailedAt ? 'PDF generation failed' : request.pdfReadyAt
          ? available ? request.releaseNotifiedAt ? 'Campaign team notified' : 'Team notification pending' : 'PDF expired'
          : request.pdfQueuedAt ? 'PDF queued or generating' : 'PDF awaiting release'}</p>
        {request.campaign.status !== 'archived' && !request.pdfReadyAt && (!request.pdfQueuedAt || request.pdfFailedAt) && <form action={release}>
          <input type="hidden" name="id" value={request.id} />
          <button>{request.pdfFailedAt ? 'Retry PDF generation' : 'Release PDF and notify campaign team'}</button>
        </form>}
        {available && <div className="share-actions">
          <a href={pdf + '?download=1'}>Save PDF</a>
          <a href={pdf} target="_blank" rel="noopener noreferrer">Print</a>
        </div>}
      </article>;
    })}
    {page > 1 && <p><Link href={'/admin/signature-requests?page=' + (page - 1)}>Previous page</Link></p>}
    {requests.length > 25 && <p><Link href={'/admin/signature-requests?page=' + (page + 1)}>Next page</Link></p>}
  </main>;
}
