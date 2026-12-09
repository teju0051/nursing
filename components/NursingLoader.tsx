"use client";

import { useEffect, useState } from "react";

export default function NursingLoader({
  portalLabel = "MGM Nursing ERP & LMS",
}: {
  portalLabel?: string;
}) {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1700);
    const hideTimer = setTimeout(() => setVisible(false), 2000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white transition-opacity duration-300 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Pulsing Medical Cross Badge */}
      <div className="relative mb-6 flex h-16 w-16 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-2xl bg-[#EC4899]/20" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FDF2F8] ring-1 ring-[#FBCFE8]">
          <svg
            className="h-8 w-8 text-[#EC4899]"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3z" />
          </svg>
        </div>
      </div>

      {/* Animated Hospital ECG Heartbeat Monitor Line */}
      <div className="w-64 overflow-hidden">
        <svg
          viewBox="0 0 260 64"
          className="h-14 w-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Faint baseline */}
          <line
            x1="0"
            y1="36"
            x2="260"
            y2="36"
            stroke="#F1F5F9"
            strokeWidth="2"
          />
          {/* Animated ECG Pulse */}
          <path
            d="M 0 36 L 68 36 L 80 36 L 90 22 L 100 44 L 112 8 L 124 56 L 136 28 L 146 36 L 176 36 L 188 26 L 198 36 L 260 36"
            stroke="#EC4899"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-ecg"
          />
        </svg>
      </div>

      <p className="mt-3 text-sm font-bold tracking-wide text-slate-900">
        {portalLabel}
      </p>
      <p className="mt-1 text-xs font-medium text-slate-400">
        Preparing clinical workspace...
      </p>
    </div>
  );
}
