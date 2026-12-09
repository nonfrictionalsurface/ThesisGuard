import './globals.css';
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import LogoReveal from '../components/brand/LogoReveal';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'ThesisGuard - Autonomous Equity Research & Risk Desk',
  description: 'Citation-locked, manipulation-resistant multi-agent equity research for NIFTY 50 with a Rs 10,00,000 paper portfolio.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body>
        <LogoReveal />
        <a href="#main-content" className="tg-sr">Skip to main content</a>
        <header className="site-header" style={{ borderBottom: '1px solid var(--tg-line)', padding: '12px 0', background: 'var(--tg-surface)' }}>
          <div className="wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 24px' }}>
            <span style={{ fontWeight: 700, fontSize: '16px', color: 'var(--tg-text)' }}>ThesisGuard</span>
            <span className="tg-badge tg-badge--live" aria-label="System Status: Online">System Online</span>
          </div>
        </header>
        <main id="main-content" role="main" style={{ paddingTop: '24px' }}>
          {children}
        </main>
      </body>
    </html>
  );
}