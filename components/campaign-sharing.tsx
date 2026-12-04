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

export function CampaignSharing({ url, qr, title }: { url: string; qr: string; title: string }) {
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
    <h2>Sprid kampanjen</h2>
    <p className="print-campaign-title">{title}</p>
    <div className="share-link">
      <input aria-label="Kortlänk till kampanjen" readOnly value={url} onFocus={event => event.currentTarget.select()} />
      <button type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setFeedback('Länken är kopierad.');
        } catch { setFeedback('Markera och kopiera länken i fältet.'); }
      }}>Kopiera länk</button>
    </div>
    {feedback && <p role="status">{feedback}</p>}
    <div className="share-actions">
      {links.map(([icon, label, href]) => <a key={icon} href={href} target={icon === 'email' ? undefined : '_blank'} rel="noopener noreferrer">
        <ShareIcon name={icon} />{label}
      </a>)}
      <button type="button" onClick={() => window.print()}><ShareIcon name="print" />Skriv ut</button>
    </div>
    <p className="share-qr"><img src={qr} width={100} height={100} alt="QR-kod till kampanjen" />
      <a href={qr} download="slutupp-kampanj-qr.png">Ladda ner QR-koden</a>
    </p>
  </section>;
}
