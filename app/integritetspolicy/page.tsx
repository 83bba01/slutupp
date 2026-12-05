import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Integritetspolicy | SlutUpp' };

export default function PrivacyPage() {
  return <main className="information-page">
    <article>
      <h1>Integritetspolicy</h1>
      <p>SlutUpp ansvarar för personuppgifterna som behandlas på plattformen. Översikten bygger på vår <a href="https://www.slutupp.se/integritetspolicy/">fullständiga integritetspolicy på slutupp.se</a>.</p>
      <h2>Underskrifter och kampanjer</h2>
      <p>SlutUpp behandlar namn, e-post, postnummer och eventuella kommentarer. E-post används för bekräftelser och valda uppdateringar. Postnummer hjälper oss förstå var stödet finns. Kommentarer kan visas offentligt. På SlutUpp v2 kan också förnamn och efternamnsinitial visas bland underskrifterna.</p>
      <p>Kampanjskapares kontaktuppgifter, eventuella profilbild och kampanjuppgifter används för publicering, administration och kommunikation. Den fullständiga policyn beskriver också kontouppgifter och vilka uppgifter som kan behövas för att aktivera donationer.</p>
      <h2>Donationer, utskick och lagring</h2>
      <p>Betalningspartnern hanterar kort- eller kontouppgifter vid donationer. Den publicerade policyn anger upp till tolv månaders lagring efter kampanjens slut för deltagar- och skaparuppgifter. Donationsuppgifter kan behöva sparas enligt lag. Utskick kan avslutas via avregistreringslänken.</p>
      <h2>Säkerhet och dina rättigheter</h2>
      <p>SlutUpp skyddar uppgifterna och begränsar åtkomsten till behöriga. Du kan be om tillgång, rättelse, radering, begränsning eller dataportabilitet, invända mot behandling eller återkalla samtycke. Kontakta oss via <Link href="/contact">kontaktsidan</Link>. Du kan också lämna klagomål till Integritetsskyddsmyndigheten.</p>
    </article>
  </main>;
}
