'use client';

import { useState } from 'react';
import { ShareIcon } from './share-icon';

type Signature = { id: string; name: string; date: string; elapsed: string };
const pageSize = 2;

export function RecentSignatures({ signatures }: { signatures: Signature[] }) {
  const [page, setPage] = useState(0);
  const lastPage = Math.ceil(signatures.length / pageSize) - 1;
  const currentPage = Math.min(page, lastPage);

  const items = signatures.map(signature => <li key={signature.id}>
    <strong>{signature.name}</strong><time dateTime={signature.date}>{signature.elapsed}</time>
  </li>);

  return <section className="campaign-recent-signatures" aria-labelledby="recent-signatures-title">
    <div className="recent-signatures-header">
      <h2 id="recent-signatures-title">Senaste underskrifter</h2>
      {lastPage > 0 && <div className="signature-pagination">
        <button type="button" aria-label="Nyare underskrifter" aria-controls="recent-signatures-list"
          disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ShareIcon name="previous" /></button>
        <button type="button" aria-label="Äldre underskrifter" aria-controls="recent-signatures-list"
          disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}><ShareIcon name="next" /></button>
      </div>}
    </div>
    <ul className="recent-signatures-page" id="recent-signatures-list" aria-live="polite">
      {items.slice(currentPage * pageSize, (currentPage + 1) * pageSize)}
    </ul>
    <ul className="recent-signatures recent-signatures-mobile" tabIndex={0} aria-labelledby="recent-signatures-title">{items}</ul>
  </section>;
}
