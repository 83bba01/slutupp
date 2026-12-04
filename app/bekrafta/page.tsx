import { redirect } from 'next/navigation';
import { confirmSignature } from '../../lib/signatures';

export const dynamic = 'force-dynamic';
export const metadata = { referrer: 'no-referrer' as const };

export default async function ConfirmPage({ searchParams }: {
  searchParams: Promise<{ token?: string; status?: string }>;
}) {
  const { token, status } = await searchParams;

  async function confirm() {
    'use server';
    const result = await confirmSignature(token ?? '');
    redirect('/bekrafta?status=' + result);
  }

  return <main>
    <h1>Bekräfta underskrift</h1>
    {token ? <form action={confirm}><button type="submit">Bekräfta underskrift</button></form>
      : <p>{status === 'confirmed' ? 'Din underskrift är bekräftad.'
        : status === 'already-confirmed' ? 'Din underskrift är redan bekräftad.'
        : 'Länken är ogiltig eller har gått ut. Gå tillbaka till kampanjen för att begära en ny länk.'}</p>}
  </main>;
}
