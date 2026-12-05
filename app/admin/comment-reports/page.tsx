import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/campaign-tools';
import { moderateComment } from '../../../lib/comment-reports';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function CommentReports({ searchParams }: {
  searchParams: Promise<{ status?: string; page?: string; result?: string }>;
}) {
  if (!await adminAccess()) redirect('/admin/login');
  const params = await searchParams;
  const status = params.status === 'reviewed' ? 'reviewed' : 'pending';
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const reports = await db().commentReport.findMany({
    where: { status: status === 'pending' ? 'pending' : { not: 'pending' } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * 25, take: 26,
    select: { id: true, reason: true, reporterName: true, reporterEmail: true, status: true, createdAt: true, reviewedAt: true,
      signature: { select: { firstName: true, comment: true, commentVisible: true, campaign: { select: { title: true } } } } },
  });
  const campaignReports = await db().campaignReport.findMany({
    where: { reviewedAt: status === 'pending' ? null : { not: null } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * 25, take: 26,
    include: { campaign: { select: { title: true, slug: true } } },
  });
  const path = '/admin/comment-reports?status=' + status + '&page=' + page;

  async function review(form: FormData) {
    'use server';
    if (!await adminAccess()) redirect('/admin/login');
    const id = String(form.get('id') ?? '');
    const action = form.get('action');
    if (!id || id.length > 30 || (action !== 'dismiss' && action !== 'hide' && action !== 'restore')) redirect(path + '&result=invalid');
    const saved = await moderateComment(id, action);
    redirect(path + (saved ? '&result=saved' : '&result=invalid'));
  }

  async function reviewCampaign(form: FormData) {
    'use server';
    if (!await adminAccess()) redirect('/admin/login');
    const id = String(form.get('id') ?? '');
    if (!/^[a-z0-9]{1,30}$/.test(id)) redirect(path + '&result=invalid');
    const saved = await db().campaignReport.updateMany({ where: { id, reviewedAt: null }, data: { reviewedAt: new Date() } });
    redirect(path + (saved.count ? '&result=saved' : '&result=invalid'));
  }

  return <main>
    <h1>Reports</h1>
    <nav aria-label="Report status" className="share-actions">
      <Link href="/admin/comment-reports?status=pending" aria-current={status === 'pending' ? 'page' : undefined}>Pending</Link>
      <Link href="/admin/comment-reports?status=reviewed" aria-current={status === 'reviewed' ? 'page' : undefined}>Reviewed</Link>
    </nav>
    {params.result && <p role="status">{params.result === 'saved' ? 'Decision saved.' : 'The report could not be updated.'}</p>}
    <section>
      <h2>Campaign reports</h2>
      {!campaignReports.length && <p>No {status} campaign reports.</p>}
      {campaignReports.slice(0, 25).map(report => <article key={report.id}>
        <h3><Link href={'/kampanj/' + report.campaign.slug}>{report.campaign.title}</Link></h3>
        <p>{report.createdAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</p>
        {report.reporterEmail && <p>Reported by {report.reporterName} ({report.reporterEmail})</p>}
        <p className="campaign-body">{report.reason}</p>
        {!report.reviewedAt && <form action={reviewCampaign}>
          <input type="hidden" name="id" value={report.id} />
          <button>Mark as reviewed</button>
        </form>}
      </article>)}
    </section>
    <h2>Comment reports</h2>
    {!reports.length && <p>No {status} comment reports.</p>}
    {reports.slice(0, 25).map(report => <article key={report.id}>
      <h2>{report.signature.campaign.title}</h2>
      <p>{report.status} · {report.createdAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</p>
      <h3>Comment by {report.signature.firstName}</h3>
      <p className="campaign-body">{report.signature.comment}</p>
      {report.reporterEmail && <p>Reported by {report.reporterName} ({report.reporterEmail})</p>}
      <h3>Report reason</h3>
      <p className="campaign-body">{report.reason}</p>
      {report.reviewedAt && <p>Reviewed {report.reviewedAt.toLocaleString('en-GB', { timeZone: 'Europe/Stockholm' })}</p>}
      <form action={review}>
        <input type="hidden" name="id" value={report.id} />
        {report.status === 'pending' && <>
          <button name="action" value="dismiss">Dismiss report</button>
          <button name="action" value="hide">Hide comment</button>
        </>}
        {report.status === 'hidden' && !report.signature.commentVisible && <button name="action" value="restore">Restore comment</button>}
      </form>
    </article>)}
    {page > 1 && <p><Link href={'/admin/comment-reports?status=' + status + '&page=' + (page - 1)}>Previous page</Link></p>}
    {(reports.length > 25 || campaignReports.length > 25) && <p><Link href={'/admin/comment-reports?status=' + status + '&page=' + (page + 1)}>Next page</Link></p>}
  </main>;
}
