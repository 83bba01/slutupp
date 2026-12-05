import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Integritetspolicy | SlutUpp' };

export default function PrivacyPage() {
  return <main className="information-page">
    <article>
      <h1>Integritetspolicy</h1>
      <h2>1. Inledning</h2>
      <p>Här beskriver vi SlutUpps personuppgiftsbehandling enligt dataskyddslagstiftningen.</p>
      <h2>2. Begrepp</h2>
      <p>SlutUpp är personuppgiftsansvarig. Kampanjer är namninsamlingar eller påverkansarbete. Skapare startar och deltagare skriver under. Övriga begrepp följer GDPR.</p>
      <h2>3. Godkännande</h2>
      <p>När du skapar eller skriver under godkänner du policyn och <Link href="/anvandarvillkor">användarvillkoren</Link>.</p>
      <h2>4. Personuppgifter vi behandlar</h2>
      <ul>
        <li><strong>Underskrifter:</strong> För- och efternamn, e-post för bekräftelse och uppdateringar, postnummer för geografisk analys samt offentliga kommentarer. Förnamn visas offentligt. SlutUpp v2 visar även efternamnsinitialen.</li>
        <li><strong>Kampanjskapande:</strong> Namn, eventuell profilbild, e-post, telefon, postnummer och ämnesuppgifter för publicering, administration och kontakt. Krypterade lösenord kan ingå i kontoflöden och personnummer vid donationsaktivering.</li>
        <li><strong>Donationer:</strong> Belopp och betalningssätt används för transaktionen. Betalningspartnern hanterar kort- och kontouppgifter.</li>
        <li><strong>Nyhetsbrev och informationsutskick:</strong> Namn, e-post och postnummer. Avregistrering via utskickets länk.</li>
      </ul>
      <h2>5. Lagring</h2>
      <p>Lagring följer ändamål och lagkrav. Deltagar- och skaparuppgifter sparas upp till tolv månader efter avslutad kampanj. Donationsuppgifter sparas upp till tolv månader med hänsyn till bokföringskrav. Utskicksuppgifter sparas till avregistrering.</p>
      <h2>6. Dina rättigheter</h2>
      <p>Begär tillgång, rättelse, radering av överflödiga uppgifter, begränsning eller dataportabilitet. Du kan invända, återkalla samtycke och klaga hos Integritetsskyddsmyndigheten.</p>
      <h2>7. Säkerhet och sekretess</h2>
      <p>Tekniska och organisatoriska skydd samt säkra betalningslösningar används. Behörig personal får dataskyddsutbildning och omfattas av sekretessavtal. Servrar i Göteborg omfattas av svensk lag.</p>
      <h2>8. Kontakt</h2>
      <p>Använd <Link href="/contact">kontaktsidan</Link> för frågor eller rättighetsärenden.</p>
    </article>
  </main>;
}
