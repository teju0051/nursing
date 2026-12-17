"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const MGM_LOGO_URL = "https://mgmmcha.org/images/logos/mgmlogo.png";

export default function InstallAppButton({
  variant = "compact",
}: {
  /** "compact" fits neatly in headers/toolbars; "full" fits login cards or sidebars */
  variant?: "compact" | "full";
}) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const isIosDevice =
      /iphone|ipad|ipod/i.test(window.navigator.userAgent) &&
      !(window as Window & { MSStream?: unknown }).MSStream;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean(
        (window.navigator as Navigator & { standalone?: boolean }).standalone,
      );

    const raf = window.requestAnimationFrame(() => {
      setIsIos(isIosDevice);
      setIsInstalled(standalone);
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore registration errors on restricted browsers
      });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setShowHelp(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Hide automatically once opened as an installed Home Screen app
  if (isInstalled) return null;

  async function handleClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowHelp(true);
  }

  return (
    <>
      {variant === "full" ? (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-purple-200 bg-[#F4F0FF] px-4 py-2.5 text-xs font-bold text-[#6D28D9] transition hover:bg-purple-100"
        >
          <svg
            className="h-4 w-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Add App to Home Screen</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Add app to home screen"
          title="Add app to home screen"
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold whitespace-nowrap text-slate-700 transition hover:border-[#7C3AED] hover:bg-[#F4F0FF]/60 hover:text-[#6D28D9]"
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
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span className="hidden lg:inline">Install App</span>
        </button>
      )}

      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0F172A] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <img
                  src={MGM_LOGO_URL}
                  alt="KH Nursing LMS"
                  className="h-9 w-9 rounded-lg bg-white object-contain p-1"
                />
                <div>
                  <p className="text-sm font-bold text-white">
                    Add to Home Screen
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Open Student, Faculty &amp; Admin portals in 1 tap
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                aria-label="Close"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs leading-relaxed text-slate-700">
              {isIos ? (
                <div className="rounded-xl border border-purple-100 bg-[#F4F0FF]/60 p-3.5">
                  <p className="font-bold text-[#5B21B6]">
                    On iPhone / iPad (Safari):
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                    <li>
                      Tap the <strong>Share</strong> icon (square with upward
                      arrow) in Safari.
                    </li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      Tap <strong>Add</strong> at the top right, then sign in
                      once inside the new app icon.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="font-bold text-slate-900">
                    On Android (Chrome / Edge):
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                    <li>
                      Tap the <strong>⋮ menu</strong> at the top right of your
                      browser.
                    </li>
                    <li>
                      Tap <strong>Install app</strong> or{" "}
                      <strong>Add to Home screen</strong>.
                    </li>
                    <li>
                      Confirm <strong>Add</strong>—the KH Nursing icon will
                      appear on your phone&apos;s home screen.
                    </li>
                  </ol>
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                Works for Students, Faculty, Admins, and Super Admins from the
                same icon. On desktop Chrome/Edge, you can also click the
                install icon inside the address bar.
              </p>

              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="w-full cursor-pointer rounded-xl bg-[#7C3AED] py-2.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
