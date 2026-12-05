import type { Metadata } from 'next';
import Link from 'next/link';
import { articles } from './articles';

export const metadata: Metadata = { title: 'Nyheter och tips | SlutUpp' };

export default function NewsPage() {
  return <main className="information-page">
    <h1>Nyheter och tips</h1>
    {articles.map(({ title, introduction, slug, publishedAt }) => <article key={slug}>
      <h2><Link href={'/nyheter/' + slug}>{title}</Link></h2>
      <time dateTime={publishedAt}>{new Date(publishedAt).toLocaleDateString('sv-SE', { dateStyle: 'long', timeZone: 'Europe/Stockholm' })}</time>
      <p>{introduction}</p>
    </article>)}
  </main>;
}
