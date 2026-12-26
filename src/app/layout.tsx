
import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from '@/contexts/ThemeContext';
import { PreferencesProvider } from '@/contexts/PreferencesContext';
import { CloudflareAnalytics } from '@/components/CloudflareAnalytics';
import { CitaSync } from '@/components/cita/CitaSync';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.lyricsleap.com'),
  title: {
    default: 'LyricsLeap - Learn Languages with Music & Stories',
    template: `%s | LyricsLeap`,
  },
  description: 'Explore languages like Spanish through lyrics and stories with interactive translations, cultural insights, and flashcards.',
  openGraph: {
    title: 'LyricsLeap - Learn Languages with Music & Stories',
    description: 'Interactive language learning through music and text analysis.',
    url: 'https://www.lyricsleap.com',
    siteName: 'LyricsLeap',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LyricsLeap - Learn Languages with Music & Stories',
    description: 'Interactive language learning through music and text analysis.',
    images: ['/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased min-h-screen flex flex-col">
        <ThemeProvider>
          <PreferencesProvider>
            {children}
            <Toaster />
            <CitaSync />
          </PreferencesProvider>
        </ThemeProvider>
        <CloudflareAnalytics />
      </body>
    </html>
  );
}
