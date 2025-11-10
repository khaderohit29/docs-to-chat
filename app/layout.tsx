import type { Metadata } from "next";
import { Poppins } from 'next/font/google'
import "./globals.css";
import Providers from "./providers";
import { Toaster } from "@/components/ui/sonner";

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
      </head>
      <body
        className={`${poppins.className} antialiased`}
      >
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
