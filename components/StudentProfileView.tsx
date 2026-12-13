"use client";

import { useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { updateProfileAvatarAction } from "@/app/actions/security";
import type { UserSessionRecord } from "./SessionsModule";

function formatDate(dateStr?: string | null) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB");
}

function formatDateTime(dateStr?: string | null) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function getStudentLeagueInfo(xp: number) {
  if (xp >= 2000) {
    return {
      currentName: "Platinum League",
      subtitle: "Elite nursing scholar status",
      nextName: "Diamond",
      targetXp: 5000,
      xpToGo: Math.max(0, 5000 - xp),
      pct: Math.min(100, Math.round(((xp - 2000) / 3000) * 100)),
      shieldColor: "text-[#7C3AED] bg-[#F4F0FF]",
    };
  }
  if (xp >= 1000) {
    return {
      currentName: "Gold League",
      subtitle: "Advanced clinical performer",
      nextName: "Platinum",
      targetXp: 2000,
      xpToGo: 2000 - xp,
      pct: Math.round(((xp - 1000) / 1000) * 100),
      shieldColor: "text-amber-600 bg-amber-50",
    };
  }
  if (xp >= 500) {
    return {
      currentName: "Silver League",
      subtitle: "Consistent learner tier",
      nextName: "Gold",
      targetXp: 1000,
      xpToGo: 1000 - xp,
      pct: Math.round(((xp - 500) / 500) * 100),
      shieldColor: "text-slate-600 bg-slate-100",
    };
  }
  if (xp >= 100) {
    return {
      currentName: "Bronze League",
      subtitle: "Active nursing learner",
      nextName: "Silver",
      targetXp: 500,
      xpToGo: 500 - xp,
      pct: Math.round(((xp - 100) / 400) * 100),
      shieldColor: "text-orange-600 bg-orange-50",
    };
  }
  return {
    currentName: "No League Yet",
    subtitle: "Default starting status",
    nextName: "Bronze",
    targetXp: 100,
    xpToGo: 100 - xp,
    pct: Math.round((xp / 100) * 100),
    shieldColor: "text-slate-500 bg-slate-100",
  };
}

export default function StudentProfileView({
  studentId,
  fullName,
  rollNo,
  email,
  phone = "",
  courseProgram = "B.Sc. Nursing",
  academicYear = "1st Year",
  batch = "2026-2030",
  joinedAt,
  avatarUrl = "",
  xp = 0,
  coursesEnrolled = 0,
  completedLessonsCount = 0,
  totalLessonsCount = 0,
  examsAttemptedCount = 0,
  bestExamPct = 0,
  sessions = [],
  onAvatarUpdated,
  onNavigate,
  onNotify,
}: {
  studentId: string | null;
  fullName: string;
  rollNo: string;
  email: string;
  phone?: string;
  courseProgram?: string;
  academicYear?: string;
  batch?: string;
  joinedAt?: string;
  avatarUrl?: string;
  xp?: number;
  coursesEnrolled?: number;
  completedLessonsCount?: number;
  totalLessonsCount?: number;
  examsAttemptedCount?: number;
  bestExamPct?: number;
  sessions?: UserSessionRecord[];
  onAvatarUpdated?: (newUrl: string) => void;
  onNavigate?: (section: string) => void;
  onNotify?: (type: "success" | "error", text: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photo, setPhoto] = useState(avatarUrl);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showLeagueTip, setShowLeagueTip] = useState(false);

  const league = useMemo(() => getStudentLeagueInfo(xp), [xp]);

  const achievements = useMemo(
    () => [
      { id: "beginner", title: "Beginner", target: 100, unlocked: xp >= 100 },
      { id: "knowledge", title: "Knowledge", target: 500, unlocked: xp >= 500 },
      { id: "scholar", title: "Scholar", target: 1000, unlocked: xp >= 1000 },
      {
        id: "top_performer",
        title: "Top Performer",
        target: 2000,
        unlocked: xp >= 2000,
      },
    ],
    [xp],
  );

  const badgesEarned = achievements.filter((a) => a.unlocked).length;
  const overallProgressPct =
    totalLessonsCount > 0
      ? Math.round((completedLessonsCount / totalLessonsCount) * 100)
      : 0;

  const milestones = [
    {
      label: "Complete 5 Lessons",
      done: completedLessonsCount >= 5,
    },
    {
      label: "Score 80% in any Exam",
      done: bestExamPct >= 80,
    },
    {
      label: "Earn 3 Badges",
      done: badgesEarned >= 3,
    },
    {
      label: "Reach Silver League",
      done: xp >= 500,
    },
  ];

  const ringRadius = 36;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (overallProgressPct / 100) * ringCirc;

  const initials = (fullName || "MS")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify?.("error", "Photograph must be under 3 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "png";
      const path = `student/${studentId || "self"}-${Date.now()}.${ext}`;

      let finalUrl = "";
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true });

      if (!uploadError) {
        const { data } = supabase.storage.from("avatars").getPublicUrl(path);
        finalUrl = data.publicUrl;
      } else {
        finalUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Could not read image."));
          reader.readAsDataURL(file);
        });
      }

      if (studentId && finalUrl) {
        const res = await updateProfileAvatarAction(
          "student",
          studentId,
          finalUrl,
        );
        if (res.error) {
          onNotify?.("error", res.error);
          setUploadingPhoto(false);
          return;
        }
      }

      setPhoto(finalUrl);
      onAvatarUpdated?.(finalUrl);
      onNotify?.("success", "Profile photograph updated.");
    } catch {
      onNotify?.("error", "Could not upload photograph. Please try again.");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="w-full space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileSelect}
      />

      {/* VIBRANT STUDENT HERO BANNER */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#2563EB] p-5 text-white shadow-sm sm:p-7">
        {/* Right-Side Architectural Campus Silhouette */}
        <svg
          viewBox="0 0 460 180"
          className="pointer-events-none absolute top-0 right-0 hidden h-full w-[420px] lg:block"
          fill="none"
          aria-hidden="true"
        >
          <path d="M90 0H460V180H0L90 0Z" fill="#FFFFFF" fillOpacity="0.14" />
          <rect
            x="165"
            y="42"
            width="245"
            height="122"
            rx="6"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
          <rect x="182" y="28" width="210" height="26" rx="4" fill="#F8FAFC" />
          <text
            x="287"
            y="45"
            textAnchor="middle"
            fill="#1E1B4B"
            fontSize="11"
            fontWeight="800"
            letterSpacing="1.2"
          >
            MGM NURSING
          </text>
          {[0, 1, 2, 3, 4].map((col) => (
            <g key={col}>
              <rect
                x={185 + col * 42}
                y="68"
                width="28"
                height="24"
                rx="3"
                fill="#4F46E5"
                fillOpacity="0.28"
              />
              <rect
                x={185 + col * 42}
                y="102"
                width="28"
                height="24"
                rx="3"
                fill="#7C3AED"
                fillOpacity="0.24"
              />
            </g>
          ))}
          <rect
            x="265"
            y="134"
            width="44"
            height="30"
            rx="3"
            fill="#1E1B4B"
            fillOpacity="0.85"
          />
          <circle cx="420" cy="144" r="24" fill="#10B981" fillOpacity="0.45" />
          <circle cx="145" cy="148" r="18" fill="#10B981" fillOpacity="0.38" />
        </svg>

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* Student Avatar + Active Badge */}
          <div className="relative flex shrink-0 flex-col items-center self-start sm:self-center">
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-4 border-white/85 bg-[#2563EB] text-2xl font-extrabold text-white shadow-lg">
              {photo ? (
                <img
                  src={photo}
                  alt={fullName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                initials
              )}
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                title="Change photo"
                className="absolute right-0 bottom-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white shadow-xs transition hover:bg-[#7C3AED]"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </button>
            </div>
            <span className="-mt-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-0.5 text-[11px] font-bold text-white shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              Active
            </span>
          </div>

          {/* Student Header Details */}
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {fullName}
            </h2>
            <p className="text-sm font-medium text-purple-100">Nursing LMS</p>
            <p className="text-xs font-semibold text-white/90">
              {courseProgram} • {academicYear} • Batch {batch}
            </p>
            <div className="pt-1">
              <span className="inline-flex items-center rounded-full bg-white/15 px-3.5 py-1 font-mono text-xs font-bold text-white backdrop-blur-xs">
                Roll No: {rollNo}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 1: ACADEMIC LEAGUE (LEFT) + 2x2 KPI MINI-CARDS (RIGHT) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-500">
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M18 4V2H6v2H2v3c0 2.76 2.24 5 5 5h.18A6.01 6.01 0 0 0 11 14.92V18H8v2h8v-2h-3v-3.08A6.01 6.01 0 0 0 16.82 12H17c2.76 0 5-2.24 5-5V4h-4ZM4 7V6h2v4c-1.1 0-2-.9-2-3Zm16 0c0 2.1-.9 3-2 3V6h2v1Z" />
                </svg>
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Academic League
              </h3>
              <button
                type="button"
                onClick={() => setShowLeagueTip((prev) => !prev)}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-[10px] font-bold text-slate-500 hover:bg-slate-100"
                title="How XP works"
              >
                i
              </button>
            </div>
            <span className="rounded-full bg-[#F4F0FF] px-3 py-1 text-xs font-extrabold text-[#6D28D9]">
              {xp.toLocaleString()} XP
            </span>
          </div>

          {showLeagueTip && (
            <p className="mb-4 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
              Complete lessons (+25 XP), clinical cases (+50 XP), and score high
              in exams to climb from Bronze (100 XP) to Platinum (2,000 XP).
            </p>
          )}

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex shrink-0 flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/70 px-5 py-4 text-center">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${league.shieldColor}`}
              >
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </div>
              <p className="mt-2 text-xs font-extrabold text-slate-900">
                {league.currentName}
              </p>
              <p className="text-[10px] text-slate-500">{league.subtitle}</p>
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800">
                  Progress to {league.nextName}
                </span>
                <span className="font-bold text-[#6D28D9]">
                  {league.xpToGo.toLocaleString()} XP to go ({league.pct}%)
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#2563EB] transition-all duration-500"
                  style={{ width: `${Math.max(4, league.pct)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Earn XP by completing modules, clinical case studies, and
                assessments.
              </p>
            </div>
          </div>
        </div>

        {/* 2x2 KPI MINI-CARDS */}
        <div className="grid grid-cols-2 gap-3.5 xl:col-span-5">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
              </svg>
            </span>
            <div>
              <p className="text-xl font-extrabold text-slate-900">
                {coursesEnrolled}
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Courses Enrolled
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F0FF] text-[#7C3AED]">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </span>
            <div>
              <p className="text-xl font-extrabold text-slate-900">
                {examsAttemptedCount}
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Exams Attempted
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </span>
            <div>
              <p className="text-xl font-extrabold text-slate-900">
                {completedLessonsCount}
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Lessons Done
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </span>
            <div>
              <p className="text-xl font-extrabold text-slate-900">
                {badgesEarned}
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Badges Earned
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 2: PERSONAL INFORMATION (LEFT) + MY ACHIEVEMENTS (RIGHT) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F0FF] text-[#7C3AED]">
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Personal Information
              </h3>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("settings")}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
              >
                Edit
              </button>
            )}
          </div>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="flex shrink-0 flex-col items-center">
              <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-2xl font-extrabold text-white shadow-sm">
                {photo ? (
                  <img
                    src={photo}
                    alt={fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  title="Change photo"
                  className="absolute right-1.5 bottom-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-[#6D28D9] shadow-sm hover:bg-[#F4F0FF]"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                </button>
              </div>
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 cursor-pointer text-[11px] font-bold text-[#6D28D9] hover:underline"
              >
                {uploadingPhoto ? "Uploading..." : "Change Photo"}
              </button>
              <span className="text-[10px] text-slate-400">
                PNG, JPG, WebP • Max 3MB
              </span>
            </div>

            <dl className="min-w-0 flex-1 divide-y divide-slate-100 text-xs">
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-slate-400">Name</dt>
                <dd className="font-bold text-slate-900">{fullName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-slate-400">Roll No.</dt>
                <dd className="font-mono font-bold text-slate-900">{rollNo}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-slate-400">Class</dt>
                <dd className="font-semibold text-slate-800">
                  {courseProgram} • {academicYear}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-slate-400">Email Address</dt>
                <dd className="truncate font-mono font-semibold text-[#6D28D9]">
                  {email}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-slate-400">Contact Number</dt>
                <dd className="font-semibold text-slate-800">{phone || "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-slate-400">Joined On</dt>
                <dd className="font-semibold text-slate-800">
                  {formatDate(joinedAt)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* MY ACHIEVEMENTS */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-500">
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M18 4V2H6v2H2v3c0 2.76 2.24 5 5 5h.18A6.01 6.01 0 0 0 11 14.92V18H8v2h8v-2h-3v-3.08A6.01 6.01 0 0 0 16.82 12H17c2.76 0 5-2.24 5-5V4h-4Z" />
                </svg>
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                My Achievements
              </h3>
            </div>
            <span className="text-xs font-bold text-[#6D28D9]">
              {badgesEarned}/{achievements.length} Unlocked
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {achievements.map((badge) => (
              <div
                key={badge.id}
                className={`flex flex-col items-center justify-center rounded-2xl border p-4 text-center transition ${
                  badge.unlocked
                    ? "border-amber-200 bg-amber-50/50"
                    : "border-slate-100 bg-slate-50/70"
                }`}
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                    badge.unlocked
                      ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs"
                      : "bg-slate-200/80 text-slate-400"
                  }`}
                >
                  {badge.unlocked ? (
                    <svg
                      className="h-6 w-6"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                  ) : (
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  )}
                </div>
                <p className="mt-2.5 text-xs font-bold text-slate-900">
                  {badge.title}
                </p>
                <p className="text-[11px] font-medium text-slate-500">
                  {badge.target} XP
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ROW 3: ACCOUNT PROGRESS (LEFT) + RECENT ACTIVITY (RIGHT) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
            </span>
            <h3 className="text-sm font-bold text-slate-900">
              Account Progress
            </h3>
          </div>

          <div className="flex flex-col items-center gap-5 sm:flex-row">
            {/* Circular Overall Progress Ring */}
            <div className="flex shrink-0 flex-col items-center">
              <svg viewBox="0 0 96 96" className="h-24 w-24">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#EDE9FE"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 48 48)"
                />
                <text
                  x="48"
                  y="52"
                  textAnchor="middle"
                  className="fill-slate-900 text-lg font-extrabold"
                >
                  {overallProgressPct}%
                </text>
              </svg>
              <span className="mt-1 text-[11px] font-semibold text-slate-500">
                Overall Progress
              </span>
            </div>

            {/* Milestones Checklist */}
            <ul className="flex-1 space-y-2.5 text-xs">
              {milestones.map((m) => (
                <li
                  key={m.label}
                  className="flex items-center gap-2.5 font-semibold text-slate-700"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      m.done
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {m.done && (
                      <svg
                        className="h-2.5 w-2.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3.5"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>
                  <span
                    className={m.done ? "text-slate-900" : "text-slate-600"}
                  >
                    {m.label}
                  </span>
                </li>
              ))}
            </ul>

            {/* Motivational Callout Box */}
            <div className="flex w-full shrink-0 flex-col items-center rounded-2xl border border-purple-100 bg-[#F4F0FF]/60 p-4 text-center sm:w-40">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-500">
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M18 4V2H6v2H2v3c0 2.76 2.24 5 5 5h.18A6.01 6.01 0 0 0 11 14.92V18H8v2h8v-2h-3v-3.08A6.01 6.01 0 0 0 16.82 12H17c2.76 0 5-2.24 5-5V4h-4Z" />
                </svg>
              </div>
              <p className="mt-2 text-xs font-extrabold text-[#5B21B6]">
                Keep Learning!
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-600">
                Unlock more rewards and achievements.
              </p>
            </div>
          </div>
        </div>

        {/* RECENT ACTIVITY */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F0FF] text-[#7C3AED]">
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Recent Activity
              </h3>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("settings")}
                className="cursor-pointer rounded-lg bg-slate-50 px-3 py-1 text-xs font-bold text-[#6D28D9] hover:bg-[#F4F0FF]"
              >
                View All →
              </button>
            )}
          </div>

          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500">
              Start exploring nursing modules and your recent activity will
              appear here.
            </p>
          ) : (
            <div className="relative space-y-3.5 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-[2px] before:bg-slate-100">
              {sessions.slice(0, 4).map((s) => (
                <div key={s.id} className="relative flex items-start gap-3">
                  <span
                    className={`absolute -left-5 mt-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                      s.status === "active" ? "bg-[#7C3AED]" : "bg-[#2563EB]"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      Logged in from {s.device_type} • {s.browser}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {formatDateTime(s.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
