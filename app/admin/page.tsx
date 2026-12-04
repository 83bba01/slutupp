import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../lib/campaign-tools';
import { db } from '../../lib/db';

export const dynamic = 'force-dynamic';

export default async function AdminHome() {
  if (!await adminAccess()) redirect('/admin/login');
  const requests = await db().signatureRequest.findMany({
    orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
    take: 5,
    select: { id: true, email: true, requestedAt: true, campaign: { select: { title: true } } },
  });

  return <main>
    <h1>Administration</h1>
    <section>
      <h2>Recent signature requests</h2>
      {requests.length ? <ul>
        {requests.map(request => <li key={request.id}>
          <Link href={'/admin/signature-requests#request-' + request.id}>{request.campaign.title}</Link>
          {' · '}{request.email}{' · '}{request.requestedAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}
        </li>)}
      </ul> : <p>No signature requests yet.</p>}
      <Link href="/admin/signature-requests">View all signature requests</Link>
    </section>
  </main>;
}
