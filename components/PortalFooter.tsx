"use client";

const COMPANY_LOGO_URL =
  "https://teju0051.github.io/Assets/zentehc-remove-bg.png";
const COMPANY_SITE_URL = "https://zen-tech.vercel.app/";
const SUPPORT_PHONE = "7738342274";
const SUPPORT_EMAIL = "zentechindiaofficial@gmail.com";

export default function PortalFooter() {
  return (
    <footer className="flex min-h-12 shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-600">
      <div className="inline-flex items-center gap-2">
        <span>Designed and developed by</span>
        <a
          href={COMPANY_SITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center hover:opacity-80"
        >
          <img
            src={COMPANY_LOGO_URL}
            alt="Zen-Tech"
            className="h-7 w-auto object-contain"
          />
        </a>
      </div>

      <span className="hidden text-slate-300 md:inline">|</span>

      <div className="hidden items-center gap-2 text-[11px] text-slate-500 md:inline-flex">
        <span className="font-bold text-slate-700">Support:</span>
        <a
          href={`tel:+91${SUPPORT_PHONE}`}
          className="font-mono font-semibold text-[#6D28D9] hover:underline"
        >
          {SUPPORT_PHONE}
        </a>
        <span className="text-slate-300">•</span>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="font-mono font-semibold text-[#6D28D9] hover:underline"
        >
          {SUPPORT_EMAIL}
        </a>
      </div>
    </footer>
  );
}
