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
  metadataBase: new URL('https://intake-rescue.tinatsntx.chatgpt.site'),
  title: 'Intake Rescue — Recovery workspace',
  description:
    'A human-controlled recovery queue for stalled behavioral-health intake requests, demonstrated with synthetic data.',
  openGraph: {
    title: 'Intake Rescue',
    description: 'No request for care disappears unnoticed.',
    images: [{ url: '/og.png', width: 1536, height: 1024, alt: 'Intake Rescue recovery queue' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Intake Rescue',
    description: 'No request for care disappears unnoticed.',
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
