"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export type TeachingAssignment = {
  department: string;
  years: string[];
  subjects: string;
};

export type CreateStudentInput = {
  fullName: string;
  phone: string;
  personalEmail: string;
  assignedEmail: string;
  password: string;
  academicYear: string;
  courseProgram: string;
  batch: string;
};

export type UpdateStudentInput = {
  id: string;
  fullName: string;
  displayName: string;
  phone: string;
  personalEmail: string;
  academicYear: string;
  courseProgram: string;
  batch: string;
  academicStatus: "active" | "passed" | "repeated";
};

export type CreateTeacherInput = {
  fullName: string;
  displayName: string;
  phone: string;
  personalEmail: string;
  assignedEmail: string;
  password: string;
  designation: string;
  assignedClasses: TeachingAssignment[];
};

async function requireAdmin() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not authenticated." as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return { error: "Only administrators can perform this action." as const };
  }

  return { supabase, user };
}

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createAdminClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function createStudentAccountAction(input: CreateStudentInput) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const adminClient = getAdminClient();
  if (!adminClient) {
    return {
      error:
        "Missing SUPABASE_SERVICE_ROLE_KEY in .env.local. Add it and restart the server.",
    };
  }

  const cleanAssignedEmail = input.assignedEmail.trim().toLowerCase();

  const { data: createdAuth, error: authError } =
    await adminClient.auth.admin.createUser({
      email: cleanAssignedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.fullName.trim(),
        role: "student",
      },
    });

  if (authError || !createdAuth.user) {
    return {
      error: authError?.message || "Could not create student login account.",
    };
  }

  await adminClient.from("profiles").upsert({
    id: createdAuth.user.id,
    email: cleanAssignedEmail,
    role: "student",
  });

  const { data: studentRow, error: dbError } = await adminClient
    .from("students")
    .insert({
      auth_user_id: createdAuth.user.id,
      full_name: input.fullName.trim(),
      display_name: input.fullName.trim(),
      phone: input.phone.trim(),
      personal_email: input.personalEmail.trim().toLowerCase(),
      assigned_email: cleanAssignedEmail,
      academic_year: input.academicYear,
      course_program: input.courseProgram,
      batch: input.batch.trim() || "2026-2029",
      academic_status: "active",
      is_active: true,
    })
    .select()
    .single();

  if (dbError || !studentRow) {
    return {
      error:
        dbError?.message ||
        "Auth user created, but failed saving student directory details.",
    };
  }

  return { student: studentRow };
}

export async function updateStudentAccountAction(input: UpdateStudentInput) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const { data, error } = await authCheck.supabase
    .from("students")
    .update({
      full_name: input.fullName.trim(),
      display_name: input.displayName.trim() || input.fullName.trim(),
      phone: input.phone.trim(),
      personal_email: input.personalEmail.trim().toLowerCase(),
      academic_year: input.academicYear,
      course_program: input.courseProgram,
      batch: input.batch.trim(),
      academic_status: input.academicStatus,
    })
    .eq("id", input.id)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not update student details." };
  }

  return { student: data };
}

export async function promoteBatchAction(
  batch: string,
  finalYearLabel: "3rd Year" | "4th Year",
) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const { data: batchStudents, error: fetchError } = await authCheck.supabase
    .from("students")
    .select("*")
    .eq("batch", batch)
    .eq("academic_status", "active");

  if (fetchError) return { error: fetchError.message };
  if (!batchStudents || batchStudents.length === 0) {
    return { error: `No active students found in batch ${batch}.` };
  }

  const nextYearMap: Record<string, string> =
    finalYearLabel === "3rd Year"
      ? {
          "1st Year": "2nd Year",
          "2nd Year": "3rd Year",
          "3rd Year": "Passed",
        }
      : {
          "1st Year": "2nd Year",
          "2nd Year": "3rd Year",
          "3rd Year": "4th Year",
          "4th Year": "Passed",
        };

  let promotedCount = 0;
  let passedCount = 0;

  for (const st of batchStudents) {
    const next = nextYearMap[st.academic_year];
    if (!next) continue;

    if (next === "Passed") {
      await authCheck.supabase
        .from("students")
        .update({ academic_status: "passed" })
        .eq("id", st.id);
      passedCount++;
    } else {
      await authCheck.supabase
        .from("students")
        .update({ academic_year: next })
        .eq("id", st.id);
      promotedCount++;
    }
  }

  const { data: refreshed } = await authCheck.supabase
    .from("students")
    .select("*")
    .order("created_at", { ascending: false });

  return {
    students: refreshed ?? [],
    promotedCount,
    passedCount,
  };
}

export async function deleteStudentAccountAction(
  studentId: string,
  authUserId: string | null,
) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const adminClient = getAdminClient();
  if (adminClient) {
    await adminClient.from("students").delete().eq("id", studentId);
    if (authUserId) {
      await adminClient.auth.admin.deleteUser(authUserId);
    }
    return { success: true };
  }

  const { error } = await authCheck.supabase
    .from("students")
    .delete()
    .eq("id", studentId);
  if (error) return { error: error.message };
  return { success: true };
}

export async function createTeacherAccountAction(input: CreateTeacherInput) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const adminClient = getAdminClient();
  if (!adminClient) {
    return { error: "Missing SUPABASE_SERVICE_ROLE_KEY in .env.local." };
  }

  const cleanAssignedEmail = input.assignedEmail.trim().toLowerCase();
  const primaryDept = input.assignedClasses[0]?.department || "General Faculty";

  const { data: createdAuth, error: authError } =
    await adminClient.auth.admin.createUser({
      email: cleanAssignedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.fullName.trim(),
        role: "teacher",
      },
    });

  if (authError || !createdAuth.user) {
    return {
      error: authError?.message || "Could not create teacher login account.",
    };
  }

  await adminClient.from("profiles").upsert({
    id: createdAuth.user.id,
    email: cleanAssignedEmail,
    role: "teacher",
  });

  const { data: teacherRow, error: dbError } = await adminClient
    .from("teachers")
    .insert({
      auth_user_id: createdAuth.user.id,
      full_name: input.fullName.trim(),
      display_name: input.displayName.trim() || input.fullName.trim(),
      phone: input.phone.trim(),
      personal_email: input.personalEmail.trim().toLowerCase(),
      assigned_email: cleanAssignedEmail,
      department: primaryDept,
      designation: input.designation.trim() || "Faculty",
      assigned_classes: input.assignedClasses,
      is_active: true,
    })
    .select()
    .single();

  if (dbError || !teacherRow) {
    return {
      error:
        dbError?.message ||
        "Auth user created, but failed saving teacher record.",
    };
  }

  return { teacher: teacherRow };
}

export async function deleteTeacherAccountAction(
  teacherId: string,
  authUserId: string | null,
) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const adminClient = getAdminClient();
  if (adminClient) {
    await adminClient.from("teachers").delete().eq("id", teacherId);
    if (authUserId) {
      await adminClient.auth.admin.deleteUser(authUserId);
    }
    return { success: true };
  }

  const { error } = await authCheck.supabase
    .from("teachers")
    .delete()
    .eq("id", teacherId);
  if (error) return { error: error.message };
  return { success: true };
}

export async function updateCorrectionStatusAction(
  requestId: string,
  status: "pending" | "completed",
  applyNameUpdate?: { studentId: string | null; requestedName: string },
) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  let updatedStudent = null;

  if (status === "completed" && applyNameUpdate?.studentId) {
    const { data: stData } = await authCheck.supabase
      .from("students")
      .update({
        full_name: applyNameUpdate.requestedName.trim(),
        display_name: applyNameUpdate.requestedName.trim(),
      })
      .eq("id", applyNameUpdate.studentId)
      .select()
      .single();

    if (stData) updatedStudent = stData;
  }

  const { data, error } = await authCheck.supabase
    .from("correction_requests")
    .update({
      status,
      resolved_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", requestId)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not update correction request." };
  }

  return { request: data, updatedStudent };
}

export async function approveAdmissionRequestAction(
  requestId: string,
  assignedEmail: string,
  password: string,
) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const { data: reqRow, error: reqErr } = await authCheck.supabase
    .from("student_admission_requests")
    .select("*")
    .eq("id", requestId)
    .single();

  if (reqErr || !reqRow) {
    return { error: "Admission request not found." };
  }

  const created = await createStudentAccountAction({
    fullName: reqRow.full_name,
    phone: reqRow.phone,
    personalEmail: reqRow.personal_email,
    assignedEmail,
    password,
    academicYear: reqRow.academic_year,
    courseProgram: reqRow.course_program,
    batch: reqRow.batch,
  });

  if (created.error || !created.student) {
    return { error: created.error || "Could not create student ID." };
  }

  const { data: updatedReq } = await authCheck.supabase
    .from("student_admission_requests")
    .update({ status: "approved", resolved_at: new Date().toISOString() })
    .eq("id", requestId)
    .select()
    .single();

  return { student: created.student, request: updatedReq };
}

export async function rejectAdmissionRequestAction(requestId: string) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const { data, error } = await authCheck.supabase
    .from("student_admission_requests")
    .update({ status: "rejected", resolved_at: new Date().toISOString() })
    .eq("id", requestId)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not reject request." };
  }

  return { request: data };
}
