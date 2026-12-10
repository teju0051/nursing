import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminDashboardClient from "./AdminDashboardClient";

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

  if (profile?.role !== "admin") {
    redirect(profile?.role === "teacher" ? "/teacher" : "/student");
  }

  const [
    { data: courses },
    { data: lessons },
    { data: students },
    { data: teachers },
    { data: corrections },
    { data: admissionRequests },
    { data: timetable },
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
  ]);

  return (
    <AdminDashboardClient
      adminEmail={profile.email}
      initialCourses={courses ?? []}
      initialLessons={lessons ?? []}
      initialStudents={students ?? []}
      initialTeachers={teachers ?? []}
      initialCorrections={corrections ?? []}
      initialAdmissionRequests={admissionRequests ?? []}
      initialTimetable={timetable ?? []}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center bg-white text-sm font-medium text-slate-600">
          Loading MGM Nursing Admin ERP...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
