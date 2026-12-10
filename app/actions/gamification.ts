"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export type StudentProfileDetails = {
  student: {
    id: string;
    full_name: string;
    display_name: string | null;
    assigned_email: string;
    personal_email: string;
    phone: string;
    course_program: string;
    academic_year: string;
    division: string;
    batch: string;
    academic_status: string;
    total_xp: number;
    created_at: string;
  };
  totalLessonsCount: number;
  completedLessonsCount: number;
  completionPct: number;
  exams: {
    id: string;
    exam_title: string;
    subject_name: string;
    score: number;
    max_score: number;
    exam_date: string;
    remarks: string;
  }[];
  recentXpEvents: {
    id: string;
    activity_type: string;
    xp_amount: number;
    description: string;
    created_at: string;
  }[];
};

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Fetch complete profile details for the interactive Student Profile Modal
export async function getStudentProfileDetailsAction(studentId: string) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const { data: student, error: stErr } = await supabase
    .from("students")
    .select("*")
    .eq("id", studentId)
    .single();

  if (stErr || !student) return { error: "Student record not found." };

  // Authorization check: Admin, Teacher, or the Student themselves
  if (profile?.role === "student" && student.auth_user_id !== user.id) {
    return { error: "You are not authorized to view this student profile." };
  }

  const [
    { count: totalLessonsCount },
    { count: completedLessonsCount },
    { data: exams },
    { data: recentXpEvents },
  ] = await Promise.all([
    supabase.from("lessons").select("id", { count: "exact", head: true }),
    supabase
      .from("student_lesson_progress")
      .select("id", { count: "exact", head: true })
      .eq("student_id", studentId),
    supabase
      .from("student_exam_results")
      .select("*")
      .eq("student_id", studentId)
      .order("exam_date", { ascending: false })
      .limit(10),
    supabase
      .from("student_xp_events")
      .select("*")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const total = totalLessonsCount ?? 0;
  const completed = completedLessonsCount ?? 0;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    data: {
      student: {
        ...student,
        division: student.division || "A",
        batch: student.batch || "2026-2030",
        academic_status: student.academic_status || "active",
        total_xp: student.total_xp ?? 0,
      },
      totalLessonsCount: total,
      completedLessonsCount: completed,
      completionPct,
      exams: exams ?? [],
      recentXpEvents: recentXpEvents ?? [],
    } satisfies StudentProfileDetails,
  };
}

// SERVER-VALIDATED: Record Exam Result & Auto-Award XP (Admin / Teacher only)
export async function recordExamAndAwardXpAction(input: {
  studentId: string;
  examTitle: string;
  subjectName: string;
  score: number;
  maxScore: number;
  examDate: string;
  remarks?: string;
}) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin" && profile?.role !== "teacher") {
    return { error: "Only faculty or administrators can record exams." };
  }

  if (input.maxScore <= 0 || input.score < 0 || input.score > input.maxScore) {
    return { error: "Invalid exam score values." };
  }

  const { data: examRow, error: examErr } = await supabase
    .from("student_exam_results")
    .insert({
      student_id: input.studentId,
      exam_title: input.examTitle.trim(),
      subject_name: input.subjectName.trim(),
      score: input.score,
      max_score: input.maxScore,
      exam_date: input.examDate,
      remarks: (input.remarks || "").trim(),
      recorded_by: user.id,
    })
    .select()
    .single();

  if (examErr || !examRow) {
    return { error: examErr?.message || "Failed to save exam result." };
  }

  // Server-side XP calculation based on exam percentage
  const pct = (input.score / input.maxScore) * 100;
  const xpAmount = pct >= 90 ? 300 : pct >= 75 ? 200 : pct >= 50 ? 100 : 40;

  await supabase.from("student_xp_events").insert({
    student_id: input.studentId,
    activity_type: "exam_score",
    xp_amount: xpAmount,
    description: `${input.examTitle.trim()} (${Math.round(pct)}%)`,
    reference_id: examRow.id,
    awarded_by: user.id,
  });

  return { success: true, xpAwarded: xpAmount };
}

// SERVER-VALIDATED: Student Completes a Lesson -> Awards XP once (Tamper-Proof)
export async function completeLessonAndAwardXpAction(lessonId: string) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const { data: student } = await service
    .from("students")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!student) return { error: "No linked student record for XP tracking." };

  const { data: lesson } = await service
    .from("lessons")
    .select("id, title, content_type")
    .eq("id", lessonId)
    .single();

  if (!lesson) return { error: "Lesson not found." };

  // Insert progress (unique constraint prevents duplicates)
  const { error: progErr } = await service
    .from("student_lesson_progress")
    .insert({ student_id: student.id, lesson_id: lesson.id });

  if (progErr) {
    // Already completed previously
    return { alreadyCompleted: true, xpAwarded: 0 };
  }

  const xpAmount = lesson.content_type === "case_study" ? 50 : 25;

  await service.from("student_xp_events").insert({
    student_id: student.id,
    activity_type:
      lesson.content_type === "case_study"
        ? "clinical_case"
        : "lesson_complete",
    xp_amount: xpAmount,
    description: `Completed: ${lesson.title}`,
    reference_id: lesson.id,
  });

  return { alreadyCompleted: false, xpAwarded: xpAmount };
}
