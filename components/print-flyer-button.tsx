'use client';

export function PrintFlyerButton() {
  return <button type="button" onClick={() => window.print()}>Skriv ut flyer</button>;
}
