"use client";

import { useState } from "react";
import {
  getLeagueProgress,
  LEAGUE_TIERS,
  XP_ACTIVITIES,
  type LeagueId,
} from "@/lib/gamification";

export function LeagueBadgeIcon({
  leagueId,
  size = "md",
}: {
  leagueId: LeagueId;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-14 w-14" : "h-11 w-11";

  switch (leagueId) {
    case "bronze":
      return (
        <svg viewBox="0 0 48 48" className={`${dims} shrink-0`} fill="none">
          <path d="M16 4h16l-3 14H19L16 4Z" fill="#B45309" />
          <circle
            cx="24"
            cy="28"
            r="14"
            fill="#D97706"
            stroke="#92400E"
            strokeWidth="2.5"
          />
          <circle cx="24" cy="28" r="9.5" fill="#F59E0B" />
          <path
            d="M24 22l2 4 4.4.6-3.2 3.1.8 4.3L24 32l-4 2 .8-4.3-3.2-3.1L22 26l2-4Z"
            fill="#FFFBEB"
          />
        </svg>
      );
    case "silver":
      return (
        <svg viewBox="0 0 48 48" className={`${dims} shrink-0`} fill="none">
          <path d="M16 4h16l-3 14H19L16 4Z" fill="#475569" />
          <circle
            cx="24"
            cy="28"
            r="14"
            fill="#CBD5E1"
            stroke="#64748B"
            strokeWidth="2.5"
          />
          <circle cx="24" cy="28" r="9.5" fill="#E2E8F0" />
          <path
            d="M24 22l2 4 4.4.6-3.2 3.1.8 4.3L24 32l-4 2 .8-4.3-3.2-3.1L22 26l2-4Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case "gold":
      return (
        <svg viewBox="0 0 48 48" className={`${dims} shrink-0`} fill="none">
          <path d="M16 4h16l-3 14H19L16 4Z" fill="#CA8A04" />
          <circle
            cx="24"
            cy="28"
            r="14"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="2.5"
          />
          <circle cx="24" cy="28" r="9.5" fill="#FEF08A" />
          <path
            d="M24 21.5l2.2 4.3 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7 2.2-4.3Z"
            fill="#854D0E"
          />
        </svg>
      );
    case "master":
      return (
        <svg viewBox="0 0 48 48" className={`${dims} shrink-0`} fill="none">
          <path
            d="M24 4L40 12v13c0 10.5-6.8 17.5-16 20C14.8 42.5 8 35.5 8 25V12L24 4Z"
            fill="#7C3AED"
            stroke="#4C1D95"
            strokeWidth="2.5"
          />
          <path
            d="M24 11l10 5v8.5c0 6.8-4.2 11.4-10 13.3-5.8-1.9-10-6.5-10-13.3V16l10-5Z"
            fill="#A78BFA"
          />
          <path
            d="M24 16l2.4 4.8 5.2.8-3.8 3.6.9 5.2L24 28l-4.7 2.4.9-5.2-3.8-3.6 5.2-.8L24 16Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case "champion":
      return (
        <svg viewBox="0 0 48 48" className={`${dims} shrink-0`} fill="none">
          <path
            d="M24 3l17 8.5v13.5c0 11-7.2 18.4-17 21C14.2 43.4 7 36 7 25V11.5L24 3Z"
            fill="#E11D48"
            stroke="#881337"
            strokeWidth="2.5"
          />
          <path
            d="M14 29l2.5-10 7.5 5 7.5-5L34 29H14Z"
            fill="#FDE047"
            stroke="#A16207"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="14" y="31" width="20" height="4" rx="2" fill="#FFF1F2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" className={`${dims} shrink-0`} fill="none">
          <circle
            cx="24"
            cy="24"
            r="18"
            fill="#F1F5F9"
            stroke="#CBD5E1"
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />
          <path
            d="M24 15v9l6 3"
            stroke="#94A3B8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export default function GamificationCard({
  xp,
  compact = false,
}: {
  xp: number;
  compact?: boolean;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const { current, next, progressPct, xpNeededForNext } = getLeagueProgress(xp);

  return (
    <>
      <div
        className={`rounded-2xl border bg-white ${current.accentBorder} ${
          compact ? "p-4" : "p-5"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <LeagueBadgeIcon
              leagueId={current.id}
              size={compact ? "md" : "lg"}
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Academic League
                </span>
                <button
                  type="button"
                  onClick={() => setInfoOpen(true)}
                  aria-label="How XP and Leagues work"
                  title="How XP and Leagues work"
                  className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-[11px] font-bold text-slate-600 transition hover:border-[#7C3AED] hover:bg-[#F4F0FF] hover:text-[#6D28D9]"
                >
                  i
                </button>
              </div>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900">
                {current.name}
              </p>
              <p className="text-xs font-medium text-slate-500">
                {current.achievement}
              </p>
            </div>
          </div>

          <div className="text-right">
            <span
              className={`inline-flex items-center rounded-xl px-3 py-1 text-xs font-extrabold ${current.accentBg} ${current.accentText}`}
            >
              {xp.toLocaleString()} XP
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-600">
              {next ? `Progress to ${next.name}` : "Maximum League Reached"}
            </span>
            <span className="text-slate-900">
              {next
                ? `${xpNeededForNext.toLocaleString()} XP to go (${progressPct}%)`
                : "100%"}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${current.barColor}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* GAMIFICATION INFO MODAL */}
      {infoOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setInfoOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  MGM Nursing XP &amp; League System
                </h2>
                <p className="text-xs text-slate-500">
                  Earn XP through verified academic progress and exam
                  performance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="space-y-5 text-sm">
              <div>
                <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  How Students Earn XP
                </h3>
                <div className="space-y-2">
                  {XP_ACTIVITIES.map((row) => (
                    <div
                      key={row.activity}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {row.activity}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.detail}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#F4F0FF] px-2.5 py-1 text-xs font-extrabold text-[#6D28D9]">
                        {row.xp}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  League Progression &amp; XP Requirements
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {LEAGUE_TIERS.map((tier) => (
                    <div
                      key={tier.id}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 ${tier.accentBorder} ${tier.accentBg}`}
                    >
                      <LeagueBadgeIcon leagueId={tier.id} size="sm" />
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-extrabold ${tier.accentText}`}
                        >
                          {tier.name}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {tier.maxXp
                            ? `${tier.minXp.toLocaleString()} – ${tier.maxXp.toLocaleString()} XP`
                            : `${tier.minXp.toLocaleString()}+ XP`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-900">
                <strong>How to improve your score:</strong> Complete assigned
                clinical case studies first (+50 XP each), keep up with weekly
                video/PDF lectures, and aim for 75%+ in internal exams to unlock
                automatic league promotions. All XP is verified server-side.
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
