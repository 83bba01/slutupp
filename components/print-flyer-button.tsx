'use client';

import { ShareIcon } from './share-icon';

export function PrintFlyerButton() {
  return <button type="button" onClick={() => window.print()}><ShareIcon name="print" /> Skriv ut flyer</button>;
}
