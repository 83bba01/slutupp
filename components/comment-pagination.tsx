'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import { ShareIcon } from './share-icon';

export function CommentPagination({ page, previous, next }: {
  page: number; previous: string | null; next: string | null;
}) {
  const nav = useRef<HTMLElement>(null);
  const position = useRef<{ page: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const saved = position.current;
    const element = nav.current;
    if (!saved || !element || saved.page === page) return;
    position.current = null;

    if (window.matchMedia('(min-width: 52rem)').matches) {
      window.scrollBy({ top: element.getBoundingClientRect().top - saved.top, behavior: 'instant' });
    } else {
      document.getElementById('kommentarer')?.scrollIntoView();
    }
  }, [page]);

  function rememberPosition() {
    if (nav.current) position.current = { page, top: nav.current.getBoundingClientRect().top };
  }

  return <nav ref={nav} className="comment-pagination" aria-label="Bläddra bland kommentarer">
    {previous
      ? <Link href={previous} scroll={false} onNavigate={rememberPosition}><ShareIcon name="previous" />Nyare</Link>
      : <span aria-disabled="true"><ShareIcon name="previous" />Nyare</span>}
    {next
      ? <Link href={next} scroll={false} onNavigate={rememberPosition}>Äldre<ShareIcon name="next" /></Link>
      : <span aria-disabled="true">Äldre<ShareIcon name="next" /></span>}
  </nav>;
}
