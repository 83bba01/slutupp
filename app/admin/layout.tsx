import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess, adminLogout } from '../../lib/campaign-tools';
import type { ReactNode } from 'react';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const access = await adminAccess();

  async function logout() {
    'use server';
    await adminLogout();
    redirect('/admin/login');
  }

  return <div lang="en">
    {access && <nav aria-label="Administration" className="admin-nav">
      <Link href="/admin">Dashboard</Link>
      <Link href="/admin/campaigns">Campaigns</Link>
      <Link href="/admin/archived-campaigns">Archived campaigns</Link>
      <Link href="/admin/signature-requests">Signature requests</Link>
      <Link href="/admin/comment-reports">Comment reports</Link>
      <Link href="/admin/contact-messages">Contact messages</Link>
      <form action={logout}><button>Log out</button></form>
    </nav>}
    {children}
  </div>;
}
