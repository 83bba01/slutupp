import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Vad är en namninsamling online? | SlutUpp' };

export default function PetitionGuidePage() {
  return <main className="information-page">
    <article>
      <h1>Vad är en namninsamling online?</h1>
      <p>En namninsamling samlar stöd för en fråga och visar beslutsfattare att fler vill se en förändring. När du startar en kampanj på SlutUpp får den en sida där besökare kan skriva under.</p>
      <h2>Så sprider du din namninsamling</h2>
      <p>Dela kampanjlänken via e-post, sociala medier, WhatsApp eller sms. Du kan också skriva ut en flyer på A4 och sätta upp den där människor berörs av frågan. Flyerns QR-kod går direkt till kampanjen.</p>
      <h2>Namninsamlingar genom historien</h2>
      <p>Under 1913–1914 samlade LKPR in omkring 350 000 underskrifter för kvinnlig rösträtt. Riksarkivet har digitaliserat insamlingen. Två internationella exempel är Greenpeace kampanj för Arktis och den globala kampanjen mot barnarbete, som båda samlade stöd från miljontals människor.</p>
      <p><Link href="/kampanj/skapa">Skapa en namninsamling</Link> · <Link href="/nyheter">Fler tips om namninsamlingar</Link></p>
    </article>
  </main>;
}
