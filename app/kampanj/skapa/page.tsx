import { notFound, redirect } from 'next/navigation';
import { matchesKey, publishCampaign } from '../../../lib/campaigns';
import { db } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export default async function CreateCampaign({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (process.env.SLUTUPP_STAGING !== '1') notFound();
  const categories = await db().category.findMany({ orderBy: { name: 'asc' } });
  const { status } = await searchParams;

  async function create(form: FormData) {
    'use server';
    const value = (name: string) => String(form.get(name) ?? '').trim();
    if (process.env.SLUTUPP_STAGING !== '1' || !matchesKey(value('key'), process.env.STAGING_CAMPAIGN_KEY)) {
      redirect('/kampanj/skapa?status=access');
    }
    const title = value('title');
    const organizerName = value('organizer');
    const recipient = value('recipient');
    const body = value('body');
    const slug = value('slug');
    const categoryIds = [...new Set(form.getAll('categories').map(Number))];
    if (!title || title.length > 191 || !organizerName || organizerName.length > 191 ||
      !recipient || recipient.length > 191 || !body || body.length > 10000 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 191 ||
      !categoryIds.length || !categoryIds.every(id => Number.isSafeInteger(id) && id > 0)) {
      redirect('/kampanj/skapa?status=invalid');
    }
    try {
      await publishCampaign({ slug, title, organizerName, recipient, body, categoryIds });
    } catch {
      redirect('/kampanj/skapa?status=failed');
    }
    redirect('/kampanj/' + slug);
  }

  return <main>
    <h1>Skapa testkampanj</h1>
    {status && <p role="status">{status === 'access' ? 'Testnyckeln är fel eller har inte konfigurerats.'
      : status === 'invalid' ? 'Kontrollera alla fält och välj minst en kategori.'
      : 'Kampanjen kunde inte skapas. Kontrollera om adressen redan används.'}</p>}
    <form action={create}>
      <label>Testnyckel<input type="password" name="key" required /></label>
      <label>Rubrik<input name="title" maxLength={191} required /></label>
      <label>Kampanjadress<input name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={191} required /></label>
      <label>Vem står bakom kampanjen?<input name="organizer" maxLength={191} required /></label>
      <label>Vem riktar sig kampanjen till?<input name="recipient" maxLength={191} required /></label>
      <label>Kampanjtext<textarea name="body" maxLength={10000} required /></label>
      <fieldset><legend>Kategorier</legend>
        {categories.map(category => <label key={category.id}><input type="checkbox" name="categories" value={category.id} /> {category.name}</label>)}
      </fieldset>
      <button type="submit">Publicera testkampanj</button>
    </form>
  </main>;
}
