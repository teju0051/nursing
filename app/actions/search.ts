"use server";

import {
  getAuthedUserContext,
  getEffectivePermissions,
  getServiceClient,
} from "@/lib/security";

export type GlobalSearchResultItem = {
  id: string;
  category:
    | "Students"
    | "Teachers"
    | "Administrators"
    | "Subjects"
    | "Timetable"
    | "Examinations"
    | "Modules";
  title: string;
  subtitle: string;
  targetSection: string;
  recordId?: string;
  openModal?: "student" | "teacher" | "admin";
};

export async function globalSearchAction(rawQuery: string) {
  const ctx = await getAuthedUserContext();
  if (!ctx)
    return {
      error: "Not authenticated.",
      results: [] as GlobalSearchResultItem[],
    };

  const q = rawQuery.trim();
  if (q.length < 2) return { results: [] as GlobalSearchResultItem[] };

  const service = getServiceClient();
  if (!service)
    return {
      error: "Search unavailable.",
      results: [] as GlobalSearchResultItem[],
    };

  const perms = await getEffectivePermissions(ctx.user.id, ctx.role);
  const like = `%${q}%`;
  const results: GlobalSearchResultItem[] = [];

  // 1. Platform Modules shortcut match
  const moduleShortcuts: {
    label: string;
    section: string;
    allowed: boolean;
  }[] = [
    { label: "Dashboard", section: "dashboard", allowed: true },
    {
      label: "Timetable & Lectures",
      section: "timetable",
      allowed: perms.timetable.can_view,
    },
    {
      label: "All Students Directory",
      section: "all_students",
      allowed: perms.students.can_view,
    },
    {
      label: "Faculty / Staff",
      section: "faculty",
      allowed: perms.faculty.can_view,
    },
    {
      label: "Subjects & Modules",
      section: ctx.role === "student" ? "modules" : "subjects",
      allowed: perms.courses.can_view,
    },
    {
      label: "Study Materials",
      section: ctx.role === "student" ? "notes" : "materials",
      allowed: perms.materials.can_view,
    },
    {
      label: "Sessions & Device Tracking",
      section: "sessions",
      allowed: perms.sessions.can_view,
    },
    {
      label: "Role & Permission Matrix (RBAC)",
      section: "rbac",
      allowed: perms.rbac.can_view,
    },
    {
      label: "Audit Logs & Activity Monitor",
      section: "audit_logs",
      allowed: perms.audit_logs.can_view,
    },
  ];

  for (const m of moduleShortcuts) {
    if (m.allowed && m.label.toLowerCase().includes(q.toLowerCase())) {
      results.push({
        id: `mod-${m.section}`,
        category: "Modules",
        title: m.label,
        subtitle: "Navigate to section",
        targetSection: m.section,
      });
    }
  }

  const queries: Promise<void>[] = [];

  // 2. Students (Admin / Super Admin / Teacher with students.can_view)
  if (perms.students.can_view && ctx.role !== "student") {
    queries.push(
      (async () => {
        const { data } = await service
          .from("students")
          .select(
            "id, full_name, assigned_email, course_program, academic_year, division, batch",
          )
          .or(
            `full_name.ilike.${like},assigned_email.ilike.${like},phone.ilike.${like},course_program.ilike.${like},batch.ilike.${like}`,
          )
          .limit(6);

        for (const s of data ?? []) {
          results.push({
            id: `st-${s.id}`,
            category: "Students",
            title: s.full_name,
            subtitle: `${s.course_program} • ${s.academic_year} (Div ${s.division || "A"}) • ${s.assigned_email}`,
            targetSection: "all_students",
            recordId: s.id,
            openModal: "student",
          });
        }
      })(),
    );
  }

  // 3. Teachers (Admin / Super Admin with faculty.can_view)
  if (
    perms.faculty.can_view &&
    (ctx.role === "admin" || ctx.role === "super_admin")
  ) {
    queries.push(
      (async () => {
        const { data } = await service
          .from("teachers")
          .select(
            "id, full_name, display_name, assigned_email, department, teacher_code",
          )
          .or(
            `full_name.ilike.${like},display_name.ilike.${like},assigned_email.ilike.${like},department.ilike.${like},teacher_code.ilike.${like}`,
          )
          .limit(5);

        for (const t of data ?? []) {
          results.push({
            id: `tc-${t.id}`,
            category: "Teachers",
            title: t.display_name || t.full_name,
            subtitle: `${t.teacher_code || "Faculty"} • ${t.department} • ${t.assigned_email}`,
            targetSection: "faculty",
            recordId: t.id,
            openModal: "teacher",
          });
        }
      })(),
    );
  }

  // 4. Administrators (Super Admin only)
  if (ctx.role === "super_admin") {
    queries.push(
      (async () => {
        const { data } = await service
          .from("admins")
          .select("id, full_name, email, admin_code, role")
          .or(
            `full_name.ilike.${like},email.ilike.${like},admin_code.ilike.${like}`,
          )
          .limit(5);

        for (const a of data ?? []) {
          results.push({
            id: `ad-${a.id}`,
            category: "Administrators",
            title: a.full_name,
            subtitle: `${a.admin_code} • ${a.role} • ${a.email}`,
            targetSection: "rbac",
            recordId: a.id,
            openModal: "admin",
          });
        }
      })(),
    );
  }

  // 5. Subjects / Courses
  if (perms.courses.can_view) {
    queries.push(
      (async () => {
        let query = service
          .from("courses")
          .select("id, title, category, academic_year")
          .or(
            `title.ilike.${like},category.ilike.${like},academic_year.ilike.${like}`,
          )
          .limit(5);
        if (ctx.role === "student") query = query.eq("is_published", true);
        const { data } = await query;

        for (const c of data ?? []) {
          results.push({
            id: `cr-${c.id}`,
            category: "Subjects",
            title: c.title,
            subtitle: `${c.category} • ${c.academic_year}`,
            targetSection: ctx.role === "student" ? "modules" : "subjects",
            recordId: c.id,
          });
        }
      })(),
    );
  }

  // 6. Timetable Entries (Scoped by Role)
  if (perms.timetable.can_view) {
    queries.push(
      (async () => {
        let query = service
          .from("timetable_entries")
          .select(
            "id, subject_title, teacher_name, lecture_date, start_time, course_program, academic_year",
          )
          .or(
            `subject_title.ilike.${like},teacher_name.ilike.${like},course_program.ilike.${like},room_location.ilike.${like}`,
          )
          .limit(5);

        if (ctx.role === "teacher") {
          query = query.eq("teacher_auth_user_id", ctx.user.id);
        }

        const { data } = await query;
        for (const tt of data ?? []) {
          results.push({
            id: `tt-${tt.id}`,
            category: "Timetable",
            title: tt.subject_title,
            subtitle: `${tt.lecture_date} • ${tt.teacher_name} • ${tt.course_program} (${tt.academic_year})`,
            targetSection: "timetable",
            recordId: tt.id,
          });
        }
      })(),
    );
  }

  // 7. Examination Records (Admin/Teacher or Student's own)
  if (perms.examinations.can_view) {
    queries.push(
      (async () => {
        let studentFilterId: string | null = null;
        if (ctx.role === "student") {
          const { data: st } = await service
            .from("students")
            .select("id")
            .eq("auth_user_id", ctx.user.id)
            .maybeSingle();
          studentFilterId = st?.id ?? null;
          if (!studentFilterId) return;
        }

        let query = service
          .from("student_exam_results")
          .select(
            "id, student_id, exam_title, subject_name, score, max_score, exam_date",
          )
          .or(`exam_title.ilike.${like},subject_name.ilike.${like}`)
          .limit(5);

        if (studentFilterId) query = query.eq("student_id", studentFilterId);
        const { data } = await query;

        for (const ex of data ?? []) {
          results.push({
            id: `ex-${ex.id}`,
            category: "Examinations",
            title: ex.exam_title,
            subtitle: `${ex.subject_name || "Exam"} • Score: ${ex.score}/${ex.max_score} (${ex.exam_date})`,
            targetSection:
              ctx.role === "student" ? "dashboard" : "all_students",
            recordId: ex.student_id,
            openModal: "student",
          });
        }
      })(),
    );
  }

  await Promise.all(queries);
  return { results };
}
