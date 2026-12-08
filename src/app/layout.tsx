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
  title: "Lukas AI — Voice-First Visual Assistance",
  description:
    "AI-powered voice-first visual assistance web application designed to help visually impaired users understand their surroundings through camera and voice.",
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
    <html lang="en" className={`${inter.className} ${inter.variable} ${cormorant.variable}`}>
      <body className="bg-[#110E0D] text-[#F4EFE6] antialiased selection:bg-[#C8AD7F] selection:text-[#110E0D]">
        <a href="#action-controls" className="sr-skip-link">
          Skip to voice and scan controls
        </a>
        {children}
      </body>
    </html>
  );
}
