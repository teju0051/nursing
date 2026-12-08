"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const REMEMBER_KEY = "mgm_lms_remembered_username";
const INTERNAL_EMAIL_DOMAIN = "mgmccsitcoc.com";
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "1.0.9";

const MGM_LOGO_URL = "https://mgmccsitcoc.org/images/logo.png";
const COMPANY_LOGO_URL =
  "https://teju0051.github.io/Assets/zentehc-remove-bg.png";
const COMPANY_SITE_URL = "https://zen-tech.vercel.app/";

export default function LoginPage() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedUsername = localStorage.getItem(REMEMBER_KEY);
    if (savedUsername) {
      setUsername(savedUsername);
      setRememberMe(true);
    }
  }, []);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const cleanedUsername = username.trim().toLowerCase();

      if (rememberMe) {
        localStorage.setItem(REMEMBER_KEY, cleanedUsername);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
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
        setError("Invalid email address or password. Please try again.");
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      if (profile?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/student");
      }
      router.refresh();
    } catch {
      setError("Unable to connect right now. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-white text-slate-900">
      {/* Main Split Workspace */}
      <div className="relative flex w-full flex-1 overflow-hidden">
        {/* LEFT SIDE: Pink Geometric Backdrop + MGM Logo + Illustration */}
        <section className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-white p-10 lg:flex xl:p-14">
          {/* Geometric Pink Background Shapes */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 600 800"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Soft blush main polygon */}
            <polygon points="0,0 380,0 560,800 0,800" fill="#FDF2F8" />
            {/* Upper accent pink triangle */}
            <polygon points="330,0 560,0 415,290" fill="#FBCFE8" />
            {/* Bottom-left soft pink corner accent */}
            <polygon points="0,580 210,800 0,800" fill="#FCE7F3" />
          </svg>

          {/* Top-Left Logo */}
          <div className="relative z-10 flex items-center gap-3">
            <img
              src={MGM_LOGO_URL}
              alt="MGM Logo"
              className="h-14 w-auto max-w-[300px] object-contain"
            />
          </div>

          {/* Bottom-Left Illustration: Student + Laptop + Pink Lock Badge */}
          <div className="relative z-10 mt-auto flex items-end justify-center pb-4">
            <svg
              viewBox="0 0 520 380"
              className="w-full max-w-[460px] drop-shadow-sm"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Ground Shadow */}
              <ellipse cx="115" cy="346" rx="68" ry="8" fill="#F3E8FF" />
              <ellipse cx="320" cy="346" rx="145" ry="9" fill="#E2E8F0" />

              {/* Laptop Screen Outer Frame */}
              <rect
                x="170"
                y="138"
                width="260"
                height="168"
                rx="14"
                fill="#1E293B"
              />
              {/* Laptop Inner Screen */}
              <rect
                x="182"
                y="150"
                width="236"
                height="144"
                rx="8"
                fill="#FFFFFF"
              />
              {/* Webcam dot */}
              <circle cx="300" cy="144" r="2.5" fill="#94A3B8" />

              {/* Mock Login Card Inside Laptop */}
              <rect
                x="208"
                y="182"
                width="184"
                height="78"
                rx="8"
                fill="#FFF1F2"
                stroke="#FBCFE8"
                strokeWidth="2"
              />
              <circle cx="242" cy="221" r="16" fill="#F9A8D4" />
              <rect
                x="270"
                y="209"
                width="96"
                height="8"
                rx="4"
                fill="#F472B6"
              />
              <rect
                x="270"
                y="225"
                width="72"
                height="8"
                rx="4"
                fill="#FBCFE8"
              />

              {/* Laptop Base */}
              <path
                d="M148 306H452L468 338C470 342 467 346 462 346H138C133 346 130 342 132 338L148 306Z"
                fill="#334155"
              />
              {/* Laptop Keyboard Area */}
              <path d="M168 312H432L440 326H160L168 312Z" fill="#475569" />
              {/* Trackpad */}
              <rect
                x="274"
                y="330"
                width="52"
                height="10"
                rx="3"
                fill="#1E293B"
              />

              {/* Floating Pink Lock Badge */}
              <circle cx="424" cy="148" r="38" fill="#EC4899" />
              <circle
                cx="424"
                cy="148"
                r="44"
                stroke="#FBCFE8"
                strokeWidth="4"
                strokeOpacity="0.65"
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

              {/* Character Standing Left of Laptop */}
              {/* Hair */}
              <path
                d="M96 136C96 122 108 114 122 116C134 118 142 128 140 144C139 152 135 162 130 165H100C96 158 96 146 96 136Z"
                fill="#1E293B"
              />
              {/* Face */}
              <circle cx="118" cy="140" r="13" fill="#FDE2D5" />
              {/* Hair bangs */}
              <path
                d="M104 137C108 128 124 126 132 135C128 124 112 122 104 137Z"
                fill="#1E293B"
              />
              {/* Pink Top / Shirt */}
              <path
                d="M98 164C102 158 132 158 136 164L144 218C144 226 136 232 126 232H106C98 232 94 224 95 216L98 164Z"
                fill="#EC4899"
              />
              {/* Left Arm on Hip */}
              <path
                d="M100 170L78 194L98 210"
                stroke="#FDE2D5"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Right Arm Resting on Laptop */}
              <path
                d="M134 174L154 202L176 196"
                stroke="#FDE2D5"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Pants / Standing Leg */}
              <path d="M102 228H136L120 338H106L102 228Z" fill="#1E293B" />
              {/* Bent Leg */}
              <path
                d="M126 230L162 274L126 294"
                stroke="#1E293B"
                strokeWidth="18"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Shoe */}
              <path d="M106 336H122L126 344H104L106 336Z" fill="#0F172A" />
            </svg>
          </div>
        </section>

        {/* RIGHT SIDE: Pure White Login Form */}
        <section className="relative flex flex-1 flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:px-16">
          {/* Top Bar: Mobile Logo + Top-Right Version Pill */}
          <div className="flex items-center justify-between">
            <div className="lg:hidden">
              <img
                src={MGM_LOGO_URL}
                alt="MGM Logo"
                className="h-11 w-auto object-contain"
              />
            </div>

            <div className="ml-auto">
              <span className="inline-flex items-center rounded-full border border-[#F472B6] bg-[#FDF2F8] px-4 py-1.5 text-xs font-semibold text-[#DB2777]">
                Version {APP_VERSION}
              </span>
            </div>
          </div>

          {/* Centered Account Login Form */}
          <div className="mx-auto my-auto w-full max-w-[420px] py-6">
            <div className="border-b border-slate-100 pb-5">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                Account Login
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                If you are already a member you can login with your email
                address and password.
              </p>
            </div>

            <form onSubmit={handleLogin} className="mt-6 space-y-5">
              {/* Email / Username */}
              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Email address
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  disabled={loading}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username@mgmccsitcoc.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#EC4899] focus:ring-2 focus:ring-[#EC4899]/20 disabled:bg-slate-50"
                />
              </div>

              {/* Password */}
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
                    className="w-full rounded-lg border border-slate-300 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#EC4899] focus:ring-2 focus:ring-[#EC4899]/20 disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1 text-slate-400 transition hover:text-[#DB2777]"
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

              {/* Remember Me Row */}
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
                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#EC4899]"
                  />
                  <span>Remember me</span>
                </label>

                <span className="font-medium text-slate-400">
                  MGM ERP &amp; LMS
                </span>
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600">
                  {error}
                </p>
              )}

              {/* Primary Pink Login Button */}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#EC4899] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#DB2777] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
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

          {/* Bottom Spacer for vertical balance */}
          <div className="h-4" />
        </section>
      </div>

      {/* Consistent Branded Footer */}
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
