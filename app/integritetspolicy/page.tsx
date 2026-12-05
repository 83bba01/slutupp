import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Integritetspolicy | SlutUpp' };

export default function PrivacyPage() {
  return <main className="information-page">
    <article>
      <h1>Integritetspolicy</h1>
      <h2>1. Ansvar och begrepp</h2>
      <p>SlutUpp ansvarar för personuppgiftsbehandlingen. Kampanjer omfattar namninsamlingar och annat påverkansarbete. Kampanjskaparen startar kampanjen och deltagaren skriver under. Dataskyddsbegreppen följer GDPR.</p>
      <h2>2. När policyn gäller</h2>
      <p>När du startar eller skriver under en kampanj godkänner du policyn och <Link href="/anvandarvillkor">användarvillkoren</Link>.</p>
      <h2>3. Uppgifter vi behandlar</h2>
      <ul>
        <li><strong>Underskrifter:</strong> Namn, e-post för bekräftelse och uppdateringar, postnummer för geografisk analys och eventuella kommentarer. Förnamn, efternamnsinitial och kommentarer kan visas offentligt på SlutUpp v2.</li>
        <li><strong>Kampanjskapande:</strong> Namn, eventuell profilbild, e-post, telefon, postnummer och kampanjuppgifter för publicering, administration och kontakt. Kontobaserade flöden kan även omfatta skyddade lösenord och donationsaktivering kan kräva personnummer.</li>
        <li><strong>Donationer:</strong> Belopp och betalningssätt används för transaktionen. Betalningspartnern hanterar kort- eller kontouppgifter.</li>
        <li><strong>Utskick:</strong> Namn, e-post och postnummer. Avregistrering sker via länken i utskicket.</li>
      </ul>
      <h2>4. Lagring</h2>
      <p>Kampanjuppgifter sparas upp till tolv månader efter avslutad kampanj. Donationsuppgifter sparas upp till tolv månader, med hänsyn till lagstadgad bokföring. Utskicksuppgifter sparas tills du avregistrerar dig.</p>
      <h2>5. Säkerhet och sekretess</h2>
      <p>Vi skyddar uppgifterna genom tekniska och organisatoriska åtgärder. Behörig personal omfattas av sekretess och utbildas i dataskydd. Servrarna finns i Göteborg under svensk lag.</p>
      <h2>6. Rättigheter och kontakt</h2>
      <p>Via <Link href="/contact">kontaktsidan</Link> kan du begära tillgång, rättelse, radering, begränsning eller dataportabilitet, invända mot behandling eller återkalla samtycke. Klagomål kan lämnas till Integritetsskyddsmyndigheten.</p>
    </article>
  </main>;
}
