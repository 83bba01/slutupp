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

export async function sendConfirmationEmail(email: string, title: string, token: string) {
  const transport = process.env.SMTP_URL
    ? nodemailer.createTransport(process.env.SMTP_URL)
    : nodemailer.createTransport({ sendmail: true, path: '/usr/sbin/sendmail' });
  await transport.sendMail(confirmationEmail(email, title, token));
}
