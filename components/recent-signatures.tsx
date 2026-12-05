'use client';

import { useState } from 'react';
import { ShareIcon } from './share-icon';

type Signature = { id: string; name: string; date: string; elapsed: string };
const pageSize = 2;

export function RecentSignatures({ signatures, sidebar = false }: { signatures: Signature[]; sidebar?: boolean }) {
  const [page, setPage] = useState(0);
  const lastPage = Math.ceil(signatures.length / pageSize) - 1;
  const currentPage = Math.min(page, lastPage);

  const items = signatures.map(signature => <li key={signature.id}>
    <strong>{signature.name}</strong><time dateTime={signature.date}>{signature.elapsed}</time>
  </li>);
  const headingId = sidebar ? 'sidebar-recent-signatures-title' : 'recent-signatures-title';
  const listId = sidebar ? 'sidebar-recent-signatures-list' : 'recent-signatures-list';
  const Heading = sidebar ? 'h3' : 'h2';

  const previous = <button type="button" className="signature-page-button" aria-label="Nyare underskrifter" aria-controls={listId}
    disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ShareIcon name="previous" /></button>;
  const next = <button type="button" className="signature-page-button" aria-label="Äldre underskrifter" aria-controls={listId}
    disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}><ShareIcon name="next" /></button>;
  const list = <ul className="recent-signatures-page" id={listId} aria-live="polite">
    {items.slice(currentPage * pageSize, (currentPage + 1) * pageSize)}
  </ul>;

  return <section className={sidebar ? 'sidebar-signatures' : 'campaign-recent-signatures'} aria-labelledby={headingId}>
    <div className="recent-signatures-header">
      <Heading id={headingId}>Senaste underskrifter</Heading>
      {!sidebar && lastPage > 0 && <div className="signature-pagination">{previous}{next}</div>}
    </div>
    {sidebar && lastPage > 0
      ? <div className="sidebar-signature-controls">{previous}{list}{next}</div>
      : list}
    {!sidebar && <ul className="recent-signatures recent-signatures-mobile" tabIndex={0} aria-labelledby={headingId}>{items}</ul>}
  </section>;
}
