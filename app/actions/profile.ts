"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getServiceClient } from "@/lib/security";

async function getAuthenticatedRole() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, user: null, role: null, email: "" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .maybeSingle();

  return {
    supabase,
    user,
    role: (profile?.role as string | null) ?? null,
    email: profile?.email || user.email || "",
  };
}

/**
 * Allows any Admin or Super Admin to update their own name and contact number
 * directly without requiring extra RBAC permissions.
 */
export async function updateOwnAdminProfileAction(input: {
  fullName: string;
  phone?: string;
}) {
  const { supabase, user, role, email } = await getAuthenticatedRole();
  if (!user) return { error: "Unauthorized session." };
  if (role !== "admin" && role !== "super_admin") {
    return {
      error: "Only Administrators can directly change their own name.",
    };
  }

  const cleanName = input.fullName.trim();
  const cleanPhone = (input.phone ?? "").trim();
  if (cleanName.length < 2) {
    return { error: "Please enter a valid full name (at least 2 characters)." };
  }

  const db = getServiceClient() ?? supabase;

  // Locate existing admin record by auth_user_id or email
  let { data: existing } = await db
    .from("admins")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!existing && email) {
    const byEmail = await db
      .from("admins")
      .select("id")
      .ilike("email", email)
      .maybeSingle();
    existing = byEmail.data;
  }

  let adminId = existing?.id ?? null;

  if (adminId) {
    const { error } = await db
      .from("admins")
      .update({
        full_name: cleanName,
        phone: cleanPhone,
        auth_user_id: user.id,
      })
      .eq("id", adminId);

    if (error) return { error: error.message };
  } else {
    const generatedCode = `ADM-${user.id.slice(0, 6).toUpperCase()}`;
    const { data: inserted, error } = await db
      .from("admins")
      .insert({
        auth_user_id: user.id,
        full_name: cleanName,
        email,
        phone: cleanPhone,
        role,
        admin_code: generatedCode,
        is_active: true,
      })
      .select("id")
      .single();

    if (error) return { error: error.message };
    adminId = inserted?.id ?? null;
  }

  try {
    await supabase.auth.updateUser({ data: { full_name: cleanName } });
  } catch {
    // Non-blocking metadata sync
  }

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");

  return {
    fullName: cleanName,
    phone: cleanPhone,
    adminId,
  };
}

/**
 * Shared ticket submission for Students and Teachers requesting a name change.
 * Only Admin / Super Admin can approve and apply the change.
 */
export async function submitNameCorrectionTicketAction(input: {
  currentName: string;
  requestedName: string;
  issueDetails?: string;
  studentId?: string | null;
}) {
  const { supabase, user, role, email } = await getAuthenticatedRole();
  if (!user) return { error: "Unauthorized session." };

  const cleanRequested = input.requestedName.trim();
  if (cleanRequested.length < 2) {
    return { error: "Please enter the correct name you want displayed." };
  }

  const prefix = role === "teacher" ? "[Faculty Ticket] " : "";
  const rawDetails =
    input.issueDetails?.trim() || "Please update my name on the portal.";
  const finalDetails =
    prefix && !rawDetails.startsWith("[Faculty")
      ? `${prefix}${rawDetails}`
      : rawDetails;

  const db = getServiceClient() ?? supabase;
  const { data, error } = await db
    .from("correction_requests")
    .insert({
      student_id: role === "student" ? (input.studentId ?? null) : null,
      auth_user_id: user.id,
      student_email: email,
      current_name: input.currentName.trim(),
      requested_name: cleanRequested,
      issue_details: finalDetails,
      status: "pending",
    })
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not submit name change ticket." };
  }

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");

  return { ticket: data };
}

/**
 * Allows Admin / Super Admin to resolve a Student OR Teacher name correction ticket
 * and optionally apply the requested name directly to their directory record.
 */
export async function resolveNameCorrectionAction(
  requestId: string,
  nextStatus: "pending" | "completed",
  applyName: boolean,
) {
  const { supabase, user, role } = await getAuthenticatedRole();
  if (!user) return { error: "Unauthorized session." };
  if (role !== "admin" && role !== "super_admin") {
    return {
      error: "Only Administrators can update student or faculty names.",
    };
  }

  const db = getServiceClient() ?? supabase;

  const { data: reqRow, error: fetchErr } = await db
    .from("correction_requests")
    .select("*")
    .eq("id", requestId)
    .single();

  if (fetchErr || !reqRow) {
    return { error: fetchErr?.message || "Correction ticket not found." };
  }

  let updatedStudent: {
    id: string;
    full_name: string;
    display_name: string;
  } | null = null;
  let updatedTeacher: {
    id: string;
    full_name: string;
    display_name: string;
  } | null = null;

  if (applyName && nextStatus === "completed") {
    const newName = String(reqRow.requested_name || "").trim();

    // 1. Try matching a Student record first
    let studentTargetId: string | null = reqRow.student_id ?? null;

    if (!studentTargetId && reqRow.auth_user_id) {
      const { data: stByAuth } = await db
        .from("students")
        .select("id")
        .eq("auth_user_id", reqRow.auth_user_id)
        .maybeSingle();
      studentTargetId = stByAuth?.id ?? null;
    }

    if (!studentTargetId && reqRow.student_email) {
      const { data: stByEmail } = await db
        .from("students")
        .select("id")
        .ilike("assigned_email", reqRow.student_email)
        .maybeSingle();
      studentTargetId = stByEmail?.id ?? null;
    }

    if (studentTargetId) {
      const { data: stUpdated, error: stErr } = await db
        .from("students")
        .update({ full_name: newName, display_name: newName })
        .eq("id", studentTargetId)
        .select("id, full_name, display_name")
        .single();

      if (stErr) return { error: stErr.message };
      updatedStudent = stUpdated;
    } else {
      // 2. Otherwise match a Teacher / Faculty record
      let teacherTargetId: string | null = null;

      if (reqRow.auth_user_id) {
        const { data: tByAuth } = await db
          .from("teachers")
          .select("id")
          .eq("auth_user_id", reqRow.auth_user_id)
          .maybeSingle();
        teacherTargetId = tByAuth?.id ?? null;
      }

      if (!teacherTargetId && reqRow.student_email) {
        const { data: tByEmail } = await db
          .from("teachers")
          .select("id")
          .ilike("assigned_email", reqRow.student_email)
          .maybeSingle();
        teacherTargetId = tByEmail?.id ?? null;
      }

      if (teacherTargetId) {
        const { data: tUpdated, error: tErr } = await db
          .from("teachers")
          .update({ full_name: newName, display_name: newName })
          .eq("id", teacherTargetId)
          .select("id, full_name, display_name")
          .single();

        if (tErr) return { error: tErr.message };
        updatedTeacher = tUpdated;
      } else {
        return {
          error:
            "Could not find a matching Student or Faculty record for this ticket.",
        };
      }
    }
  }

  const { data: updatedReq, error: reqErr } = await db
    .from("correction_requests")
    .update({
      status: nextStatus,
      resolved_at: nextStatus === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", requestId)
    .select()
    .single();

  if (reqErr || !updatedReq) {
    return { error: reqErr?.message || "Could not update ticket status." };
  }

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");

  return {
    request: updatedReq,
    updatedStudent,
    updatedTeacher,
  };
}

/**
 * Allows Admin / Super Admin to directly rename a Faculty / Staff member.
 */
export async function updateTeacherNameByAdminAction(input: {
  teacherId: string;
  fullName: string;
  displayName: string;
}) {
  const { supabase, user, role } = await getAuthenticatedRole();
  if (!user) return { error: "Unauthorized session." };
  if (role !== "admin" && role !== "super_admin") {
    return { error: "Only Administrators can edit faculty names." };
  }

  const cleanFull = input.fullName.trim();
  const cleanDisplay = input.displayName.trim() || cleanFull;
  if (cleanFull.length < 2) {
    return { error: "Please enter a valid faculty name." };
  }

  const db = getServiceClient() ?? supabase;
  const { data, error } = await db
    .from("teachers")
    .update({
      full_name: cleanFull,
      display_name: cleanDisplay,
    })
    .eq("id", input.teacherId)
    .select("id, full_name, display_name")
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not update faculty name." };
  }

  revalidatePath("/admin");
  revalidatePath("/teacher");

  return { teacher: data };
}
