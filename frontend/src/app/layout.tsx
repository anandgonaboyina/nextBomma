import type { Metadata } from 'next';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'NextBomma — Find Your Next Movie, Anime & Web Series',
    template: '%s | NextBomma',
  },
  description:
    'Discover, rate, review, and curate your personal watchlist for Movies, Anime, and Web Series.',
  openGraph: {
    title: 'NextBomma — Find Your Next Movie, Anime & Web Series',
    description:
      'Discover, rate, review, and curate your personal watchlist for Movies, Anime, and Web Series.',
    siteName: 'NextBomma',
    images: ['/branding/logo.png'],
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        <GoogleOAuthProvider
          clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''}
        >
          {children}
        </GoogleOAuthProvider>
      </body>
    </html>
  );
}