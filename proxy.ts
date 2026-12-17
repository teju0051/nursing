import { updateSession } from "@/lib/supabase/proxy";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/pwa-init.js" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/api/version" ||
    pathname.startsWith("/pwa-icons/")
  ) {
    return NextResponse.next();
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - PWA, SEO & version endpoints (manifest.webmanifest, sw.js, pwa-init.js, robots.txt, sitemap.xml, api/version, pwa-icons/)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     */
    "/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|sw\\.js|pwa-init\\.js|robots\\.txt|sitemap\\.xml|api/version|pwa-icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
