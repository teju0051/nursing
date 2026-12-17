import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEffectivePermissions, getServiceClient } from "@/lib/security";
import {
  getCollegeSettingsAction,
  getNoticesAction,
} from "@/app/actions/commercial";
import type { AppRole } from "@/lib/rbac-config";
import AdminDashboardClient from "./AdminDashboardClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin ERP", // Change to "Faculty Portal" or "Student LMS"
  robots: { index: false, follow: false },
};
async function AdminContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin" && profile?.role !== "super_admin") {
    redirect(profile?.role === "teacher" ? "/teacher" : "/student");
  }

  const role = profile.role as AppRole;
  const service = getServiceClient();
  const permissions = await getEffectivePermissions(user.id, role);

  const [
    { data: courses },
    { data: lessons },
    { data: students },
    { data: teachers },
    { data: corrections },
    { data: admissionRequests },
    { data: timetable },
    adminsRes,
    sessionsRes,
    rolePermsRes,
    auditLogsRes,
    collegeSettings,
    notices,
  ] = await Promise.all([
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
      .from("teachers")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("correction_requests")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("student_admission_requests")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("timetable_entries")
      .select("*")
      .order("lecture_date", { ascending: true })
      .order("start_time", { ascending: true }),
    service
      ? service
          .from("admins")
          .select("*")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    service
      ? service
          .from("user_sessions")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [] }),
    service
      ? service.from("role_permissions").select("*")
      : Promise.resolve({ data: [] }),
    service
      ? service
          .from("audit_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(250)
      : Promise.resolve({ data: [] }),
    getCollegeSettingsAction(),
    getNoticesAction(),
  ]);

  const myAdminRecord = (adminsRes.data ?? []).find(
    (a: { auth_user_id: string | null }) => a.auth_user_id === user.id,
  );

  return (
    <AdminDashboardClient
      authUserId={user.id}
      adminEmail={profile.email}
      adminRole={role}
      myAdminRecord={myAdminRecord ?? null}
      permissions={permissions}
      initialCollegeSettings={collegeSettings}
      initialNotices={notices}
      initialCourses={courses ?? []}
      initialLessons={lessons ?? []}
      initialStudents={students ?? []}
      initialTeachers={teachers ?? []}
      initialCorrections={corrections ?? []}
      initialAdmissionRequests={admissionRequests ?? []}
      initialTimetable={timetable ?? []}
      initialAdmins={adminsRes.data ?? []}
      initialSessions={sessionsRes.data ?? []}
      initialRolePermissions={rolePermsRes.data ?? []}
      initialAuditLogs={auditLogsRes.data ?? []}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center bg-white text-sm font-medium text-slate-600">
          Loading Nursing Admin ERP...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
