import './globals.css';
import './designs.css';
import { SiteNavigation, SiteFooter } from '../components/site-navigation';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'SlutUpp – staging',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const staging = process.env.SLUTUPP_STAGING === '1';
  return <html lang="sv" suppressHydrationWarning><body>
    {staging && <script dangerouslySetInnerHTML={{ __html: "try{document.documentElement.dataset.design=localStorage.getItem('slutupp-design')||'nordisk'}catch{}" }} />}
    <SiteNavigation staging={staging} />
    {children}
    <SiteFooter />
  </body></html>;
}
