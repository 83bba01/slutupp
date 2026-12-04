import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/campaign-tools';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function ContactMessages({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (!await adminAccess()) redirect('/admin/login');
  const requested = Number((await searchParams).page);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 10000 ? requested : 1;
  const messages = await db().campaignContact.findMany({
    include: { campaign: { select: { title: true, shortCode: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 25, take: 26,
  });

  return <main>
    <h1>Contact messages</h1>
    {!messages.length && <p>No contact messages yet.</p>}
    {messages.slice(0, 25).map(message => <article key={message.id}>
      <h2>{message.campaign.title} · {message.campaign.shortCode}</h2>
      <dl>
        <dt>From</dt><dd>{message.senderName} · {message.senderEmail}</dd>
        <dt>To</dt><dd>{message.recipient}</dd>
        <dt>Received</dt><dd>{message.createdAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</dd>
        <dt>Delivery</dt><dd>{message.delivery === 'sent' ? 'Sent' : message.delivery === 'failed' ? 'Failed' : 'Pending'}</dd>
      </dl>
      <p className="campaign-body">{message.message}</p>
    </article>)}
    {page > 1 && <p><Link href={'/admin/contact-messages?page=' + (page - 1)}>Previous page</Link></p>}
    {messages.length > 25 && <p><Link href={'/admin/contact-messages?page=' + (page + 1)}>Next page</Link></p>}
  </main>;
}
