import './globals.css';
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';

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
        <a href="#main-content" className="tg-sr">Skip to main content</a>
        <header className="site-header">
          <div className="wrap">
            <span className="logo">ThesisGuard</span>
            <span className="status-badge" aria-label="System Status: Online">System Online</span>
          </div>
        </header>
        <main id="main-content" role="main">
          {children}
        </main>
      </body>
    </html>
  );
}