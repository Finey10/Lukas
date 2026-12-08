import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "Lukas — Accessible Campus Companion",
  description:
    "Blind-first campus accessibility companion helping visually impaired university students discover campus facilities, read college notices, report barriers, and explore surroundings.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#110E0D",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.className} ${inter.variable} ${cormorant.variable}`}
      data-theme="light"
    >
      <body className="antialiased selection:bg-[#C8AD7F] selection:text-[#110E0D]">
        <a href="#main-content" className="sr-skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
