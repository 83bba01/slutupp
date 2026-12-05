import { RichTextEditor } from '../../../components/rich-text-editor';
import { validateRichText } from '../../../lib/rich-text';
import { validEmail } from '../../../lib/campaign-access';
import { CampaignAddress } from '../../../components/campaign-map';
import { campaignLinkFields, campaignLinkLabels, readCampaignLinks } from '../../../lib/campaign-fields';
import { prepareCampaignImage, readCampaignProfileImage } from '../../../lib/campaign-image';
import { normalizeSwishNumber } from '../../../lib/swish';
import { notFound, redirect } from 'next/navigation';
import { requestCampaignPublication } from '../../../lib/campaigns';
import { sendCampaignPublicationEmail } from '../../../lib/mail';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function CreateCampaign({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (process.env.SLUTUPP_STAGING !== '1') notFound();
  const categories = await db().category.findMany({ orderBy: { name: 'asc' } });
  const { status } = await searchParams;

  async function create(form: FormData) {
    'use server';
    const value = (name: string) => String(form.get(name) ?? '').trim();
    if (process.env.SLUTUPP_STAGING !== '1') notFound();
    const title = value('title');
    const organizerName = value('organizer');
    const recipient = value('recipient');
    const body = validateRichText(value('body'), 10000);
    const email = value('email').toLowerCase();
    const locationAddress = value('locationAddress');
    const links = readCampaignLinks(form);
    const swish = value('swishPhoneNumber');
    const swishPhoneNumber = swish ? normalizeSwishNumber(swish) : null;
    const upload = form.get('image');
    const editorEmails = [...new Set(value('editorEmails').toLowerCase().split(/[\s,]+/).filter(Boolean))].filter(editor => editor !== email);
    const categoryIds = [...new Set(form.getAll('categories').map(Number))];
    if (!title || title.length > 191 || !organizerName || organizerName.length > 191 ||
      !recipient || recipient.length > 191 || !body ||
      !validEmail(email) || editorEmails.length > 10 || !editorEmails.every(validEmail) ||
      locationAddress.length > 512 || !links || (swish && !swishPhoneNumber) ||
      !categoryIds.length || !categoryIds.every(id => Number.isSafeInteger(id) && id > 0)) {
      redirect('/kampanj/skapa?status=invalid');
    }
    const image = upload instanceof File && upload.size ? await prepareCampaignImage(upload).catch(() => null) : undefined;
    if (image === null) redirect('/kampanj/skapa?status=image-invalid');
    const profileImage = await readCampaignProfileImage(form).catch(() => null);
    if (profileImage === null) redirect('/kampanj/skapa?status=image-invalid');
    try {
      await requestCampaignPublication({
        title, organizerName, recipient, body, bodyIsHtml: true, categoryIds, ...links, image, profileImage, editorEmails,
        initialStatus: form.get('status') === 'closed' ? 'closed' : 'published',
        visibility: form.get('visibility') === 'hidden' ? 'hidden' : 'public',
        locationAddress: locationAddress || undefined, swishPhoneNumber: swishPhoneNumber ?? undefined,
      }, email, sendCampaignPublicationEmail);
    } catch {
      redirect('/kampanj/skapa?status=failed');
    }
    redirect('/kampanj/skapa?status=sent');
  }

  return <main>
    <h1>Skapa en namninsamling</h1>
    {status && <p role="status">{status === 'sent' ? 'Öppna bekräftelsemejlet för att godkänna och publicera kampanjen.'
      : status === 'invalid' ? 'Kontrollera alla fält och välj minst en kategori.'
      : status === 'image-invalid' ? 'Välj en giltig JPEG-, PNG- eller WebP-bild på högst 4 MB.'
      : 'Kampanjen kunde inte förberedas eller godkännandemejlet kunde inte skickas. Försök igen.'}</p>}
    <form action={create} className="campaign-edit-form">
      <section>
      <h2>Om kampanjen</h2>
      <label>Rubrik<input name="title" maxLength={191} required /></label>
      <RichTextEditor label="Kampanjtext" />
      <div className="form-columns">
        <div>
          <label>Vem står bakom kampanjen?<input name="organizer" maxLength={191} required /></label>
          <label>Profilbild (frivilligt)<input name="profileImage" type="file" accept="image/jpeg,image/png,image/webp" /></label>
        </div>
        <label>Vem riktar sig kampanjen till?<input name="recipient" maxLength={191} required /></label>
      </div>
      <CampaignAddress value="" />
      <label>Kampanjbild (frivilligt)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      <fieldset className="campaign-category-options"><legend>Kategorier</legend>
        {categories.map(category => <label key={category.id}><input type="checkbox" name="categories" value={category.id} /> {category.name}</label>)}
      </fieldset>
      </section>
      <section>
      <h2>Publicering och åtkomst</h2>
      <label>Din e-postadress<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
      <label>Synlighet<select name="visibility"><option value="public">Publik</option><option value="hidden">Endast med länk</option></select></label>
      <label>Status efter godkännande<select name="status"><option value="published">Öppen</option><option value="closed">Stängd</option></select></label>
      <details>
        <summary>Kampanjåtkomst</summary>
        <label>Redaktörernas e-postadresser (frivilligt)
          <textarea name="editorEmails" maxLength={2550} rows={3} />
        </label>
        <small>Ange upp till tio adresser, åtskilda med kommatecken eller radbrytningar. Inbjudningarna skickas när du har godkänt kampanjen.</small>
      </details>
      </section>
      <section>
      <h2>Valfria tillägg</h2>
      <label>Swish-nummer<input name="swishPhoneNumber" type="tel" maxLength={30} /></label>
      <details>
        <summary>Kampanjens länkar</summary>
        {campaignLinkFields.map(field => <label key={field}>{campaignLinkLabels[field][0]}
          <input name={field} type="url" maxLength={2048} placeholder="https://" />
        </label>)}
      </details>
      </section>
      <button type="submit">Skicka godkännandemejl</button>
    </form>
  </main>;
}
