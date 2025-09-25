import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

if (process.env.NODE_ENV !== 'production') {
  process.on('uncaughtException', (error) => {
    console.error('[frontend] uncaughtException', error);
  });
  process.on('unhandledRejection', (reason) => {
    console.error('[frontend] unhandledRejection', reason);
  });
}

export const metadata: Metadata = {
  title: '心理量表测评平台',
  description: '提供 SAS、SDS、SCL-90 的匿名心理测评体验',
  icons: [{ rel: 'icon', url: '/favicon.ico' }],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hans">
      <body>
        <div className="app-shell">{children}</div>
      </body>
    </html>
  );
}
