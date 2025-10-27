import type { Metadata } from "next";
import { Poppins } from 'next/font/google'
import "./globals.css";
import Providers from "./providers";

const poppins = Poppins({
  weight: ['100', '200', '400', '700', '800'],
  subsets: ['latin']
});

export const metadata: Metadata = {
  title: "Quantum",
  description: "Knowledge base management for Quantum",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const theme = localStorage.getItem('quantum-theme') || 'system';
                const actualTheme = theme === 'system'
                  ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
                  : theme;
                document.documentElement.classList.add(actualTheme);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body
        className={`${poppins.className} antialiased`}
      >
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
