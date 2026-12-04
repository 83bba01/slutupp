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
    {query.result && <p role="status">{query.result === 'released' ? 'PDF released and email sent.'
      : query.result === 'mail-failed' ? 'PDF released. The email could not be sent. Use Retry notification to send it again.'
      : query.result === 'already-released' ? 'The PDF is already released or the notification is being sent.'
      : 'The PDF could not be released.'}</p>}
    {!requests.length && <p>No signature requests yet.</p>}
    {requests.slice(0, 25).map(request => {
      const pdf = '/admin/signature-requests/' + request.id + '/pdf';
      return <article key={request.id} id={'request-' + request.id}>
        <h2>{request.campaign.title}</h2>
        <p>Requested by: {request.email} · Owner: {request.campaign.owner.email}</p>
        <p>Requested: {request.requestedAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</p>
        <p>Confirmed signatures: {request.campaign.confirmedSignatureCount.toLocaleString('en-GB')} · {request.notifiedAt ? 'Notification sent' : 'Notification pending'}</p>
        <p className="campaign-body">{request.message}</p>
        <p>{!request.releasedAt ? 'PDF awaiting release' : request.releaseNotifiedAt
          ? 'PDF released and campaign team notified' : 'PDF released · Team notification pending'}</p>
        {request.campaign.status !== 'archived' && !request.releaseNotifiedAt && <form action={release}>
          <input type="hidden" name="id" value={request.id} />
          <button>{request.releasedAt ? 'Retry notification' : 'Release PDF and notify campaign team'}</button>
        </form>}
        <div className="share-actions">
          <a href={pdf + '?download=1'}>Save PDF</a>
          <a href={pdf} target="_blank" rel="noopener noreferrer">Print</a>
        </div>
      </article>;
    })}
    {page > 1 && <p><Link href={'/admin/signature-requests?page=' + (page - 1)}>Previous page</Link></p>}
    {requests.length > 25 && <p><Link href={'/admin/signature-requests?page=' + (page + 1)}>Next page</Link></p>}
  </main>;
}
