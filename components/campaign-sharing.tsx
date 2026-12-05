'use client';

import { useState } from 'react';
import { ShareIcon, type ShareIconName } from './share-icon';

export function SwishNumber({ value }: { value: string }) {
  const [number, setNumber] = useState(value);
  return <div>
    <label htmlFor="swish-number">Swish-nummer</label>
    <div className="clearable-input">
      <input id="swish-number" name="value" type="tel" value={number} onChange={event => setNumber(event.target.value)} />
      {number && <button type="button" aria-label="Rensa Swish-numret" onClick={() => {
        setNumber('');
        document.getElementById('swish-number')?.focus();
      }}>×</button>}
    </div>
  </div>;
}

export function CampaignSharing({ url, qr, title, flyerPath }: { url: string; qr: string; title: string; flyerPath?: string }) {
  const [feedback, setFeedback] = useState('');
  const encoded = encodeURIComponent(url);
  const links: [ShareIconName, string, string][] = [
    ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encoded],
    ['linkedin', 'LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + encoded],
    ['x', 'X', 'https://twitter.com/intent/tweet?url=' + encoded + '&text=' + encodeURIComponent(title)],
    ['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + encodeURIComponent(title + ' ' + url)],
    ['email', 'E-post', 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encoded],
  ];
  return <section className="campaign-sharing">
    <h2>Dela namninsamlingen</h2>
    <p className="print-campaign-title">{title}</p>
    <div className="share-link">
      <input aria-label="Kortlänk till kampanjen" readOnly value={url} onFocus={event => event.currentTarget.select()} />
      <button type="button" aria-label="Kopiera länk" onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setFeedback('Länken är kopierad.');
        } catch { setFeedback('Markera och kopiera länken i fältet.'); }
      }}>
        <ShareIcon name="copy" /><span className="share-action-label">Kopiera länk</span>
      </button>
    </div>
    {feedback && <p role="status">{feedback}</p>}
    <div className="share-actions">
      {links.map(([icon, label, href]) => <a key={icon} href={href} target={icon === 'email' ? undefined : '_blank'} rel="noopener noreferrer" aria-label={label}>
        <ShareIcon name={icon} /><span className="share-action-label">{label}</span>
      </a>)}
      {!flyerPath && <button className="share-print" type="button" aria-label="Skriv ut" onClick={() => window.print()}>
        <ShareIcon name="print" /><span className="share-action-label">Skriv ut</span>
      </button>}
    </div>
    <div className="share-qr">
      <img src={qr} width={100} height={100} alt="QR-kod till kampanjen" />
      <div className="share-qr-actions">
        {flyerPath && <div className="share-print-row">
          <button type="button" className="share-print" onClick={() => window.print()}><ShareIcon name="print" /> Skriv ut QR-kod</button>
          <details className="share-flyer">
            <summary><ShareIcon name="flyer" /> Skriv ut flyers</summary>
            <ul>
              <li><a href={flyerPath + '?antal=1'} target="_blank" rel="noopener">En flyer · stående A4</a></li>
              <li><a href={flyerPath + '?antal=2'} target="_blank" rel="noopener">Två flyers · liggande A4</a></li>
            </ul>
          </details>
        </div>}
        <a href={qr} download="slutupp-kampanj-qr.png">Ladda hem QR-kod</a>
      </div>
    </div>
  </section>;
}
