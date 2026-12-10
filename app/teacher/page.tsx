import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TeacherDashboardClient from "./TeacherDashboardClient";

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
  ] = await Promise.all([
    supabase.from("profiles").select("role, email").eq("id", user.id).single(),
    supabase
      .from("teachers")
      .select(
        "full_name, display_name, department, designation, assigned_classes",
      )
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
  ]);

  if (profile?.role !== "teacher" && profile?.role !== "admin") {
    redirect("/student");
  }

  return (
    <TeacherDashboardClient
      isAdminPreview={profile?.role === "admin"}
      authUserId={user.id}
      teacherEmail={profile?.email || user.email || ""}
      teacherName={
        teacherRecord?.display_name || teacherRecord?.full_name || "MGM Faculty"
      }
      teacherMeta={
        teacherRecord
          ? `${teacherRecord.designation} • ${teacherRecord.department}`
          : profile?.email || "Faculty Portal"
      }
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
          Loading Faculty Portal...
        </div>
      }
    >
      <TeacherContent />
    </Suspense>
  );
}
