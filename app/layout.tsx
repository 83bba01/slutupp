import "./globals.css";
import { DesktopNavigation } from '../components/site-navigation';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'SlutUpp – staging',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="sv"><body><DesktopNavigation />{children}</body></html>;
}
