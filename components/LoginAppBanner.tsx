"use client";

import { useEffect, useState } from "react";
import { SITE_URL } from "@/lib/seo";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface WindowWithInstallPrompt extends Window {
  __khDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  MSStream?: unknown;
}

type DeviceTab = "android" | "ios" | "pc";

const MGM_LOGO_URL = "https://mgmmcha.org/images/logos/mgmlogo.png";
const INSTALLED_KEY = "kh_nursing_app_installed";
const PORTAL_LOGIN_URL = `${SITE_URL.replace(/\/$/, "")}/login`;

function getDeviceTip(device: DeviceTab, afterCancel = false): string {
  if (afterCancel) {
    return device === "pc"
      ? "Install cancelled. Refresh the page to try again, or click the Install icon in your browser's address bar."
      : "Install cancelled. Refresh the page to try again, or tap ⋮ → Install app / Add to Home screen.";
  }

  if (device === "ios") {
    return "iPhone/iPad Safari blocks auto-install: tap the Share icon (square with upward arrow) → Add to Home Screen.";
  }
  if (device === "android") {
    return "Direct popup isn't available in this browser right now: tap the ⋮ menu (top-right) → Install app or Add to Home screen.";
  }
  return "To install on PC: click the Install icon in the right side of the address bar, or open ⋮ → Cast, save, and share → Install page as app (Edge: ⋮ → Apps → Install this site as an app).";
}

export default function LoginAppBanner() {
  const [ready, setReady] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [hiddenForView, setHiddenForView] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<DeviceTab>("android");
  const [inlineTip, setInlineTip] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const win = window as WindowWithInstallPrompt;
    const ua = window.navigator.userAgent || "";
    const isIosDevice = /iphone|ipad|ipod/i.test(ua) && !win.MSStream;
    const isAndroidDevice = /android/i.test(ua);

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean(
        (window.navigator as Navigator & { standalone?: boolean }).standalone,
      );

    let installedInBrowser = false;
    try {
      installedInBrowser = window.localStorage.getItem(INSTALLED_KEY) === "1";
    } catch {
      installedInBrowser = false;
    }

    const existingPrompt = win.__khDeferredInstallPrompt ?? null;

    const raf = window.requestAnimationFrame(() => {
      setIsInstalled(existingPrompt ? false : standalone || installedInBrowser);
      setDeferredPrompt(existingPrompt);
      setActiveTab(isIosDevice ? "ios" : isAndroidDevice ? "android" : "pc");
      setReady(true);
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {
          // Ignore on browsers that restrict service workers
        });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      win.__khDeferredInstallPrompt = promptEvent;
      try {
        window.localStorage.removeItem(INSTALLED_KEY);
      } catch {
        // Ignore storage errors
      }
      setIsInstalled(false);
      setInlineTip(null);
      setDeferredPrompt(promptEvent);
    };

    const handleEarlyPromptReady = () => {
      if (win.__khDeferredInstallPrompt) {
        try {
          window.localStorage.removeItem(INSTALLED_KEY);
        } catch {
          // Ignore storage errors
        }
        setIsInstalled(false);
        setInlineTip(null);
        setDeferredPrompt(win.__khDeferredInstallPrompt);
      }
    };

    const handleAppInstalled = () => {
      win.__khDeferredInstallPrompt = null;
      try {
        window.localStorage.setItem(INSTALLED_KEY, "1");
      } catch {
        // Ignore storage errors
      }
      setDeferredPrompt(null);
      setInlineTip(null);
      setIsInstalled(true);
      setShowModal(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("kh-install-prompt-ready", handleEarlyPromptReady);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener("kh-app-installed", handleAppInstalled);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener(
        "kh-install-prompt-ready",
        handleEarlyPromptReady,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener("kh-app-installed", handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!showModal) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShowModal(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showModal]);

  if (!ready || isInstalled || hiddenForView) return null;

  async function handleInstallClick() {
    const win = window as WindowWithInstallPrompt;
    const promptEvent = deferredPrompt ?? win.__khDeferredInstallPrompt ?? null;

    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        win.__khDeferredInstallPrompt = null;
        setDeferredPrompt(null);

        if (choice.outcome === "accepted") {
          try {
            window.localStorage.setItem(INSTALLED_KEY, "1");
          } catch {
            // Ignore storage errors
          }
          setInlineTip(null);
          setIsInstalled(true);
          setShowModal(false);
        } else {
          setInlineTip(getDeviceTip(activeTab, true));
        }
      } catch {
        win.__khDeferredInstallPrompt = null;
        setDeferredPrompt(null);
        setInlineTip(getDeviceTip(activeTab));
      }
      return;
    }

    // Never open the Guide modal from this button — show a short inline tip
    setInlineTip(getDeviceTip(activeTab));
  }

  async function handleCopyLink() {
    try {
      await window.navigator.clipboard.writeText(PORTAL_LOGIN_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      {/* TOP NOTIFICATION BAR — KEEPS APPEARING ON /login UNTIL INSTALLED */}
      <div
        role="region"
        aria-label="App availability notification"
        className="w-full border-b border-slate-800 bg-[#0F172A] px-3 py-2.5 text-white sm:px-6"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <img
              src={MGM_LOGO_URL}
              alt="KH Nursing LMS"
              className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex shrink-0 items-center rounded-full bg-[#7C3AED] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                  New
                </span>
                <p className="text-xs font-bold leading-snug text-white sm:text-sm">
                  Now available on Mobile &amp; PC
                </p>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-300 sm:text-xs">
                Add KH Nursing LMS to your home screen for 1-tap access — works
                for Students, Faculty &amp; Admin.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Button 1: Direct browser install prompt */}
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 py-1.5 text-xs font-bold whitespace-nowrap text-white transition hover:bg-[#6D28D9]"
            >
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{deferredPrompt ? "Install App" : "Add to Home"}</span>
            </button>

            {/* Button 2: Opens the step-by-step Guide modal */}
            <button
              type="button"
              onClick={() => {
                setInlineTip(null);
                setShowModal(true);
              }}
              className="inline-flex cursor-pointer items-center rounded-xl border border-slate-600 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap text-slate-200 transition hover:bg-slate-700"
            >
              Guide
            </button>

            {/* Temporary close for current view only; reappears on next visit/reload */}
            <button
              type="button"
              onClick={() => setHiddenForView(true)}
              aria-label="Hide for now"
              title="Hide for now (shows again next visit)"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-xs font-bold text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Inline tip shown only when direct auto-install is unavailable/cancelled */}
        {inlineTip && (
          <div className="mx-auto mt-2 flex w-full max-w-6xl items-center justify-between gap-2 rounded-xl border border-purple-500/40 bg-slate-900/90 px-3 py-2 text-[11px] text-purple-100">
            <span>{inlineTip}</span>
            <button
              type="button"
              onClick={() => setInlineTip(null)}
              aria-label="Dismiss tip"
              className="shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* GUIDE MODAL — OPENED ONLY BY THE "GUIDE" BUTTON */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How to use KH Nursing LMS on Mobile and PC"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 bg-[#0F172A] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <img
                  src={MGM_LOGO_URL}
                  alt="KH Nursing LMS"
                  className="h-10 w-10 rounded-xl bg-white object-contain p-1"
                />
                <div>
                  <p className="text-sm font-bold text-white">
                    KH Nursing LMS &amp; ERP App
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Works on Android, iPhone &amp; PC — no Play Store needed
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-sm font-bold text-slate-300 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-purple-200 bg-[#F4F0FF] px-3.5 py-2.5 text-xs text-[#5B21B6]">
                One app icon works for <strong>Students</strong>,{" "}
                <strong>Faculty</strong>, and <strong>Admins</strong>. Open it
                directly from your phone&apos;s home screen or PC desktop.
              </div>

              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { id: "android", label: "Android" },
                    { id: "ios", label: "iPhone / iPad" },
                    { id: "pc", label: "PC / Laptop" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`cursor-pointer rounded-lg py-1.5 text-xs font-bold transition ${
                      activeTab === tab.id
                        ? "bg-white text-[#6D28D9] shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                {activeTab === "android" && (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      Open this link in <strong>Chrome</strong> or{" "}
                      <strong>Edge</strong> on your phone.
                    </li>
                    <li>
                      Tap the <strong>⋮ menu</strong> at the top-right corner.
                    </li>
                    <li>
                      Tap <strong>Install app</strong> or{" "}
                      <strong>Add to Home screen</strong>, then tap{" "}
                      <strong>Add</strong>.
                    </li>
                  </ol>
                )}

                {activeTab === "ios" && (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      Open this link in <strong>Safari</strong> on your iPhone
                      or iPad.
                    </li>
                    <li>
                      Tap the <strong>Share</strong> icon (square with upward
                      arrow).
                    </li>
                    <li>
                      Tap <strong>Add to Home Screen</strong> →{" "}
                      <strong>Add</strong>, then sign in once inside the new app
                      icon.
                    </li>
                  </ol>
                )}

                {activeTab === "pc" && (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      Open in <strong>Chrome</strong> or <strong>Edge</strong>{" "}
                      on your computer.
                    </li>
                    <li>
                      Click the <strong>Install icon</strong> on the right side
                      of the address bar (or{" "}
                      <strong>
                        ⋮ → Cast, save, and share → Install page as app
                      </strong>
                      ).
                    </li>
                    <li>
                      To use it on your phone too, copy the link below and open
                      it on mobile.
                    </li>
                  </ol>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-600">
                  {PORTAL_LOGIN_URL}
                </span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="shrink-0 cursor-pointer rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-slate-700"
                >
                  {copied ? "Copied!" : "Copy Link"}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
