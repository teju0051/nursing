"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import NursingLoader from "@/components/NursingLoader";
import AppSidebar, { type SidebarNavItem } from "@/components/AppSidebar";
import TimetableModule from "@/components/TimetableModule";
import ExamMasterModule from "@/components/ExamMasterModule";
import GamificationCard from "@/components/GamificationCard";
import SessionGuard from "@/components/SessionGuard";
import GlobalSearchBar from "@/components/GlobalSearchBar";
import AccountSettingsPanel from "@/components/AccountSettingsPanel";
import ImageUploadField from "@/components/ImageUploadField";
import NoticeMarquee from "@/components/NoticeMarquee";
import SonalChatWidget from "@/components/SonalChatWidget";
import type { NoticeRecord } from "@/app/actions/commercial";
import { updateProfileAvatarAction } from "@/app/actions/security";
import { submitNameCorrectionTicketAction } from "@/app/actions/profile";
import { performInstantLogout } from "@/lib/logout";
import { completeLessonAndAwardXpAction } from "@/app/actions/gamification";
import { getLeagueProgress } from "@/lib/gamification";
import {
  fullPermissionMap,
  type EffectivePermissionMap,
} from "@/lib/rbac-config";
import type { UserSessionRecord } from "@/components/SessionsModule";
import type { TimetableEntry } from "@/app/actions/timetable";

const COMPANY_LOGO_URL =
  "https://teju0051.github.io/Assets/zentehc-remove-bg.png";
const COMPANY_SITE_URL = "https://zen-tech.vercel.app/";
const MGM_LOGO_URL = "https://mgmmcha.org/images/logos/mgmlogo.png";
const LEGACY_PROGRESS_KEY = "mgm_lms_completed_lessons";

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
  | "profile"
  | "timetable"
  | "exam_master"
  | "modules"
  | "video"
  | "pdf"
  | "case_study"
  | "notes"
  | "settings";

const ACHIEVEMENT_BADGES = [
  { id: "beginner", title: "Beginner", xpTarget: 100 },
  { id: "knowledge", title: "Knowledge", xpTarget: 500 },
  { id: "scholar", title: "Scholar", xpTarget: 1000 },
  { id: "top_performer", title: "Top Performer", xpTarget: 2000 },
];

function normalizeCompare(value?: string | null): string {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ");
}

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
    case "profile":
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
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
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
    case "exam_master":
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
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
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
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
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
  studentRollNo = "",
  studentBatch = "2026-2030",
  studentJoinedAt = "",
  examsAttempted = 0,
  studentClassInfo,
  permissions,
  mySessions = [],
  initialNotices = [],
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
  studentRollNo?: string;
  studentBatch?: string;
  studentJoinedAt?: string;
  examsAttempted?: number;
  studentClassInfo?: {
    courseProgram: string;
    academicYear: string;
    division: string;
  };
  permissions?: EffectivePermissionMap;
  mySessions?: UserSessionRecord[];
  initialNotices?: NoticeRecord[];
  initialXp?: number;
  initialCompletedLessonIds?: string[];
  courses: Course[];
  lessons: Lesson[];
  initialCorrections?: CorrectionRequest[];
  initialTimetable?: TimetableEntry[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const effectivePerms = permissions ?? fullPermissionMap();

  // Per-user local key ONLY for preview/test accounts without a studentId row
  const previewProgressKey = useMemo(() => {
    const scope = authUserId || studentEmail.trim().toLowerCase();
    return scope ? `mgm_lms_completed_${scope}` : null;
  }, [authUserId, studentEmail]);

  // Live Day, Date & 12-Hour Clock for Header
  const [liveClock, setLiveClock] = useState<{
    dayDate: string;
    time12: string;
  } | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const dayDate = now.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const time12 = now
        .toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
        .toUpperCase();
      setLiveClock({ dayDate, time12 });
    };

    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<StudentNav>("dashboard");
  const [avatarUrl, setAvatarUrl] = useState(studentAvatarUrl);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);

  // Live notices state (populated by SSR + direct client fetch + Realtime)
  const [liveNotices, setLiveNotices] =
    useState<NoticeRecord[]>(initialNotices);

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
  const [savingCompletionId, setSavingCompletionId] = useState<string | null>(
    null,
  );
  const [currentXp, setCurrentXp] = useState<number>(initialXp);
  const [xpBanner, setXpBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Student Name Correction Ticket State (Admin Approval Required)
  const [myCorrections, setMyCorrections] =
    useState<CorrectionRequest[]>(initialCorrections);
  const [showNameTicketForm, setShowNameTicketForm] = useState(false);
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
    if (initialNotices.length > 0) {
      setLiveNotices(initialNotices);
    }
  }, [initialNotices]);

  const fetchFreshNotices = useCallback(async () => {
    const { data, error } = await supabase
      .from("notices")
      .select("*")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });

    if (!error && data) {
      setLiveNotices(data as NoticeRecord[]);
    }
  }, [supabase]);

  useEffect(() => {
    fetchFreshNotices();

    const handleFocus = () => {
      fetchFreshNotices();
    };
    window.addEventListener("focus", handleFocus);

    const intervalId = window.setInterval(fetchFreshNotices, 30000);

    const channel = supabase
      .channel("student-notices-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notices" },
        () => {
          fetchFreshNotices();
        },
      )
      .subscribe();

    return () => {
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
      supabase.removeChannel(channel);
    };
  }, [supabase, fetchFreshNotices]);

  // Isolate lesson completion strictly per student & wipe old shared cache
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_PROGRESS_KEY);
    } catch {
      // ignore storage errors
    }

    // Real students always use their own Supabase records (default empty for new students)
    if (studentId) {
      setCompletedIds(initialCompletedLessonIds);
      return;
    }

    // Preview/test accounts without a student row use a user-scoped key
    if (previewProgressKey) {
      try {
        const saved = localStorage.getItem(previewProgressKey);
        if (saved) {
          const parsed: string[] = JSON.parse(saved);
          setCompletedIds(
            Array.from(new Set([...initialCompletedLessonIds, ...parsed])),
          );
          return;
        }
      } catch {
        // ignore storage errors
      }
    }

    setCompletedIds(initialCompletedLessonIds);
  }, [studentId, previewProgressKey, initialCompletedLessonIds]);

  // Resilient notice filter for this student (case- & dot-insensitive)
  const studentMarqueeNotices = useMemo(() => {
    const myProgram = normalizeCompare(studentClassInfo?.courseProgram);
    const myYear = normalizeCompare(studentClassInfo?.academicYear);

    return liveNotices.filter((n) => {
      const audience = normalizeCompare(n.target_audience);
      if (
        audience === "teachers" ||
        audience === "teacher" ||
        audience === "faculty"
      ) {
        return false;
      }

      const targetProgram = normalizeCompare(n.target_program);
      if (
        targetProgram &&
        targetProgram !== "all" &&
        myProgram &&
        targetProgram !== myProgram
      ) {
        return false;
      }

      const targetYear = normalizeCompare(n.target_year);
      if (
        targetYear &&
        targetYear !== "all" &&
        targetYear !== "all years" &&
        myYear &&
        targetYear !== myYear
      ) {
        return false;
      }

      return true;
    });
  }, [liveNotices, studentClassInfo]);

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

  async function handleInlinePhotoUpload(url: string) {
    setAvatarUrl(url);
    setShowPhotoUpload(false);
    if (!studentId) return;
    const res = await updateProfileAvatarAction("student", studentId, url);
    if (res.error) {
      notify("error", res.error);
    } else {
      notify("success", "Profile photograph updated.");
    }
  }

  async function toggleCompleted(lessonId: string) {
    const alreadyDone = completedIds.includes(lessonId);

    // Real student account: persist strictly to this student's Supabase record
    if (studentId) {
      if (alreadyDone || savingCompletionId === lessonId) return;

      setSavingCompletionId(lessonId);
      setCompletedIds((prev) =>
        prev.includes(lessonId) ? prev : [...prev, lessonId],
      );

      const res = await completeLessonAndAwardXpAction(lessonId);
      setSavingCompletionId(null);

      if (res.error) {
        setCompletedIds((prev) => prev.filter((id) => id !== lessonId));
        notify("error", res.error);
        return;
      }

      if (res.xpAwarded && res.xpAwarded > 0) {
        setCurrentXp((prev) => prev + res.xpAwarded!);
        notify("success", `Lesson completed! You earned +${res.xpAwarded} XP.`);
      } else {
        notify("success", "Lesson marked as completed.");
      }
      return;
    }

    // Preview/test mode (no student DB row): save only to this user's own key
    setCompletedIds((prev) => {
      const next = alreadyDone
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId];
      if (previewProgressKey) {
        try {
          localStorage.setItem(previewProgressKey, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  }

  async function handleSubmitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!requestedName.trim()) return;
    setSubmittingTicket(true);
    setTicketNotice(null);

    const res = await submitNameCorrectionTicketAction({
      currentName: studentName,
      requestedName,
      issueDetails,
      studentId,
    });

    setSubmittingTicket(false);

    if (res.error || !res.ticket) {
      const msg = res.error || "Could not submit request. Please try again.";
      setTicketNotice({ type: "error", text: msg });
      notify("error", msg);
      return;
    }

    setMyCorrections((prev) => [res.ticket as CorrectionRequest, ...prev]);
    setRequestedName("");
    setIssueDetails("");
    setShowNameTicketForm(false);
    const okMsg =
      "Name correction ticket submitted! Only Admin can review and update your name.";
    setTicketNotice({ type: "success", text: okMsg });
    notify("success", okMsg);
  }

  async function handleLogout() {
    await performInstantLogout();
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

  const { current: currentLeague } = getLeagueProgress(currentXp);

  const leagueNextStep = useMemo(() => {
    if (currentXp < 100) {
      return {
        nextName: "Bronze",
        target: 100,
        xpToGo: 100 - currentXp,
        pct: Math.round((currentXp / 100) * 100),
      };
    }
    if (currentXp < 500) {
      return {
        nextName: "Silver",
        target: 500,
        xpToGo: 500 - currentXp,
        pct: Math.round(((currentXp - 100) / 400) * 100),
      };
    }
    if (currentXp < 1000) {
      return {
        nextName: "Gold",
        target: 1000,
        xpToGo: 1000 - currentXp,
        pct: Math.round(((currentXp - 500) / 500) * 100),
      };
    }
    if (currentXp < 2000) {
      return {
        nextName: "Platinum",
        target: 2000,
        xpToGo: 2000 - currentXp,
        pct: Math.round(((currentXp - 1000) / 1000) * 100),
      };
    }
    return {
      nextName: "Top League",
      target: 2000,
      xpToGo: 0,
      pct: 100,
    };
  }, [currentXp]);

  const unlockedBadgesCount = ACHIEVEMENT_BADGES.filter(
    (b) => currentXp >= b.xpTarget,
  ).length;

  const completedCoursesCount = useMemo(() => {
    return courses.filter((course) => {
      const courseLessons = lessons.filter((l) => l.course_id === course.id);
      return (
        courseLessons.length > 0 &&
        courseLessons.every((l) => completedIds.includes(l.id))
      );
    }).length;
  }, [courses, lessons, completedIds]);

  const displayRollNo = useMemo(() => {
    if (studentRollNo) return studentRollNo;
    if (studentId) return `NS-${studentId.slice(0, 6).toUpperCase()}`;
    return "NS-2026-001";
  }, [studentRollNo, studentId]);

  const formattedJoinedDate = useMemo(() => {
    const raw =
      studentJoinedAt || mySessions[mySessions.length - 1]?.created_at || "";
    if (!raw) return "Active Term";
    const d = new Date(raw);
    return Number.isNaN(d.getTime())
      ? "Active Term"
      : d.toLocaleDateString("en-GB");
  }, [studentJoinedAt, mySessions]);

  const progressMilestones = [
    {
      label: "Complete 5 Lessons",
      done: totalCompleted >= 5,
    },
    {
      label: "Unlock Beginner Rank (100 XP)",
      done: currentXp >= 100,
    },
    {
      label: "Earn 3 Achievement Badges",
      done: unlockedBadgesCount >= 3,
    },
    {
      label: "Reach Silver League (500 XP)",
      done: currentXp >= 500,
    },
  ];

  // SVG Chart Calculations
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

  const profileRingRadius = 40;
  const profileRingCirc = 2 * Math.PI * profileRingRadius;
  const profileRingOffset =
    profileRingCirc - (completionPct / 100) * profileRingCirc;

  const embed = activeLesson ? getEmbedUrl(activeLesson.resource_url) : null;
  const initials = (studentName || "MS").slice(0, 2).toUpperCase();

  const sidebarItems: SidebarNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <StudentNavIcon id="dashboard" />,
    },
    {
      id: "profile",
      label: "My Profile",
      icon: <StudentNavIcon id="profile" />,
    },
    {
      id: "timetable",
      label: "Timetable",
      icon: <StudentNavIcon id="timetable" />,
      count: initialTimetable.length,
    },
    {
      id: "exam_master",
      label: "Exam Master",
      icon: <StudentNavIcon id="exam_master" />,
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
            Request Name Correction (Admin Approval Required)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Student names can only be modified by an Administrator. Submit a
            ticket below and Admin will review and update your name.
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
              minLength={2}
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
        onSelect={(id) => {
          const next = id as StudentNav;
          setActiveNav(next);
          if (next === "dashboard") {
            fetchFreshNotices();
          }
        }}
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

      {/* MAIN WORKSPACE */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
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

            {/* Compact Search Bar */}
            <div className="w-full max-w-[210px] sm:max-w-[260px] xl:max-w-[300px]">
              <GlobalSearchBar
                placeholder="Search modules, cases, timetable..."
                onSelectResult={(item) => {
                  if (item.targetSection === "modules" && item.recordId) {
                    openCourse(item.recordId);
                  } else {
                    setActiveNav(item.targetSection as StudentNav);
                  }
                }}
              />
            </div>

            {/* Live Day, Date & 12-Hour Time Pill */}
            {liveClock && (
              <div className="hidden shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 lg:inline-flex">
                <svg
                  className="h-3.5 w-3.5 shrink-0 text-[#7C3AED]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>{liveClock.dayDate}</span>
                <span className="text-slate-300">|</span>
                <span className="font-mono font-bold text-[#6D28D9]">
                  {liveClock.time12}
                </span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={() => setActiveNav("modules")}
              className="hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#6D28D9] sm:inline-flex"
            >
              <span>Start Learning →</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveNav("profile")}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition ${
                activeNav === "profile"
                  ? "border-[#7C3AED] bg-[#F4F0FF]/60"
                  : "border-slate-200 bg-white hover:border-[#7C3AED] hover:bg-[#F4F0FF]/40"
              }`}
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

        {/* RED/WHITE SCROLLING NOTICE MARQUEE   DASHBOARD ONLY (LIVE SYNCED) */}
        {activeNav === "dashboard" && (
          <NoticeMarquee notices={studentMarqueeNotices} label="NOTICE" />
        )}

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

          {activeNav !== "profile" && (
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  {activeNav === "dashboard"
                    ? `Welcome Back, ${studentName}`
                    : activeNav === "timetable"
                      ? "My Class Timetable"
                      : activeNav === "exam_master"
                        ? "Exam Master"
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
                      : activeNav === "exam_master"
                        ? "Read the exam instructions and launch the Exam Master portal."
                        : "MGM Nursing LMS   track your progress, watch lectures, and study clinical cases."}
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
          )}

          {/* TAB 1: STUDENT DASHBOARD */}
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

          {/* TAB 2: FULL-PAGE STUDENT PROFILE */}
          {activeNav === "profile" && (
            <div className="space-y-6">
              <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] p-6 text-white shadow-sm sm:p-8">
                <svg
                  className="pointer-events-none absolute top-0 right-0 hidden h-full w-[440px] opacity-25 lg:block"
                  viewBox="0 0 440 210"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M110 210L210 0H440V210H110Z"
                    fill="#FFFFFF"
                    fillOpacity="0.22"
                  />
                  <rect
                    x="215"
                    y="48"
                    width="190"
                    height="145"
                    rx="10"
                    fill="#FFFFFF"
                  />
                  <rect
                    x="235"
                    y="76"
                    width="34"
                    height="28"
                    rx="4"
                    fill="#60A5FA"
                  />
                  <rect
                    x="281"
                    y="76"
                    width="34"
                    height="28"
                    rx="4"
                    fill="#60A5FA"
                  />
                  <rect
                    x="327"
                    y="76"
                    width="34"
                    height="28"
                    rx="4"
                    fill="#60A5FA"
                  />
                  <rect
                    x="235"
                    y="118"
                    width="34"
                    height="28"
                    rx="4"
                    fill="#818CF8"
                  />
                  <rect
                    x="281"
                    y="118"
                    width="34"
                    height="28"
                    rx="4"
                    fill="#818CF8"
                  />
                  <rect
                    x="327"
                    y="118"
                    width="34"
                    height="28"
                    rx="4"
                    fill="#818CF8"
                  />
                  <rect
                    x="268"
                    y="26"
                    width="94"
                    height="14"
                    rx="7"
                    fill="#FFFFFF"
                    fillOpacity="0.7"
                  />
                </svg>

                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                    <div className="relative flex flex-col items-center">
                      <span
                        className="mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-sm"
                        aria-hidden="true"
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M3 18h18v2H3v-2zm0-2L1 6l6 4 5-6 5 6 6-4-2 10H3z" />
                        </svg>
                      </span>
                      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white/90 bg-[#1D4ED8] text-2xl font-extrabold text-white shadow-lg ring-4 ring-white/20">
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
                      <span className="-mt-3 inline-flex items-center gap-1 rounded-full border-2 border-white bg-emerald-500 px-3 py-0.5 text-[11px] font-bold text-white shadow-xs">
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        Active
                      </span>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                          {studentName}
                        </h1>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur-xs">
                          <img
                            src={MGM_LOGO_URL}
                            alt="MGM Nursing"
                            className="h-4 w-4 rounded-sm bg-white object-contain p-0.5"
                          />
                          MGM Nursing
                        </span>
                      </div>

                      <p className="mt-1 text-sm font-medium text-blue-100">
                        Nursing LMS Student Portal
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-white">
                        <span className="inline-flex items-center gap-1.5">
                          <svg
                            className="h-4 w-4 text-blue-200"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                            <path d="M6 12v5c3 3 9 3 12 0v-5" />
                          </svg>
                          {studentClassInfo?.courseProgram || "B.Sc. Nursing"} •{" "}
                          {studentClassInfo?.academicYear || "Active Batch"} •
                          Batch {studentBatch}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1 font-mono text-xs font-bold text-white">
                          Roll No: {displayRollNo}
                        </span>
                        <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white">
                          {currentXp.toLocaleString()} XP
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveNav("dashboard")}
                    className="self-start cursor-pointer rounded-xl border border-white/25 bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/25 sm:self-center"
                  >
                    ← Dashboard
                  </button>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M18 4h2a1 1 0 0 1 1 1v3a5 5 0 0 1-4 4.9A6 6 0 0 1 13 15.9V19h4v2H7v-2h4v-3.1A6 6 0 0 1 7 12.9 5 5 0 0 1 3 8V5a1 1 0 0 1 1-1h2V2h12v2zM5 6v2a3 3 0 0 0 2 2.82V6H5zm14 2V6h-2v4.82A3 3 0 0 0 19 8z" />
                        </svg>
                      </span>
                      <h2 className="text-base font-bold text-slate-900">
                        Academic League
                      </h2>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${currentLeague.accentBg} ${currentLeague.accentText}`}
                    >
                      {currentXp.toLocaleString()} XP Total
                    </span>
                  </div>

                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <div className="flex shrink-0 flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/80 px-6 py-4 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-[#4F46E5]">
                        <svg
                          className="h-6 w-6"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" />
                        </svg>
                      </div>
                      <p className="mt-2 text-sm font-bold text-slate-900">
                        {currentXp === 0 ? "No League Yet" : currentLeague.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {currentXp === 0
                          ? "Default starting status"
                          : "Current academic tier"}
                      </p>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                        <span className="text-slate-900">
                          {leagueNextStep.xpToGo > 0
                            ? `Progress to ${leagueNextStep.nextName}`
                            : "Top League Reached"}
                        </span>
                        <span className="text-[#6D28D9]">
                          {leagueNextStep.xpToGo > 0
                            ? `${leagueNextStep.xpToGo} XP to go (${leagueNextStep.pct}%)`
                            : "100% Complete"}
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] transition-all"
                          style={{
                            width: `${Math.max(4, leagueNextStep.pct)}%`,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Complete nursing modules (+25 XP) and clinical case
                        studies (+50 XP) to advance your league rank.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 xl:col-span-5">
                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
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
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold text-slate-900">
                        {courses.length}
                      </p>
                      <p className="text-xs font-medium text-slate-500">
                        Courses Enrolled
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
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
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold text-slate-900">
                        {examsAttempted}
                      </p>
                      <p className="text-xs font-medium text-slate-500">
                        Exams Attempted
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <svg
                        className="h-5 w-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold text-slate-900">
                        {completedCoursesCount}
                      </p>
                      <p className="text-xs font-medium text-slate-500">
                        Completed Modules
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                      <svg
                        className="h-5 w-5"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold text-slate-900">
                        {unlockedBadgesCount}
                      </p>
                      <p className="text-xs font-medium text-slate-500">
                        Badges Earned
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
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
                      <h2 className="text-base font-bold text-slate-900">
                        Personal Information
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowNameTicketForm((prev) => !prev)}
                      className="cursor-pointer rounded-xl border border-purple-200 bg-[#F4F0FF] px-3 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-purple-100"
                    >
                      {showNameTicketForm
                        ? "Close Ticket Form"
                        : "Request Name Change"}
                    </button>
                  </div>

                  {/* Inline Name Correction Ticket Form (Admin Approval Required) */}
                  {showNameTicketForm && (
                    <form
                      onSubmit={handleSubmitCorrection}
                      className="mb-5 space-y-3 rounded-xl border border-purple-200 bg-[#F4F0FF]/50 p-4"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#5B21B6]">
                          Request Name Correction (Sent to Admin)
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Only Admin can modify student names. Submit your
                          correct spelling below.
                        </p>
                      </div>
                      <input
                        type="text"
                        required
                        minLength={2}
                        placeholder="Correct full name you want displayed *"
                        value={requestedName}
                        onChange={(e) => setRequestedName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                      />
                      <textarea
                        rows={2}
                        placeholder="Note for Admin (optional)..."
                        value={issueDetails}
                        onChange={(e) => setIssueDetails(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowNameTicketForm(false)}
                          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submittingTicket}
                          className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                        >
                          {submittingTicket
                            ? "Submitting..."
                            : "Submit Ticket to Admin"}
                        </button>
                      </div>
                    </form>
                  )}

                  {showPhotoUpload && studentId && (
                    <div className="mb-5">
                      <ImageUploadField
                        label="Upload Profile Photograph"
                        value={avatarUrl}
                        folder="student"
                        onUploaded={handleInlinePhotoUpload}
                      />
                    </div>
                  )}

                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    <div className="flex flex-col items-center">
                      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#2563EB] text-2xl font-extrabold text-white shadow-xs">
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
                      {studentId && (
                        <button
                          type="button"
                          onClick={() => setShowPhotoUpload((p) => !p)}
                          className="mt-2 cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                        >
                          {showPhotoUpload ? "Cancel" : "Change Photo"}
                        </button>
                      )}
                      <span className="mt-0.5 text-[10px] text-slate-400">
                        PNG, JPG, WebP • Max 3MB
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 divide-y divide-slate-100 text-xs">
                      <div className="flex items-center justify-between gap-3 py-2 first:pt-0">
                        <span className="font-medium text-slate-400">Name</span>
                        <span className="text-right font-bold text-slate-900">
                          {studentName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2">
                        <span className="font-medium text-slate-400">
                          Roll No.
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          {displayRollNo}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2">
                        <span className="font-medium text-slate-400">
                          Class
                        </span>
                        <span className="text-right font-semibold text-slate-800">
                          {studentClassInfo
                            ? `${studentClassInfo.courseProgram} • ${studentClassInfo.academicYear} (Div ${studentClassInfo.division})`
                            : studentMeta}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2">
                        <span className="font-medium text-slate-400">
                          Email Address
                        </span>
                        <span className="truncate font-mono font-semibold text-[#6D28D9]">
                          {studentEmail || " "}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2">
                        <span className="font-medium text-slate-400">
                          Contact Number
                        </span>
                        <span className="font-semibold text-slate-800">
                          {studentPhone || " "}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2 last:pb-0">
                        <span className="font-medium text-slate-400">
                          Joined On
                        </span>
                        <span className="font-semibold text-slate-800">
                          {formattedJoinedDate}
                        </span>
                      </div>
                    </div>
                  </div>

                  {myCorrections.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-500 uppercase">
                          Latest Name Ticket
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                            myCorrections[0].status === "completed"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {myCorrections[0].status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700">
                        Requested:{" "}
                        <strong>{myCorrections[0].requested_name}</strong>
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                  <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M18 4h2a1 1 0 0 1 1 1v3a5 5 0 0 1-4 4.9A6 6 0 0 1 13 15.9V19h4v2H7v-2h4v-3.1A6 6 0 0 1 7 12.9 5 5 0 0 1 3 8V5a1 1 0 0 1 1-1h2V2h12v2z" />
                        </svg>
                      </span>
                      <h2 className="text-base font-bold text-slate-900">
                        My Achievements
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveNav("modules")}
                      className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      Earn More XP →
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {ACHIEVEMENT_BADGES.map((badge) => {
                      const unlocked = currentXp >= badge.xpTarget;
                      return (
                        <div
                          key={badge.id}
                          className={`flex flex-col items-center justify-center rounded-2xl border p-4 text-center transition ${
                            unlocked
                              ? "border-amber-200 bg-amber-50/60"
                              : "border-slate-200 bg-slate-50/70"
                          }`}
                        >
                          <div
                            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                              unlocked
                                ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs"
                                : "bg-slate-200/80 text-slate-400"
                            }`}
                          >
                            {unlocked ? (
                              <svg
                                className="h-6 w-6"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                              >
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" />
                              </svg>
                            ) : (
                              <svg
                                className="h-5 w-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <rect
                                  x="5"
                                  y="11"
                                  width="14"
                                  height="10"
                                  rx="2"
                                />
                                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                              </svg>
                            )}
                          </div>
                          <p
                            className={`mt-2.5 text-xs font-bold ${
                              unlocked ? "text-slate-900" : "text-slate-500"
                            }`}
                          >
                            {badge.title}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                            {badge.xpTarget} XP
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                  <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED]">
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
                    <h2 className="text-base font-bold text-slate-900">
                      Account Progress
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
                    <div className="flex flex-col items-center sm:col-span-3">
                      <svg viewBox="0 0 100 100" className="h-24 w-24">
                        <circle
                          cx="50"
                          cy="50"
                          r={profileRingRadius}
                          fill="none"
                          stroke="#EEF2FF"
                          strokeWidth="9"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r={profileRingRadius}
                          fill="none"
                          stroke="#7C3AED"
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray={profileRingCirc}
                          strokeDashoffset={profileRingOffset}
                          transform="rotate(-90 50 50)"
                        />
                        <text
                          x="50"
                          y="54"
                          textAnchor="middle"
                          className="fill-slate-900 text-lg font-extrabold"
                        >
                          {completionPct}%
                        </text>
                      </svg>
                      <p className="mt-1 text-center text-[11px] font-semibold text-slate-500">
                        Overall Progress
                      </p>
                    </div>

                    <div className="space-y-2.5 sm:col-span-5">
                      {progressMilestones.map((m) => (
                        <div
                          key={m.label}
                          className="flex items-center gap-2 text-xs"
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
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                          </span>
                          <span
                            className={
                              m.done
                                ? "font-semibold text-slate-900"
                                : "text-slate-600"
                            }
                          >
                            {m.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col items-center rounded-2xl border border-indigo-100 bg-gradient-to-b from-[#EEF2FF] to-[#F5F3FF] p-4 text-center sm:col-span-4">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-500">
                        <svg
                          className="h-6 w-6"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M18 4h2a1 1 0 0 1 1 1v3a5 5 0 0 1-4 4.9A6 6 0 0 1 13 15.9V19h4v2H7v-2h4v-3.1A6 6 0 0 1 7 12.9 5 5 0 0 1 3 8V5a1 1 0 0 1 1-1h2V2h12v2z" />
                        </svg>
                      </span>
                      <p className="mt-2 text-xs font-extrabold text-indigo-900">
                        Keep Learning!
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                        Unlock more rewards and achievements.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                  <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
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
                      <h2 className="text-base font-bold text-slate-900">
                        Recent Activity
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveNav("settings")}
                      className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      View All →
                    </button>
                  </div>

                  {mySessions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      Your recent logins and study milestones will appear here.
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {mySessions.slice(0, 4).map((s) => (
                        <div
                          key={s.id}
                          className="flex items-start gap-3 text-xs"
                        >
                          <span
                            className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                              s.status === "active"
                                ? "bg-[#2563EB]"
                                : s.status === "terminated"
                                  ? "bg-rose-500"
                                  : "bg-slate-400"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-slate-900">
                              {s.status === "active"
                                ? `Logged in from ${s.device_type} • ${s.browser}`
                                : s.status === "terminated"
                                  ? `Session ended on ${s.device_type}`
                                  : `Signed out from ${s.device_type} • ${s.browser}`}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {s.os} • {new Date(s.created_at).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: TIMETABLE */}
          {activeNav === "timetable" && (
            <TimetableModule
              role="student"
              initialEntries={initialTimetable}
              studentClassInfo={studentClassInfo}
              onNotify={notify}
            />
          )}

          {/* TAB 4: EXAM MASTER */}
          {activeNav === "exam_master" && <ExamMasterModule role="student" />}

          {/* TAB 5: SETTINGS */}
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

          {/* TAB 6+: LEARNING SECTIONS (MODULES / VIDEO / PDF / CASES / NOTES) */}
          {activeNav !== "dashboard" &&
            activeNav !== "profile" &&
            activeNav !== "settings" &&
            activeNav !== "timetable" &&
            activeNav !== "exam_master" && (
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
                          disabled={
                            savingCompletionId === activeLesson.id ||
                            (Boolean(studentId) &&
                              completedIds.includes(activeLesson.id))
                          }
                          onClick={() => toggleCompleted(activeLesson.id)}
                          className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition ${
                            completedIds.includes(activeLesson.id)
                              ? "cursor-default bg-emerald-600 text-white"
                              : "cursor-pointer bg-[#111827] text-white hover:bg-slate-800 disabled:opacity-60"
                          }`}
                        >
                          {savingCompletionId === activeLesson.id
                            ? "Saving..."
                            : completedIds.includes(activeLesson.id)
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

        <SonalChatWidget
          role="student"
          userName={studentName}
          onNavigate={(target) => {
            const next = target as StudentNav;
            setActiveNav(next);
            if (next === "dashboard") {
              fetchFreshNotices();
            }
          }}
        />
      </div>
    </div>
  );
}
