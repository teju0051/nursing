import type { Metadata } from "next";
import {
  INSTITUTE_FULL_NAME,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        alternateName: [
          "KH Nursing LMS",
          "KH Nursing ERP",
          "KH Nursing Portal",
        ],
        description: SITE_DESCRIPTION,
        inLanguage: "en-IN",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#app`,
        name: "KH Nursing LMS & ERP Portal",
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        url: `${SITE_URL}/`,
        description: SITE_DESCRIPTION,
        provider: {
          "@type": "Organization",
          name: INSTITUTE_FULL_NAME,
        },
        creator: {
          "@type": "Organization",
          name: "Zen-Tech",
          url: "https://zen-tech.vercel.app/",
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* Keep your existing login/hero UI here, and ensure this text renders visibly in HTML */}
      <header className="sr-only">
        {/* Remove sr-only if you style it visibly above your login card */}
        <h1>KH Nursing LMS &amp; ERP Portal</h1>
        <p>
          Official KH Nursing LMS and KH Nursing ERP portal for students,
          faculty, and administrators to access nursing lectures, clinical case
          studies, timetables, notices, and Exam Master.
        </p>
      </header>

      {/* <YourExistingLoginOrLandingComponent/> */}
    </>
  );
}
