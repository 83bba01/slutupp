'use client';

import Script from 'next/script';
import { useState } from 'react';

type Captcha = { ready: (callback: () => void) => void; execute: (key: string, options: { action: string }) => Promise<string> };
type ReportResult = 'sent' | 'invalid' | 'captcha' | 'unavailable';

export function CommentReport({ id, siteKey, action, report }: {
  id: string; siteKey: string; action: string; report: (id: string, reason: string, token: string) => Promise<ReportResult>;
}) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<ReportResult | ''>('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !reason.trim()) return;
    const api = (window as Window & { grecaptcha?: Captcha }).grecaptcha;
    if (!api || !ready) return;
    setBusy(true);
    try {
      const token = await api.execute(siteKey, { action });
      const outcome = await report(id, reason, token);
      setResult(outcome);
      if (outcome === 'sent') setOpen(false);
    } catch {
      setResult('unavailable');
    } finally {
      setBusy(false);
    }
  }

  return <div>
    {result === 'sent' ? <p role="status">Tack. Din rapport har skickats till granskning.</p>
      : <button type="button" className="comment-report-button" aria-expanded={open} aria-controls={'report-' + id}
        onClick={() => setOpen(!open)}>{open ? 'Stäng rapportformuläret' : 'Rapportera kommentar'}</button>}
    {open && <div id={'report-' + id}>
      {siteKey ? <>
        <Script src={'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(siteKey)}
          onReady={() => (window as Window & { grecaptcha?: Captcha }).grecaptcha?.ready(() => setReady(true))}
          onError={() => setResult('unavailable')} />
        <form onSubmit={submit}>
          <label>Varför är kommentaren olämplig?
            <textarea autoFocus value={reason} onChange={event => setReason(event.target.value)} maxLength={1000} rows={3} required />
          </label>
          <button type="submit" disabled={!ready || busy}>{busy ? 'Skickar…' : 'Skicka rapport'}</button>
        </form>
        <footer className="recaptcha-notice">
          Den här webbplatsen skyddas av reCAPTCHA. Googles <a href="https://policies.google.com/privacy">integritetspolicy</a> och <a href="https://policies.google.com/terms">användarvillkor</a> gäller.
        </footer>
      </> : <p role="status">Rapportering är tillfälligt otillgänglig.</p>}
      {result && result !== 'sent' && <p role="status">{result === 'captcha' ? 'Säkerhetskontrollen misslyckades. Försök igen.'
        : result === 'invalid' ? 'Kontrollera din motivering och försök igen.' : 'Rapporten kunde inte skickas just nu.'}</p>}
    </div>}
  </div>;
}
