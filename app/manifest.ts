import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SHORT_NAME } from "@/lib/seo";

const MGM_LOGO_URL = "https://mgmmcha.org/images/logos/mgmlogo.png";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_SHORT_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F8FAFC",
    theme_color: "#7C3AED",
    icons: [
      {
        src: MGM_LOGO_URL,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: MGM_LOGO_URL,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Student LMS",
        short_name: "Student",
        url: "/student",
        icons: [{ src: MGM_LOGO_URL, sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Faculty Portal",
        short_name: "Faculty",
        url: "/teacher",
        icons: [{ src: MGM_LOGO_URL, sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Admin ERP",
        short_name: "Admin",
        url: "/admin",
        icons: [{ src: MGM_LOGO_URL, sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
