import { RichTextBody } from '../../../components/rich-text-body';
import { CampaignTimeline } from '../../../components/campaign-timeline';
import { CampaignMap } from '../../../components/campaign-map';
import { contactCampaign } from '../../../lib/campaign-contact';
import QRCode from 'qrcode';
import { CampaignPageShell } from '../../../components/campaign-page-shell';
import { RecentSignatures } from '../../../components/recent-signatures';
import { ShareIcon } from '../../../components/share-icon';
import { CampaignSharing } from '../../../components/campaign-sharing';
import { CommentReport } from '../../../components/comment-report';
import { campaignReportAction, createCampaignReport, createCommentReport, reportAction, verifyReportCaptcha } from '../../../lib/comment-reports';
import { elapsedTime } from '../../../lib/relative-time';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '../../../lib/db';
import { requestSignature } from '../../../lib/signatures';
import { sendConfirmationEmail } from '../../../lib/mail';

export const dynamic = 'force-dynamic';

const commentsPerPage = 4;

const messages: Record<string, string> = {
  sent: 'Om underskriften behöver bekräftas får du ett mejl med en länk.',
  invalid: 'Kontrollera att alla obligatoriska fält är korrekt ifyllda.',
  failed: 'Det gick inte att skicka bekräftelsemejlet. Försök igen.',
};

export default async function CampaignPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string; kommentarer?: string; kontakt?: string; uppdatering?: string }>;
}) {
  const { slug } = await params;
  const { status, kommentarer, kontakt, uppdatering } = await searchParams;
  const requestedPage = Number(kommentarer ?? '1');
  const commentPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const campaignPath = '/kampanj/' + encodeURIComponent(slug);
  const campaign = await db().campaign.findUnique({
    where: { slug },
    select: { id: true, shortCode: true, title: true, facebookPageUrl: true, facebookGroupUrl: true, instagramUrl: true,
      whatsappGroupUrl: true, telegramGroupUrl: true, signalGroupUrl: true, websiteUrl: true,
      organizerName: true, recipient: true, locationAddress: true, swishMessage: true,
      categories: { orderBy: { category: { name: 'asc' } }, select: { category: { select: { name: true, slug: true } } } },
      history: { where: { field: 'title' }, select: { before: true, after: true, createdAt: true },
        orderBy: { createdAt: 'desc' }, take: 10 },
      milestones: { select: { threshold: true, reachedAt: true }, orderBy: { threshold: 'desc' } },
      body: true, bodyIsHtml: true, image: { select: { campaignId: true } }, profileImage: { select: { campaignId: true } }, status: true, confirmedSignatureCount: true },
  });
  if (!campaign || (campaign.status === 'draft' || campaign.status === 'archived')) notFound();

  const [recent, comments, goal, updates, linkedUpdate] = await Promise.all([
    db().signature.findMany({
      where: { campaignId: campaign.id, status: 'confirmed', confirmedAt: { not: null } },
      select: { id: true, firstName: true, lastName: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 10,
    }),
    db().signature.findMany({
      where: { campaignId: campaign.id, status: 'confirmed', commentVisible: true, comment: { not: null } },
      select: { id: true, firstName: true, comment: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (commentPage - 1) * commentsPerPage, take: commentsPerPage + 1,
    }),
    db().milestoneDefinition.findFirst({
      where: { enabled: true, OR: [{ switchAt: null }, { switchAt: { gt: campaign.confirmedSignatureCount } }] },
      select: { threshold: true }, orderBy: { threshold: 'asc' },
    }),
    db().campaignUpdate.findMany({
      where: { campaignId: campaign.id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 20,
      select: { id: true, title: true, body: true, bodyIsHtml: true, createdAt: true },
    }),
    typeof uppdatering === 'string' && /^[a-z0-9]{1,30}$/.test(uppdatering) ? db().campaignUpdate.findFirst({
      where: { id: uppdatering, campaignId: campaign.id }, select: { id: true, title: true, body: true, bodyIsHtml: true, createdAt: true },
    }) : null,
  ]);
  if (linkedUpdate && !updates.some(update => update.id === linkedUpdate.id)) updates.unshift(linkedUpdate);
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

  async function reportCampaign(_id: string, reason: string, token: string) {
    'use server';
    if (typeof reason !== 'string' || typeof token !== 'string' || !reason.trim() || reason.length > 1000) return 'invalid' as const;
    if (!await verifyReportCaptcha(token, campaignReportAction)) return 'captcha' as const;
    try {
      return await createCampaignReport(slug, reason.trim()) ? 'sent' as const : 'unavailable' as const;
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
      comment.length > 1000 || !['yes', 'no'].includes(optIn)) redirect(url + '?status=invalid#skriv-under');

    try {
      await requestSignature(slug, {
        firstName, lastName, email, postalCode, countryCode: countryCode || null,
        comment: comment || null, emailUpdatesOptIn: optIn === 'yes',
      }, sendConfirmationEmail);
    } catch {
      redirect(url + '?status=failed#skriv-under');
    }
    redirect(url + '?status=sent#skriv-under');
  }

  const siteKey = process.env.RECAPTCHA_SECRET_KEY ? process.env.RECAPTCHA_SITE_KEY ?? '' : '';

  const recentSignatures = recent.map(signature => ({
    id: signature.id,
    name: signature.firstName + ' ' + (Array.from(signature.lastName.trim())[0]?.toLocaleUpperCase('sv-SE') ?? '') + '.',
    date: signature.createdAt.toISOString(),
    elapsed: elapsedTime(signature.createdAt, now).replace(/^för\s+/u, ''),
  }));
  function commentHref(page: number) {
    const query = new URLSearchParams({ kommentarer: String(page) });
    return campaignPath + '?' + query + '#kommentarer';
  }

  return <CampaignPageShell key={campaign.id} signatures={campaign.confirmedSignatureCount}>
    <nav className="campaign-page-navigation" aria-label="Kampanjnavigering">
      <Link href={campaignPath + '/hantera'}>Hantera kampanj</Link>
    </nav>
    <div className="campaign-overview">
    <div className="campaign-content">
    <article className="campaign-intro">
      <h1>{campaign.title}</h1>
      {campaign.categories.length > 0 && <ul className="campaign-category-links" aria-label="Kategorier">
        {campaign.categories.map(({ category }) => <li key={category.slug}>
          <Link href={'/kampanjer/' + encodeURIComponent(category.slug)}>{category.name}</Link>
        </li>)}
      </ul>}
      {campaign.image && <figure className="campaign-figure">
        <img className="campaign-cover" src={campaignPath + '/bild'} alt={slug === 'parker-for-alla-test' ? 'Grönyta i Tantolunden, Stockholm' : 'Kampanjbild för ' + campaign.title} />
        {slug === 'parker-for-alla-test' && <figcaption>Tantolunden. Foto <a href="https://commons.wikimedia.org/wiki/File:Tantolunden_2026_1.jpg">Ascilto</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></figcaption>}
      </figure>}
      <div className="campaign-meta">
        {campaign.recipient && <dl className="campaign-recipient">
          <dt>Till</dt>
          <dd><strong>{campaign.recipient}</strong></dd>
        </dl>}
        <div className="campaign-owner">
          {campaign.profileImage
            ? <img className="campaign-avatar" src={campaignPath + '/profilbild'} width={52} height={52} alt="" />
            : <span className="campaign-avatar campaign-avatar-placeholder" aria-hidden="true"><ShareIcon name="profile" /></span>}
          <div className="campaign-owner-info">
            <div className="campaign-owner-heading">
              <span>Kampanj av</span>
              <details className="campaign-contact" id="kontakta-kampanjagaren" open={!!kontakt}>
                <summary aria-label="Kontakt med kampanjägaren">
                  <ShareIcon name="email" /> Kontakt
                </summary>
                <div className="campaign-contact-panel">
                  <h2>Kontakta kampanjägaren</h2>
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
                </div>
              </details>
            </div>
            <strong className="campaign-owner-name">{campaign.organizerName}</strong>
          </div>
        </div>
      </div>

      {slug === 'parker-for-alla-test' && <p className="campaign-demo">Testkampanj · Syntetiska underskrifter och kommentarer</p>}
      <h2>Varför är det här viktigt?</h2>
      <RichTextBody body={campaign.body} bodyIsHtml={campaign.bodyIsHtml} />
      {campaign.swishMessage && <section className="campaign-donation-mobile">
        <h2>Stöd kampanjen med Swish</h2>
        <a href={campaignPath + '/swish'} className="swish-mobile" aria-label="Öppna Swish">
          <img width={160} height={160} alt="Swish-QR" src={campaignPath + '/swish-qr'} />
        </a>
        <img className="swish-desktop" width={160} height={160} alt="Skanna QR-koden med Swish" src={campaignPath + '/swish-qr'} />
      </section>}
      {links.length > 0 && <nav aria-label="Kampanjens länkar">
        <h2>Kampanjens länkar</h2>
        <ul>{links.map(link => <li key={link.label}><a href={link.url} rel="noopener noreferrer" target="_blank">{link.label}</a></li>)}</ul>
      </nav>}
      {campaign.history.length > 0 && <details><summary>Tidigare rubriker</summary>
        <ul>{campaign.history.map((change, index) => <li key={index}>{change.before} → {change.after}</li>)}</ul>
      </details>}
    </article>
    {recentSignatures.length > 0 && <RecentSignatures signatures={recentSignatures} />}
    {campaign.locationAddress?.trim() && <CampaignMap address={campaign.locationAddress}
      imagePath={process.env.GOOGLE_MAPS_API ? campaignPath + '/karta' : undefined} />}
    <CampaignSharing url={shareUrl} qr={shareQr} title={campaign.title} flyerPath={campaignPath + '/flyer'} />
    {(comments.length > 0 || commentPage > 1) && <section id="kommentarer">
      <h2 id="recent-comments-title">Kommentarer</h2>
      <ul className="recent-comments" tabIndex={0} aria-labelledby="recent-comments-title">
      {comments.slice(0, commentsPerPage).map(comment => <li key={comment.id}><article className="campaign-comment">
        <span className="campaign-comment-quote" aria-hidden="true">“</span>
        <header><strong>{comment.firstName}</strong>{' · '}<time dateTime={comment.createdAt.toISOString()}>
          {comment.createdAt.toLocaleDateString('sv-SE', { dateStyle: 'long', timeZone: 'Europe/Stockholm' })}
        </time></header>
        <p className="campaign-body">{comment.comment}</p>
        <CommentReport id={comment.id} siteKey={siteKey} action={reportAction} report={report} />
      </article></li>)}
      </ul>
      {(commentPage > 1 || comments.length > commentsPerPage) && <nav className="comment-pagination" aria-label="Bläddra bland kommentarer">
        {commentPage > 1
          ? <Link href={commentHref(commentPage - 1)}><ShareIcon name="previous" />Nyare</Link>
          : <span aria-disabled="true"><ShareIcon name="previous" />Nyare</span>}
        {comments.length > commentsPerPage
          ? <Link href={commentHref(commentPage + 1)}>Äldre<ShareIcon name="next" /></Link>
          : <span aria-disabled="true">Äldre<ShareIcon name="next" /></span>}
      </nav>}
    </section>}
    <CampaignTimeline milestones={campaign.milestones} updates={updates} now={now} />
    </div>
    {campaign.status === 'published' && <nav className="campaign-sign-bar" aria-label="Skriv under kampanjen">
      <div className="campaign-sign-count">
        <strong>{campaign.confirmedSignatureCount.toLocaleString('sv-SE')}</strong> underskrifter
        {goal && <small>Mål: {goal.threshold.toLocaleString('sv-SE')}</small>}
      </div>
      <a className="site-cta" href="#skriv-under">Skriv under <ShareIcon name="sign" /></a>
      {goal && <progress className="campaign-sign-progress" data-campaign-progress aria-label="Framsteg mot målet" value={0} max={goal.threshold} />}
    </nav>}
    <aside className="campaign-signing-column" aria-label="Stöd kampanjen">
      <section className="campaign-goal" aria-labelledby="campaign-goal-heading">
        <h2 id="campaign-goal-heading" className="campaign-goal-heading">
          <strong>{campaign.confirmedSignatureCount.toLocaleString('sv-SE')}</strong>
          {goal && <> av <b>{goal.threshold.toLocaleString('sv-SE')}</b></>} underskrifter
        </h2>
        {goal && <>
          <progress data-campaign-progress aria-label="Framsteg mot målet" value={0} max={goal.threshold} />
          {campaign.confirmedSignatureCount >= goal.threshold && <p>Målet är uppnått.</p>}
        </>}
        {recentSignatures.length > 0 && <RecentSignatures signatures={recentSignatures} sidebar />}
      </section>
    {campaign.status === 'published' && <section id="skriv-under" aria-labelledby="sign-campaign-heading" data-sign-status={status && messages[status] ? status : undefined}>
      <h2 id="sign-campaign-heading">Skriv under</h2>
      {status && messages[status] && <p role="status">{messages[status]}</p>}
      <form action={sign}>
        <div className="signature-field-row">
          <label>Förnamn<input name="firstName" autoComplete="given-name" maxLength={100} required /></label>
          <label>Efternamn<input name="lastName" autoComplete="family-name" maxLength={100} required /></label>
        </div>
        <label>E-post<input name="email" type="email" autoComplete="email" maxLength={254} required aria-describedby="email-privacy" /></label>
        <small id="email-privacy">Vi offentliggör inte din e-post</small>
        <div className="signature-field-row">
          <label>Postnummer<input name="postalCode" autoComplete="postal-code" maxLength={20} required /></label>
          <label>Land (Frivilligt)<select name="countryCode" autoComplete="country">
            <option value="">Välj land</option><option value="SE">Sverige</option><option value="NO">Norge</option>
            <option value="FI">Finland</option><option value="DK">Danmark</option>
          </select></label>
        </div>
        <label>Varför är det här viktigt för dig? (Frivilligt)<textarea name="comment" maxLength={1000} rows={4} /></label>
        <fieldset>
          <legend>E-postutskick</legend>
          <label><input name="emailUpdates" type="radio" value="no" required /> Nej. Jag önskar ingen vidare info.</label>
          <label><input name="emailUpdates" type="radio" value="yes" required /> Ja, mejla mig om uppdateringar och när den här kampanjen går i mål</label>
        </fieldset>
        <button type="submit" className="sign-campaign-button">SKRIV UNDER <ShareIcon name="sign" /></button>
        <small>När du fyller i dina uppgifter och registrerar din underskrift hos oss bekräftar du att informationen är korrekt, att du är minst 18 år samt att du har läst och godkänt vår <Link href="/integritetspolicy">integritetspolicy</Link> och våra <Link href="/anvandarvillkor">användarvillkor</Link>.</small>
      </form>
    </section>}
    {campaign.swishMessage && <section className="campaign-donation-desktop" aria-labelledby="campaign-donation-heading">
      <h2 id="campaign-donation-heading">Donera till kampanjen</h2>
      <p>Scanna QR-koden med din Swish-app för att donera till kampanjen.</p>
      <img width={160} height={160} alt="Swish-QR" src={campaignPath + '/swish-qr'} />
    </section>}
    </aside>
    </div>
    <div className="campaign-report-footer">
      <CommentReport campaign id={'kampanj-botten-' + campaign.id} siteKey={siteKey} action={campaignReportAction}
        report={reportCampaign} buttonText="Granska kampanjen" />
    </div>
  </CampaignPageShell>;
}
