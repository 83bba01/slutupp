import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div lang="en">
    <nav aria-label="Administration" className="admin-nav">
      <Link href="/admin">Dashboard</Link>
      <Link href="/admin/archived-campaigns">Archived campaigns</Link>
      <Link href="/admin/signature-requests">Signature requests</Link>
    </nav>
    {children}
  </div>;
}
