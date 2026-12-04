import { db } from './db';
import { sendMail } from './mail';

export async function notifySignaturePdfReady(id: string) {
  const record = await db().signatureRequest.findUnique({
    where: { id },
    select: {
      requestedAt: true, campaign: { select: {
        slug: true, title: true, status: true, owner: { select: { email: true } },
        editors: { where: { acceptedAt: { not: null } }, select: { email: true } },
      } },
    },
  });
  if (!record || record.campaign.status === 'archived') return 'invalid';
  const now = new Date();
  const claimed = await db().signatureRequest.updateMany({
    where: {
      id, pdfReadyAt: { not: null }, releaseNotifiedAt: null, campaign: { status: { not: 'archived' } },
      OR: [{ releaseNotificationStartedAt: null }, { releaseNotificationStartedAt: { lt: new Date(+now - 300000) } }],
    },
    data: { releaseNotificationStartedAt: now },
  });
  if (!claimed.count) return 'already-released';

  const { campaign } = record;
  const link = new URL('/kampanj/' + encodeURIComponent(campaign.slug) + '/hantera#begar-utskrift',
    process.env.APP_URL ?? 'https://tstv2.slutupp.se');
  const requested = record.requestedAt.toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' });
  try {
    await sendMail({
      from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>',
      to: campaign.owner.email,
      bcc: campaign.editors.map(({ email }) => email).filter(email => email !== campaign.owner.email),
      subject: 'Underskrifterna är tillgängliga för ”' + campaign.title + '”',
      text: `PDF-filen för ”${campaign.title}” är klar. Den innehåller de underskrifter som var bekräftade när begäran kom in ${requested}.

Öppna kampanjens hanteringssida och välj Skriv ut eller Ladda ner PDF. Logga in med din e-postadress om du inte redan har en aktiv session.

${link}`,
    });
  } catch {
    await db().signatureRequest.updateMany({
      where: { id, releaseNotificationStartedAt: now }, data: { releaseNotificationStartedAt: now },
    });
    return 'mail-failed';
  }
  await db().signatureRequest.updateMany({
    where: { id, releaseNotificationStartedAt: now },
    data: { releaseNotifiedAt: new Date(), releaseNotificationStartedAt: null },
  });
  return 'released';
}
