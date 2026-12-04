import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  editCampaign, editableFields, removeEditor, requestManagement, requestOwnerAction, revokeSession, saveAdminSwish,
  sessionAccess, sessionCookie, validEmail, type EditFields,
} from '../../../../lib/campaign-access';
import { db } from '../../../../lib/db';
import { normalizeSwishNumber } from '../../../../lib/swish';

export const dynamic = 'force-dynamic';

const labels: Record<string, string> = {
  title: 'Rubrik', organizerName: 'Bakom kampanjen', recipient: 'Mottagare', body: 'Kampanjtext',
  locationAddress: 'Platsens adress', facebookGroupUrl: 'Facebook-grupp', facebookPageUrl: 'Facebook-sida',
  instagramUrl: 'Instagram', telegramGroupUrl: 'Telegram-grupp', whatsappGroupUrl: 'WhatsApp-grupp',
  signalGroupUrl: 'Signal-grupp', websiteUrl: 'Hemsida', categories: 'Kategorier', status: 'Status',
  visibility: 'Synlighet', invitation: 'Inbjudan skickad', invitationAccepted: 'Inbjudan accepterad',
  accessRemoved: 'Åtkomst borttagen', swishPhoneNumber: 'Swish-nummer', ownerEmail: 'Ägarens e-postadress',
};

const formValue = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const readSession = async (slug: string) => (await cookies()).get(sessionCookie(slug))?.value ?? '';

export default async function ManagePage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ status?: string; historik?: string }>;
}) {
  const { slug } = await params;
  const { status, historik } = await searchParams;
  const requestedPage = Number(historik ?? '1');
  const historyPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const path = '/kampanj/' + encodeURIComponent(slug) + '/hantera';
  const access = await sessionAccess(slug, await readSession(slug));

  async function request(form: FormData) {
    'use server';
    const email = formValue(form, 'email').toLowerCase();
    if (validEmail(email)) await requestManagement(slug, email).catch(() => undefined);
    redirect(path + '?status=requested');
  }

  async function save(form: FormData) {
    'use server';
    const data = Object.fromEntries(editableFields.map(field => [field, formValue(form, field) || null])) as EditFields;
    const categoryIds = [...new Set(form.getAll('categories').map(Number))];
    const validLink = (value: string | null) => {
      if (!value) return true;
      try { return value.length <= 2048 && new URL(value).protocol === 'https:'; } catch { return false; }
    };
    if (!data.title || data.title.length > 191 || !data.organizerName || data.organizerName.length > 191 ||
      !data.recipient || data.recipient.length > 191 || !data.body || data.body.length > 10000 ||
      (data.locationAddress?.length ?? 0) > 512 || !editableFields.filter(field => field.endsWith('Url')).every(field => validLink(data[field])) ||
      !categoryIds.length || !categoryIds.every(id => Number.isSafeInteger(id) && id > 0)) redirect(path + '?status=invalid');
    const saved = await editCampaign(slug, await readSession(slug), data, categoryIds, {
      status: form.get('status') === 'closed' ? 'closed' : 'published',
      visibility: form.get('visibility') === 'public' ? 'public' : 'hidden',
    });
    redirect(path + (saved ? '?status=saved' : '?status=invalid'));
  }

  async function changeAccess(form: FormData) {
    'use server';
    const purpose = formValue(form, 'purpose');
    const value = formValue(form, 'value');
    const session = await readSession(slug);
    if (purpose === 'remove' && validEmail(value)) {
      await removeEditor(slug, session, value.toLowerCase());
      redirect(path + '?status=saved');
    }
    if (purpose === 'admin-swish') {
      const number = value ? normalizeSwishNumber(value) : null;
      if (value && !number) redirect(path + '?status=invalid');
      let saved;
      try {
        saved = await saveAdminSwish(slug, session, number);
      } catch {
        redirect(path + '?status=swish-failed');
      }
      redirect(path + (saved ? '?status=saved' : '?status=invalid'));
    }
    if (purpose !== 'swish' && purpose !== 'invite' && purpose !== 'owner-change') redirect(path);
    const normalized = purpose === 'swish' ? value ? normalizeSwishNumber(value) : '-' : value.toLowerCase();
    if (!normalized || (purpose !== 'swish' && !validEmail(normalized))) redirect(path + '?status=invalid');
    try {
      await requestOwnerAction(slug, session, purpose, normalized);
    } catch {
      redirect(path + '?status=failed');
    }
    redirect(path + '?status=requested-owner');
  }

  async function logout() {
    'use server';
    await revokeSession(slug, await readSession(slug));
    (await cookies()).delete(sessionCookie(slug));
    redirect(path);
  }

  if (!access) return <main>
    <h1>Hantera kampanj</h1>
    {status === 'requested' && <p role="status">Om adressen har åtkomst får du en länk via e-post.</p>}
    <form action={request}>
      <label>E-postadress<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <button type="submit">Skicka hanteringslänk</button>
    </form>
  </main>;

  const [campaign, categories, history] = await Promise.all([
    db().campaign.findUniqueOrThrow({
      where: { id: access.campaign.id },
      select: {
        ...Object.fromEntries(editableFields.map(field => [field, true])) as Record<typeof editableFields[number], true>,
        status: true, visibility: true, swishPhoneNumber: true,
        categories: { select: { categoryId: true } }, editors: { orderBy: { email: 'asc' } },
      },
    }),
    db().category.findMany({ orderBy: { name: 'asc' } }),
    db().campaignChange.findMany({ where: { campaignId: access.campaign.id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (historyPage - 1) * 50, take: 51 }),
  ]);
  const owner = access.role === 'owner';

  return <main>
    <h1>Hantera {campaign.title}</h1>
    <p><Link href={'/kampanj/' + slug}>Öppna kampanjen</Link></p>
    <form action={logout}><button>Avsluta session</button></form>
    {status && <p role="status">{status === 'saved' ? 'Ändringarna är sparade.'
      : status === 'requested-owner' ? 'En länk skickas om åtgärden är tillgänglig.'
      : status === 'swish-failed' ? 'Swish kunde inte uppdateras. Försök igen.'
      : status === 'failed' ? 'Mejlet kunde inte skickas. Försök igen.' : 'Kontrollera uppgifterna och försök igen.'}</p>}
    {access.role !== 'admin' && <section>
      <h2>Redigera kampanj</h2>
      <form action={save}>
        {editableFields.map(field => <label key={field}>{labels[field]}
          {field === 'body' ? <textarea name={field} defaultValue={campaign[field] ?? ''} maxLength={10000} required />
            : <input name={field} defaultValue={campaign[field] ?? ''} type={field.endsWith('Url') ? 'url' : 'text'}
              required={['title', 'organizerName', 'recipient'].includes(field)} />}
        </label>)}
        <fieldset><legend>Kategorier</legend>{categories.map(category => <label key={category.id}>
          <input type="checkbox" name="categories" value={category.id}
            defaultChecked={campaign.categories.some(link => link.categoryId === category.id)} /> {category.name}
        </label>)}</fieldset>
        {owner && <>
          <label>Status<select name="status" defaultValue={campaign.status}><option value="published">Öppen</option><option value="closed">Stängd</option></select></label>
          <label>Synlighet<select name="visibility" defaultValue={campaign.visibility}><option value="public">Publik</option><option value="hidden">Olistad</option></select></label>
        </>}
        <button>Spara ändringar</button>
      </form>
    </section>}
    <section>
      <h2>Avancerade inställningar</h2>
      {owner && <>
        <h3>Kampanjåtkomst</h3>
        <p>Ägare: {access.email}</p>
        <form action={changeAccess}>
          <label>Redaktörens e-postadress<input name="value" type="email" required maxLength={254} /></label>
          <button name="purpose" value="invite">Skicka inbjudan</button>
        </form>
        <ul>{campaign.editors.map(editor => <li key={editor.email}>
          {editor.email} {editor.acceptedAt ? '· Aktiv' : '· Väntar på godkännande'}
          <form action={changeAccess}><input name="value" type="hidden" value={editor.email} /><button name="purpose" value="remove">Ta bort åtkomst</button></form>
        </li>)}</ul>
      </>}
      {(owner || access.isAdmin) && <>
        <form action={changeAccess}>
          <label>Ny ägaradress<input name="value" type="email" required maxLength={254} /></label>
          <button name="purpose" value="owner-change">Bekräfta mejlbyte</button>
        </form>
        <h3>Swish</h3>
        <form action={changeAccess}>
          <label>Swish-nummer<input name="value" type="tel" defaultValue={campaign.swishPhoneNumber ?? ''} /></label>
          <small>Numret sparas i QR-koden. Töm fältet för att ta bort Swish.</small>
          <button name="purpose" value={access.isAdmin ? 'admin-swish' : 'swish'}>{access.isAdmin ? 'Spara Swish' : 'Bekräfta Swish-ändring via e-post'}</button>
        </form>
        {campaign.swishPhoneNumber && <img width={150} height={150} alt="Aktuell Swish-QR" src={'/kampanj/' + slug + '/swish-qr'} />}
      </>}
      <h3>Ändringshistorik</h3>
      {history.length ? <ul>{history.slice(0, 50).map(change => <li key={change.id}><details>
        <summary>{labels[change.field] ?? change.field} · {change.actorEmail} · {
          new Intl.DateTimeFormat('sv-SE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Stockholm' }).format(change.createdAt)
        }</summary>
        <p>Före: {change.before || '—'}</p><p>Efter: {change.after || '—'}</p>
      </details></li>)}</ul> : <p>Inga ändringar registrerade.</p>}
      {historyPage > 1 && <p><Link href={path + '?historik=' + (historyPage - 1)}>Nyare ändringar</Link></p>}
      {history.length > 50 && <p><Link href={path + '?historik=' + (historyPage + 1)}>Äldre ändringar</Link></p>}
    </section>
  </main>;
}
