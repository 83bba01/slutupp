import Link from 'next/link';

export default function Home() {
  return <main>
    <h1>SlutUpp – staging</h1>
    <p>Testmiljön kör Next.js hos Oderland.</p>
    <p><Link href="/admin">Admin dashboard</Link></p>
    <p><Link href="/kampanjer">Lista kampanjer</Link></p>
    <p><Link href="/kampanj/testkampanj">Öppna testkampanjen</Link></p>
    <p><Link href="/kampanj/skapa">Skapa en testkampanj</Link></p>
  </main>;
}
