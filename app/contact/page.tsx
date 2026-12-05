import type { Metadata } from 'next';
import { SiteContactForm } from '../../components/site-contact-form';
import { validEmail } from '../../lib/campaign-access';
import { sendMail } from '../../lib/mail';
import { verifyRecaptcha } from '../../lib/recaptcha';

export const metadata: Metadata = { title: 'Kontakt | SlutUpp' };
export const dynamic = 'force-dynamic';
const captchaAction = 'contact_slutupp';

async function contactSlutupp(form: FormData) {
  'use server';
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const senderName = field('name');
  const senderEmail = field('email');
  const message = field('message');

  if (!senderName || senderName.length > 100 || !validEmail(senderEmail) || !message || message.length > 2000) {
    return 'invalid';
  }

  const recipient = process.env.CONTACT_EMAIL?.trim() ||
    process.env.CAMPAIGN_ADMIN_EMAILS?.split(',').map(email => email.trim()).find(validEmail);
  if (!recipient || !validEmail(recipient)) return 'unavailable';
  if (!await verifyRecaptcha(field('captcha'), captchaAction)) return 'captcha';

  try {
    await sendMail({
      from: process.env.MAIL_FROM ?? 'SlutUpp <noreply@tstv2.slutupp.se>',
      to: recipient,
      replyTo: senderEmail,
      subject: 'Nytt meddelande från SlutUpps kontaktsida',
      text: `Från: ${senderName} (${senderEmail})\n\n${message}`,
    });
    return 'sent';
  } catch {
    return 'unavailable';
  }
}

export default function ContactPage() {
  const siteKey = process.env.RECAPTCHA_SECRET_KEY ? process.env.RECAPTCHA_SITE_KEY ?? '' : '';
  return <main className="contact-page">
    <header className="site-contact-intro">
      <h1>Hör gärna av dig</h1>
      <p>Behöver du hjälp med en namninsamling, eller har du en idé för hur vi kan göra SlutUpp bättre? Vi vill gärna höra från dig.</p>
    </header>
    <section className="site-contact-card" aria-labelledby="contact-form-heading">
      <h2 id="contact-form-heading">Skriv till oss</h2>
      <p>Gäller det en specifik namninsamling? Lägg gärna med länken i ditt meddelande.</p>
      <SiteContactForm send={contactSlutupp} siteKey={siteKey} captchaAction={captchaAction} />
    </section>
  </main>;
}
