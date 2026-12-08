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
    { data: myCorrections },
  ] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).single(),
    supabase
      .from("students")
      .select("id, full_name, display_name, academic_year, course_program")
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("courses")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("correction_requests")
      .select("*")
      .eq("auth_user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const publishedIds = (courses ?? []).map((c) => c.id);

  const { data: lessons } = publishedIds.length
    ? await supabase
        .from("lessons")
        .select("*")
        .in("course_id", publishedIds)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })
    : { data: [] };

  const shownName =
    studentRecord?.display_name || studentRecord?.full_name || "MGM Student";

  return (
    <StudentLmsClient
      isAdminPreview={profile?.role === "admin"}
      authUserId={user.id}
      studentId={studentRecord?.id ?? null}
      studentEmail={user.email || ""}
      studentName={shownName}
      studentMeta={
        studentRecord
          ? `${studentRecord.academic_year} • ${studentRecord.course_program}`
          : user.email || "Nursing LMS"
      }
      courses={courses ?? []}
      lessons={lessons ?? []}
      initialCorrections={myCorrections ?? []}
    />
  );
}

export default function StudentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center bg-white text-sm font-medium text-slate-600">
          Loading Student LMS...
        </div>
      }
    >
      <StudentContent />
    </Suspense>
  );
}
