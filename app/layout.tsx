import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://accessible-action-mode-returns.tinatsntx.chatgpt.site'),
  title: 'Accessible Action Mode — Returns & Exchanges',
  description:
    'Describe a complex return once, review one exact plan, and approve only when it is right.',
  icons: { icon: '/favicon.svg' },
  openGraph: {
    title: 'Accessible Action Mode — Returns & Exchanges',
    description: 'Say what you need. Review one clear plan. Approve when ready.',
    images: ['/og.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Accessible Action Mode — Returns & Exchanges',
    description: 'Say what you need. Review one clear plan. Approve when ready.',
    images: ['/og.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
