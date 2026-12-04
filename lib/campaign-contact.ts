import { lock, transaction, validEmail } from './campaign-access';
import { db } from './db';
import { sendMail } from './mail';

export async function contactCampaign(slug: string, input: { senderName: string; senderEmail: string; message: string }, send = sendMail) {
  const senderName = input.senderName.trim();
  const senderEmail = input.senderEmail.trim().toLowerCase();
  const message = input.message.trim();
  if (!senderName || senderName.length > 100 || !validEmail(senderEmail) || !message || message.length > 2000) return 'invalid';

  const submission = await transaction(async tx => {
    const found = await tx.campaign.findUnique({ where: { slug }, select: { id: true } });
    if (!found) return null;
    await lock(tx, found.id);
    const campaign = await tx.campaign.findFirst({
      where: { id: found.id, status: { in: ['published', 'closed'] } },
      select: { id: true, title: true, owner: { select: { email: true } } },
    });
    if (!campaign) return null;
    const records = await tx.campaignContact.findMany({
      where: { campaignId: campaign.id, createdAt: { gte: new Date(Date.now() - 600000) } },
      orderBy: { createdAt: 'desc' }, take: 15, select: { senderEmail: true, createdAt: true },
    });
    if (records.length >= 15 || records.some(record => record.senderEmail === senderEmail && +record.createdAt > Date.now() - 60000)) return 'limited' as const;
    const contact = await tx.campaignContact.create({
      data: { campaignId: campaign.id, senderName, senderEmail, message, recipient: campaign.owner.email },
      select: { id: true },
    });
    return { contact, campaign };
  });
  if (submission === 'limited') return 'limited';
  if (!submission) return 'invalid';

  let delivery = 'sent';
  try {
    await send({
      from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>',
      to: submission.campaign.owner.email, replyTo: senderEmail,
      subject: 'Nytt kontaktmeddelande via SlutUpp',
      text: `Kampanj: ${submission.campaign.title}\n\nFrån: ${senderName} (${senderEmail})\n\n${message}`,
    });
  } catch {
    delivery = 'failed';
  }
  await db().campaignContact.update({ where: { id: submission.contact.id }, data: { delivery } });
  return delivery === 'sent' ? 'sent' : 'saved';
}
