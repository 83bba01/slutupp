import { readCampaignProfileImage } from '../../../../lib/campaign-image';
import { RichTextEditor } from '../../../../components/rich-text-editor';
import { richTextEditorHtml, validateRichText } from '../../../../lib/rich-text';
import { cookies } from 'next/headers';
import { campaignLinkFields, campaignLinkLabels, readCampaignLinks } from '../../../../lib/campaign-fields';
import { canManageCampaign, removeEditor, requestOwnerAction, saveAdminSwish, validEmail } from '../../../../lib/campaign-access';
import { normalizeSwishNumber } from '../../../../lib/swish';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { adminAccess, setCampaignImage, updateAdminCampaign } from '../../../../lib/campaign-tools';
import { db } from '../../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function CampaignSettings({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ status?: string }>;
}) {
  if (!await adminAccess()) redirect('/admin/login');
  const { slug } = await params;
  const { status } = await searchParams;
  const path = '/admin/campaigns/' + encodeURIComponent(slug);
  const [campaign, categories] = await Promise.all([
    db().campaign.findUnique({
      where: { slug }, select: { title: true, body: true, bodyIsHtml: true, organizerName: true, recipient: true, status: true, publishedAt: true,
        facebookPageUrl: true, facebookGroupUrl: true, whatsappGroupUrl: true, telegramGroupUrl: true,
        instagramUrl: true, signalGroupUrl: true, websiteUrl: true, locationAddress: true,
        swishPhoneNumber: true, profileImage: { select: { campaignId: true } }, image: { select: { campaignId: true } }, owner: { select: { email: true } },
        editors: { orderBy: { email: 'asc' }, select: { email: true, acceptedAt: true } },
        visibility: true, categories: { select: { categoryId: true } } },
    }),
    db().category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);
  if (!campaign || !canManageCampaign(campaign)) notFound();

  async function save(form: FormData) {
    'use server';
    if (!await adminAccess()) redirect('/admin/login');
    const read = (field: string) => String(form.get(field) ?? '').trim();
    const title = read('title');
    const organizerName = read('organizerName');
    const recipient = read('recipient');
    const body = validateRichText(read('body'), 10000);
    const links = readCampaignLinks(form);
    const locationAddress = read('locationAddress');
    const status = read('status');
    const visibility = read('visibility');
    const categories = [...new Set(form.getAll('categories').map(Number))];
    if (!title || title.length > 191 || !organizerName || organizerName.length > 191 ||
        !recipient || recipient.length > 191 || !body || !links || locationAddress.length > 512 ||
        (status !== 'published' && status !== 'closed' && status !== 'draft') || (visibility !== 'public' && visibility !== 'hidden') ||
        !categories.length || !categories.every(id => Number.isSafeInteger(id) && id > 0)) redirect(path + '?status=invalid');
    const profileImage = await readCampaignProfileImage(form).catch(() => redirect(path + '?status=invalid'));
    const saved = await updateAdminCampaign(slug, { title, organizerName, recipient, body, bodyIsHtml: true, status, visibility, locationAddress: locationAddress || null, ...links }, categories, profileImage);
    redirect(path + (saved ? '?status=saved' : '?status=invalid'));
  }

  async function saveAdditional(form: FormData) {
    'use server';
    const admin = await adminAccess();
    if (!admin) redirect('/admin/login');
    const session = (await cookies()).get(admin.name)?.value ?? '';
    const action = form.get('action');
    const value = String(form.get('value') ?? '').trim();
    let result = 'invalid';
    try {
      if (action === 'swish') {
        const number = value ? normalizeSwishNumber(value) : null;
        if ((!value || number) && await saveAdminSwish(slug, session, number)) result = 'saved';
      } else if (action === 'image' || action === 'remove-image') {
        const image = form.get('image');
        if (action === 'remove-image' || (image instanceof File && image.size)) {
          if (await setCampaignImage(slug, session, action === 'remove-image' ? null : image as File)) result = 'saved';
        }
      } else if (validEmail(value)) {
        const email = value.toLowerCase();
        if (action === 'invite' || action === 'owner-change') {
          await requestOwnerAction(slug, session, action, email);
          result = 'email-requested';
        } else if (action === 'remove-editor') {
          await removeEditor(slug, session, email);
          result = 'saved';
        }
      }
    } catch {
      result = 'invalid';
    }
    redirect(path + '?status=' + result);
  }

  return <main>
    <p><Link href="/admin/campaigns">Back to campaigns</Link></p>
    <h1>Edit campaign settings</h1>
    <p><Link href={'/kampanj/' + encodeURIComponent(slug) + '/hantera#uppdateringar'}>Kampanjuppdateringar</Link></p>
    {status && <p role="status">{status === 'saved' ? 'Campaign settings saved.' : status === 'email-requested' ? 'An email will be sent if the requested change is available.' : 'The settings could not be saved. Check the fields and try again.'}</p>}
    <form action={save}>
      <label>Title<input name="title" defaultValue={campaign.title} required maxLength={191} /></label>
      <label>Organizer<input name="organizerName" defaultValue={campaign.organizerName} required maxLength={191} /></label>
      <label>Profilbild (frivilligt)<input name="profileImage" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      {campaign.profileImage && <label><input name="removeProfileImage" type="checkbox" value="yes" /> Ta bort profilbild</label>}
      <label>Recipient<input name="recipient" defaultValue={campaign.recipient} required maxLength={191} /></label>
      <RichTextEditor label="Kampanjtext" initialHtml={richTextEditorHtml(campaign.body, campaign.bodyIsHtml)} />
      <label>Location address<input name="locationAddress" maxLength={512} defaultValue={campaign.locationAddress ?? ''} /></label>
      <label>Status<select name="status" defaultValue={campaign.status}><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></label>
      <label>Visibility<select name="visibility" defaultValue={campaign.visibility}><option value="public">Public</option><option value="hidden">Only with link</option></select></label>
      <fieldset className="campaign-category-options"><legend>Categories</legend>{categories.map(category => <label key={category.id}>
        <input type="checkbox" name="categories" value={category.id} defaultChecked={campaign.categories.some(link => link.categoryId === category.id)} /> {category.name}
      </label>)}</fieldset>
      <details><summary>Campaign links</summary>{campaignLinkFields.map(field => <label key={field}>{campaignLinkLabels[field][1]}
        <input type="url" name={field} maxLength={2048} defaultValue={campaign[field] ?? ''} placeholder="https://" />
      </label>)}</details>
      <button>Save settings</button>
    </form>
    <section>
      <h2>Campaign image</h2>
      {campaign.image && <img className="campaign-cover" alt="Campaign image" src={'/kampanj/' + encodeURIComponent(slug) + '/bild'} />}
      <form action={saveAdditional}>
        <label>Choose image<input type="file" name="image" accept="image/jpeg,image/png,image/webp" /></label>
        <button name="action" value="image">Save image</button>
        {campaign.image && <button name="action" value="remove-image">Remove image</button>}
      </form>
    </section>
    <section>
      <h2>Swish</h2>
      <form action={saveAdditional}>
        <label>Swish number<input type="tel" name="value" maxLength={30} defaultValue={campaign.swishPhoneNumber ?? ''} /></label>
        <small>Clear the field to remove Swish from the campaign.</small>
        <button name="action" value="swish">Save Swish</button>
      </form>
    </section>
    <section>
      <h2>Campaign access</h2>
      <p>Owner: {campaign.owner.email}</p>
      <form action={saveAdditional}>
        <label>New owner email<input name="value" type="email" required maxLength={254} /></label>
        <button name="action" value="owner-change">Request ownership transfer</button>
      </form>
      <form action={saveAdditional}>
        <label>Editor email<input name="value" type="email" required maxLength={254} /></label>
        <button name="action" value="invite">Invite editor</button>
      </form>
      <ul>{campaign.editors.map(editor => <li key={editor.email}>
        {editor.email} · {editor.acceptedAt ? 'Active' : 'Pending'}
        <form action={saveAdditional}>
          <input name="value" type="hidden" value={editor.email} />
          <button name="action" value="remove-editor">Remove access</button>
        </form>
      </li>)}</ul>
    </section>
  </main>;
}
