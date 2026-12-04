'use client';

import { useState } from 'react';

export function CampaignMap({ address, imagePath }: { address: string; imagePath?: string }) {
  const [unavailable, setUnavailable] = useState(false);
  const url = 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: address });
  return <section>
    <h2>Plats</h2>
    <p>{address}</p>
    {imagePath && !unavailable && <a href={url} target="_blank" rel="noopener noreferrer">
      <img className="campaign-map" width={640} height={320} loading="lazy" src={imagePath}
        alt={'Karta över ' + address} onError={() => setUnavailable(true)} />
    </a>}
    <a href={url} target="_blank" rel="noopener noreferrer">Öppna i Google Maps</a>
  </section>;
}

export function CampaignAddress({ value, check }: { value: string; check?: (address: string) => Promise<string> }) {
  const [address, setAddress] = useState(value);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  async function validate() {
    if (!check || busy || !address.trim()) return;
    setBusy(true);
    try { setResult(await check(address)); }
    catch { setResult('unavailable'); }
    finally { setBusy(false); }
  }

  return <div>
    <label htmlFor="location-address">Platsens adress</label>
    <input id="location-address" name="locationAddress" maxLength={512} value={address} onChange={event => {
      setAddress(event.target.value);
      setResult('');
    }} />
    {check && <button type="button" disabled={busy || !address.trim()} onClick={validate}>
      {busy ? 'Kontrollerar…' : 'Kontrollera adress i Google Maps'}
    </button>}
    {result && <p role="status">{result === 'found' ? 'Google Maps hittade adressen.'
      : result === 'not-found' ? 'Google Maps hittade inte adressen.' : 'Adresskontrollen är tillfälligt otillgänglig.'}</p>}
  </div>;
}
