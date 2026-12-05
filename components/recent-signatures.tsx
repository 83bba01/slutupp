'use client';

import { useEffect, useRef, useState } from 'react';
import { ShareIcon } from './share-icon';

type Signature = { id: string; name: string; date: string; elapsed: string };

export function RecentSignatures({ signatures, sidebar = false }: { signatures: Signature[]; sidebar?: boolean }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });
  const headingId = sidebar ? 'sidebar-recent-signatures-title' : 'recent-signatures-title';
  const listId = sidebar ? 'sidebar-recent-signatures-list' : 'recent-signatures-list';
  const Heading = sidebar ? 'h3' : 'h2';

  function updateEdges(list: HTMLUListElement) {
    const atStart = list.scrollLeft <= 1;
    const atEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 1;
    setEdges(current => current.atStart === atStart && current.atEnd === atEnd ? current : { atStart, atEnd });
  }

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    updateEdges(list);
    const observer = new ResizeObserver(() => updateEdges(list));
    observer.observe(list);
    return () => observer.disconnect();
  }, [signatures.length]);

  function move(direction: -1 | 1) {
    const list = listRef.current;
    if (!list || list.children.length < 2) return;

    const step = list.children[1].getBoundingClientRect().left - list.children[0].getBoundingClientRect().left;
    if (step <= 0) return;
    const cardsPerStep = Math.max(1, Math.floor(list.clientWidth / step));
    list.scrollBy({
      left: direction * cardsPerStep * step,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  return <section className={sidebar ? 'sidebar-signatures' : 'campaign-recent-signatures'} aria-labelledby={headingId}>
    <div className="recent-signatures-header">
      <Heading id={headingId}>Senaste underskrifter</Heading>
      {signatures.length > 1 && <div className="signature-pagination">
        <button type="button" className="signature-page-button" aria-label="Nyare underskrifter" aria-controls={listId}
          disabled={edges.atStart} onClick={() => move(-1)}><ShareIcon name="previous" /></button>
        <button type="button" className="signature-page-button" aria-label="Äldre underskrifter" aria-controls={listId}
          disabled={edges.atEnd} onClick={() => move(1)}><ShareIcon name="next" /></button>
      </div>}
    </div>
    <ul className="recent-signatures" id={listId} ref={listRef} tabIndex={0} aria-labelledby={headingId}
      onScroll={event => updateEdges(event.currentTarget)}>
      {signatures.map(signature => <li key={signature.id}>
        <strong>{signature.name}</strong><time dateTime={signature.date}>{signature.elapsed}</time>
      </li>)}
    </ul>
  </section>;
}
