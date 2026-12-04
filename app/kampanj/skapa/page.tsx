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
    const body = value('body');
    const email = value('email').toLowerCase();
    const locationAddress = value('locationAddress');
    const categoryIds = [...new Set(form.getAll('categories').map(Number))];
    if (!title || title.length > 191 || !organizerName || organizerName.length > 191 ||
      !recipient || recipient.length > 191 || !body || body.length > 10000 ||
      email.length > 254 || !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(email) ||
      locationAddress.length > 512 ||
      !categoryIds.length || !categoryIds.every(id => Number.isSafeInteger(id) && id > 0)) {
      redirect('/kampanj/skapa?status=invalid');
    }
    try {
      await requestCampaignPublication({ title, organizerName, recipient, body, categoryIds, visibility: form.get('visibility') === 'hidden' ? 'hidden' : 'public', locationAddress: locationAddress || undefined }, email, sendCampaignPublicationEmail);
    } catch {
      redirect('/kampanj/skapa?status=failed');
    }
    redirect('/kampanj/skapa?status=sent');
  }

  return <main>
    <h1>Skapa testkampanj</h1>
    {status && <p role="status">{status === 'sent' ? 'Öppna bekräftelsemejlet för att godkänna och publicera kampanjen.'
      : status === 'invalid' ? 'Kontrollera alla fält och välj minst en kategori.'
      : 'Det gick inte att skicka ett godkännandemejl. Vänta en minut och försök igen.'}</p>}
    <form action={create}>
      <label>Din e-postadress<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
      <label>Rubrik<input name="title" maxLength={191} required /></label>
      <label>Platsens adress (frivilligt)<input name="locationAddress" maxLength={512} placeholder="Sveavägen 10, Stockholm" /></label>
      <label>Vem står bakom kampanjen?<input name="organizer" maxLength={191} required /></label>
      <label>Vem riktar sig kampanjen till?<input name="recipient" maxLength={191} required /></label>
      <label>Kampanjtext<textarea name="body" maxLength={10000} required /></label>
      <fieldset><legend>Kategorier</legend>
        {categories.map(category => <label key={category.id}><input type="checkbox" name="categories" value={category.id} /> {category.name}</label>)}
      </fieldset>
      <label>Synlighet<select name="visibility"><option value="public">Publik</option><option value="hidden">Endast med länk</option></select></label>
      <button type="submit">Skicka godkännandemejl</button>
    </form>
  </main>;
}
