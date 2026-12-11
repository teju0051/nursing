"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import NursingLoader from "@/components/NursingLoader";
import AppSidebar, { type SidebarNavItem } from "@/components/AppSidebar";
import TimetableModule from "@/components/TimetableModule";
import GamificationCard from "@/components/GamificationCard";
import StudentProfileModal from "@/components/StudentProfileModal";
import SessionGuard from "@/components/SessionGuard";
import GlobalSearchBar from "@/components/GlobalSearchBar";
import AccountSettingsPanel from "@/components/AccountSettingsPanel";
import { recordLogoutSessionAction } from "@/app/actions/security";
import { completeLessonAndAwardXpAction } from "@/app/actions/gamification";
import {
  fullPermissionMap,
  type EffectivePermissionMap,
} from "@/lib/rbac-config";
import type { UserSessionRecord } from "@/components/SessionsModule";
import type { TimetableEntry } from "@/app/actions/timetable";

const COMPANY_LOGO_URL =
  "https://teju0051.github.io/Assets/zentehc-remove-bg.png";
const COMPANY_SITE_URL = "https://zen-tech.vercel.app/";
const PROGRESS_KEY = "mgm_lms_completed_lessons";

type Course = {
  id: string;
  title: string;
  category: string;
  academic_year: string;
  description: string;
};

type Lesson = {
  id: string;
  course_id: string;
  title: string;
  content_type: "video" | "pdf" | "case_study" | "notes";
  resource_url: string;
  content_body: string;
  sort_order: number;
};

type CorrectionRequest = {
  id: string;
  current_name: string;
  requested_name: string;
  issue_details: string;
  status: "pending" | "completed";
  created_at: string;
};

type StudentNav =
  | "dashboard"
  | "timetable"
  | "modules"
  | "video"
  | "pdf"
  | "case_study"
  | "notes"
  | "settings";

function getEmbedUrl(
  url: string,
): { kind: "iframe" | "video"; src: string } | null {
  if (!url) return null;
  const trimmed = url.trim();

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(trimmed)) {
    return { kind: "video", src: trimmed };
  }

  const ytMatch = trimmed.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/,
  );
  if (ytMatch) {
    return {
      kind: "iframe",
      src: `https://www.youtube.com/embed/${ytMatch[1]}`,
    };
  }

  const stMatch = trimmed.match(/streamable\.com\/(?:e\/)?([A-Za-z0-9]+)/);
  if (stMatch) {
    return { kind: "iframe", src: `https://streamable.com/e/${stMatch[1]}` };
  }

  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch) {
    return {
      kind: "iframe",
      src: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
    };
  }

  return { kind: "iframe", src: trimmed };
}

function StudentNavIcon({ id }: { id: StudentNav }) {
  switch (id) {
    case "dashboard":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "timetable":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case "modules":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
    case "video":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      );
    case "pdf":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
    case "case_study":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      );
    case "notes":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      );
    case "settings":
      return (
        <svg
          className="h-5 w-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
  }
}

export default function StudentLmsClient({
  isAdminPreview,
  authUserId = "",
  studentId = null,
  studentEmail = "",
  studentName = "MGM Student",
  studentMeta = "Nursing LMS",
  studentAvatarUrl = "",
  studentPhone = "",
  studentClassInfo,
  permissions,
  mySessions = [],
  initialXp = 0,
  initialCompletedLessonIds = [],
  courses = [],
  lessons = [],
  initialCorrections = [],
  initialTimetable = [],
}: {
  isAdminPreview: boolean;
  authUserId?: string;
  studentId?: string | null;
  studentEmail?: string;
  studentName?: string;
  studentMeta?: string;
  studentAvatarUrl?: string;
  studentPhone?: string;
  studentClassInfo?: {
    courseProgram: string;
    academicYear: string;
    division: string;
  };
  permissions?: EffectivePermissionMap;
  mySessions?: UserSessionRecord[];
  initialXp?: number;
  initialCompletedLessonIds?: string[];
  courses: Course[];
  lessons: Lesson[];
  initialCorrections?: CorrectionRequest[];
  initialTimetable?: TimetableEntry[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const effectivePerms = permissions ?? fullPermissionMap();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpenId, setProfileOpenId] = useState<string | null>(null);
  const [fallbackProfileOpen, setFallbackProfileOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<StudentNav>("dashboard");
  const [avatarUrl, setAvatarUrl] = useState(studentAvatarUrl);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeCourseId, setActiveCourseId] = useState<string>(
    courses[0]?.id ?? "",
  );
  const [activeLessonId, setActiveLessonId] = useState<string>(
    lessons.find((l) => l.course_id === courses[0]?.id)?.id ?? "",
  );
  const [completedIds, setCompletedIds] = useState<string[]>(
    initialCompletedLessonIds,
  );
  const [currentXp, setCurrentXp] = useState<number>(initialXp);
  const [xpBanner, setXpBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [myCorrections, setMyCorrections] =
    useState<CorrectionRequest[]>(initialCorrections);
  const [requestedName, setRequestedName] = useState("");
  const [issueDetails, setIssueDetails] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [ticketNotice, setTicketNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function notify(type: "success" | "error", text: string) {
    setXpBanner({ type, text });
    setTimeout(() => setXpBanner(null), 4000);
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PROGRESS_KEY);
      if (saved) {
        const parsed: string[] = JSON.parse(saved);
        setCompletedIds((prev) => Array.from(new Set([...prev, ...parsed])));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(courses.map((c) => c.category)))],
    [courses],
  );

  const filteredCourses = useMemo(() => {
    return courses.filter(
      (c) => selectedCategory === "All" || c.category === selectedCategory,
    );
  }, [courses, selectedCategory]);

  const activeCourse =
    courses.find((c) => c.id === activeCourseId) ?? filteredCourses[0] ?? null;

  const displayedLessons = useMemo(() => {
    if (
      activeNav === "video" ||
      activeNav === "pdf" ||
      activeNav === "case_study" ||
      activeNav === "notes"
    ) {
      return lessons.filter((l) => l.content_type === activeNav);
    }
    return activeCourse
      ? lessons.filter((l) => l.course_id === activeCourse.id)
      : [];
  }, [lessons, activeNav, activeCourse]);

  const activeLesson =
    displayedLessons.find((l) => l.id === activeLessonId) ??
    displayedLessons[0] ??
    null;

  function openCourse(courseId: string) {
    setActiveCourseId(courseId);
    const first = lessons.find((l) => l.course_id === courseId);
    setActiveLessonId(first?.id ?? "");
    setActiveNav("modules");
  }

  async function toggleCompleted(lessonId: string) {
    const alreadyDone = completedIds.includes(lessonId);

    setCompletedIds((prev) => {
      const next = alreadyDone
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId];
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    if (!alreadyDone && studentId) {
      const res = await completeLessonAndAwardXpAction(lessonId);
      if (res.xpAwarded && res.xpAwarded > 0) {
        setCurrentXp((prev) => prev + res.xpAwarded!);
        notify("success", `Lesson completed! You earned +${res.xpAwarded} XP.`);
      }
    }
  }

  async function handleSubmitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!requestedName.trim()) return;
    setSubmittingTicket(true);
    setTicketNotice(null);

    const { data, error } = await supabase
      .from("correction_requests")
      .insert({
        student_id: studentId,
        auth_user_id: authUserId,
        student_email: studentEmail,
        current_name: studentName,
        requested_name: requestedName.trim(),
        issue_details:
          issueDetails.trim() || "There is an issue in my naming, please fix.",
        status: "pending",
      })
      .select()
      .single();

    setSubmittingTicket(false);

    if (error || !data) {
      setTicketNotice({
        type: "error",
        text: error?.message || "Could not submit request. Please try again.",
      });
      return;
    }

    setMyCorrections((prev) => [data as CorrectionRequest, ...prev]);
    setRequestedName("");
    setIssueDetails("");
    setTicketNotice({
      type: "success",
      text: "Correction ticket submitted! Admin will review and update your name.",
    });
  }

  async function handleLogout() {
    await recordLogoutSessionAction();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const totalLessons = lessons.length;
  const totalCompleted = lessons.filter((l) =>
    completedIds.includes(l.id),
  ).length;
  const completionPct =
    totalLessons > 0 ? Math.round((totalCompleted / totalLessons) * 100) : 0;

  const videoCount = lessons.filter((l) => l.content_type === "video").length;
  const pdfCount = lessons.filter((l) => l.content_type === "pdf").length;
  const caseCount = lessons.filter(
    (l) => l.content_type === "case_study",
  ).length;
  const notesCount = lessons.filter((l) => l.content_type === "notes").length;

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    courses.forEach((c) => {
      map.set(c.category, (map.get(c.category) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [courses]);

  const targetRadius = 66;
  const targetArc = Math.PI * targetRadius;
  const targetOffset = targetArc - (completionPct / 100) * targetArc;

  const donutRadius = 46;
  const donutCirc = 2 * Math.PI * donutRadius;
  const safeTotal = Math.max(1, totalLessons);
  const segVideo = (videoCount / safeTotal) * donutCirc;
  const segPdf = (pdfCount / safeTotal) * donutCirc;
  const segCase = (caseCount / safeTotal) * donutCirc;
  const segNotes = (notesCount / safeTotal) * donutCirc;

  const embed = activeLesson ? getEmbedUrl(activeLesson.resource_url) : null;
  const initials = (studentName || "MS").slice(0, 2).toUpperCase();

  const sidebarItems: SidebarNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <StudentNavIcon id="dashboard" />,
    },
    {
      id: "timetable",
      label: "Timetable",
      icon: <StudentNavIcon id="timetable" />,
      count: initialTimetable.length,
    },
    {
      id: "modules",
      label: "All Modules",
      icon: <StudentNavIcon id="modules" />,
      count: courses.length,
    },
    {
      id: "video",
      label: "Video Lectures",
      icon: <StudentNavIcon id="video" />,
      count: videoCount,
    },
    {
      id: "pdf",
      label: "PDF & Slides",
      icon: <StudentNavIcon id="pdf" />,
      count: pdfCount,
    },
    {
      id: "case_study",
      label: "Clinical Cases",
      icon: <StudentNavIcon id="case_study" />,
      count: caseCount,
    },
    {
      id: "notes",
      label: "Study Notes",
      icon: <StudentNavIcon id="notes" />,
      count: notesCount,
    },
    {
      id: "settings",
      label: "Settings",
      icon: <StudentNavIcon id="settings" />,
    },
  ];

  const correctionFormBlock = (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">
            Request Name Correction
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Notice a spelling mistake in your name on the LMS portal? Submit a
            ticket below and Admin will fix it.
          </p>
        </div>

        {ticketNotice && (
          <div
            className={`mb-4 rounded-xl px-4 py-3 text-xs font-semibold text-white ${
              ticketNotice.type === "success" ? "bg-emerald-600" : "bg-red-600"
            }`}
          >
            {ticketNotice.text}
          </div>
        )}

        <form onSubmit={handleSubmitCorrection} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Current Display Name
              </label>
              <input
                type="text"
                disabled
                value={studentName}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-600"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Assigned Email ID
              </label>
              <input
                type="text"
                disabled
                value={studentEmail}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Correct Name You Want Displayed *
            </label>
            <input
              type="text"
              required
              placeholder="Enter your correct full name..."
              value={requestedName}
              onChange={(e) => setRequestedName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Issue Details / Note to Admin (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="e.g., My surname is misspelled on the portal. Please fix it."
              value={issueDetails}
              onChange={(e) => setIssueDetails(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
            />
          </div>

          <button
            type="submit"
            disabled={submittingTicket}
            className="min-h-[44px] cursor-pointer rounded-xl bg-[#7C3AED] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#6D28D9] disabled:opacity-50"
          >
            {submittingTicket
              ? "Submitting Ticket..."
              : "Submit Correction Ticket"}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
        <h2 className="text-base font-bold text-slate-900">
          My Correction Tickets ({myCorrections.length})
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          Track whether Admin has resolved your naming request.
        </p>

        {myCorrections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            You haven&apos;t submitted any correction tickets yet.
          </div>
        ) : (
          <div className="space-y-3">
            {myCorrections.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Requested: {item.requested_name}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      item.status === "completed"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                {item.issue_details && (
                  <p className="mt-1 text-xs text-slate-500">
                    {item.issue_details}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC] text-slate-900">
      <NursingLoader portalLabel="MGM Nursing Student LMS" />
      <SessionGuard />

      <AppSidebar
        items={sidebarItems}
        activeId={activeNav}
        onSelect={(id) => setActiveNav(id as StudentNav)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
        footerLinks={
          isAdminPreview
            ? [
                {
                  href: "/admin",
                  label: "Admin Console",
                  icon: (
                    <svg
                      className="h-4 w-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="19" y1="12" x2="5" y2="12" />
                      <polyline points="12 19 5 12 12 5" />
                    </svg>
                  ),
                },
              ]
            : []
        }
      />

      {/* RIGHT MAIN AREA */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-lg text-slate-700 md:hidden"
            >
              ☰
            </button>

            <GlobalSearchBar
              placeholder="Search modules, clinical cases, timetable, exams..."
              onSelectResult={(item) => {
                if (item.targetSection === "modules" && item.recordId) {
                  openCourse(item.recordId);
                } else {
                  setActiveNav(item.targetSection as StudentNav);
                }
              }}
            />
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={() => setActiveNav("modules")}
              className="hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#6D28D9] sm:inline-flex"
            >
              <span>Start Learning →</span>
            </button>

            {/* ALWAYS Opens Student Profile Modal (Never Settings) */}
            <button
              type="button"
              onClick={() => {
                if (studentId) {
                  setProfileOpenId(studentId);
                } else {
                  setFallbackProfileOpen(true);
                }
              }}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:border-[#7C3AED] hover:bg-[#F4F0FF]/40"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2563EB] text-xs font-bold text-white sm:h-9 sm:w-9">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={studentName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-bold text-slate-900">
                  {studentName}
                </p>
                <p className="text-[11px] font-semibold text-[#6D28D9]">
                  {currentXp.toLocaleString()} XP • {studentMeta}
                </p>
              </div>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {xpBanner && (
            <div
              className={`mb-5 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold text-white sm:px-5 sm:text-sm ${
                xpBanner.type === "success" ? "bg-emerald-600" : "bg-red-600"
              }`}
            >
              <span>{xpBanner.text}</span>
              <button
                type="button"
                onClick={() => setXpBanner(null)}
                className="shrink-0 cursor-pointer text-xs underline"
              >
                Close
              </button>
            </div>
          )}

          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {activeNav === "dashboard"
                  ? `Welcome Back, ${studentName}`
                  : activeNav === "timetable"
                    ? "My Class Timetable"
                    : activeNav === "modules"
                      ? "All Nursing Modules"
                      : activeNav === "video"
                        ? "Video Lectures"
                        : activeNav === "pdf"
                          ? "PDF & Lecture Slides"
                          : activeNav === "case_study"
                            ? "Clinical Case Studies"
                            : activeNav === "notes"
                              ? "Written Study Notes"
                              : "Account Settings & Security"}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                {activeNav === "settings"
                  ? "Manage your photograph, password, active devices, and name correction tickets."
                  : activeNav === "timetable"
                    ? "Real-time lecture schedule and cancellation alerts for your class."
                    : "MGM Nursing LMS — track your progress, watch lectures, and study clinical cases."}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {activeNav === "modules" && (
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#7C3AED]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      Category: {cat}
                    </option>
                  ))}
                </select>
              )}
              {activeNav !== "dashboard" && (
                <button
                  type="button"
                  onClick={() => setActiveNav("dashboard")}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold whitespace-nowrap text-slate-700 hover:bg-slate-100"
                >
                  ← Back to Dashboard
                </button>
              )}
            </div>
          </div>

          {activeNav === "dashboard" && (
            <div className="space-y-6">
              <GamificationCard xp={currentXp} />

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div
                  onClick={() => setActiveNav("modules")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#111827] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#2563EB]" />
                  <p className="relative text-xs font-medium text-slate-300">
                    Total Modules
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">{courses.length}</span>
                    <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
                      Live
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setActiveNav("video")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#7C3AED] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#EC4899]/70" />
                  <p className="relative text-xs font-medium text-purple-100">
                    Total Lessons
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">{totalLessons}</span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      {videoCount} Videos
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setActiveNav("modules")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#2563EB] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#14B8A6]" />
                  <p className="relative text-xs font-medium text-blue-100">
                    Completed Lessons
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">{totalCompleted}</span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      {completionPct}%
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setActiveNav("timetable")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#0EA5E9] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#FACC15]" />
                  <p className="relative text-xs font-medium text-sky-100">
                    Scheduled Lectures
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">
                      {initialTimetable.length}
                    </span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      {caseCount} Cases
                    </span>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Learning Target
                    </h2>
                    <p className="text-xs text-slate-500">
                      Your overall LMS completion progress
                    </p>
                  </div>

                  <div className="my-4 flex flex-col items-center">
                    <svg viewBox="0 0 180 105" className="h-36 w-52">
                      <path
                        d="M 24 92 A 66 66 0 0 1 156 92"
                        fill="none"
                        stroke="#EDE9FE"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 24 92 A 66 66 0 0 1 156 92"
                        fill="none"
                        stroke="#7C3AED"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={targetArc}
                        strokeDashoffset={targetOffset}
                      />
                      <text
                        x="90"
                        y="72"
                        textAnchor="middle"
                        className="fill-slate-900 text-2xl font-bold"
                      >
                        {completionPct}%
                      </text>
                      <text
                        x="90"
                        y="92"
                        textAnchor="middle"
                        className="fill-emerald-600 text-[11px] font-semibold"
                      >
                        {totalCompleted}/{totalLessons} done
                      </text>
                    </svg>
                  </div>

                  <div className="grid grid-cols-3 border-t border-slate-100 pt-4 text-center">
                    <div>
                      <p className="text-[11px] text-slate-400">Modules</p>
                      <p className="text-sm font-bold text-slate-900">
                        {courses.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Completed</p>
                      <p className="text-sm font-bold text-emerald-600">
                        {totalCompleted}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Remaining</p>
                      <p className="text-sm font-bold text-[#7C3AED]">
                        {Math.max(0, totalLessons - totalCompleted)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-8">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Curriculum Overview
                      </h2>
                      <p className="text-xs text-slate-500">
                        Lectures &amp; clinical case activity across modules
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" />
                        Lessons
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" />
                        Completed
                      </span>
                    </div>
                  </div>

                  <div className="w-full overflow-hidden">
                    <svg
                      viewBox="0 0 600 180"
                      className="h-44 w-full"
                      preserveAspectRatio="none"
                    >
                      {[30, 70, 110, 150].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          y1={y}
                          x2="600"
                          y2={y}
                          stroke="#F1F5F9"
                          strokeWidth="1"
                        />
                      ))}
                      <path
                        d="M 10 130 C 70 95, 110 120, 170 85 C 230 50, 280 95, 340 60 C 400 25, 470 75, 530 45 L 590 55"
                        fill="none"
                        stroke="#7C3AED"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 10 148 C 80 132, 130 105, 190 120 C 250 135, 310 85, 370 95 C 430 105, 490 70, 550 80 L 590 72"
                        fill="none"
                        stroke="#F97316"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="340"
                        cy="60"
                        r="5"
                        fill="#7C3AED"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    </svg>
                    <div className="mt-2 flex justify-between px-2 text-[10px] font-medium text-slate-400 sm:text-[11px]">
                      <span>Fundamentals</span>
                      <span>Med-Surg</span>
                      <span>Cases</span>
                      <span>OBG</span>
                      <span>Pediatrics</span>
                      <span>Pharma</span>
                    </div>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Content Mix
                  </h2>
                  <p className="text-xs text-slate-500">
                    Distribution of uploaded materials
                  </p>

                  <div className="my-5 flex items-center justify-center">
                    <svg viewBox="0 0 120 120" className="h-36 w-36">
                      <circle
                        cx="60"
                        cy="60"
                        r={donutRadius}
                        fill="none"
                        stroke="#F1F5F9"
                        strokeWidth="12"
                      />
                      {totalLessons > 0 && (
                        <>
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke="#7C3AED"
                            strokeWidth="12"
                            strokeDasharray={`${segVideo} ${donutCirc}`}
                            transform="rotate(-90 60 60)"
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke="#F97316"
                            strokeWidth="12"
                            strokeDasharray={`${segPdf} ${donutCirc}`}
                            strokeDashoffset={-segVideo}
                            transform="rotate(-90 60 60)"
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke="#2563EB"
                            strokeWidth="12"
                            strokeDasharray={`${segCase} ${donutCirc}`}
                            strokeDashoffset={-(segVideo + segPdf)}
                            transform="rotate(-90 60 60)"
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke="#14B8A6"
                            strokeWidth="12"
                            strokeDasharray={`${segNotes} ${donutCirc}`}
                            strokeDashoffset={-(segVideo + segPdf + segCase)}
                            transform="rotate(-90 60 60)"
                          />
                        </>
                      )}
                      <text
                        x="60"
                        y="58"
                        textAnchor="middle"
                        className="fill-slate-900 text-lg font-bold"
                      >
                        {totalLessons}
                      </text>
                      <text
                        x="60"
                        y="72"
                        textAnchor="middle"
                        className="fill-slate-400 text-[9px] font-semibold"
                      >
                        MATERIALS
                      </text>
                    </svg>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" />
                      Videos ({videoCount})
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" />
                      PDFs ({pdfCount})
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                      Cases ({caseCount})
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
                      Notes ({notesCount})
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-4">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Available Modules
                      </h2>
                      <p className="text-xs text-slate-500">
                        Click any module to start learning
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNav("modules")}
                      className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      View all →
                    </button>
                  </div>

                  {filteredCourses.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      No modules published yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {filteredCourses.slice(0, 5).map((course, idx) => {
                        const count = lessons.filter(
                          (l) => l.course_id === course.id,
                        ).length;
                        return (
                          <button
                            key={course.id}
                            type="button"
                            onClick={() => openCourse(course.id)}
                            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:border-[#7C3AED] hover:bg-[#F4F0FF]/40"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
                                M{idx + 1}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {course.title}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                  {course.category} • {course.academic_year}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 text-xs font-bold text-[#7C3AED]">
                              {count} items →
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Nursing Categories
                  </h2>
                  <p className="mb-4 text-xs text-slate-500">
                    Filter modules by department
                  </p>

                  {categoryBreakdown.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      Categories appear once modules are added.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {categoryBreakdown.map((cat, idx) => {
                        const iconColors = [
                          "bg-purple-100 text-purple-700",
                          "bg-orange-100 text-orange-700",
                          "bg-sky-100 text-sky-700",
                          "bg-emerald-100 text-emerald-700",
                        ];
                        return (
                          <button
                            key={cat.name}
                            type="button"
                            onClick={() => {
                              setSelectedCategory(cat.name);
                              setActiveNav("modules");
                            }}
                            className="flex w-full cursor-pointer items-center justify-between rounded-xl p-2.5 text-left transition hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                                  iconColors[idx % iconColors.length]
                                }`}
                              >
                                {cat.name.slice(0, 2).toUpperCase()}
                              </span>
                              <span className="text-sm font-semibold text-slate-800">
                                {cat.name}
                              </span>
                            </div>
                            <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                              {cat.count}{" "}
                              {cat.count === 1 ? "module" : "modules"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {activeNav === "timetable" && (
            <TimetableModule
              role="student"
              initialEntries={initialTimetable}
              studentClassInfo={studentClassInfo}
              onNotify={notify}
            />
          )}

          {activeNav === "settings" && (
            <AccountSettingsPanel
              role="student"
              recordId={studentId}
              fullName={studentName}
              email={studentEmail}
              phone={studentPhone}
              codeOrClass={
                studentClassInfo
                  ? `${studentClassInfo.courseProgram} • ${studentClassInfo.academicYear} (Div ${studentClassInfo.division})`
                  : studentMeta
              }
              avatarUrl={avatarUrl}
              permissions={effectivePerms}
              mySessions={mySessions}
              onAvatarUpdated={(url) => setAvatarUrl(url)}
              onNotify={notify}
              extraSection={correctionFormBlock}
            />
          )}

          {activeNav !== "dashboard" &&
            activeNav !== "settings" &&
            activeNav !== "timetable" && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="space-y-5 xl:col-span-8">
                  {activeNav === "modules" && filteredCourses.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {filteredCourses.map((course) => (
                        <button
                          key={course.id}
                          type="button"
                          onClick={() => openCourse(course.id)}
                          className={`shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition ${
                            activeCourse?.id === course.id
                              ? "bg-[#7C3AED] text-white"
                              : "border border-slate-200 bg-white text-slate-700 hover:border-[#7C3AED]"
                          }`}
                        >
                          {course.title}
                        </button>
                      ))}
                    </div>
                  )}

                  {!activeLesson ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                      No study material available in this section yet.
                    </div>
                  ) : (
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                          <span className="rounded-md bg-[#F4F0FF] px-2.5 py-1 text-[11px] font-bold text-[#6D28D9] uppercase">
                            {activeLesson.content_type.replace("_", " ")}
                          </span>
                          <h2 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl">
                            {activeLesson.title}
                          </h2>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleCompleted(activeLesson.id)}
                          className={`min-h-[40px] cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition ${
                            completedIds.includes(activeLesson.id)
                              ? "bg-emerald-600 text-white"
                              : "bg-[#111827] text-white hover:bg-slate-800"
                          }`}
                        >
                          {completedIds.includes(activeLesson.id)
                            ? "✓ Completed"
                            : `Mark as Completed (+${
                                activeLesson.content_type === "case_study"
                                  ? 50
                                  : 25
                              } XP)`}
                        </button>
                      </div>

                      {embed && (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-black">
                          {embed.kind === "video" ? (
                            <video
                              key={embed.src}
                              src={embed.src}
                              controls
                              className="aspect-video w-full"
                            />
                          ) : (
                            <iframe
                              key={embed.src}
                              src={embed.src}
                              allow="autoplay; fullscreen"
                              allowFullScreen
                              className={`w-full border-0 ${
                                activeLesson.content_type === "pdf"
                                  ? "h-[480px] bg-white sm:h-[620px]"
                                  : "aspect-video"
                              }`}
                              title={activeLesson.title}
                            />
                          )}
                        </div>
                      )}

                      {activeLesson.resource_url && (
                        <div>
                          <a
                            href={activeLesson.resource_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                          >
                            Open Resource in New Tab ↗
                          </a>
                        </div>
                      )}

                      {activeLesson.content_body && (
                        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:p-5">
                          <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                            {activeLesson.content_type === "case_study"
                              ? "Clinical Case Details"
                              : "Study Notes & Instructions"}
                          </h3>
                          <p className="whitespace-pre-line text-sm leading-7 text-slate-800">
                            {activeLesson.content_body}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="xl:col-span-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <h3 className="mb-3 text-sm font-bold text-slate-900">
                      {activeNav === "modules" && activeCourse
                        ? `${activeCourse.title} (${displayedLessons.length})`
                        : `Materials (${displayedLessons.length})`}
                    </h3>

                    {displayedLessons.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No lessons found here.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {displayedLessons.map((lesson, idx) => {
                          const isCurrent = activeLesson?.id === lesson.id;
                          const isDone = completedIds.includes(lesson.id);
                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              onClick={() => setActiveLessonId(lesson.id)}
                              className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-sm transition ${
                                isCurrent
                                  ? "border-[#7C3AED] bg-[#F4F0FF] font-semibold text-[#5B21B6]"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                              }`}
                            >
                              <div>
                                <span className="mr-1.5 text-xs opacity-60">
                                  {idx + 1}.
                                </span>
                                {lesson.title}
                                <p className="mt-0.5 text-[11px] font-normal uppercase opacity-70">
                                  {lesson.content_type.replace("_", " ")}
                                </p>
                              </div>
                              {isDone && (
                                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                  ✓
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
        </main>

        <footer className="flex h-12 shrink-0 items-center justify-center gap-2.5 border-t border-slate-200 bg-white px-4 text-xs font-medium text-slate-600">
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
              className="h-8 w-auto object-contain"
            />
          </a>
        </footer>
      </div>

      {/* ENROLLED STUDENT PROFILE MODAL */}
      <StudentProfileModal
        studentId={profileOpenId}
        viewerRole="student"
        onClose={() => setProfileOpenId(null)}
      />

      {/* FALLBACK STUDENT PROFILE MODAL (For test/preview student accounts without a DB row) */}
      {fallbackProfileOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setFallbackProfileOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#2563EB] text-base font-bold text-white">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={studentName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {studentName}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {studentMeta}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFallbackProfileOpen(false)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <GamificationCard xp={currentXp} />

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-slate-400">Assigned Email</p>
                  <p className="mt-0.5 break-all font-mono font-bold text-[#6D28D9]">
                    {studentEmail || "—"}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-400">Contact Number</p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {studentPhone || "—"}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-400">
                    Completed Lessons
                  </p>
                  <p className="mt-0.5 font-bold text-emerald-600">
                    {totalCompleted} / {totalLessons} ({completionPct}%)
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-400">Account Type</p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {isAdminPreview ? "Staff Preview" : "Student Account"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
