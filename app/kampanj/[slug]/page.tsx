import { CampaignMap } from '../../../components/campaign-map';
import { contactCampaign } from '../../../lib/campaign-contact';
import QRCode from 'qrcode';
import { CampaignSharing } from '../../../components/campaign-sharing';
import { CommentReport } from '../../../components/comment-report';
import { createCommentReport, reportAction, verifyReportCaptcha } from '../../../lib/comment-reports';
import { elapsedTime } from '../../../lib/relative-time';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '../../../lib/db';
import { requestSignature } from '../../../lib/signatures';
import { sendConfirmationEmail } from '../../../lib/mail';

export const dynamic = 'force-dynamic';

const messages: Record<string, string> = {
  sent: 'Om underskriften behöver bekräftas får du ett mejl med en länk.',
  invalid: 'Kontrollera att alla obligatoriska fält är korrekt ifyllda.',
  failed: 'Det gick inte att skicka bekräftelsemejlet. Försök igen.',
};

export default async function CampaignPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string; kommentarer?: string; kontakt?: string }>;
}) {
  const { slug } = await params;
  const { status, kommentarer, kontakt } = await searchParams;
  const requestedPage = Number(kommentarer ?? '1');
  const commentPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const campaignPath = '/kampanj/' + encodeURIComponent(slug);
  const campaign = await db().campaign.findUnique({
    where: { slug },
    select: { id: true, shortCode: true, title: true, facebookPageUrl: true, facebookGroupUrl: true, instagramUrl: true,
      whatsappGroupUrl: true, telegramGroupUrl: true, signalGroupUrl: true, websiteUrl: true,
      organizerName: true, recipient: true, locationAddress: true, swishMessage: true,
      history: { where: { field: 'title' }, select: { before: true, after: true, createdAt: true },
        orderBy: { createdAt: 'desc' }, take: 10 },
      milestones: { select: { threshold: true, reachedAt: true }, orderBy: { threshold: 'desc' } },
      body: true, image: { select: { campaignId: true } }, status: true, confirmedSignatureCount: true },
  });
  if (!campaign || (campaign.status === 'draft' || campaign.status === 'archived')) notFound();

  const [recent, comments, goal] = await Promise.all([
    db().signature.findMany({
      where: { campaignId: campaign.id, status: 'confirmed', confirmedAt: { not: null } },
      select: { id: true, firstName: true, lastName: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 10,
    }),
    db().signature.findMany({
      where: { campaignId: campaign.id, status: 'confirmed', commentVisible: true, comment: { not: null } },
      select: { id: true, firstName: true, comment: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (commentPage - 1) * 12, take: 13,
    }),
    db().milestoneDefinition.findFirst({
      where: { enabled: true, OR: [{ switchAt: null }, { switchAt: { gt: campaign.confirmedSignatureCount } }] },
      select: { threshold: true }, orderBy: { threshold: 'asc' },
    }),
  ]);
  const links = [
    ['Facebook-sida', campaign.facebookPageUrl], ['Facebook-grupp', campaign.facebookGroupUrl],
    ['Instagram', campaign.instagramUrl], ['WhatsApp', campaign.whatsappGroupUrl], ['Telegram', campaign.telegramGroupUrl],
    ['Signal', campaign.signalGroupUrl], ['Hemsida', campaign.websiteUrl],
  ].flatMap(([label, url]) => {
    if (!url) return [];
    try { return new URL(url).protocol === 'https:' ? [{ label, url }] : []; } catch { return []; }
  });
  const now = Date.now();
  const shareUrl = new URL('/s/' + campaign.shortCode, process.env.APP_URL ?? 'https://tstv2.slutupp.se').toString();
  const shareQr = await QRCode.toDataURL(shareUrl, { width: 320, margin: 3 });

  async function report(id: string, reason: string, token: string) {
    'use server';
    if (typeof id !== 'string' || typeof reason !== 'string' || typeof token !== 'string' ||
      id.length > 30 || !reason.trim() || reason.length > 1000) return 'invalid' as const;
    if (!await verifyReportCaptcha(token)) return 'captcha' as const;
    try {
      return await createCommentReport(slug, id, reason.trim()) ? 'sent' as const : 'unavailable' as const;
    } catch { return 'unavailable' as const; }
  }

  async function contact(form: FormData) {
    'use server';
    const result = await contactCampaign(slug, {
      senderName: String(form.get('name') ?? ''),
      senderEmail: String(form.get('email') ?? ''),
      message: String(form.get('message') ?? ''),
    }).catch(() => 'failed');
    const query = new URLSearchParams({ kontakt: result });
    if (commentPage > 1) query.set('kommentarer', String(commentPage));
    redirect(campaignPath + '?' + query + '#kontakta-kampanjagaren');
  }

  async function sign(form: FormData) {
    'use server';
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const firstName = value('firstName');
    const lastName = value('lastName');
    const email = value('email').toLowerCase();
    const postalCode = value('postalCode');
    const countryCode = value('countryCode');
    const comment = value('comment');
    const optIn = value('emailUpdates');
    const url = '/kampanj/' + encodeURIComponent(slug);
    if (!firstName || firstName.length > 100 || !lastName || lastName.length > 100 ||
      email.length > 254 || !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(email) ||
      !postalCode || postalCode.length > 20 || !['', 'SE', 'NO', 'FI', 'DK'].includes(countryCode) ||
      comment.length > 1000 || !['yes', 'no'].includes(optIn)) redirect(url + '?status=invalid');

    try {
      await requestSignature(slug, {
        firstName, lastName, email, postalCode, countryCode: countryCode || null,
        comment: comment || null, emailUpdatesOptIn: optIn === 'yes',
      }, sendConfirmationEmail);
    } catch {
      redirect(url + '?status=failed');
    }
    redirect(url + '?status=sent');
  }

  return <main>
    <nav className="campaign-page-navigation" aria-label="Kampanjnavigering">
      <Link href="/kampanjer">Alla kampanjer</Link>
      <Link href={campaignPath + '/hantera'}>Hantera kampanj</Link>
    </nav>
    <article>
      <h1>{campaign.title}</h1>
      {campaign.image && <img className="campaign-cover" src={'/kampanj/' + slug + '/bild'} alt={'Kampanjbild för ' + campaign.title} />}
      <p>Bakom kampanjen: {campaign.organizerName}</p>
      <p>Till: {campaign.recipient}</p>

      <p className="campaign-body">{campaign.body}</p>
      <section className="campaign-goal">
        <h2>Underskrifter och mål</h2>
        <p><strong>{campaign.confirmedSignatureCount.toLocaleString('sv-SE')}</strong> bekräftade underskrifter</p>
        {goal && <><p>Mål: <strong>{goal.threshold.toLocaleString('sv-SE')}</strong> underskrifter</p>
          <progress aria-label="Framsteg mot målet" value={Math.min(campaign.confirmedSignatureCount, goal.threshold)} max={goal.threshold} />
          {campaign.confirmedSignatureCount >= goal.threshold && <p>Målet är uppnått.</p>}
        </>}
      </section>
      {campaign.milestones.length > 0 && <section>
        <h2>Uppnådda milstolpar</h2>
        <ul>{campaign.milestones.map(milestone => <li key={milestone.threshold}>
          {milestone.threshold.toLocaleString('sv-SE')} underskrifter · <time dateTime={milestone.reachedAt.toISOString()}
            title={milestone.reachedAt.toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' })}>{elapsedTime(milestone.reachedAt, now)}</time>
        </li>)}</ul>
      </section>}
      {campaign.swishMessage && <section>
        <h2>Stöd kampanjen med Swish</h2>
        <a href={'/kampanj/' + slug + '/swish'} className="swish-mobile" aria-label="Öppna Swish">
          <img width={160} height={160} alt="Swish-QR" src={'/kampanj/' + slug + '/swish-qr'} />
        </a>
        <img className="swish-desktop" width={160} height={160} alt="Skanna QR-koden med Swish" src={'/kampanj/' + slug + '/swish-qr'} />
      </section>}
      {links.length > 0 && <nav aria-label="Kampanjens länkar">
        <h2>Kampanjens länkar</h2>
        <ul>{links.map(link => <li key={link.label}><a href={link.url} rel="noopener noreferrer" target="_blank">{link.label}</a></li>)}</ul>
      </nav>}
      {campaign.history.length > 0 && <details><summary>Tidigare rubriker</summary>
        <ul>{campaign.history.map((change, index) => <li key={index}>{change.before} → {change.after}</li>)}</ul>
      </details>}
    </article>
    {campaign.locationAddress?.trim() && <CampaignMap address={campaign.locationAddress}
      imagePath={process.env.GOOGLE_MAPS_API ? campaignPath + '/karta' : undefined} />}
    <CampaignSharing url={shareUrl} qr={shareQr} title={campaign.title} />
    <section id="kontakta-kampanjagaren">
      <details open={!!kontakt}>
        <summary>Kontakta kampanjägaren</summary>
        {kontakt && <p role="status">{kontakt === 'sent' ? 'Ditt meddelande har skickats.'
          : kontakt === 'saved' ? 'Ditt meddelande har sparats, men mejlet kunde inte levereras.'
          : kontakt === 'limited' ? 'För många meddelanden har skickats. Försök igen om en stund.'
          : kontakt === 'invalid' ? 'Fyll i namn, e-postadress och meddelande.' : 'Meddelandet kunde inte skickas just nu.'}</p>}
        <form action={contact}>
          <label>Namn<input name="name" autoComplete="name" maxLength={100} required /></label>
          <label>E-post<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          <label>Meddelande<textarea name="message" rows={4} maxLength={2000} required /></label>
          <small>Kampanjägaren får din e-postadress och kan svara dig.</small>
          <button>Skicka meddelande</button>
        </form>
      </details>
    </section>
    {campaign.status === 'published' && <section>
      <h2>Skriv under</h2>
      <p>Efter bekräftelse visas ditt förnamn och efternamnsinitial bland de senaste underskrifterna. Om du lämnar en kommentar visas den med ditt förnamn och datum.</p>
      {status && messages[status] && <p role="status">{messages[status]}</p>}
      <form action={sign}>
        <label>Förnamn<input name="firstName" autoComplete="given-name" maxLength={100} required /></label>
        <label>Efternamn<input name="lastName" autoComplete="family-name" maxLength={100} required /></label>
        <label>E-post<input name="email" type="email" autoComplete="email" maxLength={254} required aria-describedby="email-privacy" /></label>
        <small id="email-privacy">Vi offentliggör inte din e-post</small>
        <label>Postnummer<input name="postalCode" autoComplete="postal-code" maxLength={20} required /></label>
        <label>Land (Frivilligt)<select name="countryCode" autoComplete="country">
          <option value="">Välj land</option><option value="SE">Sverige</option><option value="NO">Norge</option>
          <option value="FI">Finland</option><option value="DK">Danmark</option>
        </select></label>
        <label>Varför är det här viktigt för dig? (Frivilligt)<textarea name="comment" maxLength={1000} rows={4} /></label>
        <fieldset>
          <legend>E-postutskick</legend>
          <label><input name="emailUpdates" type="radio" value="no" required /> Nej. Jag önskar ingen vidare info.</label>
          <label><input name="emailUpdates" type="radio" value="yes" required /> Ja! Maila mig om kampanjen går i mål samt om andra relevanta kampanjer</label>
        </fieldset>
        <button type="submit">SKRIV UNDER</button>
        <small>När du fyller i dina uppgifter och registrerar din underskrift hos oss bekräftar du att informationen är korrekt, att du är minst 18 år samt att du har läst och godkänt vår <a href="https://www.slutupp.se/integritetspolicy/">integritetspolicy</a> och våra <a href="https://www.slutupp.se/anvandarvillkor/">användarvillkor</a>.</small>
      </form>
    </section>}
    {recent.length > 0 && <section>
      <h2>Senaste underskrifterna</h2>
      <ul>{recent.map(signature => <li key={signature.id}>
        {signature.firstName} {Array.from(signature.lastName.trim())[0]?.toLocaleUpperCase('sv-SE')}.
        {' · '}<time dateTime={signature.createdAt.toISOString()}>{elapsedTime(signature.createdAt, now)}</time>
      </li>)}</ul>
    </section>}
    {(comments.length > 0 || commentPage > 1) && <section id="kommentarer">
      <h2>Kommentarer</h2>
      {comments.slice(0, 12).map(comment => <article className="campaign-comment" key={comment.id}>
        <header><strong>{comment.firstName}</strong>{' · '}<time dateTime={comment.createdAt.toISOString()}>
          {comment.createdAt.toLocaleDateString('sv-SE', { dateStyle: 'long', timeZone: 'Europe/Stockholm' })}
        </time></header>
        <p className="campaign-body">{comment.comment}</p>
        <CommentReport id={comment.id} siteKey={process.env.RECAPTCHA_SECRET_KEY ? process.env.RECAPTCHA_SITE_KEY ?? '' : ''} action={reportAction} report={report} />
      </article>)}
      {commentPage > 1 && <p><Link href={campaignPath + '?kommentarer=' + (commentPage - 1) + '#kommentarer'}>Nyare kommentarer</Link></p>}
      {comments.length > 12 && <p><Link href={campaignPath + '?kommentarer=' + (commentPage + 1) + '#kommentarer'}>Äldre kommentarer</Link></p>}
    </section>}
  </main>;
}
