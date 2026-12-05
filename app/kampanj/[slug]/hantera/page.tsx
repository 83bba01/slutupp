import { readCampaignProfileImage } from '../../../../lib/campaign-image';
import { RichTextEditor } from '../../../../components/rich-text-editor';
import { richTextEditorHtml, validateRichText } from '../../../../lib/rich-text';
import { saveCampaignUpdate } from '../../../../lib/campaign-updates';
import { pdfRetentionMs } from '../../../../lib/signature-pdf-files';
import { campaignLinkFields, readCampaignLinks } from '../../../../lib/campaign-fields';
import { CampaignAddress } from '../../../../components/campaign-map';
import { checkMapAddress } from '../../../../lib/google-maps';
import QRCode from 'qrcode';
import { CampaignSharing, SwishNumber } from '../../../../components/campaign-sharing';
import { adminAccess, adminLogout, archiveCampaign, requestSignatures, setCampaignImage } from '../../../../lib/campaign-tools';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  isCampaignAdmin, editCampaign, editableFields, adminCookie, saveCampaignLinks, removeEditor, requestManagement, requestOwnerAction, revokeSession, saveAdminSwish,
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
  profileImage: 'Profilbild', image: 'Kampanjbild', accessRemoved: 'Åtkomst borttagen', swishPhoneNumber: 'Swish-nummer', ownerEmail: 'Ägarens e-postadress',
};

const formValue = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const readSession = async (slug: string) => {
  const jar = await cookies();
  const current = jar.get(adminCookie)?.value ?? jar.get(sessionCookie(slug))?.value;
  if (current) return current;
  const admin = await adminAccess();
  return admin ? jar.get(admin.name)?.value ?? '' : '';
};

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

  async function checkAddress(address: string) {
    'use server';
    if (typeof address !== 'string' || address.length > 512 || !address.trim() ||
        !await sessionAccess(slug, await readSession(slug))) return 'unavailable';
    return checkMapAddress(address.trim());
  }

  async function save(form: FormData) {
    'use server';
    const data = Object.fromEntries(editableFields.map(field => [field, formValue(form, field) || null])) as EditFields;
    const body = validateRichText(formValue(form, 'body'), 10000);
    const categoryIds = [...new Set(form.getAll('categories').map(Number))];
    if (!data.title || data.title.length > 191 || !data.organizerName || data.organizerName.length > 191 ||
      !data.recipient || data.recipient.length > 191 || !body ||
      (data.locationAddress?.length ?? 0) > 512 ||
      !categoryIds.length || !categoryIds.every(id => Number.isSafeInteger(id) && id > 0)) redirect(path + '?status=invalid');
    const campaignStatus = form.get('status');
    const session = await readSession(slug);
    if (!await sessionAccess(slug, session)) redirect(path + '?status=invalid');
    const profileImage = await readCampaignProfileImage(form).catch(() => redirect(path + '?status=image-invalid'));
    const saved = await editCampaign(slug, session, { ...data, body, bodyIsHtml: true }, categoryIds, {
      status: campaignStatus === 'closed' || campaignStatus === 'draft' ? campaignStatus : 'published',
      visibility: form.get('visibility') === 'public' ? 'public' : 'hidden',
    }, profileImage);
    redirect(path + (saved ? '?status=saved' : '?status=invalid'));
  }

  async function saveLinks(form: FormData) {
    'use server';
    const links = readCampaignLinks(form);
    if (!links) redirect(path + '?status=links-invalid#kampanjlankar');
    const saved = await saveCampaignLinks(slug, await readSession(slug), links);
    redirect(path + (saved ? '?status=links-saved' : '?status=links-invalid') + '#kampanjlankar');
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

  async function archive(form: FormData) {
    'use server';
    if (formValue(form, 'confirmation') !== 'RADERA') redirect(path + '?status=archive-confirm');
    if (!await archiveCampaign(slug, await readSession(slug))) redirect(path + '?status=invalid');
    (await cookies()).delete(sessionCookie(slug));
    redirect('/kampanjer?status=archived');
  }

  async function saveImage(form: FormData) {
    'use server';
    const uploaded = form.get('image');
    const remove = form.get('intent') === 'remove';
    if (!remove && (!(uploaded instanceof File) || !uploaded.size)) redirect(path + '?status=image-invalid');
    const saved = await setCampaignImage(slug, await readSession(slug), remove ? null : uploaded as File).catch(() => false);
    redirect(path + (saved ? '?status=saved' : '?status=image-invalid'));
  }

  async function requestExport(form: FormData) {
    'use server';
    const message = formValue(form, 'message');
    if (!message || message.length > 2000) redirect(path + '?status=invalid');
    const result = await requestSignatures(slug, await readSession(slug), message);
    redirect(path + '?status=' + (result === 'denied' ? 'invalid' : 'signatures-' + result));
  }

  async function saveUpdate(form: FormData) {
    'use server';
    const result = await saveCampaignUpdate(slug, await readSession(slug), {
      id: formValue(form, 'id') || undefined,
      title: formValue(form, 'title'),
      body: formValue(form, 'body'),
      mail: form.get('mail') === 'yes',
      bodyIsHtml: true,
    });
    redirect(path + '?status=update-' + result + '#uppdateringar');
  }

  async function logout() {
    'use server';
    const jar = await cookies();
    const scoped = jar.get(sessionCookie(slug))?.value;
    if (jar.has(adminCookie) || !scoped) await adminLogout();
    if (scoped) await revokeSession(slug, scoped);
    jar.delete(sessionCookie(slug));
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

  const [campaign, categories, history, releasedRequests, updates] = await Promise.all([
    db().campaign.findUniqueOrThrow({
      where: { id: access.campaign.id },
      select: {
        ...Object.fromEntries([...editableFields, ...campaignLinkFields].map(field => [field, true])) as Record<typeof editableFields[number] | typeof campaignLinkFields[number], true>,
        profileImage: { select: { campaignId: true } }, bodyIsHtml: true, status: true, visibility: true, swishPhoneNumber: true, shortCode: true, image: { select: { campaignId: true } },
        categories: { select: { categoryId: true } }, editors: { orderBy: { email: 'asc' } },
      },
    }),
    db().category.findMany({ orderBy: { name: 'asc' } }),
    db().campaignChange.findMany({ where: { campaignId: access.campaign.id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (historyPage - 1) * 50, take: 51 }),
    db().signatureRequest.findMany({
      where: { campaignId: access.campaign.id, releasedAt: { not: null }, pdfReadyAt: { gt: new Date(Date.now() - pdfRetentionMs) } },
      orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, requestedAt: true },
    }),
    db().campaignUpdate.findMany({
      where: { campaignId: access.campaign.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 30,
    }),
  ]);
  const owner = access.role === 'owner';
  const canManageAccess = owner || access.isAdmin;
  const shareUrl = new URL('/s/' + campaign.shortCode, process.env.APP_URL ?? 'https://tstv2.slutupp.se').toString();
  const shareQr = await QRCode.toDataURL(shareUrl, { width: 320, margin: 3 });

  return <main>
    <h1>Hantera {campaign.title}</h1>
    <nav className="campaign-page-navigation" aria-label="Inställningar">
      <Link href="#kampanjinnehall">Innehåll</Link>
      <Link href="#kampanjbild">Bild</Link>
      <Link href="#kampanjlankar">Länkar</Link>
      <Link href="#uppdateringar">Uppdateringar</Link>
      <Link href="#begar-utskrift">Utskrifter</Link>
      <Link href="#avancerat">Avancerat</Link>
    </nav>
    <p><Link href={'/kampanj/' + slug}>Öppna kampanjen</Link></p>
    <form action={logout}><button>Logga ut</button></form>
    {status && !status.startsWith('update-') && status !== 'links-saved' && status !== 'links-invalid' && <p role="status">{status === 'saved' ? 'Ändringarna är sparade.'
      : status === 'archive-confirm' ? 'Skriv RADERA för att bekräfta.'
      : status === 'image-invalid' ? 'Välj en giltig JPEG-, PNG- eller WebP-bild på högst 4 MB.'
      : status === 'signatures-limited' ? 'En begäran har nyligen skickats. En ny utskriftsbegäran kan göras tidigast 24 timmar efter den senaste för kampanjen.'
      : status === 'signatures-sent' ? 'Din begäran har registrerats och admin har aviserats.'
      : status === 'signatures-pending' ? 'Din begäran har registrerats. Mejlet till admin kunde inte skickas.'
      : status === 'requested-owner' ? 'En länk skickas om åtgärden är tillgänglig.'
      : status === 'swish-failed' ? 'Swish kunde inte uppdateras. Försök igen.'
      : status === 'invites-failed' ? 'Kampanjen publicerades. Några redaktörsinbjudningar kunde inte skickas. Skicka dem igen under Kampanjåtkomst.'
      : status === 'failed' ? 'Mejlet kunde inte skickas. Försök igen.' : 'Kontrollera uppgifterna och försök igen.'}</p>}
    <section id="kampanjinnehall">
      <h2>Kampanjinnehåll</h2>
      <form action={save}>
        <label>Rubrik<input name="title" defaultValue={campaign.title} required maxLength={191} /></label>
        <RichTextEditor label="Kampanjtext" initialHtml={richTextEditorHtml(campaign.body, campaign.bodyIsHtml)} />
        <label>{labels.organizerName}<input name="organizerName" defaultValue={campaign.organizerName} required maxLength={191} /></label>
        {campaign.profileImage && <img className="campaign-avatar" src={'/kampanj/' + encodeURIComponent(slug) + '/profilbild'} width={48} height={48} alt="" />}
        <label>Profilbild (frivilligt)<input name="profileImage" type="file" accept="image/jpeg,image/png,image/webp" /></label>
        {campaign.profileImage && <label><input name="removeProfileImage" type="checkbox" value="yes" /> Ta bort profilbild</label>}
        <label>{labels.recipient}<input name="recipient" defaultValue={campaign.recipient} required maxLength={191} /></label>
        <CampaignAddress value={campaign.locationAddress ?? ''}
          check={process.env.GOOGLE_MAPS_API ? checkAddress : undefined} />
        <fieldset className="campaign-category-options"><legend>Kategorier</legend>{categories.map(category => <label key={category.id}>
          <input type="checkbox" name="categories" value={category.id}
            defaultChecked={campaign.categories.some(link => link.categoryId === category.id)} /> {category.name}
        </label>)}</fieldset>
        {canManageAccess && <fieldset><legend>Publicering</legend>
          <label>Status<select name="status" defaultValue={campaign.status}><option value="draft">Utkast</option><option value="published">Publicerad</option><option value="closed">Stängd</option></select></label>
          <small>Ett utkast visas bara för dem som kan hantera kampanjen.</small>
          <label>Synlighet<select name="visibility" defaultValue={campaign.visibility}><option value="public">Publik</option><option value="hidden">Endast med länk</option></select></label>
        </fieldset>}
        <button>Spara ändringar</button>
      </form>
    </section>
    <section id="kampanjbild">
      <h2>Kampanjbild</h2>
      {campaign.image && <img className="campaign-cover" alt="Kampanjbild" src={'/kampanj/' + slug + '/bild'} />}
      <form action={saveImage}>
        <label>Välj bild<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
        <button>Spara bild</button>
        {campaign.image && <button name="intent" value="remove">Ta bort bild</button>}
      </form>
    </section>
    <details id="kampanjlankar" open={status === 'links-saved' || status === 'links-invalid'}>
      <summary>Kampanjens länkar</summary>
      {status === 'links-saved' && <p role="status">Länkarna har sparats.</p>}
      {status === 'links-invalid' && <p role="alert">Kontrollera att länkarna börjar med https:// och försök igen.</p>}
      <form action={saveLinks}>
        {campaignLinkFields.map(field => <label key={field}>{labels[field]}
          <input name={field} type="url" maxLength={2048} defaultValue={campaign[field] ?? ''} placeholder="https://" />
        </label>)}
        <button>Spara länkar</button>
      </form>
    </details>
    <section id="uppdateringar">
      <h2>Kampanjuppdateringar</h2>
      {status?.startsWith('update-') && <p role="status">{status === 'update-queued' ? 'Uppdateringen är publicerad och mejlutskicket är köat.'
        : status === 'update-saved' ? 'Uppdateringen har sparats.'
        : status === 'update-limited' ? 'Kampanjen kan publicera en ny uppdatering var 24:e timme.'
        : 'Uppdateringen kunde inte sparas. Kontrollera fälten och kampanjens status.'}</p>}
      <form action={saveUpdate}>
        <label>Rubrik<input name="title" required maxLength={191} /></label>
        <RichTextEditor label="Uppdatering" key={updates[0]?.id ?? 'new'} />
        <label><input type="checkbox" name="mail" value="yes" /> Mejla dem som har valt att få kampanjuppdateringar</label>
        <button>Publicera uppdatering</button>
      </form>
      {updates.map(update => <details key={update.id}>
        <summary>{update.title} · {update.createdAt.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' })}</summary>
        {update.mailRequested && <p>{update.mailFinishedAt ? 'Utskicket är klart.' : 'Utskicket är köat.'}
          {' '}{update.mailSent} skickade{update.mailFailed > 0 && ` · ${update.mailFailed} kunde inte skickas`}</p>}
        <form action={saveUpdate}>
          <input type="hidden" name="id" value={update.id} />
          <label>Rubrik<input name="title" required maxLength={191} defaultValue={update.title} /></label>
          <RichTextEditor label="Uppdatering" key={update.editedAt?.toISOString() ?? update.id} initialHtml={richTextEditorHtml(update.body, update.bodyIsHtml)} />
          <button>Spara redigering</button>
        </form>
      </details>)}
    </section>
    <CampaignSharing url={shareUrl} qr={shareQr} title={campaign.title} />
    <section id="begar-utskrift">
      <h2>Utskrifter av underskrifter</h2>
      {releasedRequests.length > 0 && <ul>
        {releasedRequests.map(record => {
          const pdf = path + '/underskrifter/' + record.id;
          return <li key={record.id}>
            <p>Bekräftade underskrifter till och med {record.requestedAt.toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' })}</p>
            <div className="share-actions">
              <a href={pdf} target="_blank" rel="noopener noreferrer">Skriv ut</a>
              <a href={pdf + '?download=1'}>Ladda ner PDF</a>
            </div>
          </li>;
        })}
      </ul>}
      <p>Begär en PDF med kampanjens bekräftade underskrifter inför överlämningen. SlutUpp kontaktar dig via mejl.</p>
      <form action={requestExport}>
        <label>Skriv kort om när, hur och till vem överlämningen ska ske.
          <textarea name="message" rows={4} maxLength={2000} required />
        </label>
        <button>Begär utskrift</button>
      </form>
    </section>
    <section id="avancerat">
      <h2>Avancerade inställningar</h2>
      {canManageAccess && <>
        <h3>Kampanjåtkomst</h3>
        <p>Ägare: {access.campaign.owner.email}</p>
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
          <SwishNumber key={campaign.swishPhoneNumber ?? ''} value={campaign.swishPhoneNumber ?? ''} />
          <small>Numret sparas i QR-koden. Töm fältet för att ta bort Swish.</small>
          <button name="purpose" value={access.isAdmin ? 'admin-swish' : 'swish'}>{access.isAdmin ? 'Spara Swish' : 'Bekräfta Swish-ändring via e-post'}</button>
        </form>
        {campaign.swishPhoneNumber && <img width={150} height={150} alt="Aktuell Swish-QR" src={'/kampanj/' + slug + '/swish-qr'} />}
      </>}
      <h3>Ändringshistorik</h3>
      {history.length ? <ul>{history.slice(0, 50).map(change => {
        const label = labels[change.field] ?? change.field;
        const actor = change.actorIsAdmin || isCampaignAdmin(change.actorEmail) ? 'Administratören' : change.actorEmail;
        const meta = actor + ' · ' + new Intl.DateTimeFormat('sv-SE', {
          dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Stockholm',
        }).format(change.createdAt);
        return <li key={change.id}>{change.before ? <details>
          <summary>{label} · {meta}</summary>
          <p>Före: {change.before}</p><p>{change.after ? 'Efter: ' + change.after : 'Värdet togs bort.'}</p>
        </details> : <p>{label}: {change.after || 'Värdet togs bort.'} · {meta}</p>}</li>;
      })}</ul> : <p>Inga ändringar registrerade.</p>}
      {historyPage > 1 && <p><Link href={path + '?historik=' + (historyPage - 1)}>Nyare ändringar</Link></p>}
      {history.length > 50 && <p><Link href={path + '?historik=' + (historyPage + 1)}>Äldre ändringar</Link></p>}
    </section>
    {(owner || access.isAdmin) && <section>
      <h2>Radera kampanj</h2>
      <p>Kampanjen tas bort från sidan och flyttas till administratörens arkiv.</p>
      <form action={archive}>
        <label>Skriv RADERA för att bekräfta<input name="confirmation" pattern="RADERA" required autoComplete="off" /></label>
        <button>Radera kampanj</button>
      </form>
    </section>}
  </main>;
}
