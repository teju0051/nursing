import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEffectivePermissions, getServiceClient } from "@/lib/security";
import { getNoticesAction } from "@/app/actions/commercial";
import type { AppRole } from "@/lib/rbac-config";
import StudentLmsClient from "./StudentLmsClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Student LMS", // Change to "Faculty Portal" or "Student LMS"
  robots: { index: false, follow: false },
};
async function StudentContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const service = getServiceClient();
  const db = service ?? supabase;

  const [
    { data: profile },
    byAuthRes,
    { data: courses },
    { data: lessons },
    { data: corrections },
    { data: timetable },
    notices,
  ] = await Promise.all([
    supabase.from("profiles").select("role, email").eq("id", user.id).single(),
    db.from("students").select("*").eq("auth_user_id", user.id).maybeSingle(),
    supabase
      .from("courses")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("lessons")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("correction_requests")
      .select("*")
      .eq("auth_user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("timetable_entries")
      .select("*")
      .order("lecture_date", { ascending: true })
      .order("start_time", { ascending: true }),
    getNoticesAction(),
  ]);

  let studentRecord = byAuthRes.data;
  const lookupEmail = profile?.email || user.email;
  if (!studentRecord && lookupEmail) {
    const byEmailRes = await db
      .from("students")
      .select("*")
      .ilike("assigned_email", lookupEmail)
      .maybeSingle();
    studentRecord = byEmailRes.data;
  }

  let completedLessonIds: string[] = [];
  let examsAttempted = 0;
  if (studentRecord?.id) {
    const [{ data: prog }, { count: examCount }] = await Promise.all([
      db
        .from("student_lesson_progress")
        .select("lesson_id")
        .eq("student_id", studentRecord.id),
      db
        .from("student_exam_results")
        .select("id", { count: "exact", head: true })
        .eq("student_id", studentRecord.id),
    ]);
    completedLessonIds = (prog ?? []).map((p) => p.lesson_id);
    examsAttempted = examCount ?? 0;
  }

  const role = (profile?.role || "student") as AppRole;
  const permissions = await getEffectivePermissions(user.id, role);
  const { data: mySessions } = service
    ? await service
        .from("user_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30)
    : { data: [] };

  const displayName =
    studentRecord?.display_name || studentRecord?.full_name || "MGM Student";
  const meta = studentRecord
    ? `${studentRecord.course_program} • ${studentRecord.academic_year}`
    : "Nursing LMS";

  return (
    <StudentLmsClient
      isAdminPreview={
        role === "admin" || role === "super_admin" || role === "teacher"
      }
      authUserId={user.id}
      studentId={studentRecord?.id ?? null}
      studentEmail={profile?.email || user.email || ""}
      studentName={displayName}
      studentMeta={meta}
      studentAvatarUrl={studentRecord?.avatar_url ?? ""}
      studentPhone={studentRecord?.phone ?? ""}
      studentBatch={studentRecord?.batch ?? "2026-2030"}
      studentJoinedAt={studentRecord?.created_at ?? ""}
      examsAttempted={examsAttempted}
      studentClassInfo={
        studentRecord
          ? {
              courseProgram: studentRecord.course_program,
              academicYear: studentRecord.academic_year,
              division: studentRecord.division || "A",
            }
          : undefined
      }
      permissions={permissions}
      mySessions={mySessions ?? []}
      initialNotices={notices}
      initialXp={studentRecord?.total_xp ?? 0}
      initialCompletedLessonIds={completedLessonIds}
      courses={courses ?? []}
      lessons={lessons ?? []}
      initialCorrections={corrections ?? []}
      initialTimetable={timetable ?? []}
    />
  );
}

export default function StudentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center bg-white text-sm font-medium text-slate-600">
          Loading Nursing Student LMS...
        </div>
      }
    >
      <StudentContent />
    </Suspense>
  );
}
