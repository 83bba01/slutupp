import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Användarvillkor | SlutUpp' };

export default function TermsPage() {
  return <main className="information-page">
    <article>
      <h1>Användarvillkor</h1>
      <h2>1. Om tjänsten</h2>
      <p>SlutUpp är en icke vinstdrivande tjänst för kampanjer, underskrifter och donationer. Användning förutsätter godkända villkor.</p>
      <h2>2. Godkännande</h2>
      <p>Du bekräftar att du fyllt 18 år, lämnar korrekta egna uppgifter och godkänner villkoren samt <Link href="/integritetspolicy">integritetspolicyn</Link>.</p>
      <h2>3. Skapa en kampanj</h2>
      <p>Kampanjskapare registrerar sina uppgifter och ansvarar för sin åtkomst och aktivitet. På v2 verifieras åtkomsten via e-post. Anmäl misstänkt obehörig användning genast. Skador därav omfattas inte av SlutUpps ansvar.</p>
      <h2>4. Skriv under</h2>
      <p>Inget konto krävs. Avregistreringslänkar gäller utskick med undantag för underskriftens bekräftelsemejl.</p>
      <h2>5. Ditt material</h2>
      <p>Du ska ha publiceringsrätt. SlutUpp får en global, icke-exklusiv, royaltyfri licens att använda, kopiera, publicera och distribuera materialet för kampanjens och plattformens marknadsföring, även via sociala medier, sökmotorer och framtida kanaler.</p>
      <h2>6. Användning och tillgänglighet</h2>
      <p>Tjänsten är för personligt, icke-kommersiellt bruk. Företag behöver skriftligt förhandsgodkännande. Kommersiell personuppgiftsinsamling förbjuds. Kampanjer godkänns inte automatiskt. SlutUpp kan neka publicering eller avpublicera utan förvarning och motivering, samt pausa tjänsten för underhåll.</p>
      <h2>7. Moderering</h2>
      <p>SlutUpp kan ta bort olagligt, kränkande eller hotfullt innehåll, våldsuppmaningar, hat, diskriminering, förtal, desinformation, integritetsintrång och innehåll som äventyrar någon eller bryter mot riktlinjerna. Kampanjer som pekar ut myndighetsanställda för myndighetsutövning eller privatliv tas bort. Regelbrott kan medföra avstängning utan förvarning.</p>
      <p>Villkoren kan uppdateras. Läs dem regelbundet.</p>
    </article>
  </main>;
}
