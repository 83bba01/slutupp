import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminCookie, redeemAdminAccess, requestAdminAccess, validEmail } from '../../../lib/campaign-access';

export const metadata = { referrer: 'no-referrer' as const };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ token?: string; status?: string }> }) {
  const { token, status } = await searchParams;

  async function request(form: FormData) {
    'use server';
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    if (validEmail(email)) await requestAdminAccess(email).catch(() => undefined);
    redirect('/admin/login?status=requested');
  }

  async function approve() {
    'use server';
    const session = typeof token === 'string' ? await redeemAdminAccess(token) : null;
    if (!session) redirect('/admin/login?status=invalid');
    (await cookies()).set(adminCookie, session, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 7200, path: '/' });
    redirect('/admin');
  }

  return <main lang="en">
    <h1>Administrator sign-in</h1>
    {status === 'requested' && <p role="status">If this address has administrator access, a sign-in link has been sent.</p>}
    {status === 'invalid' && <p role="status">This link is invalid, expired or already used.</p>}
    {typeof token === 'string' ? <form action={approve}><button>Open admin dashboard</button></form>
      : <form action={request}>
        <label>Email address<input name="email" type="email" required autoComplete="email" /></label>
        <button>Send sign-in link</button>
      </form>}
  </main>;
}
