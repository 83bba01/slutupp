import { redirect } from 'next/navigation';
import { adminAccess } from '../../lib/campaign-tools';

export const dynamic = 'force-dynamic';

export default async function AdminHome() {
  if (!await adminAccess()) redirect('/admin/login');
  return <main><h1>Administration</h1></main>;
}
