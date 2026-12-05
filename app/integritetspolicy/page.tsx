import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Integritetspolicy | SlutUpp' };

export default function PrivacyPage() {
  return <main className="information-page">
    <article>
      <h1>Integritetspolicy</h1>
      <p>Här är en översikt över hur SlutUpp hanterar personuppgifter.</p>
      <h2>När du skriver under</h2>
      <p>SlutUpp använder dina kontaktuppgifter för att hantera och bekräfta underskriften. Din e-postadress visas aldrig på kampanjsidan. På SlutUpp v2 kan ditt förnamn och din efternamnsinitial visas bland de senaste underskrifterna. Om du lämnar en kommentar visas den med ditt förnamn.</p>
      <h2>När du skapar en kampanj eller kontaktar oss</h2>
      <p>Vi använder din e-postadress för att kommunicera med dig om kampanjen eller svara på ditt meddelande. Uppgifter som du anger för att presentera kampanjen, som arrangörens namn och profilbild, kan visas på kampanjsidan.</p>
      <h2>Utskick och dina rättigheter</h2>
      <p>Du kan välja om du vill få kampanjuppdateringar och använda avregistreringslänken i utskicken. Via <Link href="/contact">kontaktsidan</Link> kan du fråga vilka uppgifter vi har om dig och begära ändringar eller radering.</p>
      <p><a href="https://www.slutupp.se/integritetspolicy/">Läs den fullständiga integritetspolicyn på slutupp.se</a></p>
    </article>
  </main>;
}
