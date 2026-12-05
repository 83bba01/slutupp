import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Användarvillkor | SlutUpp' };

export default function TermsPage() {
  return <main className="information-page">
    <article>
      <h1>Användarvillkor</h1>
      <p>Här är en översikt över vad som gäller när du skapar eller skriver under en namninsamling på SlutUpp.</p>
      <h2>Skapa eller skriv under</h2>
      <p>Du behöver ha fyllt 18 år och lämna korrekta uppgifter om dig själv. På SlutUpp v2 hanteras åtkomst till kampanjen via e-post.</p>
      <h2>Innehåll och användning</h2>
      <p>Publicera bara text och bilder som du har rätt att använda. SlutUpp får använda publicerat material för att uppmärksamma kampanjen och plattformen enligt de fullständiga villkoren. Företag behöver SlutUpps skriftliga godkännande innan de lägger upp en kampanj.</p>
      <h2>Moderering</h2>
      <p>SlutUpp kan ta bort innehåll som exempelvis är hotfullt, olagligt, diskriminerande eller kränker någons privatliv. Du kan rapportera kampanjer och kommentarer.</p>
      <p><a href="https://www.slutupp.se/anvandarvillkor/">Läs de fullständiga användarvillkoren på slutupp.se</a></p>
    </article>
  </main>;
}
