import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/campaign-tools';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function SignatureRequests({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (!await adminAccess()) redirect('/admin/login');
  const requestedPage = Number((await searchParams).page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const requests = await db().signatureRequest.findMany({
    include: { campaign: { select: { title: true, slug: true, status: true, confirmedSignatureCount: true, owner: { select: { email: true } } } } },
    orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 25, take: 26,
  });
  return <main>
    <h1>Signature requests</h1>
    {!requests.length && <p>No signature requests yet.</p>}
    {requests.slice(0, 25).map(request => {
      const pdf = '/admin/signature-requests/' + request.id + '/pdf';
      return <article key={request.id} id={'request-' + request.id}>
        <h2>{request.campaign.title}</h2>
        <p>Requested by: {request.email} · Owner: {request.campaign.owner.email}</p>
        <p>Requested: {request.requestedAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</p>
        <p>Confirmed signatures: {request.campaign.confirmedSignatureCount.toLocaleString('en-GB')} · {request.notifiedAt ? 'Notification sent' : 'Notification pending'}</p>
        <p className="campaign-body">{request.message}</p>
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
