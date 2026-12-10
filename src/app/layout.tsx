export const runtime = 'nodejs';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { Splash } from '@/components/brand/LogoReveal';
import AppShell from '@/components/AppShell';
import { loadBaselineBundle } from '@/lib/baseline-loader';
import '@/styles/thesisguard.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'ThesisGuard — Intelligence You Can Verify',
  description:
    'Citation-locked, manipulation-resistant multi-agent equity research desk and ₹10,00,000 paper portfolio for Nifty 50.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const baseline = loadBaselineBundle();

  return (
    <html lang="en" className={inter.variable + ' ' + mono.variable}>
      <body>
        <a href="#main-content" className="tg-sr">
          Skip to main content
        </a>
        <Splash />
        <AppShell baseline={baseline}>{children}</AppShell>
      </body>
    </html>
  );
}