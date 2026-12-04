import { randomBytes } from 'node:crypto';
import { db } from './db';
import { sendMail } from './mail';

export async function processCampaignUpdateMail(send = sendMail) {
  const update = await db().campaignUpdate.findFirst({
    where: { mailRequested: true, mailFinishedAt: null, campaign: { status: { in: ['published', 'closed'] } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, createdAt: true, campaignId: true, mailCursor: true,
      campaign: { select: { title: true, slug: true } } },
  });
  if (!update) return;

  const eligible = {
    campaignId: update.campaignId,
    status: 'confirmed' as const,
    emailUpdatesOptIn: true,
    confirmedAt: { lte: update.createdAt },
  };
  const recipients = await db().signature.findMany({
    where: { ...eligible, ...(update.mailCursor ? { id: { gt: update.mailCursor } } : {}) },
    orderBy: { id: 'asc' }, take: 10, select: { id: true },
  });
  if (!recipients.length) {
    await db().campaignUpdate.update({ where: { id: update.id }, data: { mailFinishedAt: new Date() } });
    return;
  }
  const base = process.env.APP_URL ?? 'https://tstv2.slutupp.se';
  const link = new URL('/kampanj/' + encodeURIComponent(update.campaign.slug), base);
  link.searchParams.set('uppdatering', update.id);
  link.hash = 'uppdatering-' + update.id;
  for (const { id } of recipients) {
    const signature = await db().signature.findFirst({
      where: { id, ...eligible, campaign: { status: { in: ['published', 'closed'] } } },
      select: { email: true, updateUnsubscribeToken: true },
    });
    // Record progress before handing off to SMTP so a worker restart cannot resend an email of uncertain delivery.
    await db().campaignUpdate.update({ where: { id: update.id }, data: { mailCursor: id } });
    if (!signature) continue;
    const token = signature.updateUnsubscribeToken ?? randomBytes(32).toString('base64url');
    if (!signature.updateUnsubscribeToken) {
      await db().signature.update({ where: { id }, data: { updateUnsubscribeToken: token } });
    }
    if (signature.email.endsWith('@example.invalid')) continue;
    const unsubscribe = new URL('/avregistrera', base);
    unsubscribe.searchParams.set('token', token);
    let delivered = false;
    try {
      await send({
        from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>',
        to: signature.email,
        subject: 'Ny uppdatering: ' + update.campaign.title,
        text: `En ny uppdatering finns för namninsamlingen ”${update.campaign.title}”.

Läs uppdateringen: ${link}

Du får detta mejl för att du valt att få uppdateringar. Avregistrera: ${unsubscribe}`,
      });
      delivered = true;
    } catch { /* Record the SMTP failure and continue with the other recipients. */ }
    await db().campaignUpdate.update({
      where: { id: update.id },
      data: delivered ? { mailSent: { increment: 1 } } : { mailFailed: { increment: 1 } },
    });
  }
}
