'use client';

import Script from 'next/script';
import { useState, type FormEvent } from 'react';

type ContactResult = 'sent' | 'invalid' | 'captcha' | 'unavailable';
type Captcha = { ready: (callback: () => void) => void; execute: (key: string, options: { action: string }) => Promise<string> };
const messages: Record<ContactResult, string> = {
  sent: 'Tack! Ditt meddelande har skickats till SlutUpp.',
  invalid: 'Kontrollera namn, e-postadress och meddelande.',
  captcha: 'Säkerhetskontrollen misslyckades. Försök igen.',
  unavailable: 'Meddelandet kunde inte skickas just nu. Försök igen senare.',
};

export function SiteContactForm({ siteKey, captchaAction, send }: {
  siteKey: string; captchaAction: string; send: (form: FormData) => Promise<ContactResult>;
}) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ContactResult>();
  const captcha = () => (window as Window & { grecaptcha?: Captcha }).grecaptcha;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const api = captcha();
    if (!ready || !api || busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setResult(undefined);
    try {
      data.set('captcha', await api.execute(siteKey, { action: captchaAction }));
      const outcome = await send(data);
      setResult(outcome);
      if (outcome === 'sent') form.reset();
    } catch {
      setResult('unavailable');
    } finally {
      setBusy(false);
    }
  }

  return <>
    {siteKey && <Script src={'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(siteKey)}
      onReady={() => captcha()?.ready(() => setReady(true))}
      onError={() => setResult('unavailable')} />}
    <form onSubmit={submit}>
      <label>Namn<input name="name" autoComplete="name" maxLength={100} required /></label>
      <label>E-post<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label>Meddelande<textarea name="message" rows={6} maxLength={2000} required /></label>
      <button type="submit" disabled={!ready || busy}>{busy ? 'Skickar…' : 'Skicka'}</button>
    </form>
    {!siteKey && <p role="status">Kontaktformuläret är tillfälligt otillgängligt.</p>}
    {result && <p role="status">{messages[result]}</p>}
  </>;
}
