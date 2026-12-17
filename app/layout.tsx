import type { Metadata } from "next";
import {
  GOOGLE_SITE_VERIFICATION,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "KH Nursing LMS & ERP Portal ",
    template: "%s | KH Nursing LMS",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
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
