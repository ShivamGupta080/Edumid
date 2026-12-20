import type { Metadata } from 'next';
import './globals.css';
import '@/styles/m3_console.css';

export const metadata: Metadata = {
  title: 'EdumID Console',
  description: 'EdumID M1 — school ID & operations platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Icon system only — Material Symbols is a ligature font that cannot be
            self-hosted without its full subset, so it stays on the CDN.
            Body/display type (Inter + Space Grotesk) is SELF-HOSTED from
            /public/fonts via @font-face in globals.css: no runtime Google Fonts
            download for text. */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
        />
      </head>
      {/* No global generic TopNav — each role console renders its own approved
          Material You shell (sidebar/topbar) per 02_DESIGN/Web_Console prototypes. */}
      <body className="antialiased">{children}</body>
    </html>
  );
}
