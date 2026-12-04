'use client';

import { useEffect, useState } from 'react';

const designs = [
  ['nordisk', 'Nordisk'], ['skogsro', 'Skogsro'], ['kustlinje', 'Kustlinje'],
  ['redaktion', 'Redaktion'], ['solvarm', 'Solvarm'], ['iris', 'Iris'],
  ['medborgare', 'Medborgare'], ['lerjord', 'Lerjord'], ['nattljus', 'Nattljus'], ['klarhet', 'Klarhet'],
] as const;

export function DesignPicker() {
  const [design, setDesign] = useState('nordisk');
  useEffect(() => {
    const saved = document.documentElement.dataset.design;
    if (designs.some(([key]) => key === saved)) setDesign(saved!);
  }, []);

  return <label className="design-picker">Design
    <select value={design} onChange={event => {
      const value = event.target.value;
      setDesign(value);
      document.documentElement.dataset.design = value;
      try { localStorage.setItem('slutupp-design', value); } catch { /* The design remains active for this page. */ }
    }}>
      {designs.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  </label>;
}
