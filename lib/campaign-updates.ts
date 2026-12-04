import { db } from './db';
import { sessionAccess, transaction } from './campaign-access';

export async function saveCampaignUpdate(
  slug: string, session: string, input: { id?: string; title: string; body: string; mail: boolean },
) {
  if (!input.title || input.title.length > 191 || !input.body || input.body.length > 6000) return 'invalid';
  return transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access || (access.role !== 'owner' && access.role !== 'editor')) return 'invalid';
    const campaignId = access.campaign.id;
    if (input.id) {
      const updated = await tx.campaignUpdate.updateMany({
        where: { id: input.id, campaignId },
        data: { title: input.title, body: input.body, editedAt: new Date() },
      });
      return updated.count ? 'saved' : 'invalid';
    }
    if (access.campaign.status !== 'published' && access.campaign.status !== 'closed') return 'invalid';
    const recent = await tx.campaignUpdate.findFirst({
      where: { campaignId, createdAt: { gt: new Date(Date.now() - 86400000) } }, select: { id: true },
    });
    if (recent) return 'limited';
    await tx.campaignUpdate.create({
      data: { campaignId, title: input.title, body: input.body, mailRequested: input.mail },
    });
    return input.mail ? 'queued' : 'saved';
  });
}

export async function unsubscribeCampaignUpdates(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return false;
  const result = await db().signature.updateMany({
    where: { updateUnsubscribeToken: token },
    data: { emailUpdatesOptIn: false },
  });
  return result.count > 0;
}
