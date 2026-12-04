import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { inspectLink, redeemLink, sessionCookie } from '../../../lib/campaign-access';

export const dynamic = 'force-dynamic';
export const metadata = { referrer: 'no-referrer' as const };

export default async function AccessPage({ searchParams }: {
  searchParams: Promise<{ token?: string; status?: string }>;
}) {
  const { token, status } = await searchParams;
  const entry = typeof token === 'string' ? await inspectLink(token) : null;

  async function approve() {
    'use server';
    if (typeof token !== 'string') redirect('/kampanj/atkomst');
    let result;
    try {
      result = await redeemLink(token);
    } catch {
      redirect('/kampanj/atkomst?status=failed&token=' + encodeURIComponent(token));
    }
    if (!result) redirect('/kampanj/atkomst');
    if ('sent' in result && result.sent) redirect('/kampanj/atkomst?status=sent');
    if ('session' in result && result.session) {
      (await cookies()).set(sessionCookie(result.slug), result.session, {
        httpOnly: true, secure: true, sameSite: 'lax', maxAge: 7200, path: '/',
      });
    }
    redirect('/kampanj/' + encodeURIComponent(result.slug) + '/hantera');
  }

  return <main>
    <h1>Kampanjåtkomst</h1>
    {status === 'failed' && <p role="status">Ändringen kunde inte genomföras. Försök igen.</p>}
    {status === 'sent' ? <p>En verifieringslänk skickades till den nya e-postadressen.</p> : entry ? <>
      <p>{entry.campaign.title}</p>
      {entry.purpose === 'swish' && <p>{entry.value === '-' ? 'Ta bort Swish från kampanjen.' : 'Nytt Swish-nummer: ' + entry.value}</p>}
      {entry.purpose === 'owner-change' && <p>Ny ägaradress: {entry.value}</p>}
      {entry.purpose === 'owner-accept' && <p>Verifiera {entry.email} som kampanjens nya ägaradress.</p>}
      <form action={approve}><button type="submit">{entry.purpose === 'invite' ? 'Acceptera inbjudan'
        : entry.purpose === 'manage' ? 'Öppna kampanjhanteringen' : 'Godkänn ändringen'}</button></form>
    </> : <p>Länken är ogiltig, använd eller har gått ut. Begär en ny länk från kampanjens hanteringssida.</p>}
  </main>;
}
