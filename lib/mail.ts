import nodemailer from 'nodemailer';

export function confirmationEmail(email: string, title: string, token: string) {
  const base = process.env.APP_URL ?? 'https://tstv2.slutupp.se';
  const link = new URL('/bekrafta', base);
  link.searchParams.set('token', token);
  return {
    from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>',
    to: email,
    subject: 'Bekräfta din underskrift på SlutUpp',
    text: `Bekräfta din underskrift för ”${title}” genom att öppna länken och klicka på Bekräfta underskrift.\n\n${link}\n\nLänken gäller i 48 timmar.`,
  };
}

export async function sendMail(message: ReturnType<typeof confirmationEmail> & { replyTo?: string; bcc?: string[] }) {
  const transport = process.env.SMTP_URL
    ? nodemailer.createTransport(process.env.SMTP_URL)
    : nodemailer.createTransport({ sendmail: true, path: '/usr/sbin/sendmail' });
  await transport.sendMail(message);
}

export function sendConfirmationEmail(email: string, title: string, token: string) {
  return sendMail(confirmationEmail(email, title, token));
}

export function campaignPublicationEmail(email: string, title: string, token: string) {
  const link = new URL('/kampanj/bekrafta', process.env.APP_URL ?? 'https://tstv2.slutupp.se');
  link.searchParams.set('token', token);
  return {
    ...confirmationEmail(email, title, token),
    subject: 'Godkänn din kampanj på SlutUpp',
    text: `Öppna länken och klicka på Godkänn och publicera för att publicera ”${title}”.\n\n${link}\n\nLänken gäller i 48 timmar.`,
  };
}

export function sendCampaignPublicationEmail(email: string, title: string, token: string) {
  return sendMail(campaignPublicationEmail(email, title, token));
}
