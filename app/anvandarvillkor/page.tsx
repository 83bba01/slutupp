import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Användarvillkor | SlutUpp' };

export default function TermsPage() {
  return <main className="information-page">
    <article>
      <h1>Användarvillkor</h1>
      <h2>1. Användning av SlutUpp</h2>
      <p>SlutUpp är en icke vinstdrivande tjänst för kampanjer, underskrifter och donationer. Den är avsedd för personligt, icke-kommersiellt bruk. Företag behöver skriftligt förhandsgodkännande. Kommersiell insamling av personuppgifter är förbjuden.</p>
      <h2>2. Skapa och skriva under</h2>
      <p>Du ska ha fyllt 18 år, lämna korrekta egna uppgifter och godkänna villkoren samt <Link href="/integritetspolicy">integritetspolicyn</Link>. Kampanjskapare ansvarar för säkerheten kring sin åtkomst och ska omgående rapportera obehörig användning. SlutUpp ansvarar inte för skador till följd av sådan användning. Underskrifter kräver inget konto. Avregistrering gäller informationsutskick, medan bekräftelsemejl skickas när du skriver under.</p>
      <h2>3. Rättigheter till publicerat material</h2>
      <p>Publicera enbart material du har rätt att använda. Vid publicering ger du SlutUpp en global, icke-exklusiv och royaltyfri licens att använda, återge, publicera och sprida materialet för kampanjens och plattformens marknadsföring, inklusive i nuvarande och framtida digitala kanaler.</p>
      <h2>4. Moderering och tillgänglighet</h2>
      <p>En kampanj kan nekas eller avpubliceras utan förvarning eller motivering. SlutUpp kan blockera användare och ta bort olagligt eller kränkande innehåll, hot, uppmaningar till våld, hat eller diskriminering, förtal, desinformation, integritetsintrång och innehåll som äventyrar någons säkerhet eller bryter mot riktlinjerna. Kampanjer som pekar ut myndighetsanställda för deras myndighetsutövning eller privatliv tas bort.</p>
      <p>Tjänsten kan pausas för underhåll utan förvarning. Villkoren kan uppdateras.</p>
    </article>
  </main>;
}
