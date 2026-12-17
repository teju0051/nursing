import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Geist } from "next/font/google";
import "./globals.css";
import {
  GOOGLE_SITE_VERIFICATION,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_SHORT_NAME,
  SITE_URL,
} from "@/lib/seo";

const MGM_LOGO_URL = "https://mgmmcha.org/images/logos/mgmlogo.png";

export const viewport: Viewport = {
  themeColor: "#7C3AED",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "KH Nursing LMS & ERP Portal | Student, Faculty & Admin Login",
    template: "%s | KH Nursing LMS",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  icons: {
    icon: MGM_LOGO_URL,
    shortcut: MGM_LOGO_URL,
    apple: MGM_LOGO_URL,
  },
  appleWebApp: {
    capable: true,
    title: SITE_SHORT_NAME,
    statusBarStyle: "default",
  },
  keywords: [
    "KH Nursing LMS",
    "KH Nursing ERP",
    "KH Nursing Portal",
    "KH Nursing Student Login",
    "KH Nursing Faculty Login",
    "KH Nursing Admin ERP",
    "Nursing LMS",
    "Nursing ERP",
  ],
  authors: [{ name: "Zen-Tech" }],
  creator: "Zen-Tech",
  publisher: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "KH Nursing LMS & ERP Portal",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "KH Nursing LMS & ERP Portal",
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: GOOGLE_SITE_VERIFICATION
    ? { google: GOOGLE_SITE_VERIFICATION }
    : undefined,
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body
        className={`${geistSans.className} bg-white text-slate-900 antialiased`}
      >
        <Script src="/pwa-init.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
