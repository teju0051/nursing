"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import NursingLoader from "@/components/NursingLoader";
import AppSidebar, { type SidebarNavItem } from "@/components/AppSidebar";
import TimetableModule from "@/components/TimetableModule";
import StudentProfileModal from "@/components/StudentProfileModal";
import SessionGuard from "@/components/SessionGuard";
import GlobalSearchBar from "@/components/GlobalSearchBar";
import StaffProfileModal from "@/components/StaffProfileModal";
import SessionsModule, {
  type UserSessionRecord,
} from "@/components/SessionsModule";
import RbacModule, {
  type AdminDirectoryRow,
  type RolePermissionRow,
} from "@/components/RbacModule";
import AuditLogsModule, {
  type AuditLogRecord,
} from "@/components/AuditLogsModule";
import AccountSettingsPanel from "@/components/AccountSettingsPanel";
import ImageUploadField from "@/components/ImageUploadField";
import NoticeBoardModule from "@/components/NoticeBoardModule";
import BulkStudentImportModule from "@/components/BulkStudentImportModule";
import SonalChatWidget from "@/components/SonalChatWidget";
import type { CollegeSettings, NoticeRecord } from "@/app/actions/commercial";
import { updateProfileAvatarAction } from "@/app/actions/security";
import {
  resolveNameCorrectionAction,
  updateOwnAdminProfileAction,
  updateTeacherNameByAdminAction,
} from "@/app/actions/profile";
import { performInstantLogout } from "@/lib/logout";
import { getLeagueProgress } from "@/lib/gamification";
import {
  fullPermissionMap,
  RBAC_MODULES,
  type AppRole,
  type EffectivePermissionMap,
} from "@/lib/rbac-config";
import type { TimetableEntry } from "@/app/actions/timetable";
import {
  approveAdmissionRequestAction,
  createStudentAccountAction,
  createTeacherAccountAction,
  deleteStudentAccountAction,
  deleteTeacherAccountAction,
  promoteBatchAction,
  rejectAdmissionRequestAction,
  type TeachingAssignment,
  updateStudentAccountAction,
} from "./actions";

const COMPANY_LOGO_URL =
  "https://teju0051.github.io/Assets/zentehc-remove-bg.png";
const COMPANY_SITE_URL = "https://zen-tech.vercel.app/";
const CUSTOM_BATCHES_KEY = "mgm_nursing_custom_batches";

const DEFAULT_COLLEGE_SETTINGS: CollegeSettings = {
  id: "default",
  college_name: "MGM Institute of Nursing Education",
  short_name: "MGM Nursing",
  tagline: "Managing Excellence in Nursing Education",
  logo_url: "https://mgmmcha.org/images/logos/mgmlogo.png",
  primary_color: "#7C3AED",
  email_domain: "mgmccsitcoc.com",
  contact_email: "admin@mgmccsitcoc.com",
  contact_phone: "",
  campus_address: "Kamothe, Navi Mumbai, Maharashtra",
};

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
  auth_user_id: string | null;
  full_name: string;
  display_name?: string | null;
  phone: string;
  personal_email: string;
  assigned_email: string;
  academic_year: string;
  course_program: string;
  division?: string;
  batch?: string;
  academic_status?: "active" | "passed" | "repeated";
  total_xp?: number;
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
};

type TeacherRecord = {
  id: string;
  auth_user_id: string | null;
  full_name: string;
  display_name?: string | null;
  phone: string;
  personal_email: string;
  assigned_email: string;
  department: string;
  designation: string;
  assigned_classes?: TeachingAssignment[];
  avatar_url?: string;
  created_at: string;
};

type CorrectionRequest = {
  id: string;
  student_id: string | null;
  auth_user_id: string | null;
  student_email: string;
  current_name: string;
  requested_name: string;
  issue_details: string;
  status: "pending" | "completed";
  created_at: string;
  resolved_at: string | null;
};

type AdmissionRequest = {
  id: string;
  teacher_name: string;
  teacher_email: string;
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

type AdminSection =
  | "dashboard"
  | "profile"
  | "notices"
  | "timetable"
  | "new_id"
  | "bulk_import"
  | "all_students"
  | "faculty"
  | "corrections"
  | "subjects"
  | "materials"
  | "sessions"
  | "rbac"
  | "audit_logs"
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
  "Anatomy & Physiology",
  "Pharmacology",
];

const ACADEMIC_YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
const SUBJECT_YEARS = [...ACADEMIC_YEARS, "All Years"];

const DEFAULT_BATCHES = [
  "2024-2028",
  "2025-2029",
  "2026-2030",
  "2027-2031",
  "2025-2028",
  "2026-2029",
  "2027-2030",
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
    urlPlaceholder: "Optional reference chart link...",
  },
  {
    value: "notes",
    label: "Written Notes",
    urlPlaceholder: "Optional reference link...",
  },
];

function slugifyEmail(name: string, domain: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, "")
    .replace(/\s+/g, ".");
  const cleanDomain = (domain || "mgmccsitcoc.com").replace(/^@/, "");
  return clean ? `${clean}@${cleanDomain}` : "";
}

function NavIcon({ id }: { id: AdminSection }) {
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
    case "new_id":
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
    case "bulk_import":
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
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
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
    case "faculty":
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
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case "corrections":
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
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <path d="M9 15l2 2 4-4" />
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
    case "sessions":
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
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      );
    case "rbac":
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
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "audit_logs":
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
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
  }
}

export default function AdminDashboardClient({
  authUserId = "",
  adminEmail,
  adminRole = "admin",
  myAdminRecord = null,
  permissions,
  initialCollegeSettings,
  initialNotices = [],
  initialCourses,
  initialLessons,
  initialStudents,
  initialTeachers = [],
  initialCorrections = [],
  initialAdmissionRequests = [],
  initialTimetable = [],
  initialAdmins = [],
  initialSessions = [],
  initialRolePermissions = [],
  initialAuditLogs = [],
}: {
  authUserId?: string;
  adminEmail: string;
  adminRole?: AppRole;
  myAdminRecord?: AdminDirectoryRow | null;
  permissions?: EffectivePermissionMap;
  initialCollegeSettings?: CollegeSettings;
  initialNotices?: NoticeRecord[];
  initialCourses: Course[];
  initialLessons: Lesson[];
  initialStudents: StudentRecord[];
  initialTeachers?: TeacherRecord[];
  initialCorrections?: CorrectionRequest[];
  initialAdmissionRequests?: AdmissionRequest[];
  initialTimetable?: TimetableEntry[];
  initialAdmins?: AdminDirectoryRow[];
  initialSessions?: UserSessionRecord[];
  initialRolePermissions?: RolePermissionRow[];
  initialAuditLogs?: AuditLogRecord[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const effectivePerms = permissions ?? fullPermissionMap();

  const collegeSettings = initialCollegeSettings ?? DEFAULT_COLLEGE_SETTINGS;
  const activeEmailDomain = collegeSettings.email_domain || "mgmccsitcoc.com";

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

  const [section, setSection] = useState<AdminSection>("dashboard");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileStudentId, setProfileStudentId] = useState<string | null>(null);
  const [staffModal, setStaffModal] = useState<{
    type: "admin" | "teacher";
    id: string;
  } | null>(null);

  // Admin / Super Admin Own Profile State (Direct Self-Edit Without Permission Gate)
  const defaultAdminName =
    myAdminRecord?.full_name ||
    (adminRole === "super_admin"
      ? `${collegeSettings.short_name} Super Admin`
      : `${collegeSettings.short_name} Administrator`);

  const [adminRecordId, setAdminRecordId] = useState<string | null>(
    myAdminRecord?.id ?? null,
  );
  const [adminDisplayName, setAdminDisplayName] = useState(defaultAdminName);
  const [adminPhone, setAdminPhone] = useState(myAdminRecord?.phone || "");
  const [adminAvatarUrl, setAdminAvatarUrl] = useState(
    myAdminRecord?.avatar_url || "",
  );
  const [showProfilePhotoUpload, setShowProfilePhotoUpload] = useState(false);

  const [isEditingAdminProfile, setIsEditingAdminProfile] = useState(false);
  const [editAdminNameInput, setEditAdminNameInput] =
    useState(defaultAdminName);
  const [editAdminPhoneInput, setEditAdminPhoneInput] = useState(
    myAdminRecord?.phone || "",
  );
  const [savingAdminProfile, setSavingAdminProfile] = useState(false);

  const [search] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentBatchFilter, setStudentBatchFilter] = useState("All");
  const [studentStatusFilter, setStudentStatusFilter] = useState("All");
  const [correctionFilter, setCorrectionFilter] = useState<
    "all" | "pending" | "completed"
  >("all");

  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [lessons, setLessons] = useState<Lesson[]>(initialLessons);
  const [students, setStudents] = useState<StudentRecord[]>(initialStudents);
  const [teachers, setTeachers] = useState<TeacherRecord[]>(initialTeachers);
  const [corrections, setCorrections] =
    useState<CorrectionRequest[]>(initialCorrections);
  const [admissionRequests, setAdmissionRequests] = useState<
    AdmissionRequest[]
  >(initialAdmissionRequests);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourses[0]?.id ?? "",
  );

  // Saved Custom Batches
  const [savedCustomBatches, setSavedCustomBatches] = useState<string[]>([]);
  const [isAddingCustomBatch, setIsAddingCustomBatch] = useState(false);
  const [customBatchInput, setCustomBatchInput] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_BATCHES_KEY);
      if (raw) setSavedCustomBatches(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, []);

  function saveNewBatchToPresets(batchStr: string) {
    const clean = batchStr.trim();
    if (!clean) return;
    setSavedCustomBatches((prev) => {
      if (prev.includes(clean) || DEFAULT_BATCHES.includes(clean)) return prev;
      const next = [clean, ...prev];
      try {
        localStorage.setItem(CUSTOM_BATCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  // Batch Auto-Promotion Controls
  const [promoteBatch, setPromoteBatch] = useState("2026-2030");
  const [promoteFinalYear, setPromoteFinalYear] = useState<
    "3rd Year" | "4th Year"
  >("4th Year");
  const [promoting, setPromoting] = useState(false);

  // New Student ID Creation Form
  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [studentPersonalEmail, setStudentPersonalEmail] = useState("");
  const [studentAssignedEmail, setStudentAssignedEmail] = useState("");
  const [emailManuallyEdited, setEmailManuallyEdited] = useState(false);
  const [studentPassword, setStudentPassword] = useState("Student@123");
  const [studentYear, setStudentYear] = useState("1st Year");
  const [studentProgram, setStudentProgram] = useState(NURSING_PROGRAMS[0]);
  const [studentBatch, setStudentBatch] = useState("2026-2030");
  const [creatingStudent, setCreatingStudent] = useState(false);

  // Edit Student Modal State
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(
    null,
  );
  const [editFullName, setEditFullName] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editPersonalEmail, setEditPersonalEmail] = useState("");
  const [editYear, setEditYear] = useState("1st Year");
  const [editProgram, setEditProgram] = useState(NURSING_PROGRAMS[0]);
  const [editBatch, setEditBatch] = useState("2026-2030");
  const [editStatus, setEditStatus] = useState<
    "active" | "passed" | "repeated"
  >("active");
  const [savingEdit, setSavingEdit] = useState(false);

  // Direct Edit Faculty Name Modal State (Admin / Super Admin Only)
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(
    null,
  );
  const [editTeacherFullName, setEditTeacherFullName] = useState("");
  const [editTeacherDisplayName, setEditTeacherDisplayName] = useState("");
  const [savingTeacherEdit, setSavingTeacherEdit] = useState(false);

  // New Faculty Form + Multi-Class/Dept/Year/Subject Assignments
  const [staffFullName, setStaffFullName] = useState("");
  const [staffDisplayName, setStaffDisplayName] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPersonalEmail, setStaffPersonalEmail] = useState("");
  const [staffAssignedEmail, setStaffAssignedEmail] = useState("");
  const [staffEmailEdited, setStaffEmailEdited] = useState(false);
  const [staffPassword, setStaffPassword] = useState("Teacher@123");
  const [staffDesignation, setStaffDesignation] = useState(
    "Assistant Professor",
  );
  const [assignments, setAssignments] = useState<TeachingAssignment[]>([
    { department: "B.Sc. Nursing", years: ["1st Year"], subjects: "" },
  ]);
  const [creatingTeacher, setCreatingTeacher] = useState(false);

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
    setTimeout(() => setBanner(null), 5000);
  }

  async function handleLogout() {
    await performInstantLogout();
  }

  async function handleAdminPhotoSave(url: string) {
    setAdminAvatarUrl(url);
    if (!adminRecordId) return;
    const res = await updateProfileAvatarAction("admin", adminRecordId, url);
    if (res.error) {
      notify("error", res.error);
    } else {
      setShowProfilePhotoUpload(false);
      notify("success", "Profile photograph updated.");
    }
  }

  async function handleSaveOwnAdminProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!editAdminNameInput.trim()) return;
    setSavingAdminProfile(true);

    const res = await updateOwnAdminProfileAction({
      fullName: editAdminNameInput,
      phone: editAdminPhoneInput,
    });

    setSavingAdminProfile(false);
    if (res.error) {
      notify("error", res.error);
      return;
    }

    if (res.fullName) setAdminDisplayName(res.fullName);
    if (typeof res.phone === "string") setAdminPhone(res.phone);
    if (res.adminId) setAdminRecordId(res.adminId);
    setIsEditingAdminProfile(false);
    notify(
      "success",
      "Your administrator name and contact details are updated.",
    );
  }

  function handleStudentNameChange(val: string) {
    setStudentName(val);
    if (!emailManuallyEdited) {
      setStudentAssignedEmail(slugifyEmail(val, activeEmailDomain));
    }
  }

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    const resolvedBatch = isAddingCustomBatch
      ? customBatchInput.trim()
      : studentBatch;
    if (!studentName.trim() || !studentAssignedEmail.trim() || !resolvedBatch)
      return;

    setCreatingStudent(true);
    saveNewBatchToPresets(resolvedBatch);

    const finalEmail = studentAssignedEmail.includes("@")
      ? studentAssignedEmail.trim().toLowerCase()
      : `${studentAssignedEmail.trim().toLowerCase()}@${activeEmailDomain}`;

    const res = await createStudentAccountAction({
      fullName: studentName,
      phone: studentPhone,
      personalEmail: studentPersonalEmail,
      assignedEmail: finalEmail,
      password: studentPassword,
      academicYear: studentYear,
      courseProgram: studentProgram,
      batch: resolvedBatch,
    });

    setCreatingStudent(false);
    if (res.error || !res.student) {
      notify("error", res.error || "Could not create student account.");
      return;
    }

    setStudents((prev) => [res.student as StudentRecord, ...prev]);
    setStudentBatch(resolvedBatch);
    setIsAddingCustomBatch(false);
    setCustomBatchInput("");
    setStudentName("");
    setStudentPhone("");
    setStudentPersonalEmail("");
    setStudentAssignedEmail("");
    setEmailManuallyEdited(false);
    setStudentPassword("Student@123");
    notify(
      "success",
      `Student ID created! Login: ${finalEmail} | Batch: ${resolvedBatch}`,
    );
  }

  function openEditModal(st: StudentRecord) {
    setEditingStudent(st);
    setEditFullName(st.full_name);
    setEditDisplayName(st.display_name || st.full_name);
    setEditPhone(st.phone);
    setEditPersonalEmail(st.personal_email);
    setEditYear(st.academic_year);
    setEditProgram(st.course_program);
    setEditBatch(st.batch || "2026-2030");
    setEditStatus(st.academic_status || "active");
  }

  async function handleSaveStudentEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingEdit(true);

    const res = await updateStudentAccountAction({
      id: editingStudent.id,
      fullName: editFullName,
      displayName: editDisplayName,
      phone: editPhone,
      personalEmail: editPersonalEmail,
      academicYear: editYear,
      courseProgram: editProgram,
      batch: editBatch,
      academicStatus: editStatus,
    });

    setSavingEdit(false);
    if (res.error || !res.student) {
      notify("error", res.error || "Could not update student.");
      return;
    }

    setStudents((prev) =>
      prev.map((s) =>
        s.id === editingStudent.id ? (res.student as StudentRecord) : s,
      ),
    );
    setEditingStudent(null);
    notify("success", `Updated record for ${editFullName}.`);
  }

  function openTeacherEditModal(t: TeacherRecord) {
    setEditingTeacher(t);
    setEditTeacherFullName(t.full_name);
    setEditTeacherDisplayName(t.display_name || t.full_name);
  }

  async function handleSaveTeacherNameEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTeacher) return;
    setSavingTeacherEdit(true);

    const res = await updateTeacherNameByAdminAction({
      teacherId: editingTeacher.id,
      fullName: editTeacherFullName,
      displayName: editTeacherDisplayName,
    });

    setSavingTeacherEdit(false);
    if (res.error || !res.teacher) {
      notify("error", res.error || "Could not update faculty name.");
      return;
    }

    setTeachers((prev) =>
      prev.map((t) =>
        t.id === editingTeacher.id
          ? {
              ...t,
              full_name: res.teacher!.full_name,
              display_name: res.teacher!.display_name,
            }
          : t,
      ),
    );
    setEditingTeacher(null);
    notify("success", `Updated faculty name to ${res.teacher.full_name}.`);
  }

  async function handlePromoteBatch() {
    if (
      !window.confirm(
        `Promote all ACTIVE students in batch ${promoteBatch} to the next year? (Final year students in ${promoteFinalYear} will be marked as Passed. Repeated students stay untouched.)`,
      )
    ) {
      return;
    }
    setPromoting(true);
    const res = await promoteBatchAction(promoteBatch, promoteFinalYear);
    setPromoting(false);

    if (res.error) {
      notify("error", res.error);
      return;
    }

    if (res.students) {
      setStudents(res.students as StudentRecord[]);
    }
    notify(
      "success",
      `Batch ${promoteBatch} updated: ${res.promotedCount} promoted, ${res.passedCount} marked Passed.`,
    );
  }

  async function handleDeleteStudent(student: StudentRecord) {
    if (
      !window.confirm(
        `Remove ${student.full_name} (${student.assigned_email}) and revoke login?`,
      )
    ) {
      return;
    }
    const res = await deleteStudentAccountAction(
      student.id,
      student.auth_user_id,
    );
    if (res.error) {
      notify("error", res.error);
      return;
    }
    setStudents((prev) => prev.filter((s) => s.id !== student.id));
    notify("success", `${student.full_name} removed.`);
  }

  function handleStaffNameChange(val: string) {
    setStaffFullName(val);
    if (!staffEmailEdited) {
      setStaffAssignedEmail(slugifyEmail(val, activeEmailDomain));
    }
  }

  function addAssignmentRow() {
    setAssignments((prev) => [
      ...prev,
      { department: "GNM Nursing", years: ["1st Year"], subjects: "" },
    ]);
  }

  function removeAssignmentRow(index: number) {
    setAssignments((prev) => prev.filter((_, idx) => idx !== index));
  }

  function updateAssignmentDept(index: number, department: string) {
    setAssignments((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, department } : row)),
    );
  }

  function updateAssignmentSubjects(index: number, subjects: string) {
    setAssignments((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, subjects } : row)),
    );
  }

  function toggleAssignmentYear(index: number, year: string) {
    setAssignments((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const exists = row.years.includes(year);
        const nextYears = exists
          ? row.years.filter((y) => y !== year)
          : [...row.years, year];
        return { ...row, years: nextYears.length ? nextYears : [year] };
      }),
    );
  }

  async function handleCreateTeacher(e: React.FormEvent) {
    e.preventDefault();
    if (!staffFullName.trim() || !staffAssignedEmail.trim()) return;
    setCreatingTeacher(true);

    const finalEmail = staffAssignedEmail.includes("@")
      ? staffAssignedEmail.trim().toLowerCase()
      : `${staffAssignedEmail.trim().toLowerCase()}@${activeEmailDomain}`;

    const res = await createTeacherAccountAction({
      fullName: staffFullName,
      displayName: staffDisplayName || staffFullName,
      phone: staffPhone,
      personalEmail: staffPersonalEmail,
      assignedEmail: finalEmail,
      password: staffPassword,
      designation: staffDesignation,
      assignedClasses: assignments,
    });

    setCreatingTeacher(false);
    if (res.error || !res.teacher) {
      notify("error", res.error || "Could not create faculty account.");
      return;
    }

    setTeachers((prev) => [res.teacher as TeacherRecord, ...prev]);
    setStaffFullName("");
    setStaffDisplayName("");
    setStaffPhone("");
    setStaffPersonalEmail("");
    setStaffAssignedEmail("");
    setStaffEmailEdited(false);
    setStaffPassword("Teacher@123");
    setAssignments([
      { department: "B.Sc. Nursing", years: ["1st Year"], subjects: "" },
    ]);
    notify(
      "success",
      `Faculty ID created! Login: ${finalEmail} | Password: ${staffPassword}`,
    );
  }

  async function handleDeleteTeacher(t: TeacherRecord) {
    if (!window.confirm(`Remove faculty ${t.full_name} (${t.assigned_email})?`))
      return;
    const res = await deleteTeacherAccountAction(t.id, t.auth_user_id);
    if (res.error) {
      notify("error", res.error);
      return;
    }
    setTeachers((prev) => prev.filter((item) => item.id !== t.id));
    notify("success", `${t.full_name} removed.`);
  }

  async function handleCorrectionAction(
    req: CorrectionRequest,
    nextStatus: "pending" | "completed",
    applyName: boolean,
  ) {
    const res = await resolveNameCorrectionAction(
      req.id,
      nextStatus,
      applyName,
    );

    if (res.error || !res.request) {
      notify("error", res.error || "Could not update ticket.");
      return;
    }

    setCorrections((prev) =>
      prev.map((c) =>
        c.id === req.id ? (res.request as CorrectionRequest) : c,
      ),
    );

    if (res.updatedStudent) {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === res.updatedStudent!.id
            ? {
                ...s,
                full_name: res.updatedStudent!.full_name,
                display_name: res.updatedStudent!.display_name,
              }
            : s,
        ),
      );
    }

    if (res.updatedTeacher) {
      setTeachers((prev) =>
        prev.map((t) =>
          t.id === res.updatedTeacher!.id
            ? {
                ...t,
                full_name: res.updatedTeacher!.full_name,
                display_name: res.updatedTeacher!.display_name,
              }
            : t,
        ),
      );
    }

    notify(
      "success",
      applyName
        ? `Updated name to "${req.requested_name}" and completed ticket.`
        : "Ticket status updated.",
    );
  }

  async function handleApproveAdmission(req: AdmissionRequest) {
    const suggestedEmail = slugifyEmail(req.full_name, activeEmailDomain);
    const chosenEmail = window.prompt(
      `Confirm assigned LMS email for ${req.full_name}:`,
      suggestedEmail,
    );
    if (!chosenEmail) return;

    const chosenPass = window.prompt(
      `Set initial password for ${req.full_name}:`,
      "Student@123",
    );
    if (!chosenPass || chosenPass.length < 6) {
      notify("error", "Password must be at least 6 characters.");
      return;
    }

    const res = await approveAdmissionRequestAction(
      req.id,
      chosenEmail,
      chosenPass,
    );
    if (res.error) {
      notify("error", res.error);
      return;
    }

    if (res.student) {
      setStudents((prev) => [res.student as StudentRecord, ...prev]);
    }
    if (res.request) {
      setAdmissionRequests((prev) =>
        prev.map((r) =>
          r.id === req.id ? (res.request as AdmissionRequest) : r,
        ),
      );
    }
    notify(
      "success",
      `Approved! Created login ${chosenEmail} for ${req.full_name}.`,
    );
  }

  async function handleRejectAdmission(req: AdmissionRequest) {
    if (!window.confirm(`Reject admission request for ${req.full_name}?`))
      return;
    const res = await rejectAdmissionRequestAction(req.id);
    if (res.error) {
      notify("error", res.error);
      return;
    }
    if (res.request) {
      setAdmissionRequests((prev) =>
        prev.map((r) =>
          r.id === req.id ? (res.request as AdmissionRequest) : r,
        ),
      );
    }
    notify("success", `Rejected request for ${req.full_name}.`);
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
    notify("success", `"${data.title}" published!`);
  }

  async function handleToggleVisibility(course: Course) {
    const nextVisible = !course.is_published;
    const { error } = await supabase
      .from("courses")
      .update({ is_published: nextVisible })
      .eq("id", course.id);
    if (error) {
      notify("error", "Could not update visibility.");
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
    if (!window.confirm(`Delete "${course.title}" and its materials?`)) return;
    const { error } = await supabase
      .from("courses")
      .delete()
      .eq("id", course.id);
    if (error) {
      notify("error", "Could not delete subject.");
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
    notify("success", `"${data.title}" added to subject!`);
  }

  async function handleDeleteMaterial(lesson: Lesson) {
    if (!window.confirm(`Remove "${lesson.title}"?`)) return;
    const { error } = await supabase
      .from("lessons")
      .delete()
      .eq("id", lesson.id);
    if (error) {
      notify("error", "Could not remove item.");
      return;
    }
    setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
    notify("success", `"${lesson.title}" removed.`);
  }

  const liveCoursesCount = courses.filter((c) => c.is_published).length;
  const liveReadinessPct =
    courses.length > 0
      ? Math.round((liveCoursesCount / courses.length) * 100)
      : 0;

  const pendingNameCorrections = corrections.filter(
    (c) => c.status === "pending",
  ).length;
  const pendingAdmissions = admissionRequests.filter(
    (r) => r.status === "pending",
  ).length;
  const totalPendingTickets = pendingNameCorrections + pendingAdmissions;

  const videoCount = lessons.filter((l) => l.content_type === "video").length;
  const pdfCount = lessons.filter((l) => l.content_type === "pdf").length;
  const caseCount = lessons.filter(
    (l) => l.content_type === "case_study",
  ).length;
  const notesCount = lessons.filter((l) => l.content_type === "notes").length;

  const yearStudentStats = useMemo(() => {
    return ACADEMIC_YEARS.map((yr) => ({
      year: yr,
      students: students.filter((s) => s.academic_year === yr).length,
      subjects: courses.filter(
        (c) => c.academic_year === yr || c.academic_year === "All Years",
      ).length,
    }));
  }, [students, courses]);

  const maxBar = Math.max(
    4,
    ...yearStudentStats.map((y) => Math.max(y.students, y.subjects)),
  );

  const gaugeRadius = 66;
  const gaugeArc = Math.PI * gaugeRadius;
  const gaugeOffset = gaugeArc - (liveReadinessPct / 100) * gaugeArc;

  const donutRadius = 46;
  const donutCirc = 2 * Math.PI * donutRadius;
  const safeTotal = Math.max(1, lessons.length);
  const segVideo = (videoCount / safeTotal) * donutCirc;
  const segPdf = (pdfCount / safeTotal) * donutCirc;
  const segCase = (caseCount / safeTotal) * donutCirc;
  const segNotes = (notesCount / safeTotal) * donutCirc;

  const availableBatches = useMemo(() => {
    const set = new Set<string>([...savedCustomBatches, ...DEFAULT_BATCHES]);
    students.forEach((s) => {
      if (s.batch) set.add(s.batch);
    });
    return Array.from(set).sort();
  }, [students, savedCustomBatches]);

  const filteredStudents = useMemo(() => {
    const q = (studentSearch || search).trim().toLowerCase();
    return students.filter((s) => {
      if (studentBatchFilter !== "All" && s.batch !== studentBatchFilter) {
        return false;
      }
      if (
        studentStatusFilter !== "All" &&
        (s.academic_status || "active") !== studentStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        (s.display_name || "").toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.personal_email.toLowerCase().includes(q) ||
        s.assigned_email.toLowerCase().includes(q) ||
        s.course_program.toLowerCase().includes(q) ||
        (s.batch || "").toLowerCase().includes(q)
      );
    });
  }, [
    students,
    studentSearch,
    search,
    studentBatchFilter,
    studentStatusFilter,
  ]);

  const filteredCorrections = useMemo(() => {
    return corrections.filter((c) => {
      if (correctionFilter !== "all" && c.status !== correctionFilter) {
        return false;
      }
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        c.current_name.toLowerCase().includes(q) ||
        c.requested_name.toLowerCase().includes(q) ||
        c.student_email.toLowerCase().includes(q) ||
        c.issue_details.toLowerCase().includes(q)
      );
    });
  }, [corrections, correctionFilter, search]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.academic_year.toLowerCase().includes(q),
    );
  }, [courses, search]);

  const activeSubject = courses.find((c) => c.id === selectedCourseId) || null;
  const activeMaterials = lessons.filter(
    (l) => l.course_id === selectedCourseId,
  );
  const selectedTypeConfig =
    MATERIAL_TYPES.find((m) => m.value === materialType) || MATERIAL_TYPES[0];

  // Profile Data Calculations
  const myAdminSessions = useMemo(
    () => initialSessions.filter((s) => s.user_id === authUserId),
    [initialSessions, authUserId],
  );
  const latestAdminSession = myAdminSessions[0] ?? null;
  const distinctDeviceTypes = useMemo(() => {
    const set = new Set(myAdminSessions.map((s) => s.device_type));
    return Math.max(1, set.size);
  }, [myAdminSessions]);
  const assignedPermissionModules = useMemo(
    () => RBAC_MODULES.filter((m) => effectivePerms[m.id]?.can_view),
    [effectivePerms],
  );
  const adminInitials = adminDisplayName
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const adminCode = myAdminRecord?.admin_code || "ADM-001";
  const adminCreatedDate = myAdminRecord?.created_at
    ? new Date(myAdminRecord.created_at).toLocaleDateString("en-GB")
    : "10/12/2026";

  // Helper to identify whether a name correction ticket came from Faculty or Student
  function isTeacherTicket(req: CorrectionRequest): boolean {
    if (req.student_id) return false;
    if ((req.issue_details || "").startsWith("[Faculty")) return true;
    const emailLower = (req.student_email || "").toLowerCase();
    return teachers.some(
      (t) =>
        (req.auth_user_id && t.auth_user_id === req.auth_user_id) ||
        (emailLower && t.assigned_email.toLowerCase() === emailLower),
    );
  }

  const sidebarItems: SidebarNavItem[] = [
    { id: "dashboard", label: "Dashboard", icon: <NavIcon id="dashboard" /> },
    { id: "profile", label: "My Profile", icon: <NavIcon id="profile" /> },
    {
      id: "notices",
      label: "Notice Board",
      icon: <NavIcon id="notices" />,
      count: initialNotices.length,
    },
    {
      id: "timetable",
      label: "Timetable",
      icon: <NavIcon id="timetable" />,
      count: initialTimetable.length,
    },
    ...(effectivePerms.students.can_view
      ? [
          {
            id: "all_students",
            label: "All Students",
            icon: <NavIcon id="all_students" />,
            count: students.length,
          },
        ]
      : []),
    ...(effectivePerms.faculty.can_view
      ? [
          {
            id: "faculty",
            label: "Faculty / Staff",
            icon: <NavIcon id="faculty" />,
            count: teachers.length,
          },
        ]
      : []),
    ...(effectivePerms.students.can_create
      ? [
          {
            id: "new_id",
            label: "New ID Creation",
            icon: <NavIcon id="new_id" />,
          },
          {
            id: "bulk_import",
            label: "Bulk Import / Export",
            icon: <NavIcon id="bulk_import" />,
          },
        ]
      : []),
    {
      id: "corrections",
      label: "Corrections & Requests",
      icon: <NavIcon id="corrections" />,
      count: totalPendingTickets,
      highlight: totalPendingTickets > 0,
    },
    ...(effectivePerms.courses.can_view
      ? [
          {
            id: "subjects",
            label: "Subjects",
            icon: <NavIcon id="subjects" />,
            count: courses.length,
          },
        ]
      : []),
    ...(effectivePerms.materials.can_view
      ? [
          {
            id: "materials",
            label: "Study Material",
            icon: <NavIcon id="materials" />,
            count: lessons.length,
          },
        ]
      : []),
    ...(effectivePerms.sessions.can_view
      ? [
          {
            id: "sessions",
            label: "Sessions & Devices",
            icon: <NavIcon id="sessions" />,
            count: initialSessions.filter((s) => s.status === "active").length,
          },
        ]
      : []),
    ...(effectivePerms.rbac.can_view || adminRole === "super_admin"
      ? [
          {
            id: "rbac",
            label: "Roles & RBAC",
            icon: <NavIcon id="rbac" />,
          },
        ]
      : []),
    ...(effectivePerms.audit_logs.can_view
      ? [
          {
            id: "audit_logs",
            label: "Audit Logs",
            icon: <NavIcon id="audit_logs" />,
            count: initialAuditLogs.length,
          },
        ]
      : []),
    { id: "settings", label: "Settings", icon: <NavIcon id="settings" /> },
  ];

  const sectionHeadings: Record<AdminSection, string> = {
    dashboard:
      adminRole === "super_admin"
        ? "Welcome Back, Super Admin"
        : "Welcome Back, Admin",
    profile: "Administrator Profile",
    notices: "Notice Board & Official Circulars",
    timetable: "Master Timetable Management",
    new_id: "New ID Creation",
    bulk_import: "Bulk Excel Student Import & Roster Export",
    all_students: "All Students Directory",
    faculty: "Faculty & Staff Management",
    corrections: "Corrections & Admission Requests",
    subjects: "Subjects & Curriculum",
    materials: "Study Materials & Uploads",
    sessions: "Session Management & Device Tracking",
    rbac: "Role-Based Access Control & Super Admin",
    audit_logs: "Audit Log & Activity Monitoring",
    settings: "Account Settings & Security",
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC] text-slate-900">
      <NursingLoader portalLabel={`${collegeSettings.short_name} Admin ERP`} />
      <SessionGuard />

      <AppSidebar
        items={sidebarItems}
        activeId={section}
        onSelect={(id) => setSection(id as AdminSection)}
        collapsed={leftCollapsed}
        onToggleCollapse={() => setLeftCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
        footerLinks={[
          {
            href: "/teacher",
            label: "Faculty View",
            newTab: true,
            icon: <NavIcon id="faculty" />,
          },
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
        ]}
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

            {/* Reduced Width Global Search */}
            <div className="w-full max-w-[210px] sm:max-w-[260px] xl:max-w-[300px]">
              <GlobalSearchBar
                placeholder="Search students, faculty, subjects..."
                onSelectResult={(item) => {
                  if (item.openModal === "student" && item.recordId) {
                    setProfileStudentId(item.recordId);
                  } else if (item.openModal === "teacher" && item.recordId) {
                    setStaffModal({ type: "teacher", id: item.recordId });
                  } else if (item.openModal === "admin" && item.recordId) {
                    setStaffModal({ type: "admin", id: item.recordId });
                  } else {
                    setSection(item.targetSection as AdminSection);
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
              onClick={() => setSection("notices")}
              className="hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold whitespace-nowrap text-slate-800 hover:bg-slate-50 xl:inline-flex"
            >
              Notices ({initialNotices.length})
            </button>
            {effectivePerms.faculty.can_create && (
              <button
                type="button"
                onClick={() => setSection("faculty")}
                className="hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold whitespace-nowrap text-slate-800 hover:bg-slate-50 xl:inline-flex"
              >
                + Add Faculty
              </button>
            )}
            {effectivePerms.students.can_create && (
              <button
                type="button"
                onClick={() => setSection("new_id")}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 py-2 text-xs font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#6D28D9] sm:px-4"
              >
                <span>+</span>
                <span className="hidden sm:inline">New Student ID</span>
                <span className="sm:hidden">New ID</span>
              </button>
            )}

            {/* Opens Full Admin Profile Page */}
            <button
              type="button"
              onClick={() => setSection("profile")}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border py-1 pr-2 pl-2 text-left transition sm:pl-3 ${
                section === "profile"
                  ? "border-[#7C3AED] bg-[#F4F0FF]/60"
                  : "border-transparent hover:border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#7C3AED] text-xs font-bold text-white">
                {adminAvatarUrl ? (
                  <img
                    src={adminAvatarUrl}
                    alt={adminDisplayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  adminInitials
                )}
              </div>
              <div className="hidden sm:block">
                <p className="max-w-[140px] truncate text-xs font-bold text-slate-900">
                  {adminDisplayName}
                </p>
                <p className="max-w-[140px] truncate text-[11px] text-slate-500">
                  {adminEmail}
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
                className="ml-4 shrink-0 cursor-pointer text-xs underline"
              >
                Close
              </button>
            </div>
          )}

          {section !== "profile" && (
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  {sectionHeadings[section]}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  {collegeSettings.college_name} — enterprise academic and
                  security administration.
                </p>
              </div>

              {section !== "dashboard" && (
                <button
                  type="button"
                  onClick={() => setSection("dashboard")}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold whitespace-nowrap text-slate-700 hover:bg-slate-100"
                >
                  ← Back to Dashboard
                </button>
              )}
            </div>
          )}

          {/* =========================================================
              FULL-PAGE ADMIN / SUPER ADMIN PROFILE VIEW
          ========================================================= */}
          {section === "profile" && (
            <div className="space-y-6">
              {/* Hero Banner */}
              <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-r from-[#EEF2FF] via-[#E0E7FF] to-[#DBEAFE] p-6 shadow-xs sm:p-8">
                <div className="pointer-events-none absolute -top-20 right-10 h-64 w-64 rounded-full bg-[#7C3AED]/10 blur-2xl" />
                <div className="pointer-events-none absolute right-0 bottom-0 hidden h-full w-1/3 opacity-25 lg:block">
                  <svg
                    viewBox="0 0 320 180"
                    className="h-full w-full"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="60"
                      y="38"
                      width="210"
                      height="142"
                      rx="8"
                      fill="#1E3A8A"
                    />
                    <rect
                      x="78"
                      y="58"
                      width="44"
                      height="32"
                      rx="3"
                      fill="#BFDBFE"
                    />
                    <rect
                      x="134"
                      y="58"
                      width="44"
                      height="32"
                      rx="3"
                      fill="#BFDBFE"
                    />
                    <rect
                      x="190"
                      y="58"
                      width="60"
                      height="32"
                      rx="3"
                      fill="#BFDBFE"
                    />
                    <rect
                      x="78"
                      y="102"
                      width="44"
                      height="32"
                      rx="3"
                      fill="#93C5FD"
                    />
                    <rect
                      x="134"
                      y="102"
                      width="44"
                      height="32"
                      rx="3"
                      fill="#93C5FD"
                    />
                    <rect
                      x="190"
                      y="102"
                      width="60"
                      height="78"
                      rx="3"
                      fill="#DBEAFE"
                    />
                    <rect
                      x="20"
                      y="74"
                      width="46"
                      height="106"
                      rx="4"
                      fill="#3B82F6"
                    />
                  </svg>
                </div>

                <div className="relative z-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-5">
                    <div className="relative flex flex-col items-center">
                      <span
                        className="mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-xs"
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
                      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-2xl font-extrabold text-white shadow-md">
                        {adminAvatarUrl ? (
                          <img
                            src={adminAvatarUrl}
                            alt={adminDisplayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          adminInitials
                        )}
                      </div>
                      <span className="-mt-3 rounded-full border-2 border-white bg-emerald-500 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs">
                        {myAdminRecord?.is_active === false
                          ? "Inactive"
                          : "Active"}
                      </span>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                          {adminDisplayName}
                        </h1>
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-white"
                          title="Verified Administrator"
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
                      <p className="mt-1 text-xs font-semibold text-slate-600 sm:text-sm">
                        {adminRole === "super_admin"
                          ? "Super Administrator"
                          : "Administrator"}{" "}
                        • ID: {adminCode}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white/90 px-3 py-1 text-xs font-bold text-[#1D4ED8]">
                          {collegeSettings.logo_url && (
                            <img
                              src={collegeSettings.logo_url}
                              alt={collegeSettings.short_name}
                              className="h-4 w-4 rounded-sm object-contain"
                            />
                          )}
                          {collegeSettings.short_name}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {collegeSettings.tagline}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection("dashboard")}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white/95 px-4 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-white"
                  >
                    ← Back to Dashboard
                  </button>
                </div>
              </div>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xl font-extrabold text-slate-900">
                      {assignedPermissionModules.length}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Permission Modules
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
                      {distinctDeviceTypes}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Device Types
                    </p>
                  </div>
                </div>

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
                      {adminCreatedDate}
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
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xl font-extrabold text-emerald-700">
                      {myAdminRecord?.is_active === false
                        ? "Inactive"
                        : "Active"}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Account Status
                    </p>
                  </div>
                </div>
              </div>

              {/* Inner Sub-Nav Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSection("profile")}
                  className="cursor-pointer rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-xs"
                >
                  Profile
                </button>
                {(effectivePerms.rbac.can_view ||
                  adminRole === "super_admin") && (
                  <button
                    type="button"
                    onClick={() => setSection("rbac")}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                  >
                    Permissions
                  </button>
                )}
                {effectivePerms.audit_logs.can_view && (
                  <button
                    type="button"
                    onClick={() => setSection("audit_logs")}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                  >
                    Activity Logs
                  </button>
                )}
                {effectivePerms.sessions.can_view && (
                  <button
                    type="button"
                    onClick={() => setSection("sessions")}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                  >
                    Security
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSection("settings")}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                >
                  Settings
                </button>
              </div>

              {/* Middle Grid: Personal Info (Inline Self-Edit) + Assigned Permissions */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
                  <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Personal Information
                      </h2>
                      <p className="text-xs text-slate-500">
                        Administrator details and contact information
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditAdminNameInput(adminDisplayName);
                        setEditAdminPhoneInput(adminPhone);
                        setIsEditingAdminProfile((prev) => !prev);
                      }}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#2563EB] hover:bg-blue-50"
                    >
                      {isEditingAdminProfile ? "Cancel" : "Edit Name"}
                    </button>
                  </div>

                  {isEditingAdminProfile && (
                    <form
                      onSubmit={handleSaveOwnAdminProfile}
                      className="mb-5 space-y-3 rounded-xl border border-purple-200 bg-[#F4F0FF]/50 p-4"
                    >
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={editAdminNameInput}
                          onChange={(e) =>
                            setEditAdminNameInput(e.target.value)
                          }
                          placeholder="Enter your display name..."
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Contact Number
                        </label>
                        <input
                          type="tel"
                          value={editAdminPhoneInput}
                          onChange={(e) =>
                            setEditAdminPhoneInput(e.target.value)
                          }
                          placeholder="e.g., 9876543210"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setIsEditingAdminProfile(false)}
                          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingAdminProfile}
                          className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                        >
                          {savingAdminProfile ? "Saving..." : "Save Changes"}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    <div className="flex flex-col items-center gap-2">
                      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#7C3AED] text-2xl font-extrabold text-white shadow-sm">
                        {adminAvatarUrl ? (
                          <img
                            src={adminAvatarUrl}
                            alt={adminDisplayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          adminInitials
                        )}
                      </div>
                      {adminRecordId && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowProfilePhotoUpload((prev) => !prev)
                          }
                          className="cursor-pointer text-[11px] font-bold text-[#2563EB] hover:underline"
                        >
                          {showProfilePhotoUpload
                            ? "Hide Upload"
                            : "Change Photo"}
                        </button>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2.5 text-xs">
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {adminDisplayName}
                        </p>
                        <p className="font-semibold text-emerald-600">
                          ● Account Active
                        </p>
                      </div>
                      <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5">
                        <div className="flex justify-between gap-2">
                          <span className="font-medium text-slate-500">
                            Administrator ID
                          </span>
                          <span className="font-mono font-bold text-slate-900">
                            {adminCode}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="font-medium text-slate-500">
                            Email Address
                          </span>
                          <span className="truncate font-mono font-bold text-[#6D28D9]">
                            {adminEmail}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="font-medium text-slate-500">
                            Contact Number
                          </span>
                          <span className="font-semibold text-slate-800">
                            {adminPhone || "—"}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="font-medium text-slate-500">
                            Account Created
                          </span>
                          <span className="font-semibold text-slate-800">
                            {adminCreatedDate}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {showProfilePhotoUpload && adminRecordId && (
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <ImageUploadField
                        label="Upload New Photograph"
                        value={adminAvatarUrl}
                        folder="admin"
                        onUploaded={handleAdminPhotoSave}
                      />
                    </div>
                  )}
                </div>

                {/* Assigned Permissions Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
                  <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Assigned Permissions
                      </h2>
                      <p className="text-xs text-slate-500">
                        Modules and access level
                      </p>
                    </div>
                    {(effectivePerms.rbac.can_view ||
                      adminRole === "super_admin") && (
                      <button
                        type="button"
                        onClick={() => setSection("rbac")}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#2563EB] hover:bg-blue-50"
                      >
                        Manage
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100">
                    {assignedPermissionModules.map((m) => {
                      const p = effectivePerms[m.id];
                      const actions = [
                        p.can_view && "View",
                        p.can_create && "Create",
                        p.can_edit && "Edit",
                        p.can_delete && "Delete",
                        p.can_manage && "Manage",
                        p.can_export && "Export",
                        p.can_approve && "Approve",
                      ].filter(Boolean) as string[];

                      const level =
                        p.can_delete && p.can_manage
                          ? {
                              label: "Full Access",
                              cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
                            }
                          : p.can_manage || p.can_edit || p.can_create
                            ? {
                                label: "Manage",
                                cls: "bg-blue-50 text-blue-700 border-blue-200",
                              }
                            : {
                                label: "View Only",
                                cls: "bg-purple-50 text-[#6D28D9] border-purple-200",
                              };

                      return (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-slate-900">
                              {m.label}
                            </span>
                            <span className="ml-2 text-slate-500">
                              {actions.join(", ")}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${level.cls}`}
                          >
                            {level.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Bottom Grid: Last Login Info + Recent Activity */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                  <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-900">
                      Last Login Information
                    </h2>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      ● Online
                    </span>
                  </div>

                  {latestAdminSession ? (
                    <div className="space-y-3 text-xs">
                      <div className="flex justify-between gap-3">
                        <span className="font-medium text-slate-500">
                          Device
                        </span>
                        <span className="text-right font-bold text-slate-900">
                          {latestAdminSession.device_type} (
                          {latestAdminSession.browser} / {latestAdminSession.os}
                          )
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="font-medium text-slate-500">
                          IP Address
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          {latestAdminSession.ip_address}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="font-medium text-slate-500">
                          Session ID
                        </span>
                        <span className="font-mono font-bold text-[#6D28D9]">
                          {latestAdminSession.session_id}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="font-medium text-slate-500">
                          Login Time
                        </span>
                        <span className="font-semibold text-slate-800">
                          {new Date(
                            latestAdminSession.created_at,
                          ).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Active current session verified.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-6">
                  <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-900">
                      Recent Account Activity
                    </h2>
                    {effectivePerms.audit_logs.can_view && (
                      <button
                        type="button"
                        onClick={() => setSection("audit_logs")}
                        className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#2563EB] hover:bg-blue-50"
                      >
                        View All →
                      </button>
                    )}
                  </div>

                  {myAdminSessions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No recent login sessions logged yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {myAdminSessions.slice(0, 4).map((s) => (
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
                                  : "bg-amber-500"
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

          {/* COMMERCIAL TABS: NOTICES & BULK IMPORT */}
          {section === "notices" && (
            <NoticeBoardModule
              role={adminRole === "super_admin" ? "super_admin" : "admin"}
              currentUserId={authUserId}
              currentUserName={adminDisplayName}
              initialNotices={initialNotices}
              onNotify={notify}
            />
          )}

          {section === "bulk_import" && (
            <BulkStudentImportModule
              existingStudents={students}
              onImported={() => router.refresh()}
              onNotify={notify}
            />
          )}

          {/* TAB 1: DASHBOARD */}
          {section === "dashboard" && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div
                  onClick={() => setSection("all_students")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#111827] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#2563EB]" />
                  <p className="relative text-xs font-medium text-slate-300">
                    All Students
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">
                      {students.length}
                    </span>
                    <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
                      {
                        students.filter(
                          (s) => (s.academic_status || "active") === "active",
                        ).length
                      }{" "}
                      Active
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setSection("faculty")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#7C3AED] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#EC4899]/70" />
                  <p className="relative text-xs font-medium text-purple-100">
                    Faculty / Staff
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">
                      {teachers.length}
                    </span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      Active Staff
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setSection("corrections")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#2563EB] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#14B8A6]" />
                  <p className="relative text-xs font-medium text-blue-100">
                    Pending Requests
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">
                      {totalPendingTickets}
                    </span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      {pendingAdmissions} New • {pendingNameCorrections} Fixes
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setSection("materials")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#0EA5E9] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#FACC15]" />
                  <p className="relative text-xs font-medium text-sky-100">
                    Study Materials
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">{lessons.length}</span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      {courses.length} Subjects
                    </span>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Curriculum Readiness
                    </h2>
                    <p className="text-xs text-slate-500">
                      Live subjects published to Student LMS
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
                        strokeDasharray={gaugeArc}
                        strokeDashoffset={gaugeOffset}
                      />
                      <text
                        x="90"
                        y="72"
                        textAnchor="middle"
                        className="fill-slate-900 text-2xl font-bold"
                      >
                        {liveReadinessPct}%
                      </text>
                      <text
                        x="90"
                        y="92"
                        textAnchor="middle"
                        className="fill-emerald-600 text-[11px] font-semibold"
                      >
                        {liveCoursesCount}/{courses.length} live
                      </text>
                    </svg>
                  </div>

                  <div className="grid grid-cols-3 border-t border-slate-100 pt-4 text-center">
                    <div>
                      <p className="text-[11px] text-slate-400">Subjects</p>
                      <p className="text-sm font-bold text-slate-900">
                        {courses.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Live</p>
                      <p className="text-sm font-bold text-emerald-600">
                        {liveCoursesCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Hidden</p>
                      <p className="text-sm font-bold text-[#7C3AED]">
                        {courses.length - liveCoursesCount}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-8">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Batch Enrollment &amp; Subject Coverage
                      </h2>
                      <p className="text-xs text-slate-500">
                        Students assigned vs. subjects mapped per academic year
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" />
                        Students
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                        Subjects
                      </span>
                    </div>
                  </div>

                  <div className="grid h-48 grid-cols-4 items-end gap-3 pt-6 sm:gap-6">
                    {yearStudentStats.map((item) => {
                      const stHeight = Math.max(
                        10,
                        Math.round((item.students / maxBar) * 100),
                      );
                      const subHeight = Math.max(
                        10,
                        Math.round((item.subjects / maxBar) * 100),
                      );
                      return (
                        <div
                          key={item.year}
                          className="flex h-full flex-col items-center justify-end gap-2"
                        >
                          <div className="flex h-full items-end gap-1.5 sm:gap-2">
                            <div className="flex h-full flex-col items-center justify-end">
                              <span className="mb-1 text-[11px] font-bold text-[#6D28D9]">
                                {item.students}
                              </span>
                              <div
                                className="w-5 rounded-t-lg bg-[#7C3AED] transition-all sm:w-9"
                                style={{ height: `${stHeight}%` }}
                              />
                            </div>
                            <div className="flex h-full flex-col items-center justify-end">
                              <span className="mb-1 text-[11px] font-bold text-[#2563EB]">
                                {item.subjects}
                              </span>
                              <div
                                className="w-5 rounded-t-lg bg-[#2563EB] transition-all sm:w-9"
                                style={{ height: `${subHeight}%` }}
                              />
                            </div>
                          </div>
                          <span className="text-center text-[11px] font-semibold text-slate-600 sm:text-xs">
                            {item.year}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Content Mix
                  </h2>
                  <p className="text-xs text-slate-500">
                    Breakdown of uploaded LMS resources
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
                      {lessons.length > 0 && (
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
                        {lessons.length}
                      </text>
                      <text
                        x="60"
                        y="72"
                        textAnchor="middle"
                        className="fill-slate-400 text-[9px] font-semibold"
                      >
                        TOTAL ITEMS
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
                        Recent Students
                      </h2>
                      <p className="text-xs text-slate-500">
                        Click any profile to inspect XP, league &amp; exams
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection("all_students")}
                      className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      View All →
                    </button>
                  </div>

                  {students.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
                      <p className="text-xs text-slate-500">
                        No individual student accounts assigned yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSection("new_id")}
                        className="mt-3 cursor-pointer rounded-xl bg-[#7C3AED] px-3.5 py-2 text-xs font-bold text-white"
                      >
                        + Create First Student ID
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {students.slice(0, 4).map((st) => {
                        const { current } = getLeagueProgress(st.total_xp ?? 0);
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setProfileStudentId(st.id)}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-left transition hover:border-[#7C3AED] hover:bg-[#F4F0FF]/40"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-900">
                                {st.display_name || st.full_name}
                              </p>
                              <p className="truncate font-mono text-[11px] text-[#6D28D9]">
                                {st.assigned_email}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold ${current.accentBg} ${current.accentText}`}
                            >
                              {st.total_xp ?? 0} XP
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-4">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Pending Tickets &amp; Requests
                      </h2>
                      <p className="text-xs text-slate-500">
                        Student &amp; faculty name fixes + admission requests
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection("corrections")}
                      className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      Open All →
                    </button>
                  </div>

                  {totalPendingTickets === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      All clear! No pending correction or admission requests.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {admissionRequests
                        .filter((r) => r.status === "pending")
                        .slice(0, 2)
                        .map((req) => (
                          <div
                            key={req.id}
                            onClick={() => setSection("corrections")}
                            className="cursor-pointer rounded-xl border border-purple-100 bg-[#F4F0FF]/50 p-3 transition hover:border-purple-300"
                          >
                            <p className="truncate text-xs font-bold text-slate-900">
                              New Student: {req.full_name}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              By {req.teacher_name} • {req.course_program}
                            </p>
                          </div>
                        ))}
                      {corrections
                        .filter((c) => c.status === "pending")
                        .slice(0, 2)
                        .map((req) => (
                          <div
                            key={req.id}
                            onClick={() => setSection("corrections")}
                            className="cursor-pointer rounded-xl border border-rose-100 bg-rose-50/40 p-3 transition hover:border-rose-300"
                          >
                            <p className="truncate text-xs font-bold text-slate-900">
                              {req.current_name} →{" "}
                              <span className="text-[#6D28D9]">
                                {req.requested_name}
                              </span>
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              {isTeacherTicket(req) ? "Faculty" : "Student"} •{" "}
                              {req.student_email}
                            </p>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {section === "timetable" && (
            <TimetableModule
              role="admin"
              initialEntries={initialTimetable}
              teachers={teachers}
              onNotify={notify}
            />
          )}

          {section === "new_id" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Assign New Student Account (@{activeEmailDomain})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Assign login ID, nursing course, academic year, and batch.
                    Custom batches auto-save for future use.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSection("bulk_import")}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#7C3AED]"
                  >
                    Bulk Excel Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("all_students")}
                    className="cursor-pointer rounded-lg bg-[#F4F0FF] px-3 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-purple-100"
                  >
                    View All Students ({students.length}) →
                  </button>
                </div>
              </div>

              <form onSubmit={handleCreateStudent} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Student Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Priya Sharma"
                      value={studentName}
                      onChange={(e) => handleStudentNameChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="e.g., 9876543210"
                      value={studentPhone}
                      onChange={(e) => setStudentPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Personal Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g., priya@gmail.com"
                      value={studentPersonalEmail}
                      onChange={(e) => setStudentPersonalEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
                  <div className="md:col-span-2">
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Assigned LMS Email ID *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={`studentname@${activeEmailDomain}`}
                      value={studentAssignedEmail}
                      onChange={(e) => {
                        setEmailManuallyEdited(true);
                        setStudentAssignedEmail(e.target.value);
                      }}
                      className="w-full rounded-xl border border-purple-300 bg-[#F4F0FF] px-3.5 py-2.5 text-sm font-semibold text-[#5B21B6] outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Password *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Nursing Course *
                    </label>
                    <select
                      value={studentProgram}
                      onChange={(e) => setStudentProgram(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    >
                      {NURSING_PROGRAMS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Academic Year *
                    </label>
                    <select
                      value={studentYear}
                      onChange={(e) => setStudentYear(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    >
                      {ACADEMIC_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Batch (3-Year / 4-Year / Custom) *
                    </label>
                    <select
                      value={isAddingCustomBatch ? "__custom__" : studentBatch}
                      onChange={(e) => {
                        if (e.target.value === "__custom__") {
                          setIsAddingCustomBatch(true);
                        } else {
                          setIsAddingCustomBatch(false);
                          setStudentBatch(e.target.value);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
                    >
                      {availableBatches.map((b) => (
                        <option key={b} value={b}>
                          Batch {b}
                        </option>
                      ))}
                      <option value="__custom__">
                        + Add Custom Batch Manually...
                      </option>
                    </select>
                  </div>

                  {isAddingCustomBatch && (
                    <div className="md:col-span-2">
                      <label className="mb-1.5 block text-xs font-bold text-[#6D28D9]">
                        Type New Batch (Auto-saved for future students) *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., 2026-2030 or 2027-2030"
                        value={customBatchInput}
                        onChange={(e) => setCustomBatchInput(e.target.value)}
                        className="w-full rounded-xl border border-purple-300 bg-[#F4F0FF]/50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={creatingStudent}
                  className="min-h-[44px] cursor-pointer rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {creatingStudent
                    ? "Creating Student Account..."
                    : "+ Create Student Account & Save to ERP"}
                </button>
              </form>
            </div>
          )}

          {section === "all_students" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-purple-200 bg-[#F4F0FF]/50 p-4 sm:p-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#5B21B6]">
                      Auto-Promote Batch to Next Academic Year
                    </h2>
                    <p className="text-xs text-slate-600">
                      Promotes all <strong>Active</strong> students in the
                      selected batch automatically. Final-year students are
                      marked <strong>Passed</strong>; students marked{" "}
                      <strong>Repeated</strong> stay untouched.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={promoteBatch}
                      onChange={(e) => setPromoteBatch(e.target.value)}
                      className="rounded-xl border border-purple-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                    >
                      {availableBatches.map((b) => (
                        <option key={b} value={b}>
                          Batch {b}
                        </option>
                      ))}
                    </select>

                    <select
                      value={promoteFinalYear}
                      onChange={(e) =>
                        setPromoteFinalYear(
                          e.target.value as "3rd Year" | "4th Year",
                        )
                      }
                      className="rounded-xl border border-purple-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                    >
                      <option value="4th Year">
                        4-Year Degree (Default: 4th Year Final)
                      </option>
                      <option value="3rd Year">
                        3-Year Course (3rd Year Final)
                      </option>
                    </select>

                    <button
                      type="button"
                      disabled={promoting}
                      onClick={handlePromoteBatch}
                      className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                    >
                      {promoting ? "Promoting..." : "Promote Active Batch"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      All Students ({filteredStudents.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Click any student&apos;s name or Profile button to view
                      their XP, league, academic progress, and exam history.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSection("bulk_import")}
                      className="cursor-pointer rounded-xl bg-[#F4F0FF] px-3 py-2 text-xs font-bold text-[#6D28D9] hover:bg-purple-100"
                    >
                      Import / Export Excel
                    </button>
                    <input
                      type="search"
                      placeholder="Search Name, Phone, Email..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                    <select
                      value={studentBatchFilter}
                      onChange={(e) => setStudentBatchFilter(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      <option value="All">All Batches</option>
                      {availableBatches.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <select
                      value={studentStatusFilter}
                      onChange={(e) => setStudentStatusFilter(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      <option value="All">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="passed">Passed</option>
                      <option value="repeated">Repeated</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">
                          Student &amp; Display Name
                        </th>
                        <th className="px-4 py-3">Assigned ID</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Course / Year / Batch</th>
                        <th className="px-4 py-3">XP / League</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      <tr className="bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-700">
                          Universal Test Student
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-[#6D28D9]">
                          students@{activeEmailDomain}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">—</td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            All Years • Testing
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400">—</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-600">
                            Test
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold text-slate-400">
                          Built-in
                        </td>
                      </tr>

                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-4 py-8 text-center text-sm text-slate-500"
                          >
                            No matching students found.
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((st) => {
                          const status = st.academic_status || "active";
                          const { current } = getLeagueProgress(
                            st.total_xp ?? 0,
                          );
                          return (
                            <tr key={st.id} className="hover:bg-slate-50/60">
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => setProfileStudentId(st.id)}
                                  className="cursor-pointer text-left hover:underline"
                                >
                                  <p className="font-bold text-slate-900">
                                    {st.full_name}
                                  </p>
                                  {st.display_name &&
                                    st.display_name !== st.full_name && (
                                      <p className="text-[11px] text-[#6D28D9]">
                                        Display: {st.display_name}
                                      </p>
                                    )}
                                </button>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs font-bold text-[#6D28D9]">
                                {st.assigned_email}
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-700">
                                {st.phone}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <span className="font-semibold text-slate-900">
                                  {st.course_program}
                                </span>{" "}
                                • {st.academic_year}
                                <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                                  {st.batch || "2026-2030"}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${current.accentBg} ${current.accentText}`}
                                >
                                  {st.total_xp ?? 0} XP • {current.name}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                    status === "passed"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : status === "repeated"
                                        ? "bg-amber-100 text-amber-800"
                                        : "bg-blue-100 text-blue-800"
                                  }`}
                                >
                                  {status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setProfileStudentId(st.id)}
                                    className="cursor-pointer rounded-lg bg-[#F4F0FF] px-2.5 py-1 text-xs font-bold text-[#6D28D9]"
                                  >
                                    Profile
                                  </button>
                                  {effectivePerms.students.can_edit && (
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(st)}
                                      className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                                    >
                                      Edit
                                    </button>
                                  )}
                                  {effectivePerms.students.can_delete && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteStudent(st)}
                                      className="cursor-pointer text-xs font-semibold text-red-600 hover:underline"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === "faculty" && (
            <div className="space-y-6">
              {effectivePerms.faculty.can_create && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="mb-5 border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-slate-900">
                      Add New Faculty / Staff
                    </h2>
                    <p className="text-xs text-slate-500">
                      Assign a faculty login ID and map multiple nursing
                      departments, years, and subjects.
                    </p>
                  </div>

                  <form onSubmit={handleCreateTeacher} className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                          Staff Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g., Prof. Meera Deshmukh"
                          value={staffFullName}
                          onChange={(e) =>
                            handleStaffNameChange(e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                          Display Name (Shown on Portal) *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g., Prof. Deshmukh"
                          value={staffDisplayName}
                          onChange={(e) => setStaffDisplayName(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="e.g., 9876543210"
                          value={staffPhone}
                          onChange={(e) => setStaffPhone(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                          Personal Email *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="faculty@gmail.com"
                          value={staffPersonalEmail}
                          onChange={(e) =>
                            setStaffPersonalEmail(e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                          Assigned Email ID *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder={`faculty@${activeEmailDomain}`}
                          value={staffAssignedEmail}
                          onChange={(e) => {
                            setStaffEmailEdited(true);
                            setStaffAssignedEmail(e.target.value);
                          }}
                          className="w-full rounded-xl border border-purple-300 bg-[#F4F0FF] px-3.5 py-2.5 text-sm font-semibold text-[#5B21B6] outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                          Login Password *
                        </label>
                        <input
                          type="text"
                          required
                          minLength={6}
                          value={staffPassword}
                          onChange={(e) => setStaffPassword(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                          Designation
                        </label>
                        <input
                          type="text"
                          value={staffDesignation}
                          onChange={(e) => setStaffDesignation(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            Assigned Nursing Classes, Years &amp; Subjects
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Add multiple rows if this faculty teaches across
                            different programs.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={addAssignmentRow}
                          className="cursor-pointer rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                        >
                          + Add Another Class / Dept
                        </button>
                      </div>

                      <div className="space-y-3">
                        {assignments.map((row, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-1 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 md:grid-cols-12"
                          >
                            <div className="md:col-span-3">
                              <label className="mb-1 block text-[11px] font-bold text-slate-500">
                                Course / Department
                              </label>
                              <select
                                value={row.department}
                                onChange={(e) =>
                                  updateAssignmentDept(idx, e.target.value)
                                }
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                              >
                                {NURSING_DEPARTMENTS.map((d) => (
                                  <option key={d} value={d}>
                                    {d}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="md:col-span-4">
                              <label className="mb-1 block text-[11px] font-bold text-slate-500">
                                Years Taught (Select Multiple)
                              </label>
                              <div className="flex flex-wrap gap-1.5">
                                {ACADEMIC_YEARS.map((yr) => {
                                  const selected = row.years.includes(yr);
                                  return (
                                    <button
                                      key={yr}
                                      type="button"
                                      onClick={() =>
                                        toggleAssignmentYear(idx, yr)
                                      }
                                      className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                                        selected
                                          ? "bg-[#7C3AED] text-white"
                                          : "border border-slate-200 bg-slate-50 text-slate-600"
                                      }`}
                                    >
                                      {yr}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="md:col-span-4">
                              <label className="mb-1 block text-[11px] font-bold text-slate-500">
                                Subjects (Comma separated)
                              </label>
                              <input
                                type="text"
                                placeholder="e.g., Anatomy, Pharmacology, ICU Care"
                                value={row.subjects}
                                onChange={(e) =>
                                  updateAssignmentSubjects(idx, e.target.value)
                                }
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                              />
                            </div>

                            <div className="flex justify-end md:col-span-1">
                              {assignments.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeAssignmentRow(idx)}
                                  className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={creatingTeacher}
                      className="min-h-[44px] cursor-pointer rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {creatingTeacher
                        ? "Creating Faculty Account..."
                        : "+ Create Faculty Account"}
                    </button>
                  </form>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="mb-4 text-base font-bold text-slate-900">
                  All Faculty / Staff ({teachers.length})
                </h2>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">Staff Name</th>
                        <th className="px-4 py-3">Assigned Login ID</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">
                          Assigned Classes &amp; Subjects
                        </th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {teachers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-4 py-8 text-center text-sm text-slate-500"
                          >
                            No faculty accounts added yet.
                          </td>
                        </tr>
                      ) : (
                        teachers.map((t) => (
                          <tr key={t.id}>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setStaffModal({ type: "teacher", id: t.id })
                                }
                                className="cursor-pointer text-left hover:underline"
                              >
                                <p className="font-bold text-slate-900">
                                  {t.full_name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  Display: {t.display_name || t.full_name} •{" "}
                                  {t.designation}
                                </p>
                              </button>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#6D28D9]">
                              {t.assigned_email}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">
                              {t.phone}
                            </td>
                            <td className="px-4 py-3">
                              {t.assigned_classes &&
                              t.assigned_classes.length > 0 ? (
                                <div className="space-y-1">
                                  {t.assigned_classes.map((a, i) => (
                                    <div
                                      key={i}
                                      className="rounded-md bg-[#F4F0FF] px-2 py-1 text-[11px] text-[#5B21B6]"
                                    >
                                      <strong>{a.department}</strong> (
                                      {a.years.join(", ")})
                                      {a.subjects ? ` — ${a.subjects}` : ""}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-500">
                                  {t.department}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStaffModal({ type: "teacher", id: t.id })
                                  }
                                  className="cursor-pointer rounded-lg bg-[#F4F0FF] px-2.5 py-1 text-xs font-bold text-[#6D28D9]"
                                >
                                  Profile
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openTeacherEditModal(t)}
                                  className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                                >
                                  Edit Name
                                </button>
                                {effectivePerms.faculty.can_delete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTeacher(t)}
                                    className="cursor-pointer text-xs font-semibold text-red-600 hover:underline"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === "corrections" && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900">
                  New Student Requests from Teachers ({admissionRequests.length}
                  )
                </h2>
                <p className="mb-4 text-xs text-slate-500">
                  Verify teacher-submitted student details and click Approve to
                  generate their login ID automatically.
                </p>

                {admissionRequests.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                    No new student requests from faculty yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {admissionRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                req.status === "pending"
                                  ? "bg-amber-100 text-amber-800"
                                  : req.status === "approved"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-red-100 text-red-700"
                              }`}
                            >
                              {req.status}
                            </span>
                            <span className="text-xs text-slate-500">
                              By {req.teacher_name}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm font-bold text-slate-900">
                            {req.full_name} • {req.course_program} (
                            {req.academic_year}, Batch {req.batch})
                          </p>
                          <p className="text-xs text-slate-600">
                            Phone: {req.phone} • Email: {req.personal_email}
                          </p>
                          {req.notes && (
                            <p className="mt-1 text-xs text-slate-500">
                              Note: {req.notes}
                            </p>
                          )}
                        </div>

                        {req.status === "pending" &&
                          effectivePerms.corrections.can_approve && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleApproveAdmission(req)}
                                className="cursor-pointer rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                Verify &amp; Create Student ID
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectAdmission(req)}
                                className="cursor-pointer rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Student &amp; Faculty Name Correction Tickets (
                      {filteredCorrections.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Only Administrators can approve and apply name changes for
                      students and faculty.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(["all", "pending", "completed"] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setCorrectionFilter(tab)}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize transition ${
                          correctionFilter === tab
                            ? "bg-[#7C3AED] text-white"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredCorrections.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                    No name correction tickets in this view.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {filteredCorrections.map((req) => {
                      const fromFaculty = isTeacherTicket(req);
                      return (
                        <div
                          key={req.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  req.status === "pending"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {req.status}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  fromFaculty
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-purple-100 text-[#6D28D9]"
                                }`}
                              >
                                {fromFaculty ? "Faculty" : "Student"}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm font-bold text-slate-900">
                              {req.current_name} →{" "}
                              <span className="text-[#6D28D9]">
                                {req.requested_name}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {req.student_email}
                              {req.issue_details
                                ? ` • ${req.issue_details}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {req.status === "pending" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCorrectionAction(
                                      req,
                                      "completed",
                                      true,
                                    )
                                  }
                                  className="cursor-pointer rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                                >
                                  Apply Name &amp; Complete
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCorrectionAction(
                                      req,
                                      "completed",
                                      false,
                                    )
                                  }
                                  className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700"
                                >
                                  Mark Completed
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCorrectionAction(req, "pending", false)
                                }
                                className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                              >
                                Reopen
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === "subjects" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900">
                Subjects &amp; Modules ({filteredCourses.length})
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Create a subject and control whether it is visible to students.
              </p>

              {effectivePerms.courses.can_create && (
                <form
                  onSubmit={handleCreateSubject}
                  className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-4"
                >
                  <input
                    type="text"
                    required
                    placeholder="New subject name..."
                    value={subjectTitle}
                    onChange={(e) => setSubjectTitle(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                  <select
                    value={subjectDept}
                    onChange={(e) => setSubjectDept(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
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
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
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

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredCourses.map((course) => {
                  const count = lessons.filter(
                    (l) => l.course_id === course.id,
                  ).length;
                  const isSelected = course.id === selectedCourseId;
                  return (
                    <div
                      key={course.id}
                      onClick={() => setSelectedCourseId(course.id)}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        isSelected
                          ? "border-[#7C3AED] bg-[#F4F0FF]/40"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">
                            {course.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {course.category} • {course.academic_year} • {count}{" "}
                            items
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            course.is_published
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {course.is_published ? "Live" : "Hidden"}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        {effectivePerms.courses.can_edit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleVisibility(course);
                            }}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {course.is_published ? "Hide" : "Show"}
                          </button>
                        )}
                        {effectivePerms.materials.can_create && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCourseId(course.id);
                              setSection("materials");
                            }}
                            className="cursor-pointer rounded-lg bg-[#7C3AED] px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            + Add Material
                          </button>
                        )}
                        {effectivePerms.courses.can_delete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSubject(course);
                            }}
                            className="ml-auto cursor-pointer text-xs font-semibold text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === "materials" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Upload Videos, PDFs, Clinical Cases &amp; Notes
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pick a subject, select the material type, and paste your
                    link or notes.
                  </p>
                </div>

                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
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
              </div>

              {effectivePerms.materials.can_create && (
                <>
                  <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {MATERIAL_TYPES.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setMaterialType(item.value)}
                        className={`cursor-pointer rounded-xl border px-3 py-3 text-center text-xs font-bold transition ${
                          materialType === item.value
                            ? "border-[#7C3AED] bg-[#F4F0FF] text-[#5B21B6]"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleAddMaterial} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <input
                        type="text"
                        required
                        disabled={!selectedCourseId}
                        placeholder="Title for students (e.g., Vital Signs Demo)"
                        value={materialTitle}
                        onChange={(e) => setMaterialTitle(e.target.value)}
                        className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED] disabled:bg-slate-50"
                      />
                      <input
                        type="url"
                        disabled={!selectedCourseId}
                        placeholder={selectedTypeConfig.urlPlaceholder}
                        value={materialUrl}
                        onChange={(e) => setMaterialUrl(e.target.value)}
                        className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED] disabled:bg-slate-50"
                      />
                    </div>
                    <textarea
                      rows={3}
                      disabled={!selectedCourseId}
                      placeholder="Instructions, clinical case scenario, or written study notes..."
                      value={materialNotes}
                      onChange={(e) => setMaterialNotes(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED] disabled:bg-slate-50"
                    />
                    <button
                      type="submit"
                      disabled={savingMaterial || !selectedCourseId}
                      className="min-h-[44px] cursor-pointer rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {savingMaterial
                        ? "Saving..."
                        : `+ Add to ${activeSubject?.title || "Subject"}`}
                    </button>
                  </form>
                </>
              )}

              {activeSubject && (
                <div className="mt-6 border-t border-slate-100 pt-5">
                  <h3 className="mb-3 text-xs font-bold tracking-wider text-slate-400 uppercase">
                    Materials in “{activeSubject.title}” (
                    {activeMaterials.length})
                  </h3>
                  {activeMaterials.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No study materials added yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeMaterials.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm"
                        >
                          <div className="min-w-0">
                            <span className="mr-2 text-xs font-bold text-slate-400">
                              {idx + 1}.
                            </span>
                            <span className="font-bold text-slate-900">
                              {item.title}
                            </span>
                            <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 uppercase">
                              {item.content_type.replace("_", " ")}
                            </span>
                          </div>
                          {effectivePerms.materials.can_delete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMaterial(item)}
                              className="cursor-pointer text-xs font-semibold text-red-600 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {section === "sessions" && (
            <SessionsModule
              initialSessions={initialSessions}
              canManage={effectivePerms.sessions.can_manage}
              onNotify={notify}
            />
          )}

          {section === "rbac" && (
            <RbacModule
              currentUserRole={adminRole}
              canManageRbac={effectivePerms.rbac.can_manage}
              initialRolePermissions={initialRolePermissions}
              initialAdmins={initialAdmins}
              allUsers={[
                ...initialAdmins
                  .filter((a) => a.auth_user_id)
                  .map((a) => ({
                    authUserId: a.auth_user_id!,
                    name: a.full_name,
                    email: a.email,
                    role: a.role as AppRole,
                  })),
                ...teachers
                  .filter((t) => t.auth_user_id)
                  .map((t) => ({
                    authUserId: t.auth_user_id!,
                    name: t.full_name,
                    email: t.assigned_email,
                    role: "teacher" as AppRole,
                  })),
                ...students
                  .filter((s) => s.auth_user_id)
                  .map((s) => ({
                    authUserId: s.auth_user_id!,
                    name: s.full_name,
                    email: s.assigned_email,
                    role: "student" as AppRole,
                  })),
              ]}
              onOpenAdminProfile={(id) => setStaffModal({ type: "admin", id })}
              onNotify={notify}
            />
          )}

          {section === "audit_logs" && (
            <AuditLogsModule
              initialLogs={initialAuditLogs}
              activeSessionsCount={
                initialSessions.filter((s) => s.status === "active").length
              }
            />
          )}

          {section === "settings" && (
            <div className="space-y-6">
              {/* Direct Name & Contact Edit Card for Admin / Super Admin */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="mb-4 border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">
                    Update Administrator Name &amp; Contact
                  </h2>
                  <p className="text-xs text-slate-500">
                    Administrators and Super Administrators can update their
                    display name directly without approval.
                  </p>
                </div>
                <form
                  onSubmit={handleSaveOwnAdminProfile}
                  className="grid grid-cols-1 items-end gap-4 md:grid-cols-3"
                >
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={editAdminNameInput}
                      onChange={(e) => setEditAdminNameInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Contact Number
                    </label>
                    <input
                      type="tel"
                      value={editAdminPhoneInput}
                      onChange={(e) => setEditAdminPhoneInput(e.target.value)}
                      placeholder="e.g., 9876543210"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <button
                      type="submit"
                      disabled={savingAdminProfile}
                      className="min-h-[42px] w-full cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                    >
                      {savingAdminProfile ? "Saving..." : "Save Name & Contact"}
                    </button>
                  </div>
                </form>
              </div>

              <AccountSettingsPanel
                role={adminRole}
                recordId={adminRecordId}
                fullName={adminDisplayName}
                email={adminEmail}
                phone={adminPhone}
                codeOrClass={adminCode}
                avatarUrl={adminAvatarUrl}
                permissions={effectivePerms}
                mySessions={myAdminSessions}
                onAvatarUpdated={(url) => setAdminAvatarUrl(url)}
                onNotify={notify}
              />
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
          role={adminRole === "super_admin" ? "super_admin" : "admin"}
          userName={adminDisplayName}
          onNavigate={(target) => setSection(target as AdminSection)}
        />
      </div>

      <StudentProfileModal
        studentId={profileStudentId}
        viewerRole="admin"
        onClose={() => setProfileStudentId(null)}
        onXpUpdated={() => router.refresh()}
      />

      <StaffProfileModal
        staffType={staffModal?.type ?? null}
        recordOrAuthId={staffModal?.id ?? null}
        onClose={() => setStaffModal(null)}
      />

      {/* EDIT STUDENT MODAL */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Student &amp; Academic Status
                </h2>
                <p className="font-mono text-xs text-[#6D28D9]">
                  {editingStudent.assigned_email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="cursor-pointer rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStudentEdit} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Official Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    LMS Display Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="w-full rounded-xl border border-purple-300 bg-[#F4F0FF]/50 px-3 py-2 text-sm font-semibold text-[#5B21B6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Personal Email
                  </label>
                  <input
                    type="email"
                    value={editPersonalEmail}
                    onChange={(e) => setEditPersonalEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Nursing Course
                  </label>
                  <select
                    value={editProgram}
                    onChange={(e) => setEditProgram(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                  >
                    {NURSING_PROGRAMS.map((d) => (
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
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                  >
                    {ACADEMIC_YEARS.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Batch (Migrate if repeated)
                  </label>
                  <select
                    value={editBatch}
                    onChange={(e) => setEditBatch(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                  >
                    {availableBatches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Academic Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["active", "repeated", "passed"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEditStatus(st)}
                      className={`cursor-pointer rounded-xl border py-2 text-xs font-bold capitalize ${
                        editStatus === st
                          ? "border-[#7C3AED] bg-[#F4F0FF] text-[#5B21B6]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT FACULTY NAME MODAL (ADMIN / SUPER ADMIN ONLY) */}
      {editingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Faculty Name
                </h2>
                <p className="font-mono text-xs text-[#6D28D9]">
                  {editingTeacher.assigned_email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="cursor-pointer rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTeacherNameEdit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Official Full Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={editTeacherFullName}
                  onChange={(e) => setEditTeacherFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Portal Display Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={editTeacherDisplayName}
                  onChange={(e) => setEditTeacherDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-purple-300 bg-[#F4F0FF]/50 px-3.5 py-2 text-sm font-semibold text-[#5B21B6] outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTeacher(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTeacherEdit}
                  className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  {savingTeacherEdit ? "Saving..." : "Save Faculty Name"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
