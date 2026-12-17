"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  createTrackedSessionAction,
  logFailedLoginAction,
} from "@/app/actions/security";
import LoginAppBanner from "@/components/LoginAppBanner";

const REMEMBER_KEY = "mgm_lms_remembered_username";
const INTERNAL_EMAIL_DOMAIN = "mgmnursing.org";
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "2.1.11";

const MGM_LOGO_URL = "https://mgmmcha.org/images/logos/mgmlogo.png";
const COMPANY_LOGO_URL =
  "https://teju0051.github.io/Assets/zentehc-remove-bg.png";
const COMPANY_SITE_URL = "https://zen-tech.vercel.app/";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(false);
    setError(null);

    try {
      const savedUsername = localStorage.getItem(REMEMBER_KEY);
      if (savedUsername) {
        setUsername(savedUsername);
        setRememberMe(true);
      }
    } catch {
      // ignore storage errors
    }

    const handlePageShow = () => {
      setLoading(false);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const cleanedUsername = username.trim().toLowerCase();

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_KEY, cleanedUsername);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
        }
      } catch {
        // ignore storage errors
      }

      const emailForAuth = cleanedUsername.includes("@")
        ? cleanedUsername
        : `${cleanedUsername}@${INTERNAL_EMAIL_DOMAIN}`;

      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: emailForAuth,
          password,
        });

      if (signInError || !data.user) {
        await logFailedLoginAction(emailForAuth);
        setError("Invalid email address or password. Please try again.");
        setLoading(false);
        return;
      }

      await createTrackedSessionAction();

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      const targetPath =
        profile?.role === "super_admin" || profile?.role === "admin"
          ? "/admin"
          : profile?.role === "teacher"
            ? "/teacher"
            : "/student";

      window.location.replace(targetPath);
    } catch {
      setError("Unable to connect right now. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-white text-slate-900">
      {/* Top App Availability Notification Bar (Mobile & PC, /login only) */}
      <LoginAppBanner />

      {/* Main Split Workspace */}
      <div className="relative flex w-full flex-1 overflow-hidden">
        {/* LEFT SIDE: Soft Purple Geometric Backdrop + MGM Logo + Illustration */}
        <section className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-white p-10 lg:flex xl:p-14">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 600 800"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polygon points="0,0 380,0 560,800 0,800" fill="#F5F3FF" />
            <polygon points="330,0 560,0 415,290" fill="#DDD6FE" />
            <polygon points="0,580 210,800 0,800" fill="#EDE9FE" />
          </svg>

          {/* Top-Left Logo + MGM Nursing */}
          <div className="relative z-10 flex items-center gap-3">
            <img
              src={MGM_LOGO_URL}
              alt="MGM Nursing Logo"
              className="h-12 w-12 rounded-xl object-contain"
            />
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              MGM Nursing
            </span>
          </div>

          {/* Bottom-Left Illustration: Student + Laptop + Purple Lock Badge */}
          <div className="relative z-10 mt-auto flex items-end justify-center pb-4">
            <svg
              viewBox="0 0 520 380"
              className="w-full max-w-[460px] drop-shadow-sm"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <ellipse cx="115" cy="346" rx="68" ry="8" fill="#EDE9FE" />
              <ellipse cx="320" cy="346" rx="145" ry="9" fill="#E2E8F0" />

              <rect
                x="170"
                y="138"
                width="260"
                height="168"
                rx="14"
                fill="#1E293B"
              />
              <rect
                x="182"
                y="150"
                width="236"
                height="144"
                rx="8"
                fill="#FFFFFF"
              />
              <circle cx="300" cy="144" r="2.5" fill="#94A3B8" />

              <rect
                x="208"
                y="182"
                width="184"
                height="78"
                rx="8"
                fill="#F4F0FF"
                stroke="#DDD6FE"
                strokeWidth="2"
              />
              <circle cx="242" cy="221" r="16" fill="#C4B5FD" />
              <rect
                x="270"
                y="209"
                width="96"
                height="8"
                rx="4"
                fill="#8B5CF6"
              />
              <rect
                x="270"
                y="225"
                width="72"
                height="8"
                rx="4"
                fill="#DDD6FE"
              />

              <path
                d="M148 306H452L468 338C470 342 467 346 462 346H138C133 346 130 342 132 338L148 306Z"
                fill="#334155"
              />
              <path d="M168 312H432L440 326H160L168 312Z" fill="#475569" />
              <rect
                x="274"
                y="330"
                width="52"
                height="10"
                rx="3"
                fill="#1E293B"
              />

              <circle cx="424" cy="148" r="38" fill="#7C3AED" />
              <circle
                cx="424"
                cy="148"
                r="44"
                stroke="#DDD6FE"
                strokeWidth="4"
                strokeOpacity="0.85"
              />
              <rect
                x="410"
                y="146"
                width="28"
                height="21"
                rx="4"
                stroke="#FFFFFF"
                strokeWidth="3"
              />
              <path
                d="M416 146V139C416 134.582 419.582 131 424 131C428.418 131 432 134.582 432 139V146"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="424" cy="156" r="2.5" fill="#FFFFFF" />

              <path
                d="M96 136C96 122 108 114 122 116C134 118 142 128 140 144C139 152 135 162 130 165H100C96 158 96 146 96 136Z"
                fill="#1E293B"
              />
              <circle cx="118" cy="140" r="13" fill="#FDE2D5" />
              <path
                d="M104 137C108 128 124 126 132 135C128 124 112 122 104 137Z"
                fill="#1E293B"
              />
              <path
                d="M98 164C102 158 132 158 136 164L144 218C144 226 136 232 126 232H106C98 232 94 224 95 216L98 164Z"
                fill="#7C3AED"
              />
              <path
                d="M100 170L78 194L98 210"
                stroke="#FDE2D5"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M134 174L154 202L176 196"
                stroke="#FDE2D5"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M102 228H136L120 338H106L102 228Z" fill="#1E293B" />
              <path
                d="M126 230L162 274L126 294"
                stroke="#1E293B"
                strokeWidth="18"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M106 336H122L126 344H104L106 336Z" fill="#0F172A" />
            </svg>
          </div>
        </section>

        {/* RIGHT SIDE: Pure White Login Form */}
        <section className="relative flex flex-1 flex-col justify-between bg-white px-5 py-6 sm:px-12 lg:px-16">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <img
                src={MGM_LOGO_URL}
                alt="MGM Nursing Logo"
                className="h-10 w-10 rounded-lg object-contain"
              />
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                MGM Nursing
              </span>
            </div>

            <div className="ml-auto">
              <span className="inline-flex items-center rounded-full border border-[#C4B5FD] bg-[#F4F0FF] px-4 py-1.5 text-xs font-semibold text-[#6D28D9]">
                Version {APP_VERSION}
              </span>
            </div>
          </div>

          <div className="mx-auto my-auto w-full max-w-[420px] py-6">
            <div className="border-b border-slate-100 pb-5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Account Login
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Sign in with your assigned email address and password to access
                your Admin, Faculty, or Student portal.
              </p>
            </div>

            <form onSubmit={handleLogin} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Email address or Username
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  disabled={loading}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username@mgmnursing.org"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/20 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    disabled={loading}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/20 disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1 text-slate-400 transition hover:text-[#6D28D9]"
                  >
                    {showPassword ? (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="remember-me"
                  className="flex cursor-pointer items-center gap-2 select-none text-slate-600"
                >
                  <input
                    id="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    disabled={loading}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#7C3AED]"
                  />
                  <span>Remember me</span>
                </label>
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#6D28D9] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <svg
                      className="h-4 w-4 animate-spin text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-95"
                        fill="currentColor"
                        d="M4 12a8 8 0 0 1 8-8v3.5a4.5 4.5 0 0 0-4.5 4.5H4Z"
                      />
                    </svg>
                    <span>Signing in...</span>
                  </>
                ) : (
                  "Login"
                )}
              </button>
            </form>
          </div>

          <div className="h-4" />
        </section>
      </div>

      {/* Footer */}
      <footer className="flex h-12 w-full shrink-0 items-center justify-center gap-2.5 border-t border-slate-100 bg-white px-6 text-xs font-medium text-slate-600">
        <span>Designed and developed by</span>
        <a
          href={COMPANY_SITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center transition hover:opacity-80"
          title="Visit Zen-Tech"
        >
          <img
            src={COMPANY_LOGO_URL}
            alt="Zen-Tech"
            className="h-8 w-auto object-contain"
          />
        </a>
      </footer>
    </div>
  );
}
