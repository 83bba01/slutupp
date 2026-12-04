import Link from 'next/link';

const homeLinks = [
  { href: '/kampanjer', label: 'Lista kampanjer' },
  { href: '/kampanj/testkampanj', label: 'Öppna testkampanjen' },
  { href: '/kampanj/skapa', label: 'Skapa en testkampanj' },
  { href: '/admin', label: 'Admin dashboard' },
];

export function DesktopNavigation() {
  return <header className="site-header">
    <nav aria-label="Huvudmeny" className="site-nav">
      <Link href="/" className="site-brand">SlutUpp</Link>
      {homeLinks.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
    </nav>
  </header>;
}

export function HomeLinks() {
  return <div className="home-links">
    {homeLinks.map(({ href, label }) => <p key={href}><Link href={href}>{label}</Link></p>)}
  </div>;
}
