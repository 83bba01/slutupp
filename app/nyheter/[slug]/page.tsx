import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { articles } from '../articles';

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = articles.find(item => item.slug === slug);
  return article ? { title: article.title + ' | SlutUpp', description: article.introduction } : {};
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = articles.find(item => item.slug === slug);
  if (!article) notFound();

  return <main className="information-page">
    <p><Link href="/nyheter">Till Nyheter och tips</Link></p>
    <article>
      <h1>{article.title}</h1>
      <time dateTime={article.publishedAt}>{new Date(article.publishedAt).toLocaleDateString('sv-SE', { dateStyle: 'long', timeZone: 'Europe/Stockholm' })}</time>
      <p>{article.introduction}</p>
      {article.sections.map(({ title, text }) => <div key={title}>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>)}
      <p><a href={'https://www.slutupp.se/' + slug + '/'}>Läs originalet på slutupp.se</a></p>
      {article.sources?.map(({ label, url }) => <p key={url}><a href={url}>{label}</a></p>)}
    </article>
  </main>;
}
