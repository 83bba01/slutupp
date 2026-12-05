import { validateRichText } from './rich-text';
import { db } from './db';
import { sessionAccess, transaction } from './campaign-access';

export async function saveCampaignUpdate(
  slug: string, session: string, input: { id?: string; title: string; body: string; mail: boolean; bodyIsHtml?: boolean },
) {
  if (!input.title || input.title.length > 191) return 'invalid';
  const body = input.bodyIsHtml ? validateRichText(input.body, 6000) : input.body;
  if (!body || (!input.bodyIsHtml && body.length > 6000)) return 'invalid';
  const contents = { title: input.title, body, bodyIsHtml: input.bodyIsHtml === true };
  return transaction(async tx => {
    const access = await sessionAccess(slug, session, tx, true);
    if (!access) return 'invalid';
    const campaignId = access.campaign.id;
    if (input.id) {
      const updated = await tx.campaignUpdate.updateMany({
        where: { id: input.id, campaignId },
        data: { ...contents, editedAt: new Date() },
      });
      return updated.count ? 'saved' : 'invalid';
    }
    if (access.campaign.status !== 'published' && access.campaign.status !== 'closed') return 'invalid';
    const recent = await tx.campaignUpdate.findFirst({
      where: { campaignId, createdAt: { gt: new Date(Date.now() - 86400000) } }, select: { id: true },
    });
    if (recent) return 'limited';
    await tx.campaignUpdate.create({
      data: { campaignId, ...contents, mailRequested: input.mail },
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
