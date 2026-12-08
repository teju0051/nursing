"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  createStudentAccountAction,
  deleteStudentAccountAction,
  updateCorrectionStatusAction,
  updateStudentAccountAction,
} from "./actions";

const MGM_LOGO_URL = "https://mgmccsitcoc.org/images/logo.png";
const COMPANY_LOGO_URL =
  "https://teju0051.github.io/Assets/zentehc-remove-bg.png";
const COMPANY_SITE_URL = "https://zen-tech.vercel.app/";
const EMAIL_DOMAIN = "mgmccsitcoc.com";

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
  is_active: boolean;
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

type AdminSection =
  | "dashboard"
  | "new_id"
  | "all_students"
  | "corrections"
  | "subjects"
  | "materials";

const DEPARTMENTS = [
  "Nursing Fundamentals",
  "Medical-Surgical Nursing",
  "Clinical Case Study",
  "Obstetrics & Gynecology",
  "Pediatric Nursing",
  "Community Health",
  "Anatomy & Physiology",
  "Pharmacology",
];

const NURSING_COURSES = [
  "B.Sc. Nursing",
  "GNM (General Nursing & Midwifery)",
  "ANM (Auxiliary Nurse Midwifery)",
  "Post Basic B.Sc. Nursing",
  "M.Sc. Nursing",
];

const ACADEMIC_YEARS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "All Years",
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

function slugifyStudentEmail(name: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, "")
    .replace(/\s+/g, ".");
  return clean ? `${clean}@${EMAIL_DOMAIN}` : "";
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
  }
}

export default function AdminDashboardClient({
  adminEmail,
  initialCourses,
  initialLessons,
  initialStudents,
  initialCorrections = [],
}: {
  adminEmail: string;
  initialCourses: Course[];
  initialLessons: Lesson[];
  initialStudents: StudentRecord[];
  initialCorrections?: CorrectionRequest[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [section, setSection] = useState<AdminSection>("dashboard");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [correctionFilter, setCorrectionFilter] = useState<
    "all" | "pending" | "completed"
  >("all");

  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [lessons, setLessons] = useState<Lesson[]>(initialLessons);
  const [students, setStudents] = useState<StudentRecord[]>(initialStudents);
  const [corrections, setCorrections] =
    useState<CorrectionRequest[]>(initialCorrections);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourses[0]?.id ?? "",
  );

  // Student Creation Form
  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [studentPersonalEmail, setStudentPersonalEmail] = useState("");
  const [studentAssignedEmail, setStudentAssignedEmail] = useState("");
  const [emailManuallyEdited, setEmailManuallyEdited] = useState(false);
  const [studentPassword, setStudentPassword] = useState("Student@123");
  const [studentYear, setStudentYear] = useState("1st Year");
  const [studentProgram, setStudentProgram] = useState(NURSING_COURSES[0]);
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
  const [editProgram, setEditProgram] = useState(NURSING_COURSES[0]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Subject Creation Form
  const [subjectTitle, setSubjectTitle] = useState("");
  const [subjectDept, setSubjectDept] = useState(DEPARTMENTS[0]);
  const [subjectYear, setSubjectYear] = useState(ACADEMIC_YEARS[0]);
  const [subjectDesc, setSubjectDesc] = useState("");
  const [savingSubject, setSavingSubject] = useState(false);

  // Material Creation Form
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
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function handleStudentNameChange(val: string) {
    setStudentName(val);
    if (!emailManuallyEdited) {
      setStudentAssignedEmail(slugifyStudentEmail(val));
    }
  }

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!studentName.trim() || !studentAssignedEmail.trim()) return;
    setCreatingStudent(true);

    const finalEmail = studentAssignedEmail.includes("@")
      ? studentAssignedEmail.trim().toLowerCase()
      : `${studentAssignedEmail.trim().toLowerCase()}@${EMAIL_DOMAIN}`;

    const res = await createStudentAccountAction({
      fullName: studentName,
      phone: studentPhone,
      personalEmail: studentPersonalEmail,
      assignedEmail: finalEmail,
      password: studentPassword,
      academicYear: studentYear,
      courseProgram: studentProgram,
    });

    setCreatingStudent(false);

    if (res.error || !res.student) {
      notify("error", res.error || "Could not create student account.");
      return;
    }

    setStudents((prev) => [res.student as StudentRecord, ...prev]);
    setStudentName("");
    setStudentPhone("");
    setStudentPersonalEmail("");
    setStudentAssignedEmail("");
    setEmailManuallyEdited(false);
    setStudentPassword("Student@123");
    notify(
      "success",
      `Student ID created! Login: ${finalEmail} | Password: ${studentPassword}`,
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
    notify("success", `Updated details for ${editFullName}.`);
  }

  async function handleDeleteStudent(student: StudentRecord) {
    if (
      !window.confirm(
        `Remove ${student.full_name} (${student.assigned_email}) and revoke their login?`,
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
    notify("success", `${student.full_name} removed from ERP.`);
  }

  async function handleCorrectionAction(
    req: CorrectionRequest,
    nextStatus: "pending" | "completed",
    applyName: boolean,
  ) {
    const res = await updateCorrectionStatusAction(
      req.id,
      nextStatus,
      applyName
        ? { studentId: req.student_id, requestedName: req.requested_name }
        : undefined,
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
      const updated = res.updatedStudent as StudentRecord;
      setStudents((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s)),
      );
    }

    notify(
      "success",
      applyName
        ? `Updated name to "${req.requested_name}" and marked ticket completed.`
        : nextStatus === "completed"
          ? "Ticket marked as completed."
          : "Ticket reopened as pending.",
    );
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
        description: subjectDesc.trim(),
        is_published: true,
      })
      .select()
      .single();

    setSavingSubject(false);
    if (error || !data) {
      notify("error", "Could not create subject. Please try again.");
      return;
    }

    setCourses((prev) => [data, ...prev]);
    setSelectedCourseId(data.id);
    setSubjectTitle("");
    setSubjectDesc("");
    setSection("materials");
    notify(
      "success",
      `"${data.title}" published! Add videos, PDFs, or case notes below.`,
    );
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
    if (
      !window.confirm(
        `Delete "${course.title}" and all study materials inside it?`,
      )
    ) {
      return;
    }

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
  const pendingCorrectionsCount = corrections.filter(
    (c) => c.status === "pending",
  ).length;

  const videoCount = lessons.filter((l) => l.content_type === "video").length;
  const pdfCount = lessons.filter((l) => l.content_type === "pdf").length;
  const caseCount = lessons.filter(
    (l) => l.content_type === "case_study",
  ).length;
  const notesCount = lessons.filter((l) => l.content_type === "notes").length;

  const yearStudentStats = useMemo(() => {
    const years = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
    return years.map((yr) => ({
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

  const activeSubject = courses.find((c) => c.id === selectedCourseId) || null;
  const activeMaterials = lessons.filter(
    (l) => l.course_id === selectedCourseId,
  );
  const selectedTypeConfig =
    MATERIAL_TYPES.find((m) => m.value === materialType) || MATERIAL_TYPES[0];

  const filteredStudents = useMemo(() => {
    const q = (studentSearch || search).trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        (s.display_name || "").toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.personal_email.toLowerCase().includes(q) ||
        s.assigned_email.toLowerCase().includes(q) ||
        s.course_program.toLowerCase().includes(q) ||
        s.academic_year.toLowerCase().includes(q),
    );
  }, [students, studentSearch, search]);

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

  const navItems: {
    id: AdminSection;
    label: string;
    count: number | null;
    highlight?: boolean;
  }[] = [
    { id: "dashboard", label: "Dashboard", count: null },
    { id: "new_id", label: "New ID Creation", count: null },
    { id: "all_students", label: "All Students", count: students.length },
    {
      id: "corrections",
      label: "Corrections",
      count: pendingCorrectionsCount,
      highlight: pendingCorrectionsCount > 0,
    },
    { id: "subjects", label: "Subjects", count: courses.length },
    { id: "materials", label: "Study Material", count: lessons.length },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC] text-slate-900">
      {/* LEFT SIDEBAR: Fixed, Non-Scrollable, Collapses to Pure Icons */}
      <aside
        className={`flex h-full shrink-0 flex-col justify-between overflow-hidden border-r border-slate-200 bg-white transition-all duration-200 ${
          leftCollapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div>
          <div className="flex h-16 items-center justify-between border-b border-slate-100 px-3.5">
            {!leftCollapsed && (
              <img
                src={MGM_LOGO_URL}
                alt="MGM Logo"
                className="h-10 w-auto max-w-[165px] object-contain"
              />
            )}
            <button
              type="button"
              onClick={() => setLeftCollapsed((prev) => !prev)}
              title={leftCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 ${
                leftCollapsed ? "mx-auto" : ""
              }`}
            >
              {leftCollapsed ? (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="13 17 18 12 13 7" />
                  <polyline points="6 17 11 12 6 7" />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="11 17 6 12 11 7" />
                  <polyline points="18 17 13 12 18 7" />
                </svg>
              )}
            </button>
          </div>

          <nav className="mt-4 space-y-1.5 px-2.5">
            {navItems.map((item) => {
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  title={item.label}
                  className={`relative flex w-full cursor-pointer items-center rounded-xl py-3 text-sm font-semibold transition ${
                    leftCollapsed
                      ? "justify-center px-0"
                      : "justify-between px-3.5"
                  } ${
                    isActive
                      ? "bg-[#F4F0FF] text-[#6D28D9]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <NavIcon id={item.id} />
                    {!leftCollapsed && (
                      <span className="whitespace-nowrap">{item.label}</span>
                    )}
                  </div>

                  {!leftCollapsed && item.count !== null && (
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        item.highlight
                          ? "bg-rose-600 text-white"
                          : isActive
                            ? "bg-[#7C3AED] text-white"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}

                  {leftCollapsed && item.highlight && (
                    <span className="absolute top-2 right-3 h-2 w-2 rounded-full bg-rose-600" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-slate-100 p-3">
          <Link
            href="/student"
            target="_blank"
            title="Preview Student LMS"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold whitespace-nowrap text-slate-800 transition hover:bg-slate-50"
          >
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
            {!leftCollapsed && <span>Student View</span>}
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-3 py-2.5 text-xs font-semibold whitespace-nowrap text-white transition hover:bg-slate-800"
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            {!leftCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE: Full Width, Scrollable */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6">
          <div className="relative max-w-md flex-1">
            <input
              type="search"
              placeholder="Quick search students, tickets, or subjects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div className="flex shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={() => setSection("new_id")}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#6D28D9]"
            >
              <span>+</span>
              <span>New ID Creation</span>
            </button>

            <div className="flex items-center gap-2.5 border-l border-slate-200 pl-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7C3AED] text-xs font-bold text-white">
                AD
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-bold text-slate-900">MGM Admin</p>
                <p className="text-[11px] text-slate-500">{adminEmail}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto p-6">
          {banner && (
            <div
              className={`mb-5 flex items-center justify-between rounded-2xl px-5 py-3.5 text-sm font-semibold text-white ${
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

          {/* Greeting Row */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {section === "dashboard"
                  ? "Welcome Back, Admin"
                  : section === "new_id"
                    ? "New ID Creation"
                    : section === "all_students"
                      ? "All Students Directory"
                      : section === "corrections"
                        ? "Name & Profile Corrections"
                        : section === "subjects"
                          ? "Subjects & Curriculum"
                          : "Study Materials & Uploads"}
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">
                MGM Nursing ERP &amp; LMS — enterprise academic and learning
                administration.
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

          {/* =========================================================
              TAB 1: DASHBOARD (PURE ANALYTICS & STATS)
          ========================================================= */}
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
                      Active IDs
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setSection("corrections")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#7C3AED] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#EC4899]/70" />
                  <p className="relative text-xs font-medium text-purple-100">
                    Correction Tickets
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">
                      {pendingCorrectionsCount}
                    </span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      Pending
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setSection("subjects")}
                  className="relative cursor-pointer overflow-hidden rounded-2xl bg-[#2563EB] p-5 text-white transition hover:scale-[1.01]"
                >
                  <div className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-[#14B8A6]" />
                  <p className="relative text-xs font-medium text-blue-100">
                    Total Subjects
                  </p>
                  <div className="relative mt-3 flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold">{courses.length}</span>
                    <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                      {liveCoursesCount} Live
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
                      {videoCount} Videos
                    </span>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-4">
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

                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-8">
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

                  <div className="grid h-48 grid-cols-4 items-end gap-6 pt-6">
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
                          <div className="flex h-full items-end gap-2">
                            <div className="flex h-full flex-col items-center justify-end">
                              <span className="mb-1 text-[11px] font-bold text-[#6D28D9]">
                                {item.students}
                              </span>
                              <div
                                className="w-7 rounded-t-lg bg-[#7C3AED] transition-all sm:w-9"
                                style={{ height: `${stHeight}%` }}
                              />
                            </div>
                            <div className="flex h-full flex-col items-center justify-end">
                              <span className="mb-1 text-[11px] font-bold text-[#2563EB]">
                                {item.subjects}
                              </span>
                              <div
                                className="w-7 rounded-t-lg bg-[#2563EB] transition-all sm:w-9"
                                style={{ height: `${subHeight}%` }}
                              />
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-slate-600">
                            {item.year}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-4">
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

                <div className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-4">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Recent Students
                      </h2>
                      <p className="text-xs text-slate-500">
                        Latest assigned @mgmccsitcoc.com IDs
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
                    <div className="space-y-3">
                      {students.slice(0, 4).map((st) => (
                        <div
                          key={st.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {st.display_name || st.full_name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[#6D28D9]">
                              {st.assigned_email}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">
                            {st.academic_year}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-4">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Pending Corrections
                      </h2>
                      <p className="text-xs text-slate-500">
                        Student name change tickets
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection("corrections")}
                      className="cursor-pointer text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      Open Tickets →
                    </button>
                  </div>

                  {corrections.filter((c) => c.status === "pending").length ===
                  0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      All clear! No pending correction requests.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {corrections
                        .filter((c) => c.status === "pending")
                        .slice(0, 4)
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

          {/* =========================================================
              TAB 2: NEW ID CREATION (FORM ONLY)
          ========================================================= */}
          {section === "new_id" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Assign New Student Account (@mgmccsitcoc.com)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Creates a real login ID and saves the student&apos;s
                    academic details in All Students.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection("all_students")}
                  className="cursor-pointer rounded-lg bg-[#F4F0FF] px-3 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-purple-100"
                >
                  View All Students ({students.length}) →
                </button>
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
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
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
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Original Personal Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g., priya.sharma@gmail.com"
                      value={studentPersonalEmail}
                      onChange={(e) => setStudentPersonalEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Assigned LMS Email ID *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="studentname@mgmccsitcoc.com"
                      value={studentAssignedEmail}
                      onChange={(e) => {
                        setEmailManuallyEdited(true);
                        setStudentAssignedEmail(e.target.value);
                      }}
                      className="w-full rounded-xl border border-purple-300 bg-[#F4F0FF] px-3.5 py-2.5 text-sm font-semibold text-[#5B21B6] placeholder:text-purple-400 outline-none focus:border-[#7C3AED]"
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
                      placeholder="Min 6 characters"
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
                    />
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
                      {ACADEMIC_YEARS.filter((y) => y !== "All Years").map(
                        (yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Course / Program *
                    </label>
                    <select
                      value={studentProgram}
                      onChange={(e) => setStudentProgram(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                    >
                      {NURSING_COURSES.map((prog) => (
                        <option key={prog} value={prog}>
                          {prog}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingStudent}
                  className="cursor-pointer rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {creatingStudent
                    ? "Creating Student Account..."
                    : "+ Create Student Account & Save to ERP"}
                </button>
              </form>
            </div>
          )}

          {/* =========================================================
              TAB 3: ALL STUDENTS (DEDICATED DIRECTORY + SEARCH + FULL EDIT)
          ========================================================= */}
          {section === "all_students" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    All Students ({filteredStudents.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Search by student name, phone number, or email. Click Edit
                    to update official or LMS display names.
                  </p>
                </div>

                <div className="flex w-full max-w-md items-center gap-2">
                  <input
                    type="search"
                    placeholder="Search by Name, Phone No., or Email..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">
                        Official Name &amp; LMS Display
                      </th>
                      <th className="px-4 py-3">Assigned Login ID</th>
                      <th className="px-4 py-3">Personal Email</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Year &amp; Course</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    <tr className="bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        Universal Test Student
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[#6D28D9]">
                        students@mgmccsitcoc.com
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        Default Testing Account
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">—</td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          All Years • Testing
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold text-slate-400">
                        Built-in
                      </td>
                    </tr>

                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-sm text-slate-500"
                        >
                          No matching students found.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">
                              {st.full_name}
                            </p>
                            {st.display_name &&
                              st.display_name !== st.full_name && (
                                <p className="text-[11px] font-medium text-[#6D28D9]">
                                  LMS Display: {st.display_name}
                                </p>
                              )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-[#6D28D9]">
                            {st.assigned_email}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {st.personal_email}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-slate-700">
                            {st.phone}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-md bg-[#F4F0FF] px-2.5 py-1 text-xs font-semibold text-[#6D28D9]">
                              {st.academic_year} • {st.course_program}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(st)}
                                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(st)}
                                className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 4: CORRECTIONS (STUDENT NAME CHANGE TICKETS)
          ========================================================= */}
          {section === "corrections" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Correction Tickets ({filteredCorrections.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review student naming or profile fix requests submitted from
                    their Settings page.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {(["all", "pending", "completed"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setCorrectionFilter(tab)}
                      className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize transition ${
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
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                  No correction tickets found in this view.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCorrections.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              req.status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {req.status}
                          </span>
                          <span className="font-mono text-xs font-semibold text-slate-500">
                            {req.student_email}
                          </span>
                        </div>

                        <p className="mt-2 text-sm font-bold text-slate-900">
                          Current:{" "}
                          <span className="font-normal text-slate-600">
                            {req.current_name}
                          </span>{" "}
                          → Requested:{" "}
                          <span className="text-[#6D28D9]">
                            {req.requested_name}
                          </span>
                        </p>

                        {req.issue_details && (
                          <p className="mt-1 text-xs text-slate-600">
                            Note: {req.issue_details}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {req.status === "pending" ? (
                          <>
                            {req.student_id && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCorrectionAction(req, "completed", true)
                                }
                                className="cursor-pointer rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                              >
                                Apply Name &amp; Complete
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleCorrectionAction(req, "completed", false)
                              }
                              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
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
                            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Reopen Ticket
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 5: SUBJECTS MANAGEMENT
          ========================================================= */}
          {section === "subjects" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-900">
                Subjects &amp; Modules ({filteredCourses.length})
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Create a subject and control whether it is visible to students.
              </p>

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
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
                />
                <select
                  value={subjectDept}
                  onChange={(e) => setSubjectDept(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={subjectYear}
                  onChange={(e) => setSubjectYear(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                >
                  {ACADEMIC_YEARS.map((y) => (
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
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 6: STUDY MATERIALS & UPLOADS
          ========================================================= */}
          {section === "materials" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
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

              <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {MATERIAL_TYPES.map((item) => {
                  const chosen = materialType === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setMaterialType(item.value)}
                      className={`cursor-pointer rounded-xl border px-3 py-3 text-center text-xs font-bold transition ${
                        chosen
                          ? "border-[#7C3AED] bg-[#F4F0FF] text-[#5B21B6]"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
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
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED] disabled:bg-slate-50"
                  />
                  <input
                    type="url"
                    disabled={!selectedCourseId}
                    placeholder={selectedTypeConfig.urlPlaceholder}
                    value={materialUrl}
                    onChange={(e) => setMaterialUrl(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED] disabled:bg-slate-50"
                  />
                </div>

                <textarea
                  rows={3}
                  disabled={!selectedCourseId}
                  placeholder="Instructions, clinical case scenario, or written study notes..."
                  value={materialNotes}
                  onChange={(e) => setMaterialNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED] disabled:bg-slate-50"
                />

                <button
                  type="submit"
                  disabled={savingMaterial || !selectedCourseId}
                  className="cursor-pointer rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingMaterial
                    ? "Saving..."
                    : `+ Add to ${activeSubject?.title || "Subject"}`}
                </button>
              </form>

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
                          <button
                            type="button"
                            onClick={() => handleDeleteMaterial(item)}
                            className="cursor-pointer text-xs font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        {/* Fixed Footer */}
        <footer className="flex h-12 shrink-0 items-center justify-center gap-2.5 border-t border-slate-200 bg-white px-6 text-xs font-medium text-slate-600">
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

      {/* EDIT STUDENT MODAL (Full Admin Editing Rights) */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Student Details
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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Official Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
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
                    className="w-full rounded-xl border border-purple-300 bg-[#F4F0FF]/50 px-3.5 py-2.5 text-sm font-semibold text-[#5B21B6] outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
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
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Academic Year
                  </label>
                  <select
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                  >
                    {ACADEMIC_YEARS.filter((y) => y !== "All Years").map(
                      (yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Course / Program
                  </label>
                  <select
                    value={editProgram}
                    onChange={(e) => setEditProgram(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#7C3AED]"
                  >
                    {NURSING_COURSES.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
