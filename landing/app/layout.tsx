import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pagga — Legal & Banking for Crypto Companies',
  description:
    'AI-powered contracts, e-signatures, unified crypto + fiat financial analytics, and team collaboration. Built for crypto-native businesses.',
  openGraph: {
    title: 'Pagga',
    description: 'Legal & Banking for Crypto Companies',
    images: ['/logo.png'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
