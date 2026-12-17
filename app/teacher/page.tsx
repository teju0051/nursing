import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEffectivePermissions, getServiceClient } from "@/lib/security";
import { getNoticesAction } from "@/app/actions/commercial";
import type { AppRole } from "@/lib/rbac-config";
import TeacherDashboardClient from "./TeacherDashboardClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Faculty Portal", // Change to "Faculty Portal" or "Student LMS"
  robots: { index: false, follow: false },
};
async function TeacherContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    { data: profile },
    { data: teacherRecord },
    { data: courses },
    { data: lessons },
    { data: students },
    { data: myRequests },
    { data: timetable },
    { data: myCorrections },
    notices,
  ] = await Promise.all([
    supabase.from("profiles").select("role, email").eq("id", user.id).single(),
    supabase
      .from("teachers")
      .select("*")
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("courses")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("lessons")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("students")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("student_admission_requests")
      .select("*")
      .eq("requested_by_user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("timetable_entries")
      .select("*")
      .order("lecture_date", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase
      .from("correction_requests")
      .select("*")
      .eq("auth_user_id", user.id)
      .order("created_at", { ascending: false }),
    getNoticesAction(),
  ]);

  if (
    profile?.role !== "teacher" &&
    profile?.role !== "admin" &&
    profile?.role !== "super_admin"
  ) {
    redirect("/student");
  }

  const role = profile.role as AppRole;
  const permissions = await getEffectivePermissions(user.id, role);
  const service = getServiceClient();
  const { data: mySessions } = service
    ? await service
        .from("user_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30)
    : { data: [] };

  const resolvedTeacherCode =
    teacherRecord?.teacher_code?.trim() ||
    (teacherRecord?.id
      ? `FAC-${teacherRecord.id.slice(0, 6).toUpperCase()}`
      : "FAC-001");

  return (
    <TeacherDashboardClient
      isAdminPreview={role === "admin" || role === "super_admin"}
      authUserId={user.id}
      teacherRecordId={teacherRecord?.id ?? null}
      teacherCode={resolvedTeacherCode}
      teacherAvatarUrl={teacherRecord?.avatar_url ?? ""}
      teacherPhone={teacherRecord?.phone ?? ""}
      teacherEmail={profile?.email || user.email || ""}
      teacherName={
        teacherRecord?.display_name || teacherRecord?.full_name || "MGM Faculty"
      }
      teacherMeta={
        teacherRecord
          ? `${teacherRecord.designation} • ${teacherRecord.department}`
          : profile?.email || "Faculty Portal"
      }
      teacherJoinedAt={teacherRecord?.created_at ?? ""}
      teacherAssignedClasses={teacherRecord?.assigned_classes ?? []}
      permissions={permissions}
      mySessions={mySessions ?? []}
      initialNotices={notices}
      initialCorrections={myCorrections ?? []}
      initialCourses={courses ?? []}
      initialLessons={lessons ?? []}
      initialStudents={students ?? []}
      initialRequests={myRequests ?? []}
      initialTimetable={timetable ?? []}
    />
  );
}

export default function TeacherPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center bg-white text-sm font-medium text-slate-600">
          Loading Nursing Faculty Portal...
        </div>
      }
    >
      <TeacherContent />
    </Suspense>
  );
}
