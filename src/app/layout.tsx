import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lukas AI — Voice-First Visual Assistance",
  description:
    "AI-powered voice-first visual assistance web application designed to help visually impaired users understand their surroundings through camera and voice.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050A18",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.className}>
      <body className="bg-[#050A18] text-slate-50 antialiased selection:bg-cyan-400 selection:text-[#050A18]">
        <a href="#action-controls" className="sr-skip-link">
          Skip to voice and scan controls
        </a>
        {children}
      </body>
    </html>
  );
}
