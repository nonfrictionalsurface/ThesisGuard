import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ThesisGuard - Autonomous Equity Research & Risk Desk',
  description: 'Citation-locked, manipulation-resistant multi-agent equity research for NIFTY 50 with a Rs 10,00,000 paper portfolio.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}