import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { adminAccess, updateAdminCampaign } from '../../../../lib/campaign-tools';
import { db } from '../../../../lib/db';

export const dynamic = 'force-dynamic';

const socialFields = {
  facebookPageUrl: 'Facebook page',
  facebookGroupUrl: 'Facebook group',
  whatsappGroupUrl: 'WhatsApp group',
  telegramGroupUrl: 'Telegram group',
} as const;
type SocialField = keyof typeof socialFields;
const socialKeys = Object.keys(socialFields) as SocialField[];


export default async function CampaignSettings({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ status?: string }>;
}) {
  if (!await adminAccess()) redirect('/admin/login');
  const { slug } = await params;
  const { status } = await searchParams;
  const path = '/admin/campaigns/' + encodeURIComponent(slug);
  const [campaign, categories] = await Promise.all([
    db().campaign.findUnique({
      where: { slug }, select: { title: true, body: true, organizerName: true, recipient: true, status: true,
        facebookPageUrl: true, facebookGroupUrl: true, whatsappGroupUrl: true, telegramGroupUrl: true,
        visibility: true, categories: { select: { categoryId: true } } },
    }),
    db().category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);
  if (!campaign || campaign.status === 'draft' || campaign.status === 'archived') notFound();

  async function save(form: FormData) {
    'use server';
    if (!await adminAccess()) redirect('/admin/login');
    const read = (field: string) => String(form.get(field) ?? '').trim();
    const title = read('title');
    const organizerName = read('organizerName');
    const recipient = read('recipient');
    const body = read('body');
    const links = Object.fromEntries(socialKeys.map(field => [field, read(field) || null])) as Record<SocialField, string | null>;
    const validLinks = Object.values(links).every(value => {
      if (!value) return true;
      try { return value.length <= 2048 && new URL(value).protocol === 'https:'; } catch { return false; }
    });
    const status = read('status');
    const visibility = read('visibility');
    const categories = [...new Set(form.getAll('categories').map(Number))];
    if (!title || title.length > 191 || !organizerName || organizerName.length > 191 ||
        !recipient || recipient.length > 191 || !body || body.length > 10000 || !validLinks ||
        (status !== 'published' && status !== 'closed') || (visibility !== 'public' && visibility !== 'hidden') ||
        !categories.length || !categories.every(id => Number.isSafeInteger(id) && id > 0)) redirect(path + '?status=invalid');
    const saved = await updateAdminCampaign(slug, { title, organizerName, recipient, body, status, visibility, ...links }, categories);
    redirect(path + (saved ? '?status=saved' : '?status=invalid'));
  }

  return <main>
    <p><Link href="/admin/campaigns">Back to campaigns</Link></p>
    <h1>Edit campaign settings</h1>
    {status && <p role="status">{status === 'saved' ? 'Campaign settings saved.' : 'The settings could not be saved. Check the fields and select at least one category.'}</p>}
    <form action={save}>
      <label>Title<input name="title" defaultValue={campaign.title} required maxLength={191} /></label>
      <label>Organizer<input name="organizerName" defaultValue={campaign.organizerName} required maxLength={191} /></label>
      <label>Recipient<input name="recipient" defaultValue={campaign.recipient} required maxLength={191} /></label>
      <label>Campaign text<textarea name="body" defaultValue={campaign.body} required maxLength={10000} rows={8} /></label>
      <label>Status<select name="status" defaultValue={campaign.status}><option value="published">Published</option><option value="closed">Closed</option></select></label>
      <label>Visibility<select name="visibility" defaultValue={campaign.visibility}><option value="public">Public</option><option value="hidden">Only with link</option></select></label>
      <fieldset><legend>Categories</legend>{categories.map(category => <label key={category.id}>
        <input type="checkbox" name="categories" value={category.id} defaultChecked={campaign.categories.some(link => link.categoryId === category.id)} /> {category.name}
      </label>)}</fieldset>
      <fieldset><legend>Campaign links</legend>{socialKeys.map(field => <label key={field}>{socialFields[field]}
        <input type="url" name={field} maxLength={2048} defaultValue={campaign[field] ?? ''} placeholder="https://" />
      </label>)}</fieldset>
      <button>Save settings</button>
    </form>
  </main>;
}
