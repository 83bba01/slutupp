import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Om oss | SlutUpp' };

export default function AboutPage() {
  return <main className="information-page">
    <article>
      <h1>Om SlutUpp</h1>
      <p>På SlutUpp kan du starta en namninsamling, samla stöd för en fråga eller skriva under för en förändring du vill se.</p>
      <h2>Vår vision</h2>
      <p>Vi vill göra det enklare att gå från idé till handling. En namninsamling kan samla grannar kring en lokal fråga eller ge människor i hela landet en gemensam röst.</p>
      <h2>Vem står bakom SlutUpp?</h2>
      <p>SlutUpp grundades av Babak, som till vardags arbetar som kirurg i Stockholm. Han startade plattformen för att fler skulle kunna lyfta frågor de bryr sig om och hitta andra som vill driva dem vidare.</p>
      <p><Link href="/kampanj/skapa">Skapa en namninsamling</Link> · <Link href="/contact">Kontakta oss</Link></p>
    </article>
  </main>;
}
