import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Nyheter och tips | SlutUpp' };

const articles = [
  {
    title: 'Fem steg till en bättre namninsamling',
    description: 'En guide till att starta en namninsamling, engagera fler och samla stöd för din fråga.',
    path: 'sa-lyckas-du-med-din-namninsamling-5-enkla-steg',
  },
  {
    title: 'Skatt vid donationer',
    description: 'En introduktion till frågor om gåvor, beskattning och skattereduktion.',
    path: 'skatt-vid-donationer-sa-sager-skatteverkets-regler',
  },
];

export default function NewsPage() {
  return <main className="information-page">
    <h1>Nyheter och tips</h1>
    {articles.map(({ title, description, path }) => <article key={path}>
      <h2><a href={'https://www.slutupp.se/' + path + '/'}>{title}</a></h2>
      <time dateTime="2025-04-24">24 april 2025</time>
      <p>{description}</p>
    </article>)}
  </main>;
}
