'use client';

import { useEffect, useState } from 'react';

const designGroups: { label: string; options: [string, string][] }[] = [
  { label: 'SlutUpp', options: [
    ['nordisk', 'Nordisk'], ['skogsro', 'Skogsro'], ['kustlinje', 'Kustlinje'],
    ['redaktion', 'Redaktion'], ['solvarm', 'Solvarm'], ['iris', 'Iris'],
    ['medborgare', 'Medborgare'], ['lerjord', 'Lerjord'], ['nattljus', 'Nattljus'], ['klarhet', 'Klarhet'],
  ] },
  { label: 'Riksdagspartier', options: [
    ['parti-c', 'Centerpartiet'], ['parti-kd', 'Kristdemokraterna'], ['parti-l', 'Liberalerna'],
    ['parti-mp', 'Miljöpartiet'], ['parti-m', 'Moderaterna'], ['parti-s', 'Socialdemokraterna'],
    ['parti-sd', 'Sverigedemokraterna'], ['parti-v', 'Vänsterpartiet'],
  ] },
  { label: 'SHL 2026/27', options: [
    ['shl-bjorkloven', 'Björklöven'], ['shl-brynas', 'Brynäs IF'], ['shl-djurgarden', 'Djurgårdens IF'],
    ['shl-frolunda', 'Frölunda HC'], ['shl-farjestad', 'Färjestad BK'], ['shl-hv71', 'HV71'],
    ['shl-linkoping', 'Linköping HC'], ['shl-lulea', 'Luleå Hockey'], ['shl-malmo', 'Malmö Redhawks'],
    ['shl-rogle', 'Rögle BK'], ['shl-skelleftea', 'Skellefteå AIK'], ['shl-timra', 'Timrå IK'],
    ['shl-vaxjo', 'Växjö Lakers'], ['shl-orebro', 'Örebro Hockey'],
  ] },
];

export function DesignPicker() {
  const [design, setDesign] = useState('nordisk');
  useEffect(() => {
    const saved = document.documentElement.dataset.design;
    if (saved && designGroups.some(group => group.options.some(([key]) => key === saved))) setDesign(saved);
  }, []);

  return <label className="design-picker">Design
    <select value={design} onChange={event => {
      const value = event.target.value;
      setDesign(value);
      document.documentElement.dataset.design = value;
      try { localStorage.setItem('slutupp-design', value); } catch { /* The design remains active for this page. */ }
    }}>
      {designGroups.map(group => <optgroup key={group.label} label={group.label}>
        {group.options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </optgroup>)}
    </select>
  </label>;
}
