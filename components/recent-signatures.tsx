'use client';

import { useRef, type PointerEvent } from 'react';

type Signature = { id: string; name: string; date: string; elapsed: string };

export function RecentSignatures({ signatures, sidebar = false }: { signatures: Signature[]; sidebar?: boolean }) {
  const drag = useRef<{ id: number; x: number; left: number } | null>(null);
  const headingId = sidebar ? 'sidebar-recent-signatures-title' : 'recent-signatures-title';
  const listId = sidebar ? 'sidebar-recent-signatures-list' : 'recent-signatures-list';
  const Heading = sidebar ? 'h3' : 'h2';

  function startDrag(event: PointerEvent<HTMLUListElement>) {
    const list = event.currentTarget;
    if (event.pointerType !== 'mouse' || event.button !== 0 || list.scrollWidth <= list.clientWidth) return;
    drag.current = { id: event.pointerId, x: event.clientX, left: list.scrollLeft };
    list.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLUListElement>) {
    const current = drag.current;
    if (current?.id === event.pointerId) {
      event.currentTarget.scrollLeft = current.left + current.x - event.clientX;
    }
  }

  function endDrag(event: PointerEvent<HTMLUListElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  return <section className={sidebar ? 'sidebar-signatures' : 'campaign-recent-signatures'} aria-labelledby={headingId}>
    <div className="recent-signatures-header"><Heading id={headingId}>Senaste underskrifter</Heading></div>
    <ul className="recent-signatures" id={listId} tabIndex={0} aria-labelledby={headingId}
      onPointerDown={startDrag} onPointerMove={moveDrag} onLostPointerCapture={endDrag}>
      {signatures.map(signature => <li key={signature.id}>
        <strong>{signature.name}</strong><time dateTime={signature.date}>{signature.elapsed}</time>
      </li>)}
    </ul>
  </section>;
}
