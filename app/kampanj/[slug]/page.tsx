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
  searchParams: Promise<{ status?: string }>;
}) {
  const { slug } = await params;
  const { status } = await searchParams;
  const campaign = await db().campaign.findUnique({
    where: { slug },
    select: { title: true, organizerName: true, recipient: true, locationAddress: true, swishMessage: true,
      history: { where: { field: 'title' }, select: { before: true, after: true, createdAt: true },
        orderBy: { createdAt: 'desc' }, take: 10 },
      milestones: { select: { threshold: true, reachedAt: true }, orderBy: { threshold: 'desc' } },
      body: true, image: { select: { campaignId: true } }, status: true, confirmedSignatureCount: true },
  });
  if (!campaign || (campaign.status === 'draft' || campaign.status === 'archived')) notFound();

  const now = Date.now();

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
    <article>
      <h1>{campaign.title}</h1>
      {campaign.image && <img className="campaign-cover" src={'/kampanj/' + slug + '/bild'} alt={'Kampanjbild för ' + campaign.title} />}
      <p>Bakom kampanjen: {campaign.organizerName}</p>
      <p>Till: {campaign.recipient}</p>
      {campaign.locationAddress && <p>Plats: {campaign.locationAddress}</p>}
      <p className="campaign-body">{campaign.body}</p>
      <p><strong>{new Intl.NumberFormat('sv-SE').format(campaign.confirmedSignatureCount)}</strong> bekräftade underskrifter</p>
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
      {campaign.history.length > 0 && <details><summary>Tidigare rubriker</summary>
        <ul>{campaign.history.map((change, index) => <li key={index}>{change.before} → {change.after}</li>)}</ul>
      </details>}
      <p><Link href={'/kampanj/' + slug + '/hantera'}>Hantera kampanj</Link></p>
    </article>
    {campaign.status === 'published' && <section>
      <h2>Skriv under</h2>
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
  </main>;
}
