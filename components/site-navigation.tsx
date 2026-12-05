import Link from 'next/link';
import { ShareIcon } from './share-icon';
import { DesignPicker } from './design-picker';

const live = 'https://www.slutupp.se';
const footerLinks = [
  ['Kontakt', '/contact'], ['Om oss', '/om-oss'], ['Integritetspolicy', '/integritetspolicy'],
  ['Användarvillkor', '/anvandarvillkor'], ['Nyheter och tips', '/nyheter'],
];

export function SiteNavigation({ staging }: { staging: boolean }) {
  return <header className="site-header">
    <nav aria-label="Huvudmeny" className="site-nav">
      <Link href="/" className="site-brand">SlutUpp</Link>
      <Link href="/kampanjer">Namninsamlingar</Link>
      <Link href="/nyheter">Nyheter och tips</Link>
      {staging && <Link href="/kampanj/parker-for-alla-test">Testkampanj</Link>}
      {staging && <DesignPicker />}
      <Link href="/kampanj/skapa" className="site-cta">Skapa namninsamling</Link>
    </nav>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer">
    <div className="footer-inner">
      <div>
        <Link href="/" className="site-brand">SlutUpp</Link>
        <p>SlutUpp är en demokratisk plattform där du kan starta en namninsamling, samla stöd för en fråga eller skriva under en kampanj du vill stödja.</p>
        <p><a className="footer-social-link" href="https://www.facebook.com/profile.php?id=61584201713613"><ShareIcon name="facebook" /> SlutUpp på Facebook</a></p>
        <small>© {new Date().getFullYear()} SlutUpp</small>
      </div>
      <nav aria-label="Sidfotslänkar">
        {footerLinks.map(([label, path]) => <Link key={path} href={path}>{label}</Link>)}
        <a href={live + '/namninsamling/'}>Vad är en namninsamling online?</a>
      </nav>
    </div>
  </footer>;
}

export function HomeLinks() {
  return <div className="home-links">
    <p><Link href="/kampanjer">Utforska namninsamlingarna</Link></p>
    {process.env.SLUTUPP_STAGING === '1' && <>
      <p><Link href="/kampanj/parker-for-alla-test">Öppna testkampanjen med 30 000 underskrifter</Link></p>
      <p><Link href="/admin">Admin dashboard</Link></p>
    </>}
  </div>;
}
