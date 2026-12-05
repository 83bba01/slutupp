'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ShareIcon } from './share-icon';

export function CampaignContactDialog({ openOnLoad, children }: { openOnLoad: boolean; children: ReactNode }) {
  const panel = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    if (openOnLoad && panel.current && !panel.current.open) panel.current.showModal();
  }, [openOnLoad]);

  return <>
    <button className="campaign-contact-trigger" type="button" aria-label="Kontakt med kampanjägaren"
      aria-haspopup="dialog" aria-controls="kontakta-kampanjagaren" onClick={() => panel.current?.showModal()}>
      <ShareIcon name="email" /> Kontakt
    </button>
    <dialog ref={panel} id="kontakta-kampanjagaren" className="campaign-contact-panel" aria-labelledby="campaign-contact-title"
      onPointerDown={event => { pressedBackdrop.current = event.target === event.currentTarget; }}
      onClick={event => {
        if (pressedBackdrop.current && event.target === event.currentTarget) event.currentTarget.close();
        pressedBackdrop.current = false;
      }}>
      <div className="campaign-contact-content">
        <button type="button" className="campaign-contact-close" aria-label="Stäng kontaktformuläret"
          autoFocus onClick={() => panel.current?.close()}><ShareIcon name="close" /></button>
        <h2 id="campaign-contact-title">Kontakta kampanjägaren</h2>
        {children}
      </div>
    </dialog>
  </>;
}
