"use client";

import { useEffect, useRef, useState } from "react";

const SUPPORT_PHONE_DISPLAY = "7738342274";
const SUPPORT_PHONE_TEL = "+917738342274";
const SUPPORT_EMAIL = "zentechindiaofficial@gmail.com";

export default function SupportDropdown({
  roleLabel = "Portal",
}: {
  roleLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"phone" | "email" | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleCopy(type: "phone" | "email", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(type);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // ignore clipboard errors on restricted browsers
    }
  }

  const whatsappUrl = `https://wa.me/91${SUPPORT_PHONE_DISPLAY}?text=${encodeURIComponent(
    `Hello Zen-Tech Support, I need assistance on the Nursing LMS (${roleLabel}).`,
  )}`;

  const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    `Nursing LMS Support Request — ${roleLabel}`,
  )}`;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Zen-Tech Technical Support"
        title="Zen-Tech Technical Support"
        className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold whitespace-nowrap transition sm:px-3 ${
          open
            ? "border-[#7C3AED] bg-[#F4F0FF] text-[#6D28D9]"
            : "border-slate-200 bg-white text-slate-700 hover:border-[#7C3AED] hover:bg-[#F4F0FF]/60 hover:text-[#6D28D9]"
        }`}
      >
        <svg
          className="h-4 w-4 shrink-0 text-[#7C3AED]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
          <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
        </svg>
        <span className="hidden md:inline">Support</span>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[310px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[330px]">
          {/* Header */}
          <div className="flex items-center justify-between bg-[#0F172A] px-4 py-3 text-white">
            <div>
              <p className="text-xs font-bold text-white">
                Zen-Tech Technical Support
              </p>
              <p className="text-[11px] text-slate-300">{roleLabel} Helpdesk</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support menu"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>

          {/* Body */}
          <div className="space-y-3 p-4">
            {/* Phone / WhatsApp */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Phone / WhatsApp Helpline
              </p>
              <p className="mt-0.5 font-mono text-base font-extrabold text-slate-900">
                +91 {SUPPORT_PHONE_DISPLAY}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <a
                  href={`tel:${SUPPORT_PHONE_TEL}`}
                  className="inline-flex items-center rounded-lg bg-[#7C3AED] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#6D28D9]"
                >
                  Call
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-700"
                >
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy("phone", SUPPORT_PHONE_DISPLAY)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  {copied === "phone" ? "✓ Copied" : "Copy"}
                </button>
              </div>
            </div>

            {/* Email */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Support Email
              </p>
              <p className="mt-0.5 break-all font-mono text-xs font-bold text-[#6D28D9]">
                {SUPPORT_EMAIL}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <a
                  href={mailtoUrl}
                  className="inline-flex items-center rounded-lg bg-[#0F172A] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800"
                >
                  Send Email
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy("email", SUPPORT_EMAIL)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  {copied === "email" ? "✓ Copied" : "Copy"}
                </button>
              </div>
            </div>

            <p className="text-[11px] leading-snug text-slate-500">
              Tip: Share your <strong>Full Name</strong> and a quick screenshot
              for faster help.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
