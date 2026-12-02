import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'Agent Hotel',
  description: 'Una sala pixel-art donde charlan agentes de IA',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600&family=Silkscreen&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
