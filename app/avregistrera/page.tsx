import { redirect } from 'next/navigation';
import { unsubscribeCampaignUpdates } from '../../lib/campaign-updates';

export const metadata = { referrer: 'no-referrer' as const };

export default async function Unsubscribe({ searchParams }: {
  searchParams: Promise<{ token?: string; klar?: string }>;
}) {
  const { token, klar } = await searchParams;

  async function unsubscribe() {
    'use server';
    if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) redirect('/avregistrera');
    const saved = await unsubscribeCampaignUpdates(token);
    redirect('/avregistrera?klar=' + (saved ? '1' : '0'));
  }

  return <main>
    <h1>Avregistrera kampanjuppdateringar</h1>
    {klar === '1' ? <p>Du är avregistrerad från uppdateringar för kampanjen. Din underskrift finns kvar.</p>
      : klar === '0' ? <p>Länken är ogiltig. Öppna avregistreringslänken i kampanjmejlet.</p>
      : typeof token === 'string' && /^[\w-]{43}$/.test(token) ? <form action={unsubscribe}>
        <p>Bekräfta att du vill sluta få mejl om den här kampanjen.</p>
        <button>Avregistrera mig</button>
      </form> : <p>Öppna länken i kampanjmejlet för att avregistrera dig.</p>}
  </main>;
}
