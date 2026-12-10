export type LeagueId =
  | "none"
  | "bronze"
  | "silver"
  | "gold"
  | "master"
  | "champion";

export type LeagueTier = {
  id: LeagueId;
  name: string;
  achievement: string;
  minXp: number;
  maxXp: number | null;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  barColor: string;
};

export const LEAGUE_TIERS: LeagueTier[] = [
  {
    id: "none",
    name: "No League Yet",
    achievement: "Default starting status",
    minXp: 0,
    maxXp: 99,
    accentBg: "bg-slate-100",
    accentText: "text-slate-600",
    accentBorder: "border-slate-200",
    barColor: "bg-slate-400",
  },
  {
    id: "bronze",
    name: "Bronze",
    achievement: "Bronze Medal",
    minXp: 100,
    maxXp: 499,
    accentBg: "bg-amber-50",
    accentText: "text-amber-800",
    accentBorder: "border-amber-200",
    barColor: "bg-amber-600",
  },
  {
    id: "silver",
    name: "Silver",
    achievement: "Silver Medal",
    minXp: 500,
    maxXp: 999,
    accentBg: "bg-slate-100",
    accentText: "text-slate-700",
    accentBorder: "border-slate-300",
    barColor: "bg-slate-500",
  },
  {
    id: "gold",
    name: "Gold",
    achievement: "Gold Medal",
    minXp: 1000,
    maxXp: 4999,
    accentBg: "bg-yellow-50",
    accentText: "text-yellow-800",
    accentBorder: "border-yellow-300",
    barColor: "bg-yellow-500",
  },
  {
    id: "master",
    name: "Master",
    achievement: "Master Badge",
    minXp: 5000,
    maxXp: 9999,
    accentBg: "bg-purple-50",
    accentText: "text-purple-800",
    accentBorder: "border-purple-300",
    barColor: "bg-purple-600",
  },
  {
    id: "champion",
    name: "Champion",
    achievement: "Champion Badge",
    minXp: 10000,
    maxXp: null,
    accentBg: "bg-rose-50",
    accentText: "text-rose-800",
    accentBorder: "border-rose-300",
    barColor: "bg-rose-600",
  },
];

export const XP_ACTIVITIES = [
  {
    activity: "Complete a Video Lecture or PDF Module",
    xp: "+25 XP",
    detail: "Awarded once per completed study module.",
  },
  {
    activity: "Complete a Clinical Case Study",
    xp: "+50 XP",
    detail: "Higher reward for applied nursing case reviews.",
  },
  {
    activity: "Examination Performance (Pass / Distinction)",
    xp: "+100 to +300 XP",
    detail: "Scaled automatically by exam percentage (60%+, 75%+, 90%+).",
  },
  {
    activity: "Faculty / Clinical Excellence Award",
    xp: "+50 to +200 XP",
    detail: "Verified awards granted by faculty or administration.",
  },
];

export function getLeagueProgress(rawXp: number) {
  const xp = Math.max(0, Math.floor(Number(rawXp) || 0));

  let currentIndex = 0;
  for (let i = LEAGUE_TIERS.length - 1; i >= 0; i--) {
    if (xp >= LEAGUE_TIERS[i].minXp) {
      currentIndex = i;
      break;
    }
  }

  const current = LEAGUE_TIERS[currentIndex];
  const next =
    currentIndex < LEAGUE_TIERS.length - 1
      ? LEAGUE_TIERS[currentIndex + 1]
      : null;

  if (!next) {
    return {
      xp,
      current,
      next: null,
      progressPct: 100,
      xpNeededForNext: 0,
    };
  }

  const span = next.minXp - current.minXp;
  const gainedInTier = xp - current.minXp;
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((gainedInTier / span) * 100)),
  );

  return {
    xp,
    current,
    next,
    progressPct,
    xpNeededForNext: Math.max(0, next.minXp - xp),
  };
}
