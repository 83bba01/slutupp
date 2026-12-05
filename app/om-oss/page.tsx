import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Om oss | SlutUpp' };

export default function AboutPage() {
  return <main className="information-page">
    <article>
      <h1>Tusen röster hörs högre än en!</h1>
      <h2>Vår vision</h2>
      <p>SlutUpp är en demokratisk plattform för dig som vill samla människor kring en fråga. Här kan du starta en namninsamling, få stöd för ett initiativ eller själv skriva under. Vi är helt politiskt och religiöst obundna.</p>
      <p>Vi tror att en idé från en enda person kan växa till en rörelse. Därför vill vi göra det lättare att gå från idé till handling, både när en fråga berör ett kvarter och när den angår hela landet. Fler ska kunna göra sina röster hörda och påverka det samhälle de lever i.</p>
      <h2>Vem ligger bakom SlutUpp?</h2>
      <p>Jag heter Babak och arbetar till vardags som kirurg i Stockholm. Jag startade SlutUpp för att människor ska kunna lyfta frågor de bryr sig om, hitta andra som delar deras engagemang och tillsammans driva fram förändring.</p>
      <p><Link href="/kampanj/skapa">Skapa en namninsamling</Link> · <Link href="/contact">Kontakta oss</Link></p>
    </article>
  </main>;
}
