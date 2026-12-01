import type { Metadata } from 'next';
import './globals.css';
import GoogleProvider from '@/components/GoogleProvider';

export const metadata: Metadata = {
  title: 'NextBomma — Find Your Next Watch',
  description: 'Movies, Anime & Web Series ranked by personal watchlists & taste',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900 min-h-screen">
        <GoogleProvider>{children}</GoogleProvider>
      </body>
    </html>
  );
}