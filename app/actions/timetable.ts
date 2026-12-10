"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export type TimetableEntry = {
  id: string;
  subject_title: string;
  course_program: string;
  academic_year: string;
  division: string;
  teacher_id: string | null;
  teacher_auth_user_id: string | null;
  teacher_name: string;
  lecture_date: string;
  start_time: string;
  end_time: string;
  room_location: string;
  status:
    | "scheduled"
    | "confirmed"
    | "cancelled_by_teacher"
    | "cancelled_by_admin";
  teacher_note: string;
  created_at: string;
  updated_at: string;
};

export type SaveTimetableInput = {
  id?: string;
  subjectTitle: string;
  courseProgram: string;
  academicYear: string;
  division: string;
  teacherId: string;
  lectureDate: string;
  startTime: string;
  endTime: string;
  roomLocation: string;
};

async function getAuthedRole() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .single();

  if (!profile) return { error: "Profile not found." as const };
  return {
    supabase,
    user,
    role: profile.role as "admin" | "teacher" | "student",
  };
}

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// ADMIN ONLY: Create or Update Timetable Entry
export async function saveTimetableEntryAction(input: SaveTimetableInput) {
  const auth = await getAuthedRole();
  if ("error" in auth) return { error: auth.error };
  if (auth.role !== "admin") {
    return {
      error: "Only administrators can create or modify timetable entries.",
    };
  }

  if (
    !input.subjectTitle.trim() ||
    !input.lectureDate ||
    !input.startTime ||
    !input.endTime
  ) {
    return { error: "Subject, date, start time, and end time are required." };
  }

  if (input.endTime <= input.startTime) {
    return { error: "End time must be after start time." };
  }

  // Look up teacher details and guarantee teacher_auth_user_id is linked
  let teacherAuthId: string | null = null;
  let teacherName = "Unassigned Faculty";

  if (input.teacherId) {
    const { data: teacherRow } = await auth.supabase
      .from("teachers")
      .select("id, auth_user_id, full_name, display_name, assigned_email")
      .eq("id", input.teacherId)
      .maybeSingle();

    if (teacherRow) {
      teacherAuthId = teacherRow.auth_user_id;
      teacherName = teacherRow.display_name || teacherRow.full_name;

      // Fallback: if auth_user_id was null on teachers row, resolve via profiles
      if (!teacherAuthId && teacherRow.assigned_email) {
        const { data: prof } = await auth.supabase
          .from("profiles")
          .select("id")
          .ilike("email", teacherRow.assigned_email)
          .maybeSingle();

        if (prof?.id) {
          teacherAuthId = prof.id;
        }
      }
    }
  }

  const payload = {
    subject_title: input.subjectTitle.trim(),
    course_program: input.courseProgram,
    academic_year: input.academicYear,
    division: input.division || "A",
    teacher_id: input.teacherId || null,
    teacher_auth_user_id: teacherAuthId,
    teacher_name: teacherName,
    lecture_date: input.lectureDate,
    start_time: input.startTime,
    end_time: input.endTime,
    room_location: input.roomLocation.trim(),
    status: "scheduled" as const,
    teacher_note: "",
    updated_by: auth.user.id,
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    const { data, error } = await auth.supabase
      .from("timetable_entries")
      .update(payload)
      .eq("id", input.id)
      .select()
      .single();

    if (error || !data) {
      return { error: error?.message || "Failed to update lecture." };
    }
    return { entry: data as TimetableEntry };
  }

  const { data, error } = await auth.supabase
    .from("timetable_entries")
    .insert(payload)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Failed to create lecture." };
  }
  return { entry: data as TimetableEntry };
}

// ADMIN ONLY: Cancel or Reinstate Lecture
export async function adminSetLectureStatusAction(
  entryId: string,
  status: "scheduled" | "cancelled_by_admin",
  note = "",
) {
  const auth = await getAuthedRole();
  if ("error" in auth) return { error: auth.error };
  if (auth.role !== "admin") {
    return { error: "Only administrators can perform this action." };
  }

  const { data, error } = await auth.supabase
    .from("timetable_entries")
    .update({
      status,
      teacher_note: note.trim(),
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", entryId)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not update lecture status." };
  }
  return { entry: data as TimetableEntry };
}

// ADMIN ONLY: Delete Timetable Entry
export async function deleteTimetableEntryAction(entryId: string) {
  const auth = await getAuthedRole();
  if ("error" in auth) return { error: auth.error };
  if (auth.role !== "admin") {
    return { error: "Only administrators can delete timetable entries." };
  }

  const { error } = await auth.supabase
    .from("timetable_entries")
    .delete()
    .eq("id", entryId);

  if (error) return { error: error.message };
  return { success: true };
}

// TEACHER ONLY (Restricted): Confirm or Decline Assigned Lecture
export async function teacherRespondLectureAction(
  entryId: string,
  decision: "confirmed" | "cancelled_by_teacher",
  note = "",
) {
  const auth = await getAuthedRole();
  if ("error" in auth) return { error: auth.error };
  if (auth.role !== "teacher" && auth.role !== "admin") {
    return { error: "Unauthorized." };
  }

  const service = getServiceClient();
  if (!service) {
    return { error: "Server configuration missing SUPABASE_SERVICE_ROLE_KEY." };
  }

  const { data: existing, error: fetchErr } = await service
    .from("timetable_entries")
    .select("*")
    .eq("id", entryId)
    .single();

  if (fetchErr || !existing) {
    return { error: "Lecture not found." };
  }

  // Verify the lecture belongs to this teacher (checks auth_user_id, teacher_id, or email)
  if (auth.role === "teacher") {
    let isAssignedToTeacher = existing.teacher_auth_user_id === auth.user.id;

    if (!isAssignedToTeacher && existing.teacher_id) {
      const { data: teacherRow } = await service
        .from("teachers")
        .select("auth_user_id, assigned_email")
        .eq("id", existing.teacher_id)
        .maybeSingle();

      if (
        teacherRow &&
        (teacherRow.auth_user_id === auth.user.id ||
          teacherRow.assigned_email?.toLowerCase() ===
            auth.user.email?.toLowerCase())
      ) {
        isAssignedToTeacher = true;
      }
    }

    if (!isAssignedToTeacher) {
      return { error: "You can only respond to lectures assigned to you." };
    }
  }

  if (existing.status === "cancelled_by_admin") {
    return { error: "This lecture was cancelled by the Administrator." };
  }

  const { data, error } = await service
    .from("timetable_entries")
    .update({
      status: decision,
      teacher_note: note.trim(),
      teacher_auth_user_id:
        existing.teacher_auth_user_id ||
        (auth.role === "teacher" ? auth.user.id : null),
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", entryId)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not save your response." };
  }

  return { entry: data as TimetableEntry };
}
