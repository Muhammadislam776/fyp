import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import GlobalErrorBoundary from "@/components/GlobalErrorBoundary";
import ToastProvider from "@/components/ToastProvider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SmartHire - Intelligent Recruitment Platform",
  description:
    "AI-assisted resume screening, structured interview evaluation, and candidate assessment.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "SmartHire - Intelligent Recruitment Platform",
    description:
      "AI-assisted resume screening, structured interview evaluation, and candidate assessment.",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "SmartHire logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SmartHire - Intelligent Recruitment Platform",
    description:
      "AI-assisted resume screening, structured interview evaluation, and candidate assessment.",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${plusJakarta.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <GlobalErrorBoundary>
          {children}
          <ToastProvider />
        </GlobalErrorBoundary>
      </body>
    </html>
  );
}
