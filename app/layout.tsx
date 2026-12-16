import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: 'SentinelOS', description: 'Monitoring dan keamanan host' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, background: '#0b1020', color: '#e6e9f2' }}>
        <main style={{ maxWidth: 960, margin: '0 auto', padding: '2rem 1rem' }}>{children}</main>
      </body>
    </html>
  );
}
