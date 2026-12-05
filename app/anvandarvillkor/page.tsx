import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Användarvillkor | SlutUpp' };

export default function TermsPage() {
  return <main className="information-page">
    <article>
      <h1>Användarvillkor</h1>
      <p>SlutUpp är en icke vinstdrivande plattform för namninsamlingar. Här sammanfattar vi våra <a href="https://www.slutupp.se/anvandarvillkor/">fullständiga användarvillkor på slutupp.se</a>.</p>
      <h2>Skapa eller skriv under</h2>
      <p>Du behöver ha fyllt 18 år, lämna korrekta uppgifter om dig själv och godkänna villkoren samt <Link href="/integritetspolicy">integritetspolicyn</Link>. Meddela SlutUpp vid misstanke om obehörig åtkomst. Informationsutskick kan avslutas via en avregistreringslänk. Bekräftelsemejlet för underskriften ingår inte i utskicken.</p>
      <h2>Publicering och användning</h2>
      <p>Du behöver ha rätt att publicera det du laddar upp. Publicerat material får användas av SlutUpp för att uppmärksamma kampanjen och plattformen enligt licensen i de fullständiga villkoren.</p>
      <p>Tjänsten är avsedd för personligt, icke-kommersiellt bruk. Företag behöver först skriftligt klartecken från SlutUpp. Personuppgifter från plattformen får inte samlas in för kommersiellt bruk. Tillgången kan tillfälligt pausas vid underhåll.</p>
      <h2>Moderering</h2>
      <p>SlutUpp kan avpublicera kampanjer och ta bort exempelvis hot, hat, diskriminering, förtal, desinformation och intrång i privatlivet. Villkoren omfattar även kampanjer som pekar ut enskilda myndighetsanställda samt möjligheten att stänga av användare vid regelbrott.</p>
    </article>
  </main>;
}
