import { cookies } from 'next/headers';
import { adminCookie, sessionAccess, sessionCookie } from './campaign-access';

export async function canViewCampaignMedia(slug: string, status: string) {
  if (status === 'published' || status === 'closed') return true;
  if (status !== 'draft') return false;
  const jar = await cookies();
  const token = jar.get(adminCookie)?.value ?? jar.get(sessionCookie(slug))?.value ?? '';
  return Boolean(await sessionAccess(slug, token));
}
