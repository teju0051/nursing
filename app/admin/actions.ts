"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export type CreateStudentInput = {
  fullName: string;
  phone: string;
  personalEmail: string;
  assignedEmail: string;
  password: string;
  academicYear: string;
  courseProgram: string;
};

export type UpdateStudentInput = {
  id: string;
  fullName: string;
  displayName: string;
  phone: string;
  personalEmail: string;
  academicYear: string;
  courseProgram: string;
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

export async function createStudentAccountAction(input: CreateStudentInput) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return {
      error:
        "Missing SUPABASE_SERVICE_ROLE_KEY in .env.local. Add it from Supabase Project Settings -> API Keys and restart the server.",
    };
  }

  const adminClient = createAdminClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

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
    })
    .eq("id", input.id)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not update student details." };
  }

  return { student: data };
}

export async function deleteStudentAccountAction(
  studentId: string,
  authUserId: string | null,
) {
  const authCheck = await requireAdmin();
  if ("error" in authCheck) return { error: authCheck.error };

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    const adminClient = createAdminClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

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
