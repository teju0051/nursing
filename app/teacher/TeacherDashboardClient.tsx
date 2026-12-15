"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import NursingLoader from "@/components/NursingLoader";
import AppSidebar, { type SidebarNavItem } from "@/components/AppSidebar";
import TimetableModule from "@/components/TimetableModule";
import ExamMasterModule from "@/components/ExamMasterModule";
import StudentProfileModal from "@/components/StudentProfileModal";
import SessionGuard from "@/components/SessionGuard";
import GlobalSearchBar from "@/components/GlobalSearchBar";
import AccountSettingsPanel from "@/components/AccountSettingsPanel";
import ImageUploadField from "@/components/ImageUploadField";
import NoticeBoardModule from "@/components/NoticeBoardModule";
import NoticeMarquee from "@/components/NoticeMarquee";
import SonalChatWidget from "@/components/SonalChatWidget";
import type { NoticeRecord } from "@/app/actions/commercial";
import { updateProfileAvatarAction } from "@/app/actions/security";
import { submitNameCorrectionTicketAction } from "@/app/actions/profile";
import { performInstantLogout } from "@/lib/logout";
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

type Course = {
  id: string;
  title: string;
  category: string;
  academic_year: string;
  description: string;
  is_published: boolean;
  created_at: string;
};

type Lesson = {
  id: string;
  course_id: string;
  title: string;
  content_type: "video" | "pdf" | "case_study" | "notes";
  resource_url: string;
  content_body: string;
  sort_order: number;
  created_at: string;
};

type StudentRecord = {
  id: string;
  full_name: string;
  display_name?: string | null;
  phone: string;
  personal_email: string;
  assigned_email: string;
  academic_year: string;
  course_program: string;
  batch?: string;
  academic_status?: "active" | "passed" | "repeated";
  total_xp?: number;
};

type AdmissionRequest = {
  id: string;
  full_name: string;
  phone: string;
  personal_email: string;
  course_program: string;
  academic_year: string;
  batch: string;
  notes: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

type CorrectionRequest = {
  id: string;
  current_name: string;
  requested_name: string;
  issue_details: string;
  status: "pending" | "completed";
  created_at: string;
};

type AssignedClassItem = {
  department: string;
  years: string[];
  subjects: string;
};

type TeacherSection =
  | "dashboard"
  | "profile"
  | "notices"
  | "timetable"
  | "exam_master"
  | "all_students"
  | "subjects"
  | "materials"
  | "request_student"
  | "settings";

type ProfileSubTab = "overview" | "workload" | "activity" | "settings";

const NURSING_PROGRAMS = [
  "B.Sc. Nursing",
  "GNM Nursing",
  "ANM Nursing",
  "Post Basic B.Sc. Nursing",
  "M.Sc. Nursing",
];

const NURSING_DEPARTMENTS = [
  "B.Sc. Nursing",
  "GNM Nursing",
  "ANM Nursing",
  "Post Basic B.Sc. Nursing",
  "M.Sc. Nursing",
  "Nursing Fundamentals",
  "Medical-Surgical Nursing",
  "Clinical Case Study",
  "Obstetrics & Gynecology",
  "Pediatric Nursing",
  "Community Health Nursing",
  "Anatomy & Physiology",
  "Pharmacology",
];

const ACADEMIC_YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
const SUBJECT_YEARS = [...ACADEMIC_YEARS, "All Years"];
const BATCH_PRESETS = [
  "2024-2028",
  "2025-2029",
  "2026-2030",
  "2027-2031",
  "2025-2028",
  "2026-2029",
];

const MATERIAL_TYPES: {
  value: Lesson["content_type"];
  label: string;
  subtitle: string;
  titlePlaceholder: string;
  urlLabel: string;
  urlPlaceholder: string;
  notesPlaceholder: string;
  iconBg: string;
  iconText: string;
  activeBorder: string;
  activeBg: string;
  badgeCls: string;
}[] = [
  {
    value: "video",
    label: "Video Lecture",
    subtitle: "YouTube, Drive or MP4 class recording",
    titlePlaceholder: "e.g., Vital Signs & Patient Assessment Demo",
    urlLabel: "Video Link (YouTube / Google Drive / MP4)",
    urlPlaceholder: "https://youtu.be/... or https://drive.google.com/...",
    notesPlaceholder:
      "Key timestamps, instructions, or summary for students...",
    iconBg: "bg-purple-100",
    iconText: "text-[#7C3AED]",
    activeBorder: "border-[#7C3AED]",
    activeBg: "bg-[#F4F0FF]",
    badgeCls: "bg-purple-100 text-[#6D28D9]",
  },
  {
    value: "pdf",
    label: "PDF / Slides",
    subtitle: "Lecture PPTs, handouts & reference charts",
    titlePlaceholder: "e.g., Unit 2 Pharmacology Drug Chart (PDF)",
    urlLabel: "PDF / Google Drive Share Link",
    urlPlaceholder: "https://drive.google.com/file/d/.../view",
    notesPlaceholder: "Important chapters or reading instructions...",
    iconBg: "bg-orange-100",
    iconText: "text-orange-600",
    activeBorder: "border-orange-500",
    activeBg: "bg-orange-50",
    badgeCls: "bg-orange-100 text-orange-700",
  },
  {
    value: "case_study",
    label: "Clinical Case",
    subtitle: "Ward scenarios, care plans & nursing diagnosis",
    titlePlaceholder: "e.g., Post-Op ICU Fluid Balance Case Study",
    urlLabel: "Reference Chart / Attachment Link (Optional)",
    urlPlaceholder: "Optional Google Drive link or reference image URL...",
    notesPlaceholder:
      "Write patient history, vitals, clinical observations, and questions for students...",
    iconBg: "bg-blue-100",
    iconText: "text-[#2563EB]",
    activeBorder: "border-[#2563EB]",
    activeBg: "bg-blue-50",
    badgeCls: "bg-blue-100 text-[#1D4ED8]",
  },
  {
    value: "notes",
    label: "Written Notes",
    subtitle: "Exam key points, definitions & ward checklists",
    titlePlaceholder: "e.g., Infection Control & Hand Hygiene Checklist",
    urlLabel: "Extra Reference Link (Optional)",
    urlPlaceholder: "Optional link...",
    notesPlaceholder:
      "Type or paste complete study notes, bullet points, or exam revision material...",
    iconBg: "bg-emerald-100",
    iconText: "text-emerald-700",
    activeBorder: "border-emerald-600",
    activeBg: "bg-emerald-50",
    badgeCls: "bg-emerald-100 text-emerald-800",
  },
];

function MaterialTypeIcon({
  type,
  className = "h-6 w-6",
}: {
  type: Lesson["content_type"];
  className?: string;
}) {
  switch (type) {
    case "video":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="4" width="20" height="16" rx="3" />
          <polygon
            points="10 8.5 16 12 10 15.5 10 8.5"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
    case "pdf":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      );
    case "case_study":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z" />
          <path d="M12 8v8" />
          <path d="M8 12h8" />
        </svg>
      );
    case "notes":
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      );
  }
}

function normalizeCompare(value?: string | null): string {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ");
}

function TeacherNavIcon({ id }: { id: TeacherSection }) {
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
    case "notices":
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
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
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
    case "all_students":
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
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "subjects":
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
    case "materials":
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
          <line x1="12" y1="18" x2="12" y2="12" />
          <line x1="9" y1="15" x2="15" y2="15" />
        </svg>
      );
    case "request_student":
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
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <line x1="20" y1="8" x2="20" y2="14" />
          <line x1="23" y1="11" x2="17" y2="11" />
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
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
  }
}

export default function TeacherDashboardClient({
  isAdminPreview,
  authUserId,
  teacherRecordId = null,
  teacherCode = "FAC-001",
  teacherAvatarUrl = "",
  teacherPhone = "",
  teacherEmail,
  teacherName = "MGM Faculty",
  teacherMeta = "Faculty Portal",
  teacherJoinedAt = "",
  teacherAssignedClasses = [],
  permissions,
  mySessions = [],
  initialNotices = [],
  initialCorrections = [],
  initialCourses,
  initialLessons,
  initialStudents = [],
  initialRequests = [],
  initialTimetable = [],
}: {
  isAdminPreview: boolean;
  authUserId: string;
  teacherRecordId?: string | null;
  teacherCode?: string;
  teacherAvatarUrl?: string;
  teacherPhone?: string;
  teacherEmail: string;
  teacherName?: string;
  teacherMeta?: string;
  teacherJoinedAt?: string;
  teacherAssignedClasses?: AssignedClassItem[];
  permissions?: EffectivePermissionMap;
  mySessions?: UserSessionRecord[];
  initialNotices?: NoticeRecord[];
  initialCorrections?: CorrectionRequest[];
  initialCourses: Course[];
  initialLessons: Lesson[];
  initialStudents?: StudentRecord[];
  initialRequests?: AdmissionRequest[];
  initialTimetable?: TimetableEntry[];
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const effectivePerms = permissions ?? fullPermissionMap();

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

  const [section, setSection] = useState<TeacherSection>("dashboard");
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>("overview");
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);

  // Faculty Name Correction Ticket State (Only Admin can apply name changes)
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

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileStudentId, setProfileStudentId] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState(teacherAvatarUrl);

  // Live notices state (SSR + direct client fetch + Realtime + tab focus)
  const [liveNotices, setLiveNotices] =
    useState<NoticeRecord[]>(initialNotices);

  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [lessons, setLessons] = useState<Lesson[]>(initialLessons);
  const [students] = useState<StudentRecord[]>(initialStudents);
  const [requests, setRequests] = useState<AdmissionRequest[]>(initialRequests);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourses[0]?.id ?? "",
  );

  // Student Filters
  const [filterClass, setFilterClass] = useState("All");
  const [filterYear, setFilterYear] = useState("All");
  const [filterBatch, setFilterBatch] = useState("All");
  const [studentQuery, setStudentQuery] = useState("");

  // Request New Student
  const [reqName, setReqName] = useState("");
  const [reqPhone, setReqPhone] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqClass, setReqClass] = useState(NURSING_PROGRAMS[0]);
  const [reqYear, setReqYear] = useState("1st Year");
  const [reqBatch, setReqBatch] = useState("2026-2030");
  const [reqNotes, setReqNotes] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  // Create Subject Form
  const [subjectTitle, setSubjectTitle] = useState("");
  const [subjectDept, setSubjectDept] = useState(NURSING_DEPARTMENTS[0]);
  const [subjectYear, setSubjectYear] = useState(SUBJECT_YEARS[0]);
  const [savingSubject, setSavingSubject] = useState(false);

  // Edit Subject Modal State
  const [editingSubject, setEditingSubject] = useState<Course | null>(null);
  const [editSubjectTitle, setEditSubjectTitle] = useState("");
  const [editSubjectDept, setEditSubjectDept] = useState(
    NURSING_DEPARTMENTS[0],
  );
  const [editSubjectYear, setEditSubjectYear] = useState(SUBJECT_YEARS[0]);
  const [editSubjectPublished, setEditSubjectPublished] = useState(true);
  const [updatingSubject, setUpdatingSubject] = useState(false);

  // Upload Study Material (Step 1: Choose Big Icon Card -> Step 2: Reveal Form)
  const [materialType, setMaterialType] = useState<
    Lesson["content_type"] | null
  >(null);
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");
  const [materialNotes, setMaterialNotes] = useState("");
  const [savingMaterial, setSavingMaterial] = useState(false);

  // Edit Material Modal State
  const [editingMaterial, setEditingMaterial] = useState<Lesson | null>(null);
  const [editMaterialType, setEditMaterialType] =
    useState<Lesson["content_type"]>("video");
  const [editMaterialTitle, setEditMaterialTitle] = useState("");
  const [editMaterialUrl, setEditMaterialUrl] = useState("");
  const [editMaterialNotes, setEditMaterialNotes] = useState("");
  const [updatingMaterial, setUpdatingMaterial] = useState(false);

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function notify(type: "success" | "error", text: string) {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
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
      .channel("teacher-notices-live")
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

  async function handleLogout() {
    await performInstantLogout();
  }

  async function handleInlinePhotoUpload(url: string) {
    setAvatarUrl(url);
    setShowPhotoUpload(false);
    if (!teacherRecordId) return;
    const res = await updateProfileAvatarAction(
      "teacher",
      teacherRecordId,
      url,
    );
    if (res.error) {
      notify("error", res.error);
    } else {
      notify("success", "Profile photograph updated.");
    }
  }

  async function handleSubmitNameTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!requestedName.trim()) return;
    setSubmittingTicket(true);
    setTicketNotice(null);

    const res = await submitNameCorrectionTicketAction({
      currentName: teacherName,
      requestedName,
      issueDetails,
    });

    setSubmittingTicket(false);

    if (res.error || !res.ticket) {
      const msg = res.error || "Could not submit name change ticket.";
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

  async function handleSubmitStudentRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqName.trim()) return;
    setSubmittingReq(true);

    const { data, error } = await supabase
      .from("student_admission_requests")
      .insert({
        requested_by_user_id: authUserId,
        teacher_name: teacherName,
        teacher_email: teacherEmail,
        full_name: reqName.trim(),
        phone: reqPhone.trim(),
        personal_email: reqEmail.trim().toLowerCase(),
        course_program: reqClass,
        academic_year: reqYear,
        batch: reqBatch,
        notes: reqNotes.trim(),
        status: "pending",
      })
      .select()
      .single();

    setSubmittingReq(false);
    if (error || !data) {
      notify("error", error?.message || "Could not send request.");
      return;
    }

    setRequests((prev) => [data as AdmissionRequest, ...prev]);
    setReqName("");
    setReqPhone("");
    setReqEmail("");
    setReqNotes("");
    notify("success", "Request sent to Admin for verification!");
  }

  // SUBJECT CRUD (Create, Edit, Toggle Visibility, Delete)
  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectTitle.trim()) return;
    setSavingSubject(true);

    const { data, error } = await supabase
      .from("courses")
      .insert({
        title: subjectTitle.trim(),
        category: subjectDept,
        academic_year: subjectYear,
        description: "",
        is_published: true,
      })
      .select()
      .single();

    setSavingSubject(false);
    if (error || !data) {
      notify("error", error?.message || "Could not create subject.");
      return;
    }
    setCourses((prev) => [data, ...prev]);
    setSelectedCourseId(data.id);
    setSubjectTitle("");
    setSection("materials");
    notify("success", `"${data.title}" created! Pick a material type below.`);
  }

  function openEditSubjectModal(course: Course) {
    setEditingSubject(course);
    setEditSubjectTitle(course.title);
    setEditSubjectDept(course.category);
    setEditSubjectYear(course.academic_year);
    setEditSubjectPublished(course.is_published);
  }

  async function handleUpdateSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSubject || !editSubjectTitle.trim()) return;
    setUpdatingSubject(true);

    const { data, error } = await supabase
      .from("courses")
      .update({
        title: editSubjectTitle.trim(),
        category: editSubjectDept,
        academic_year: editSubjectYear,
        is_published: editSubjectPublished,
      })
      .eq("id", editingSubject.id)
      .select()
      .single();

    setUpdatingSubject(false);
    if (error || !data) {
      notify(
        "error",
        error?.message ||
          "Could not update subject. Ensure teacher update policy is enabled.",
      );
      return;
    }

    setCourses((prev) =>
      prev.map((c) => (c.id === editingSubject.id ? (data as Course) : c)),
    );
    setEditingSubject(null);
    notify("success", `Updated subject "${data.title}".`);
  }

  async function handleToggleSubjectVisibility(course: Course) {
    const nextVisible = !course.is_published;
    const { error } = await supabase
      .from("courses")
      .update({ is_published: nextVisible })
      .eq("id", course.id);

    if (error) {
      notify("error", error.message || "Could not update subject visibility.");
      return;
    }
    setCourses((prev) =>
      prev.map((c) =>
        c.id === course.id ? { ...c, is_published: nextVisible } : c,
      ),
    );
    notify(
      "success",
      nextVisible
        ? `"${course.title}" is now visible to students.`
        : `"${course.title}" hidden from students.`,
    );
  }

  async function handleDeleteSubject(course: Course) {
    if (
      !window.confirm(
        `Delete subject "${course.title}" and all its uploaded study materials?`,
      )
    ) {
      return;
    }

    const { error } = await supabase
      .from("courses")
      .delete()
      .eq("id", course.id);

    if (error) {
      notify(
        "error",
        error.message ||
          "Could not delete subject. Ensure teacher delete policy is enabled.",
      );
      return;
    }

    const remaining = courses.filter((c) => c.id !== course.id);
    setCourses(remaining);
    setLessons((prev) => prev.filter((l) => l.course_id !== course.id));
    if (selectedCourseId === course.id) {
      setSelectedCourseId(remaining[0]?.id ?? "");
    }
    notify("success", `"${course.title}" deleted.`);
  }

  // STUDY MATERIAL CRUD (Create, Edit, Delete)
  async function handleAddMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId || !materialType || !materialTitle.trim()) return;
    setSavingMaterial(true);

    const existingCount = lessons.filter(
      (l) => l.course_id === selectedCourseId,
    ).length;

    const { data, error } = await supabase
      .from("lessons")
      .insert({
        course_id: selectedCourseId,
        title: materialTitle.trim(),
        content_type: materialType,
        resource_url: materialUrl.trim(),
        content_body: materialNotes.trim(),
        sort_order: existingCount + 1,
      })
      .select()
      .single();

    setSavingMaterial(false);
    if (error || !data) {
      notify("error", error?.message || "Could not save study material.");
      return;
    }
    setLessons((prev) => [...prev, data]);
    setMaterialTitle("");
    setMaterialUrl("");
    setMaterialNotes("");
    notify("success", `"${data.title}" added to ${activeSubject?.title}!`);
  }

  function openEditMaterialModal(item: Lesson) {
    setEditingMaterial(item);
    setEditMaterialType(item.content_type);
    setEditMaterialTitle(item.title);
    setEditMaterialUrl(item.resource_url || "");
    setEditMaterialNotes(item.content_body || "");
  }

  async function handleUpdateMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMaterial || !editMaterialTitle.trim()) return;
    setUpdatingMaterial(true);

    const { data, error } = await supabase
      .from("lessons")
      .update({
        content_type: editMaterialType,
        title: editMaterialTitle.trim(),
        resource_url: editMaterialUrl.trim(),
        content_body: editMaterialNotes.trim(),
      })
      .eq("id", editingMaterial.id)
      .select()
      .single();

    setUpdatingMaterial(false);
    if (error || !data) {
      notify(
        "error",
        error?.message ||
          "Could not update study material. Ensure teacher update policy is enabled.",
      );
      return;
    }

    setLessons((prev) =>
      prev.map((l) => (l.id === editingMaterial.id ? (data as Lesson) : l)),
    );
    setEditingMaterial(null);
    notify("success", `Updated "${data.title}".`);
  }

  async function handleDeleteMaterial(item: Lesson) {
    if (!window.confirm(`Delete "${item.title}" from this subject?`)) return;

    const { error } = await supabase.from("lessons").delete().eq("id", item.id);

    if (error) {
      notify(
        "error",
        error.message ||
          "Could not delete material. Ensure teacher delete policy is enabled.",
      );
      return;
    }

    setLessons((prev) => prev.filter((l) => l.id !== item.id));
    notify("success", `"${item.title}" deleted.`);
  }

  // Notices meant for Faculty (shown ONLY in the red/white Dashboard marquee)
  const teacherMarqueeNotices = useMemo(() => {
    return liveNotices.filter((n) => {
      const audience = normalizeCompare(n.target_audience);
      return (
        !audience ||
        audience === "all" ||
        audience === "everyone" ||
        audience === "teachers" ||
        audience === "teacher" ||
        audience === "faculty"
      );
    });
  }, [liveNotices]);

  const uniqueClasses = useMemo(() => {
    const s = new Set<string>(NURSING_PROGRAMS);
    students.forEach((st) => s.add(st.course_program));
    return ["All", ...Array.from(s)];
  }, [students]);

  const uniqueBatches = useMemo(() => {
    const s = new Set<string>(BATCH_PRESETS);
    students.forEach((st) => {
      if (st.batch) s.add(st.batch);
    });
    return ["All", ...Array.from(s).sort()];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return students.filter((st) => {
      if (filterClass !== "All" && st.course_program !== filterClass)
        return false;
      if (filterYear !== "All" && st.academic_year !== filterYear) return false;
      if (filterBatch !== "All" && st.batch !== filterBatch) return false;
      if (!q) return true;
      return (
        st.full_name.toLowerCase().includes(q) ||
        st.phone.toLowerCase().includes(q) ||
        st.assigned_email.toLowerCase().includes(q)
      );
    });
  }, [students, filterClass, filterYear, filterBatch, studentQuery]);

  const activeSubject = courses.find((c) => c.id === selectedCourseId) || null;
  const activeMaterials = lessons.filter(
    (l) => l.course_id === selectedCourseId,
  );
  const selectedTypeConfig =
    MATERIAL_TYPES.find((m) => m.value === materialType) || null;
  const editTypeConfig =
    MATERIAL_TYPES.find((m) => m.value === editMaterialType) ||
    MATERIAL_TYPES[0];
  const initials = (teacherName || "FM").slice(0, 2).toUpperCase();

  const latestSession = mySessions[0] ?? null;
  const distinctDeviceCount = useMemo(() => {
    const set = new Set(mySessions.map((s) => s.device_type).filter(Boolean));
    return set.size || (latestSession ? 1 : 0);
  }, [mySessions, latestSession]);

  const formattedJoinedDate = useMemo(() => {
    const raw =
      teacherJoinedAt || mySessions[mySessions.length - 1]?.created_at || "";
    if (!raw) return "Active Term";
    const d = new Date(raw);
    return Number.isNaN(d.getTime())
      ? "Active Term"
      : d.toLocaleDateString("en-GB");
  }, [teacherJoinedAt, mySessions]);

  const workloadList = useMemo(() => {
    if (teacherAssignedClasses.length > 0) return teacherAssignedClasses;
    const grouped = new Map<string, { years: Set<string>; titles: string[] }>();
    courses.slice(0, 8).forEach((c) => {
      const entry = grouped.get(c.category) ?? {
        years: new Set<string>(),
        titles: [],
      };
      entry.years.add(c.academic_year);
      entry.titles.push(c.title);
      grouped.set(c.category, entry);
    });
    return Array.from(grouped.entries()).map(([department, info]) => ({
      department,
      years: Array.from(info.years),
      subjects: info.titles.join(", "),
    }));
  }, [teacherAssignedClasses, courses]);

  const nameCorrectionBlock = (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">
            Request Name Correction (Admin Approval Required)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Faculty display names can only be modified by an Administrator.
            Submit a ticket below and Admin will update your profile.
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

        <form onSubmit={handleSubmitNameTicket} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Current Display Name
              </label>
              <input
                type="text"
                disabled
                value={teacherName}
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
                value={teacherEmail}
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
              placeholder="e.g., Prof. Swati Khedekar"
              value={requestedName}
              onChange={(e) => setRequestedName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Reason / Note to Admin (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="e.g., Please update my title/spelling on the faculty portal."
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
              : "Submit Name Change Ticket"}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
        <h2 className="text-base font-bold text-slate-900">
          My Name Correction Tickets ({myCorrections.length})
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          Track whether Admin has approved and applied your name update.
        </p>

        {myCorrections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            You haven&apos;t submitted any name correction tickets yet.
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

  const sidebarItems: SidebarNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <TeacherNavIcon id="dashboard" />,
    },
    {
      id: "profile",
      label: "My Profile",
      icon: <TeacherNavIcon id="profile" />,
    },
    {
      id: "notices",
      label: "Send Notices",
      icon: <TeacherNavIcon id="notices" />,
      count: liveNotices.length,
    },
    {
      id: "timetable",
      label: "Timetable",
      icon: <TeacherNavIcon id="timetable" />,
      count: initialTimetable.length,
    },
    {
      id: "exam_master",
      label: "Exam Master",
      icon: <TeacherNavIcon id="exam_master" />,
    },
    ...(effectivePerms.students.can_view
      ? [
          {
            id: "all_students",
            label: "All Students",
            icon: <TeacherNavIcon id="all_students" />,
            count: students.length,
          },
        ]
      : []),
    {
      id: "subjects",
      label: "Subjects",
      icon: <TeacherNavIcon id="subjects" />,
      count: courses.length,
    },
    {
      id: "materials",
      label: "Study Material",
      icon: <TeacherNavIcon id="materials" />,
      count: lessons.length,
    },
    {
      id: "request_student",
      label: "Add New Student",
      icon: <TeacherNavIcon id="request_student" />,
    },
    {
      id: "settings",
      label: "Settings",
      icon: <TeacherNavIcon id="settings" />,
    },
  ];

  const footerLinks = [
    ...(isAdminPreview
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
      : []),
    {
      href: "/student",
      label: "Student View",
      newTab: true,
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
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC] text-slate-900">
      <NursingLoader portalLabel="MGM Nursing Faculty Portal" />
      <SessionGuard />

      <AppSidebar
        items={sidebarItems}
        activeId={section}
        onSelect={(id) => {
          setSection(id as TeacherSection);
          if (id === "profile") setProfileSubTab("overview");
          if (id === "dashboard" || id === "notices") {
            fetchFreshNotices();
          }
        }}
        collapsed={leftCollapsed}
        onToggleCollapse={() => setLeftCollapsed((p) => !p)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        footerLinks={footerLinks}
        onLogout={handleLogout}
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
                placeholder="Search students, subjects, lectures..."
                onSelectResult={(item) => {
                  if (item.openModal === "student" && item.recordId) {
                    setProfileStudentId(item.recordId);
                  } else {
                    setSection(item.targetSection as TeacherSection);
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

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                fetchFreshNotices();
                setSection("notices");
              }}
              className="hidden cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold whitespace-nowrap text-slate-800 hover:bg-slate-50 xl:inline-flex"
            >
              + Send Notice
            </button>
            <button
              type="button"
              onClick={() => setSection("timetable")}
              className="hidden cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold whitespace-nowrap text-slate-800 hover:bg-slate-50 xl:inline-flex"
            >
              My Lectures
            </button>
            <button
              type="button"
              onClick={() => setSection("request_student")}
              className="min-h-[38px] cursor-pointer rounded-xl bg-[#7C3AED] px-3 py-2 text-xs font-bold whitespace-nowrap text-white hover:bg-[#6D28D9] sm:px-4"
            >
              + Request Student
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileSubTab("overview");
                setSection("profile");
              }}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border py-1 pr-2 pl-2 text-left transition sm:pl-3 ${
                section === "profile"
                  ? "border-[#7C3AED] bg-[#F4F0FF]/60"
                  : "border-transparent hover:border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2563EB] text-xs font-bold text-white">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={teacherName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-bold text-slate-900">
                  {teacherName}
                </p>
                <p className="max-w-[140px] truncate text-[11px] text-slate-500">
                  {teacherMeta}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* RED/WHITE SCROLLING NOTICE MARQUEE — DASHBOARD ONLY (LIVE SYNCED) */}
        {section === "dashboard" && (
          <NoticeMarquee notices={teacherMarqueeNotices} label="NOTICE" />
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {banner && (
            <div
              className={`mb-5 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold text-white sm:px-5 sm:text-sm ${
                banner.type === "success" ? "bg-emerald-600" : "bg-red-600"
              }`}
            >
              <span>{banner.text}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="shrink-0 cursor-pointer text-xs underline"
              >
                Close
              </button>
            </div>
          )}

          {/* TAB 1: DASHBOARD */}
          {section === "dashboard" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  Welcome Back, {teacherName}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  MGM Nursing Faculty Portal — confirm lectures, track students,
                  publish notices, and manage study materials.
                </p>
              </div>

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div
                  onClick={() => setSection("timetable")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#111827] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#2563EB]" />
                  <p className="relative text-xs text-slate-300">
                    Assigned Lectures
                  </p>
                  <p className="relative mt-2 text-3xl font-bold">
                    {initialTimetable.length}
                  </p>
                  <p className="relative mt-1 text-[11px] text-slate-400">
                    Confirm or decline schedule
                  </p>
                </div>
                <div
                  onClick={() => setSection("all_students")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#7C3AED] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#EC4899]/70" />
                  <p className="relative text-xs text-purple-100">
                    All Students
                  </p>
                  <p className="relative mt-2 text-3xl font-bold">
                    {students.length}
                  </p>
                  <p className="relative mt-1 text-[11px] text-purple-200">
                    Click profiles for XP &amp; exams
                  </p>
                </div>
                <div
                  onClick={() => setSection("subjects")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#2563EB] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#14B8A6]" />
                  <p className="relative text-xs text-blue-100">Subjects</p>
                  <p className="relative mt-2 text-3xl font-bold">
                    {courses.length}
                  </p>
                </div>
                <div
                  onClick={() => setSection("materials")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#0EA5E9] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#FACC15]" />
                  <p className="relative text-xs text-sky-100">
                    Study Materials
                  </p>
                  <p className="relative mt-2 text-3xl font-bold">
                    {lessons.length}
                  </p>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Quick Subject Access
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection("subjects")}
                    className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                  >
                    Manage Subjects →
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {courses.slice(0, 6).map((course) => (
                    <div
                      key={course.id}
                      onClick={() => {
                        setSelectedCourseId(course.id);
                        setSection("materials");
                      }}
                      className="cursor-pointer rounded-xl border border-slate-200 p-4 hover:border-[#7C3AED]"
                    >
                      <p className="font-bold text-slate-900">{course.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {course.category} • {course.academic_year}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: FULL-PAGE FACULTY PROFILE */}
          {section === "profile" && (
            <div className="space-y-6">
              <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#E0E7FF] p-6 shadow-xs sm:p-8">
                <svg
                  className="pointer-events-none absolute top-0 right-0 hidden h-full w-[420px] opacity-30 lg:block"
                  viewBox="0 0 420 200"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M120 200L220 20H420V200H120Z" fill="#C7D2FE" />
                  <rect
                    x="210"
                    y="55"
                    width="175"
                    height="130"
                    rx="8"
                    fill="#FFFFFF"
                  />
                  <rect
                    x="228"
                    y="80"
                    width="32"
                    height="28"
                    rx="4"
                    fill="#A5B4FC"
                  />
                  <rect
                    x="272"
                    y="80"
                    width="32"
                    height="28"
                    rx="4"
                    fill="#A5B4FC"
                  />
                  <rect
                    x="316"
                    y="80"
                    width="32"
                    height="28"
                    rx="4"
                    fill="#A5B4FC"
                  />
                  <rect
                    x="228"
                    y="122"
                    width="32"
                    height="28"
                    rx="4"
                    fill="#C4B5FD"
                  />
                  <rect
                    x="272"
                    y="122"
                    width="32"
                    height="28"
                    rx="4"
                    fill="#C4B5FD"
                  />
                  <rect
                    x="316"
                    y="122"
                    width="32"
                    height="28"
                    rx="4"
                    fill="#C4B5FD"
                  />
                  <rect
                    x="260"
                    y="32"
                    width="90"
                    height="14"
                    rx="7"
                    fill="#7C3AED"
                    fillOpacity="0.35"
                  />
                </svg>

                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                    <div className="relative flex flex-col items-center">
                      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#2563EB] text-2xl font-extrabold text-white shadow-md">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={teacherName}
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
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                          {teacherName}
                        </h1>
                        <span
                          title="Verified Faculty Account"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-white"
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </span>
                      </div>

                      <p className="mt-1 text-sm font-medium text-slate-600">
                        {teacherMeta} • ID:{" "}
                        <span className="font-mono font-bold text-slate-800">
                          {teacherCode}
                        </span>
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white/90 px-3 py-1 text-xs font-bold text-indigo-700">
                          <img
                            src={MGM_LOGO_URL}
                            alt="MGM Nursing"
                            className="h-4 w-4 rounded-sm object-contain"
                          />
                          MGM Nursing
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          Guiding Excellence in Nursing Education
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection("dashboard")}
                    className="self-start cursor-pointer rounded-xl border border-slate-200 bg-white/90 px-4 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-white sm:self-center"
                  >
                    ← Dashboard
                  </button>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <svg
                      className="h-5 w-5"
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
                  </div>
                  <div>
                    <p className="text-xl font-extrabold text-slate-900">
                      {initialTimetable.length}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Scheduled Lectures
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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
                      <rect x="2" y="3" width="20" height="14" rx="2" />
                      <line x1="8" y1="21" x2="16" y2="21" />
                      <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xl font-extrabold text-slate-900">
                      {distinctDeviceCount}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Device Types
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-slate-900">
                      {formattedJoinedDate}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Account Created
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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
                    <p className="text-lg font-extrabold text-emerald-700">
                      Active
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Account Status
                    </p>
                  </div>
                </div>
              </section>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "overview", label: "Profile" },
                    { id: "workload", label: "Academic Workload" },
                    { id: "activity", label: "Activity & Devices" },
                    { id: "settings", label: "Security & Name Ticket" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProfileSubTab(t.id)}
                    className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                      profileSubTab === t.id
                        ? "bg-[#7C3AED] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {profileSubTab === "overview" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                        <div>
                          <h2 className="text-base font-bold text-slate-900">
                            Personal Information
                          </h2>
                          <p className="text-xs text-slate-500">
                            Faculty credentials and official contact details
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setShowNameTicketForm((prev) => !prev)
                            }
                            className="cursor-pointer rounded-xl border border-purple-200 bg-[#F4F0FF] px-3 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-purple-100"
                          >
                            {showNameTicketForm
                              ? "Close Ticket Form"
                              : "Request Name Change"}
                          </button>
                          {teacherRecordId && (
                            <button
                              type="button"
                              onClick={() => setShowPhotoUpload((p) => !p)}
                              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                            >
                              {showPhotoUpload ? "Close Photo" : "Change Photo"}
                            </button>
                          )}
                        </div>
                      </div>

                      {showNameTicketForm && (
                        <form
                          onSubmit={handleSubmitNameTicket}
                          className="mb-5 space-y-3 rounded-xl border border-purple-200 bg-[#F4F0FF]/50 p-4"
                        >
                          <div>
                            <p className="text-xs font-bold text-[#5B21B6]">
                              Request Name Change (Sent to Admin)
                            </p>
                            <p className="text-[11px] text-slate-600">
                              Only Admin can modify faculty names. Submit your
                              requested spelling below.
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

                      {showPhotoUpload && teacherRecordId && (
                        <div className="mb-5">
                          <ImageUploadField
                            label="Upload Profile Photograph"
                            value={avatarUrl}
                            folder="teacher"
                            onUploaded={handleInlinePhotoUpload}
                          />
                        </div>
                      )}

                      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#2563EB] text-2xl font-extrabold text-white shadow-xs">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={teacherName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            initials
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-3">
                          <div>
                            <p className="text-base font-bold text-slate-900">
                              {teacherName}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                              <span className="h-2 w-2 rounded-full bg-emerald-500" />
                              Account Active
                            </p>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                            <div>
                              <p className="font-medium text-slate-400">
                                Faculty ID
                              </p>
                              <p className="mt-0.5 font-mono font-bold text-slate-900">
                                {teacherCode}
                              </p>
                            </div>
                            <div>
                              <p className="font-medium text-slate-400">
                                Email Address
                              </p>
                              <p className="mt-0.5 break-all font-mono font-semibold text-[#6D28D9]">
                                {teacherEmail}
                              </p>
                            </div>
                            <div>
                              <p className="font-medium text-slate-400">
                                Contact Number
                              </p>
                              <p className="mt-0.5 font-semibold text-slate-800">
                                {teacherPhone || "—"}
                              </p>
                            </div>
                            <div>
                              <p className="font-medium text-slate-400">
                                Account Created
                              </p>
                              <p className="mt-0.5 font-semibold text-slate-800">
                                {formattedJoinedDate}
                              </p>
                            </div>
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

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
                        <div>
                          <h2 className="text-base font-bold text-slate-900">
                            Assigned Classes &amp; Subjects
                          </h2>
                          <p className="text-xs text-slate-500">
                            Departments, academic years, and curriculum coverage
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSection("subjects")}
                          className="cursor-pointer rounded-xl bg-[#F4F0FF] px-3 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-purple-100"
                        >
                          Open Subjects
                        </button>
                      </div>

                      {workloadList.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                          No subjects or departments mapped yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {workloadList.slice(0, 6).map((item, idx) => (
                            <div
                              key={`${item.department}-${idx}`}
                              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {item.department}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {item.years.join(", ")}
                                  {item.subjects ? ` • ${item.subjects}` : ""}
                                </p>
                              </div>
                              <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                Active
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                        <h2 className="text-base font-bold text-slate-900">
                          Last Login Information
                        </h2>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Online
                        </span>
                      </div>

                      {!latestSession ? (
                        <p className="text-xs text-slate-500">
                          No tracked login session data available yet.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                          <div>
                            <p className="font-medium text-slate-400">Device</p>
                            <p className="mt-0.5 font-bold text-slate-900">
                              {latestSession.device_type}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {latestSession.browser} • {latestSession.os}
                            </p>
                          </div>
                          <div>
                            <p className="font-medium text-slate-400">
                              IP Address
                            </p>
                            <p className="mt-0.5 font-mono font-bold text-slate-900">
                              {latestSession.ip_address}
                            </p>
                          </div>
                          <div>
                            <p className="font-medium text-slate-400">
                              Login Time
                            </p>
                            <p className="mt-0.5 font-semibold text-slate-700">
                              {new Date(
                                latestSession.created_at,
                              ).toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="font-medium text-slate-400">
                              Session ID
                            </p>
                            <p className="mt-0.5 font-mono font-semibold text-[#6D28D9]">
                              {latestSession.session_id}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                        <h2 className="text-base font-bold text-slate-900">
                          Recent Account Activity
                        </h2>
                        <button
                          type="button"
                          onClick={() => setProfileSubTab("activity")}
                          className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                        >
                          View All →
                        </button>
                      </div>

                      {mySessions.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No recent sign-in activity recorded.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {mySessions.slice(0, 4).map((s) => (
                            <div
                              key={s.id}
                              className="flex items-start gap-3 text-xs"
                            >
                              <span
                                className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                                  s.status === "active"
                                    ? "bg-emerald-500"
                                    : s.status === "terminated"
                                      ? "bg-rose-500"
                                      : "bg-amber-400"
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="font-bold text-slate-900">
                                  {s.status === "active"
                                    ? "Successful Login"
                                    : s.status === "terminated"
                                      ? "Session Terminated"
                                      : "User Signed Out"}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {s.browser} • {s.os} •{" "}
                                  {new Date(s.created_at).toLocaleString()}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {profileSubTab === "workload" && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="mb-4 text-base font-bold text-slate-900">
                    Teaching Assignments &amp; Scheduled Sessions
                  </h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {workloadList.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 p-4"
                      >
                        <p className="text-sm font-bold text-slate-900">
                          {item.department}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#6D28D9]">
                          Years: {item.years.join(", ")}
                        </p>
                        {item.subjects && (
                          <p className="mt-1 text-xs text-slate-600">
                            Subjects: {item.subjects}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profileSubTab === "activity" && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <h2 className="mb-4 text-base font-bold text-slate-900">
                    All Logged-In Devices &amp; Session History (
                    {mySessions.length})
                  </h2>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[640px] text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-3">Session ID</th>
                          <th className="px-4 py-3">Device &amp; Browser</th>
                          <th className="px-4 py-3">IP Address</th>
                          <th className="px-4 py-3">Login Time</th>
                          <th className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {mySessions.map((s) => (
                          <tr key={s.id}>
                            <td className="px-4 py-3 font-mono font-bold text-[#6D28D9]">
                              {s.session_id}
                            </td>
                            <td className="px-4 py-3">
                              {s.device_type} • {s.browser} ({s.os})
                            </td>
                            <td className="px-4 py-3 font-mono">
                              {s.ip_address}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {new Date(s.created_at).toLocaleString()}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  s.status === "active"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : s.status === "terminated"
                                      ? "bg-rose-100 text-rose-700"
                                      : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {s.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {profileSubTab === "settings" && (
                <AccountSettingsPanel
                  role="teacher"
                  recordId={teacherRecordId}
                  fullName={teacherName}
                  email={teacherEmail}
                  phone={teacherPhone}
                  codeOrClass={`${teacherCode} • ${teacherMeta}`}
                  avatarUrl={avatarUrl}
                  permissions={effectivePerms}
                  mySessions={mySessions}
                  onAvatarUpdated={(url) => setAvatarUrl(url)}
                  onNotify={notify}
                  extraSection={nameCorrectionBlock}
                />
              )}
            </div>
          )}

          {/* TAB 3: SEND NOTICES TO STUDENTS */}
          {section === "notices" && (
            <NoticeBoardModule
              role="teacher"
              currentUserId={authUserId}
              currentUserName={teacherName}
              initialNotices={liveNotices}
              onNotify={notify}
            />
          )}

          {/* TAB 4: INTERACTIVE TIMETABLE */}
          {section === "timetable" && (
            <TimetableModule
              role="teacher"
              initialEntries={initialTimetable}
              onNotify={notify}
            />
          )}

          {/* TAB 5: EXAM MASTER */}
          {section === "exam_master" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                    Exam Master
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                    Create, preview, and publish online exams in 5 minutes using
                    Excel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection("dashboard")}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold whitespace-nowrap text-slate-700 hover:bg-slate-100"
                >
                  ← Back to Dashboard
                </button>
              </div>
              <ExamMasterModule role="teacher" />
            </div>
          )}

          {/* TAB 6: ALL STUDENTS */}
          {section === "all_students" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h1 className="text-lg font-bold text-slate-900">
                    All Students ({filteredStudents.length})
                  </h1>
                  <p className="text-xs text-slate-500">
                    Click any student to open their detailed academic profile,
                    XP league, and record exam marks.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={filterClass}
                    onChange={(e) => setFilterClass(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                  >
                    {uniqueClasses.map((c) => (
                      <option key={c} value={c}>
                        Class: {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterYear}
                    onChange={(e) => setFilterYear(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                  >
                    <option value="All">Year: All</option>
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        Year: {y}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterBatch}
                    onChange={(e) => setFilterBatch(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                  >
                    {uniqueBatches.map((b) => (
                      <option key={b} value={b}>
                        Batch: {b}
                      </option>
                    ))}
                  </select>
                  <input
                    type="search"
                    placeholder="Search name/phone..."
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Assigned Email</th>
                      <th className="px-4 py-3">Course &amp; Year</th>
                      <th className="px-4 py-3">XP / League</th>
                      <th className="px-4 py-3 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredStudents.map((st) => {
                      const { current } = getLeagueProgress(st.total_xp ?? 0);
                      return (
                        <tr key={st.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setProfileStudentId(st.id)}
                              className="cursor-pointer text-left font-bold text-slate-900 hover:text-[#6D28D9] hover:underline"
                            >
                              {st.display_name || st.full_name}
                            </button>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#6D28D9]">
                            {st.assigned_email}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {st.course_program} • {st.academic_year} (
                            {st.batch || "2026-2030"})
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${current.accentBg} ${current.accentText}`}
                            >
                              {st.total_xp ?? 0} XP • {current.name}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setProfileStudentId(st.id)}
                              className="cursor-pointer rounded-lg bg-[#F4F0FF] px-3 py-1.5 text-xs font-bold text-[#6D28D9]"
                            >
                              View Profile
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: REQUEST NEW STUDENT */}
          {section === "request_student" && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
                <h1 className="text-lg font-bold text-slate-900">
                  Request Admin to Add New Student
                </h1>
                <form
                  onSubmit={handleSubmitStudentRequest}
                  className="mt-4 space-y-4"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder="Student Full Name *"
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="Phone Number *"
                      value={reqPhone}
                      onChange={(e) => setReqPhone(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <input
                    type="email"
                    required
                    placeholder="Personal Email *"
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <select
                      value={reqClass}
                      onChange={(e) => setReqClass(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                    >
                      {NURSING_PROGRAMS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={reqYear}
                      onChange={(e) => setReqYear(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                    >
                      {ACADEMIC_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    <select
                      value={reqBatch}
                      onChange={(e) => setReqBatch(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                    >
                      {BATCH_PRESETS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={reqNotes}
                    onChange={(e) => setReqNotes(e.target.value)}
                    placeholder="Notes for Admin (Optional)"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={submittingReq}
                    className="min-h-[44px] cursor-pointer rounded-xl bg-[#7C3AED] px-6 py-3 text-sm font-bold text-white"
                  >
                    {submittingReq ? "Sending..." : "Send Request to Admin"}
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
                <h2 className="mb-4 text-base font-bold text-slate-900">
                  My Submitted Requests ({requests.length})
                </h2>
                <div className="space-y-3">
                  {requests.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">
                          {r.full_name}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          {r.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {r.course_program} • {r.academic_year} • Batch {r.batch}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: SUBJECTS (CREATE, EDIT, HIDE/SHOW, DELETE) */}
          {section === "subjects" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Subjects &amp; Modules ({courses.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Add new subjects, edit names/years, hide drafts, or remove
                    accidental subjects anytime.
                  </p>
                </div>
              </div>

              {effectivePerms.courses.can_create && (
                <form
                  onSubmit={handleCreateSubject}
                  className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-4"
                >
                  <input
                    type="text"
                    required
                    placeholder="New subject name..."
                    value={subjectTitle}
                    onChange={(e) => setSubjectTitle(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
                  />
                  <select
                    value={subjectDept}
                    onChange={(e) => setSubjectDept(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    {NURSING_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    value={subjectYear}
                    onChange={(e) => setSubjectYear(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    {SUBJECT_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={savingSubject}
                    className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                  >
                    {savingSubject ? "Saving..." : "+ Add Subject"}
                  </button>
                </form>
              )}

              {courses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  No subjects added yet. Create your first subject above.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {courses.map((c) => {
                    const itemCount = lessons.filter(
                      (l) => l.course_id === c.id,
                    ).length;
                    const isSelected = c.id === selectedCourseId;
                    return (
                      <div
                        key={c.id}
                        className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                          isSelected
                            ? "border-[#7C3AED] bg-[#F4F0FF]/40"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {c.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {c.category} • {c.academic_year}
                            </p>
                            <p className="mt-1 text-[11px] font-semibold text-[#6D28D9]">
                              {itemCount}{" "}
                              {itemCount === 1 ? "material" : "materials"}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              c.is_published
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {c.is_published ? "Live" : "Hidden"}
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCourseId(c.id);
                              setSection("materials");
                            }}
                            className="cursor-pointer rounded-lg bg-[#7C3AED] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                          >
                            + Materials
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditSubjectModal(c)}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSubjectVisibility(c)}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            {c.is_published ? "Hide" : "Show"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubject(c)}
                            className="ml-auto cursor-pointer rounded-lg px-2 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 9: STUDY MATERIALS (4 BIG ICON CARDS + PROGRESSIVE FORM + EDIT/DELETE) */}
          {section === "materials" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                {/* Header + Subject Picker */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Upload Study Materials
                    </h2>
                    <p className="text-xs text-slate-500">
                      Step 1: Select a subject and tap one of the 4 material
                      cards below.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                    >
                      {courses.length === 0 ? (
                        <option value="">Create a subject first</option>
                      ) : (
                        courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            Subject: {c.title}
                          </option>
                        ))
                      )}
                    </select>

                    {courses.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setSection("subjects")}
                        className="cursor-pointer rounded-xl bg-[#7C3AED] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                      >
                        + Create Subject
                      </button>
                    )}
                  </div>
                </div>

                {/* STEP 1: 4 BIG ICON BUTTON CARDS */}
                {effectivePerms.materials.can_create && (
                  <>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                      {MATERIAL_TYPES.map((m) => {
                        const isSelected = materialType === m.value;
                        return (
                          <button
                            key={m.value}
                            type="button"
                            disabled={!selectedCourseId}
                            onClick={() => setMaterialType(m.value)}
                            className={`group relative flex cursor-pointer flex-col items-start gap-3 rounded-2xl border-2 p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              isSelected
                                ? `${m.activeBorder} ${m.activeBg}`
                                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <div
                                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${m.iconBg} ${m.iconText}`}
                              >
                                <MaterialTypeIcon
                                  type={m.value}
                                  className="h-6 w-6"
                                />
                              </div>

                              <span
                                className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold ${
                                  isSelected
                                    ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                                    : "border-slate-300 bg-white text-transparent"
                                }`}
                              >
                                ✓
                              </span>
                            </div>

                            <div>
                              <p className="text-base font-extrabold text-slate-900">
                                {m.label}
                              </p>
                              <p className="mt-0.5 text-xs leading-snug text-slate-500">
                                {m.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* STEP 2: REVEALED FORM AFTER CHOOSING ONE OF THE 4 CARDS */}
                    {!selectedTypeConfig ? (
                      <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
                        <p className="text-sm font-bold text-slate-700">
                          Choose one of the 4 cards above to open the upload
                          form
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Once selected, you can enter the Title, Link, and
                          Notes for{" "}
                          <strong>
                            {activeSubject?.title || "your selected subject"}
                          </strong>
                          .
                        </p>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleAddMaterial}
                        className="mt-5 space-y-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-9 w-9 items-center justify-center rounded-xl ${selectedTypeConfig.iconBg} ${selectedTypeConfig.iconText}`}
                            >
                              <MaterialTypeIcon
                                type={selectedTypeConfig.value}
                                className="h-5 w-5"
                              />
                            </span>
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                Add {selectedTypeConfig.label} to{" "}
                                <span className="text-[#6D28D9]">
                                  {activeSubject?.title || "Subject"}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Step 2: Fill in the details below and click Add.
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setMaterialType(null)}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            Change Type
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-slate-700">
                              Title for Students *
                            </label>
                            <input
                              type="text"
                              required
                              disabled={!selectedCourseId}
                              placeholder={selectedTypeConfig.titlePlaceholder}
                              value={materialTitle}
                              onChange={(e) => setMaterialTitle(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                            />
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-slate-700">
                              {selectedTypeConfig.urlLabel}
                            </label>
                            <input
                              type="url"
                              disabled={!selectedCourseId}
                              placeholder={selectedTypeConfig.urlPlaceholder}
                              value={materialUrl}
                              onChange={(e) => setMaterialUrl(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-slate-700">
                            Notes / Instructions / Case Details
                          </label>
                          <textarea
                            rows={4}
                            disabled={!selectedCourseId}
                            placeholder={selectedTypeConfig.notesPlaceholder}
                            value={materialNotes}
                            onChange={(e) => setMaterialNotes(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="submit"
                            disabled={savingMaterial || !selectedCourseId}
                            className="min-h-[44px] cursor-pointer rounded-xl bg-[#2563EB] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
                          >
                            {savingMaterial
                              ? "Saving..."
                              : `+ Add ${selectedTypeConfig.label} to ${activeSubject?.title || "Subject"}`}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMaterialTitle("");
                              setMaterialUrl("");
                              setMaterialNotes("");
                            }}
                            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            Clear Fields
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </div>

              {/* UPLOADED MATERIALS LIST WITH EDIT & DELETE */}
              {activeSubject && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Uploaded Materials in “{activeSubject.title}” (
                        {activeMaterials.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Edit titles, links, or notes anytime, or delete
                        accidental uploads immediately.
                      </p>
                    </div>
                  </div>

                  {activeMaterials.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                      No study materials uploaded in this subject yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeMaterials.map((item, idx) => {
                        const typeCfg =
                          MATERIAL_TYPES.find(
                            (m) => m.value === item.content_type,
                          ) || MATERIAL_TYPES[0];
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <div
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${typeCfg.iconBg} ${typeCfg.iconText}`}
                              >
                                <MaterialTypeIcon
                                  type={item.content_type}
                                  className="h-5 w-5"
                                />
                              </div>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-slate-400">
                                    #{idx + 1}
                                  </span>
                                  <p className="truncate text-sm font-bold text-slate-900">
                                    {item.title}
                                  </p>
                                  <span
                                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${typeCfg.badgeCls}`}
                                  >
                                    {typeCfg.label}
                                  </span>
                                </div>

                                {item.resource_url && (
                                  <a
                                    href={item.resource_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-0.5 block max-w-md truncate font-mono text-[11px] font-semibold text-[#2563EB] hover:underline"
                                  >
                                    {item.resource_url}
                                  </a>
                                )}

                                {item.content_body && (
                                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                                    {item.content_body}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => openEditMaterialModal(item)}
                                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMaterial(item)}
                                className="cursor-pointer rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 10: SETTINGS */}
          {section === "settings" && (
            <AccountSettingsPanel
              role="teacher"
              recordId={teacherRecordId}
              fullName={teacherName}
              email={teacherEmail}
              phone={teacherPhone}
              codeOrClass={`${teacherCode} • ${teacherMeta}`}
              avatarUrl={avatarUrl}
              permissions={effectivePerms}
              mySessions={mySessions}
              onAvatarUpdated={(url) => setAvatarUrl(url)}
              onNotify={notify}
              extraSection={nameCorrectionBlock}
            />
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
          role="teacher"
          userName={teacherName}
          onNavigate={(target) => {
            const next = target as TeacherSection;
            setSection(next);
            if (next === "profile") setProfileSubTab("overview");
            if (next === "dashboard" || next === "notices") {
              fetchFreshNotices();
            }
          }}
        />
      </div>

      <StudentProfileModal
        studentId={profileStudentId}
        viewerRole="teacher"
        onClose={() => setProfileStudentId(null)}
        onXpUpdated={() => router.refresh()}
      />

      {/* EDIT SUBJECT MODAL */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Subject
                </h2>
                <p className="text-xs text-slate-500">
                  Update subject title, department, year, or student visibility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="cursor-pointer rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateSubject} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  value={editSubjectTitle}
                  onChange={(e) => setEditSubjectTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Department / Course
                  </label>
                  <select
                    value={editSubjectDept}
                    onChange={(e) => setEditSubjectDept(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900"
                  >
                    {NURSING_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Academic Year
                  </label>
                  <select
                    value={editSubjectYear}
                    onChange={(e) => setEditSubjectYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900"
                  >
                    {SUBJECT_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="text-xs font-bold text-slate-700">
                  Visible to Students
                </span>
                <button
                  type="button"
                  onClick={() => setEditSubjectPublished((p) => !p)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold ${
                    editSubjectPublished
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-300 text-slate-700"
                  }`}
                >
                  {editSubjectPublished ? "Live" : "Hidden"}
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingSubject}
                  className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  {updatingSubject ? "Saving..." : "Save Subject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT STUDY MATERIAL MODAL */}
      {editingMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Study Material
                </h2>
                <p className="text-xs text-slate-500">
                  Update material type, title, link, or notes for students.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMaterial(null)}
                className="cursor-pointer rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateMaterial} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Material Type
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MATERIAL_TYPES.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setEditMaterialType(m.value)}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2.5 text-center text-[11px] font-bold transition ${
                        editMaterialType === m.value
                          ? `${m.activeBorder} ${m.activeBg} text-slate-900`
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <span className={m.iconText}>
                        <MaterialTypeIcon type={m.value} className="h-4 w-4" />
                      </span>
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={editMaterialTitle}
                  onChange={(e) => setEditMaterialTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {editTypeConfig.urlLabel}
                </label>
                <input
                  type="url"
                  placeholder={editTypeConfig.urlPlaceholder}
                  value={editMaterialUrl}
                  onChange={(e) => setEditMaterialUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Notes / Instructions / Case Details
                </label>
                <textarea
                  rows={4}
                  placeholder={editTypeConfig.notesPlaceholder}
                  value={editMaterialNotes}
                  onChange={(e) => setEditMaterialNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMaterial(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingMaterial}
                  className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  {updatingMaterial ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
