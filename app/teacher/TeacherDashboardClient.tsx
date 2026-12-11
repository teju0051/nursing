"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import NursingLoader from "@/components/NursingLoader";
import AppSidebar, { type SidebarNavItem } from "@/components/AppSidebar";
import TimetableModule from "@/components/TimetableModule";
import StudentProfileModal from "@/components/StudentProfileModal";
import SessionGuard from "@/components/SessionGuard";
import GlobalSearchBar from "@/components/GlobalSearchBar";
import StaffProfileModal from "@/components/StaffProfileModal";
import AccountSettingsPanel from "@/components/AccountSettingsPanel";
import { recordLogoutSessionAction } from "@/app/actions/security";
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

type TeacherSection =
  | "dashboard"
  | "timetable"
  | "all_students"
  | "subjects"
  | "materials"
  | "request_student"
  | "settings";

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
  urlPlaceholder: string;
}[] = [
  {
    value: "video",
    label: "Video Lecture",
    urlPlaceholder: "https://youtu.be/...",
  },
  {
    value: "pdf",
    label: "PDF / Slides",
    urlPlaceholder: "https://drive.google.com/file/d/...",
  },
  {
    value: "case_study",
    label: "Clinical Case",
    urlPlaceholder: "Optional link...",
  },
  {
    value: "notes",
    label: "Written Notes",
    urlPlaceholder: "Optional link...",
  },
];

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
  permissions,
  mySessions = [],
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
  permissions?: EffectivePermissionMap;
  mySessions?: UserSessionRecord[];
  initialCourses: Course[];
  initialLessons: Lesson[];
  initialStudents?: StudentRecord[];
  initialRequests?: AdmissionRequest[];
  initialTimetable?: TimetableEntry[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const effectivePerms = permissions ?? fullPermissionMap();

  const [section, setSection] = useState<TeacherSection>("dashboard");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileStudentId, setProfileStudentId] = useState<string | null>(null);
  const [selfProfileOpen, setSelfProfileOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(teacherAvatarUrl);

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

  // Subject & Material Forms
  const [subjectTitle, setSubjectTitle] = useState("");
  const [subjectDept, setSubjectDept] = useState(NURSING_DEPARTMENTS[0]);
  const [subjectYear, setSubjectYear] = useState(SUBJECT_YEARS[0]);
  const [savingSubject, setSavingSubject] = useState(false);

  const [materialType, setMaterialType] =
    useState<Lesson["content_type"]>("video");
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");
  const [materialNotes, setMaterialNotes] = useState("");
  const [savingMaterial, setSavingMaterial] = useState(false);

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function notify(type: "success" | "error", text: string) {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
  }

  async function handleLogout() {
    await recordLogoutSessionAction();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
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
      notify("error", "Could not create subject.");
      return;
    }
    setCourses((prev) => [data, ...prev]);
    setSelectedCourseId(data.id);
    setSubjectTitle("");
    setSection("materials");
    notify("success", `"${data.title}" created!`);
  }

  async function handleAddMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId || !materialTitle.trim()) return;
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
      notify("error", "Could not save study material.");
      return;
    }
    setLessons((prev) => [...prev, data]);
    setMaterialTitle("");
    setMaterialUrl("");
    setMaterialNotes("");
    notify("success", `"${data.title}" added!`);
  }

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
    MATERIAL_TYPES.find((m) => m.value === materialType) || MATERIAL_TYPES[0];
  const initials = (teacherName || "FM").slice(0, 2).toUpperCase();

  const sidebarItems: SidebarNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <TeacherNavIcon id="dashboard" />,
    },
    {
      id: "timetable",
      label: "Timetable",
      icon: <TeacherNavIcon id="timetable" />,
      count: initialTimetable.length,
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
        onSelect={(id) => setSection(id as TeacherSection)}
        collapsed={leftCollapsed}
        onToggleCollapse={() => setLeftCollapsed((p) => !p)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        footerLinks={footerLinks}
        onLogout={handleLogout}
      />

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
              placeholder="Search students, subjects, timetable, exams..."
              onSelectResult={(item) => {
                if (item.openModal === "student" && item.recordId) {
                  setProfileStudentId(item.recordId);
                } else {
                  setSection(item.targetSection as TeacherSection);
                }
              }}
            />
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSection("timetable")}
              className="hidden cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 md:inline-flex"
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
              onClick={() => setSelfProfileOpen(true)}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-transparent py-1 pr-2 pl-2 text-left transition hover:border-slate-200 hover:bg-slate-50 sm:border-l sm:border-slate-200 sm:pl-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0F172A] text-xs font-bold text-white">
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
                  and share study materials.
                </p>
              </div>

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div
                  onClick={() => setSection("timetable")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#111827] p-5 text-white"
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
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#7C3AED] p-5 text-white"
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
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#2563EB] p-5 text-white"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#14B8A6]" />
                  <p className="relative text-xs text-blue-100">Subjects</p>
                  <p className="relative mt-2 text-3xl font-bold">
                    {courses.length}
                  </p>
                </div>
                <div
                  onClick={() => setSection("materials")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#0EA5E9] p-5 text-white"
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

          {/* TAB 2: INTERACTIVE TIMETABLE (TEACHER CONFIRM / DECLINE ONLY) */}
          {section === "timetable" && (
            <TimetableModule
              role="teacher"
              initialEntries={initialTimetable}
              onNotify={notify}
            />
          )}

          {/* TAB 3: ALL STUDENTS (CLICKABLE PROFILES) */}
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

          {/* TAB 4: REQUEST NEW STUDENT */}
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

          {/* TAB 5: SUBJECTS */}
          {section === "subjects" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                Subjects ({courses.length})
              </h2>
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
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <select
                    value={subjectDept}
                    onChange={(e) => setSubjectDept(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
                    className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2 text-sm font-bold text-white"
                  >
                    {savingSubject ? "Saving..." : "+ Add Subject"}
                  </button>
                </form>
              )}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {courses.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => {
                      setSelectedCourseId(c.id);
                      setSection("materials");
                    }}
                    className="cursor-pointer rounded-xl border border-slate-200 p-4 hover:border-[#7C3AED]"
                  >
                    <p className="font-bold text-slate-900">{c.title}</p>
                    <p className="text-xs text-slate-500">
                      {c.category} • {c.academic_year}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: STUDY MATERIALS */}
          {section === "materials" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Upload Study Materials
                </h2>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      Subject: {c.title}
                    </option>
                  ))}
                </select>
              </div>
              {effectivePerms.materials.can_create && (
                <>
                  <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {MATERIAL_TYPES.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setMaterialType(m.value)}
                        className={`cursor-pointer rounded-xl border py-2.5 text-xs font-bold ${
                          materialType === m.value
                            ? "border-[#7C3AED] bg-[#F4F0FF] text-[#5B21B6]"
                            : "border-slate-200 text-slate-700"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleAddMaterial} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <input
                        type="text"
                        required
                        disabled={!selectedCourseId}
                        placeholder="Title..."
                        value={materialTitle}
                        onChange={(e) => setMaterialTitle(e.target.value)}
                        className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                      />
                      <input
                        type="url"
                        disabled={!selectedCourseId}
                        placeholder={selectedTypeConfig.urlPlaceholder}
                        value={materialUrl}
                        onChange={(e) => setMaterialUrl(e.target.value)}
                        className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <textarea
                      rows={3}
                      disabled={!selectedCourseId}
                      placeholder="Notes or case details..."
                      value={materialNotes}
                      onChange={(e) => setMaterialNotes(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={savingMaterial || !selectedCourseId}
                      className="min-h-[44px] cursor-pointer rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white"
                    >
                      {savingMaterial
                        ? "Saving..."
                        : `+ Add to ${activeSubject?.title || "Subject"}`}
                    </button>
                  </form>
                </>
              )}
              {activeSubject && (
                <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                  {activeMaterials.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
                    >
                      <strong>{idx + 1}.</strong> {item.title}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: SETTINGS */}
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
      </div>

      {/* INTERACTIVE STUDENT PROFILE & EXAM RECORDING MODAL */}
      <StudentProfileModal
        studentId={profileStudentId}
        viewerRole="teacher"
        onClose={() => setProfileStudentId(null)}
        onXpUpdated={() => router.refresh()}
      />

      {/* TEACHER SELF PROFILE MODAL (ZERO GAMIFICATION) */}
      <StaffProfileModal
        staffType={selfProfileOpen ? "teacher" : null}
        recordOrAuthId={selfProfileOpen ? teacherRecordId || authUserId : null}
        onClose={() => setSelfProfileOpen(false)}
      />
    </div>
  );
}
