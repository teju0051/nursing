import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import StudentLmsClient from "./StudentLmsClient";

async function StudentContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    { data: profile },
    { data: studentRecord },
    { data: courses },
    { data: lessons },
    { data: corrections },
    { data: timetable },
  ] = await Promise.all([
    supabase.from("profiles").select("role, email").eq("id", user.id).single(),
    supabase
      .from("students")
      .select("*")
      .eq("auth_user_id", user.id)
      .maybeSingle(),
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
  ]);

  let completedLessonIds: string[] = [];
  if (studentRecord?.id) {
    const { data: prog } = await supabase
      .from("student_lesson_progress")
      .select("lesson_id")
      .eq("student_id", studentRecord.id);
    completedLessonIds = (prog ?? []).map((p) => p.lesson_id);
  }

  const displayName =
    studentRecord?.display_name || studentRecord?.full_name || "MGM Student";
  const meta = studentRecord
    ? `${studentRecord.course_program} • ${studentRecord.academic_year}`
    : "Nursing LMS";

  return (
    <StudentLmsClient
      isAdminPreview={profile?.role === "admin" || profile?.role === "teacher"}
      authUserId={user.id}
      studentId={studentRecord?.id ?? null}
      studentEmail={profile?.email || user.email || ""}
      studentName={displayName}
      studentMeta={meta}
      studentClassInfo={
        studentRecord
          ? {
              courseProgram: studentRecord.course_program,
              academicYear: studentRecord.academic_year,
              division: studentRecord.division || "A",
            }
          : undefined
      }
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
          Loading MGM Nursing Student LMS...
        </div>
      }
    >
      <StudentContent />
    </Suspense>
  );
}
