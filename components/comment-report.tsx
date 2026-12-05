'use client';

import Script from 'next/script';
import { useState } from 'react';

type Captcha = { ready: (callback: () => void) => void; execute: (key: string, options: { action: string }) => Promise<string> };
type ReportResult = 'sent' | 'invalid' | 'captcha' | 'unavailable';

export function CommentReport({ id, siteKey, action, report, campaign = false, buttonText }: {
  campaign?: boolean; buttonText?: string; id: string; siteKey: string; action: string; report: (id: string, reason: string, token: string) => Promise<ReportResult>;
}) {
  const label = buttonText ?? (campaign ? 'Rapportera kampanj' : 'Rapportera kommentar');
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

  return <div className={campaign ? buttonText ? 'campaign-report campaign-report-bottom' : 'campaign-report' : undefined}>
    {result === 'sent' ? <p role="status">Tack. Din rapport har skickats till granskning.</p>
      : <button type="button" className={campaign ? 'campaign-report-button' : 'comment-report-button'}
        aria-label={open ? 'Stäng rapportformuläret' : label}
        title={label} aria-expanded={open} aria-controls={'report-' + id}
        onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 21V4m0 1c5-4 9 2 14-1v10c-5 3-9-3-14 1" />
        </svg>
        {buttonText && (open ? 'Stäng rapportformuläret' : buttonText)}
      </button>}
    {open && <div id={'report-' + id}>
      {siteKey ? <>
        <Script src={'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(siteKey)}
          onReady={() => (window as Window & { grecaptcha?: Captcha }).grecaptcha?.ready(() => setReady(true))}
          onError={() => setResult('unavailable')} />
        <form onSubmit={submit}>
          <label>{campaign ? "Varför bör kampanjen granskas?" : "Varför är kommentaren olämplig?"}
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
