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
        {/* Approved Material You console fonts (from 02_DESIGN/Web_Console prototypes):
            Material Symbols Outlined (icon system) + Inter (vendor console typeface). */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=block"
        />
        {/* Reprint & Corrections console typeface (reprint_management_console.html uses Roboto). */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=block"
        />
      </head>
      {/* No global generic TopNav — each role console renders its own approved
          Material You shell (sidebar/topbar) per 02_DESIGN/Web_Console prototypes. */}
      <body className="antialiased">{children}</body>
    </html>
  );
}
