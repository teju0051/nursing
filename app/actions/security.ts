"use server";

import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import {
  getAuthedUserContext,
  getEffectivePermissions,
  getRequestClientInfo,
  getServiceClient,
  requirePermission,
  SESSION_COOKIE_NAME,
  writeAuditLog,
} from "@/lib/security";
import type {
  AppRole,
  ModulePermissionSet,
  RbacModule,
} from "@/lib/rbac-config";

// 1. SESSION CREATION ON LOGIN (Generates unique Session ID + captures Device/Browser/OS/IP)
export async function createTrackedSessionAction() {
  const ctx = await getAuthedUserContext();
  if (!ctx) return { error: "Not authenticated." };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const info = await getRequestClientInfo();
  const uniqueSessionId = `SES-${randomBytes(4).toString("hex").toUpperCase()}-${Date.now()
    .toString(36)
    .toUpperCase()}`;

  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000,
  ).toISOString();

  await service.from("user_sessions").insert({
    session_id: uniqueSessionId,
    user_id: ctx.user.id,
    user_name: ctx.displayName,
    user_email: ctx.email,
    user_role: ctx.role,
    device_type: info.deviceType,
    browser: info.browser,
    os: info.os,
    ip_address: info.ip,
    user_agent: info.ua.slice(0, 400),
    status: "active",
    expires_at: expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, uniqueSessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });

  await writeAuditLog({
    userId: ctx.user.id,
    userName: ctx.displayName,
    userEmail: ctx.email,
    userRole: ctx.role,
    sessionId: uniqueSessionId,
    module: "authentication",
    actionType: "login_success",
    actionDescription: `Logged in from ${info.summary}`,
    status: "success",
  });

  return { sessionId: uniqueSessionId };
}

// 2. LOG FAILED LOGIN ATTEMPT (Never stores passwords)
export async function logFailedLoginAction(attemptedEmail: string) {
  await writeAuditLog({
    userId: null,
    userName: attemptedEmail || "Unknown User",
    userEmail: attemptedEmail || "",
    userRole: "unknown",
    module: "authentication",
    actionType: "login_failed",
    actionDescription: `Failed login attempt for ${attemptedEmail}`,
    status: "failed",
  });
  return { recorded: true };
}

// 3. LOGOUT & EXPIRE CURRENT TRACKED SESSION
export async function recordLogoutSessionAction() {
  const ctx = await getAuthedUserContext();
  const info = await getRequestClientInfo();
  const service = getServiceClient();

  if (service && info.sessionId) {
    await service
      .from("user_sessions")
      .update({
        status: "expired",
        last_active_at: new Date().toISOString(),
      })
      .eq("session_id", info.sessionId)
      .eq("status", "active");
  }

  if (ctx) {
    await writeAuditLog({
      userId: ctx.user.id,
      userName: ctx.displayName,
      userEmail: ctx.email,
      userRole: ctx.role,
      sessionId: info.sessionId,
      module: "authentication",
      actionType: "logout",
      actionDescription: "User signed out",
      status: "success",
    });
  }

  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  return { ok: true };
}

// 4. SESSION HEARTBEAT & REMOTE TERMINATION ENFORCEMENT
export async function verifyActiveSessionAction() {
  const ctx = await getAuthedUserContext();
  if (!ctx) return { valid: false, reason: "unauthenticated" };

  const info = await getRequestClientInfo();
  const service = getServiceClient();
  if (!service || !info.sessionId) return { valid: true };

  const { data: row } = await service
    .from("user_sessions")
    .select("status, expires_at")
    .eq("session_id", info.sessionId)
    .maybeSingle();

  if (!row) return { valid: true };

  if (row.status === "terminated") {
    return { valid: false, reason: "terminated" };
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    await service
      .from("user_sessions")
      .update({ status: "expired" })
      .eq("session_id", info.sessionId);
    return { valid: false, reason: "expired" };
  }

  await service
    .from("user_sessions")
    .update({ last_active_at: new Date().toISOString() })
    .eq("session_id", info.sessionId);

  return { valid: true };
}

// 5. ADMIN / SUPER ADMIN: TERMINATE INDIVIDUAL SESSION
export async function terminateSessionAction(sessionRecordId: string) {
  const auth = await requirePermission("sessions", "manage");
  if ("error" in auth) return { error: auth.error };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const { data: target } = await service
    .from("user_sessions")
    .select("*")
    .eq("id", sessionRecordId)
    .single();

  if (!target) return { error: "Session not found." };

  // Ordinary Admin cannot terminate Super Admin sessions
  if (target.user_role === "super_admin" && auth.role !== "super_admin") {
    await writeAuditLog({
      userId: auth.user.id,
      userName: auth.displayName,
      userEmail: auth.email,
      userRole: auth.role,
      module: "sessions",
      actionType: "session_terminate_denied",
      actionDescription: "Blocked attempt to terminate Super Admin session",
      status: "denied",
    });
    return { error: "Only a Super Admin can terminate Super Admin sessions." };
  }

  const { data: updated, error } = await service
    .from("user_sessions")
    .update({
      status: "terminated",
      terminated_by: auth.user.id,
      terminated_at: new Date().toISOString(),
    })
    .eq("id", sessionRecordId)
    .select()
    .single();

  if (error) return { error: error.message };

  await writeAuditLog({
    userId: auth.user.id,
    userName: auth.displayName,
    userEmail: auth.email,
    userRole: auth.role,
    module: "sessions",
    actionType: "session_terminated",
    actionDescription: `Terminated session ${target.session_id} for ${target.user_name} (${target.user_email})`,
    status: "success",
  });

  return { session: updated };
}

// 6. REVOKE ALL ACTIVE SESSIONS FOR A SELECTED USER
export async function revokeAllUserSessionsAction(targetUserId: string) {
  const auth = await requirePermission("sessions", "manage");
  if ("error" in auth) return { error: auth.error };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const { data: targetProfile } = await service
    .from("profiles")
    .select("role, email")
    .eq("id", targetUserId)
    .maybeSingle();

  if (targetProfile?.role === "super_admin" && auth.role !== "super_admin") {
    return { error: "Only Super Admin can revoke Super Admin sessions." };
  }

  const { error } = await service
    .from("user_sessions")
    .update({
      status: "terminated",
      terminated_by: auth.user.id,
      terminated_at: new Date().toISOString(),
    })
    .eq("user_id", targetUserId)
    .eq("status", "active");

  if (error) return { error: error.message };

  await writeAuditLog({
    userId: auth.user.id,
    userName: auth.displayName,
    userEmail: auth.email,
    userRole: auth.role,
    module: "sessions",
    actionType: "sessions_revoked_all",
    actionDescription: `Revoked all active sessions for ${targetProfile?.email || targetUserId}`,
    status: "success",
  });

  return { success: true };
}

// 7. RBAC: UPDATE ROLE PERMISSION MATRIX (SUPER ADMIN / RBAC MANAGE ONLY)
export async function updateRolePermissionAction(input: {
  role: AppRole;
  module: RbacModule;
  permissions: ModulePermissionSet;
}) {
  const auth = await requirePermission("rbac", "manage");
  if ("error" in auth) return { error: auth.error };

  if (input.role === "super_admin") {
    return { error: "Super Admin permissions cannot be restricted." };
  }

  // Prevent ordinary admins from elevating their own role permissions
  if (input.role === "admin" && auth.role !== "super_admin") {
    await writeAuditLog({
      userId: auth.user.id,
      userName: auth.displayName,
      userEmail: auth.email,
      userRole: auth.role,
      module: "rbac",
      actionType: "privilege_escalation_blocked",
      actionDescription: `Blocked Admin from modifying admin role permissions on ${input.module}`,
      status: "denied",
    });
    return { error: "Only Super Admin can modify Administrator permissions." };
  }

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const { error } = await service.from("role_permissions").upsert(
    {
      role: input.role,
      module: input.module,
      ...input.permissions,
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "role,module" },
  );

  if (error) return { error: error.message };

  await writeAuditLog({
    userId: auth.user.id,
    userName: auth.displayName,
    userEmail: auth.email,
    userRole: auth.role,
    module: "rbac",
    actionType: "role_permission_updated",
    actionDescription: `Updated ${input.role} permissions for module "${input.module}"`,
    status: "success",
    metadata: {
      role: input.role,
      module: input.module,
      permissions: input.permissions,
    },
  });

  return { success: true };
}

// 8. RBAC: ASSIGN / REVOKE INDIVIDUAL USER OVERRIDE
export async function upsertUserPermissionOverrideAction(input: {
  targetUserId: string;
  targetUserEmail: string;
  module: RbacModule;
  permissions: ModulePermissionSet;
}) {
  const auth = await requirePermission("rbac", "manage");
  if ("error" in auth) return { error: auth.error };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const { data: targetProfile } = await service
    .from("profiles")
    .select("role")
    .eq("id", input.targetUserId)
    .maybeSingle();

  if (targetProfile?.role === "super_admin") {
    return { error: "Super Admin permissions cannot be overridden." };
  }
  if (
    (targetProfile?.role === "admin" || input.targetUserId === auth.user.id) &&
    auth.role !== "super_admin"
  ) {
    return {
      error: "Only Super Admin can modify Administrator user permissions.",
    };
  }

  const { error } = await service.from("user_permission_overrides").upsert(
    {
      user_id: input.targetUserId,
      module: input.module,
      ...input.permissions,
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,module" },
  );

  if (error) return { error: error.message };

  await writeAuditLog({
    userId: auth.user.id,
    userName: auth.displayName,
    userEmail: auth.email,
    userRole: auth.role,
    module: "rbac",
    actionType: "user_permission_override",
    actionDescription: `Updated custom permissions for ${input.targetUserEmail} on "${input.module}"`,
    status: "success",
  });

  return { success: true };
}

export async function clearUserPermissionOverrideAction(
  targetUserId: string,
  targetUserEmail: string,
  module: RbacModule,
) {
  const auth = await requirePermission("rbac", "manage");
  if ("error" in auth) return { error: auth.error };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  await service
    .from("user_permission_overrides")
    .delete()
    .eq("user_id", targetUserId)
    .eq("module", module);

  await writeAuditLog({
    userId: auth.user.id,
    userName: auth.displayName,
    userEmail: auth.email,
    userRole: auth.role,
    module: "rbac",
    actionType: "user_permission_revoked",
    actionDescription: `Reset custom permissions for ${targetUserEmail} on "${module}" to role defaults`,
    status: "success",
  });

  return { success: true };
}

// 9. SUPER ADMIN ONLY: CREATE / TOGGLE ADMINISTRATOR ACCOUNTS
export async function createAdminAccountAction(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: "admin" | "super_admin";
}) {
  const ctx = await getAuthedUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    if (ctx) {
      await writeAuditLog({
        userId: ctx.user.id,
        userName: ctx.displayName,
        userEmail: ctx.email,
        userRole: ctx.role,
        module: "admins",
        actionType: "create_admin_denied",
        actionDescription:
          "Blocked non-Super Admin attempt to create admin account",
        status: "denied",
      });
    }
    return { error: "Strictly restricted to Super Administrators." };
  }

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const cleanEmail = input.email.trim().toLowerCase();
  const { data: created, error: authErr } = await service.auth.admin.createUser(
    {
      email: cleanEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName.trim(), role: input.role },
    },
  );

  if (authErr || !created.user) {
    return { error: authErr?.message || "Failed to create admin login." };
  }

  await service.from("profiles").upsert({
    id: created.user.id,
    email: cleanEmail,
    role: input.role,
  });

  const adminCode =
    (input.role === "super_admin" ? "SADM-" : "ADM-") +
    created.user.id.slice(0, 6).toUpperCase();

  const { data: row, error: dbErr } = await service
    .from("admins")
    .insert({
      auth_user_id: created.user.id,
      admin_code: adminCode,
      full_name: input.fullName.trim(),
      email: cleanEmail,
      phone: input.phone.trim(),
      role: input.role,
      is_active: true,
    })
    .select()
    .single();

  if (dbErr) return { error: dbErr.message };

  await writeAuditLog({
    userId: ctx.user.id,
    userName: ctx.displayName,
    userEmail: ctx.email,
    userRole: ctx.role,
    module: "admins",
    actionType: "admin_created",
    actionDescription: `Created ${input.role} account for ${input.fullName} (${cleanEmail})`,
    status: "success",
  });

  return { admin: row };
}

export async function toggleAdminActiveAction(
  adminId: string,
  nextActive: boolean,
) {
  const ctx = await getAuthedUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return { error: "Strictly restricted to Super Administrators." };
  }

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const { data: target } = await service
    .from("admins")
    .select("*")
    .eq("id", adminId)
    .single();

  if (!target) return { error: "Admin record not found." };
  if (target.auth_user_id === ctx.user.id) {
    return { error: "You cannot deactivate your own Super Admin account." };
  }

  const { data: updated, error } = await service
    .from("admins")
    .update({ is_active: nextActive })
    .eq("id", adminId)
    .select()
    .single();

  if (error) return { error: error.message };

  if (!nextActive && target.auth_user_id) {
    await service
      .from("user_sessions")
      .update({
        status: "terminated",
        terminated_by: ctx.user.id,
        terminated_at: new Date().toISOString(),
      })
      .eq("user_id", target.auth_user_id)
      .eq("status", "active");
  }

  await writeAuditLog({
    userId: ctx.user.id,
    userName: ctx.displayName,
    userEmail: ctx.email,
    userRole: ctx.role,
    module: "admins",
    actionType: nextActive ? "admin_activated" : "admin_deactivated",
    actionDescription: `${nextActive ? "Activated" : "Deactivated"} administrator ${target.full_name} (${target.email})`,
    status: "success",
  });

  return { admin: updated };
}

// 10. DETAILED ADMIN / TEACHER PROFILE DATA (NO GAMIFICATION)
export async function getStaffProfileAction(
  staffType: "admin" | "teacher",
  recordOrAuthId: string,
) {
  const ctx = await getAuthedUserContext();
  if (!ctx) return { error: "Not authenticated." };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  let authUserId: string | null = null;
  let staffRole: AppRole = staffType === "admin" ? "admin" : "teacher";
  let profileData: {
    id: string;
    code: string;
    fullName: string;
    email: string;
    phone: string;
    avatarUrl: string;
    roleLabel: string;
    isActive: boolean;
    createdAt: string;
    designation?: string;
    department?: string;
    assignedClasses?: {
      department: string;
      years: string[];
      subjects: string;
    }[];
  } | null = null;

  if (staffType === "admin") {
    const { data: row } = await service
      .from("admins")
      .select("*")
      .or(`id.eq.${recordOrAuthId},auth_user_id.eq.${recordOrAuthId}`)
      .maybeSingle();

    if (!row) return { error: "Administrator profile not found." };
    if (ctx.role !== "super_admin" && row.auth_user_id !== ctx.user.id) {
      return { error: "Unauthorized to view this administrator profile." };
    }

    authUserId = row.auth_user_id;
    staffRole = row.role as AppRole;
    profileData = {
      id: row.id,
      code: row.admin_code || `ADM-${row.id.slice(0, 6).toUpperCase()}`,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone || "—",
      avatarUrl: row.avatar_url || "",
      roleLabel:
        row.role === "super_admin" ? "Super Administrator" : "Administrator",
      isActive: row.is_active,
      createdAt: row.created_at,
    };
  } else {
    const { data: row } = await service
      .from("teachers")
      .select("*")
      .or(`id.eq.${recordOrAuthId},auth_user_id.eq.${recordOrAuthId}`)
      .maybeSingle();

    if (!row) return { error: "Teacher profile not found." };
    if (
      ctx.role === "student" ||
      (ctx.role === "teacher" && row.auth_user_id !== ctx.user.id)
    ) {
      return { error: "Unauthorized to view this teacher profile." };
    }

    authUserId = row.auth_user_id;
    staffRole = "teacher";
    profileData = {
      id: row.id,
      code: row.teacher_code || `FAC-${row.id.slice(0, 6).toUpperCase()}`,
      fullName: row.full_name,
      email: row.assigned_email,
      phone: row.phone || "—",
      avatarUrl: row.avatar_url || "",
      roleLabel: row.designation || "Faculty",
      isActive: row.is_active,
      createdAt: row.created_at,
      designation: row.designation,
      department: row.department,
      assignedClasses: row.assigned_classes || [],
    };
  }

  const [permissions, lastSessionRes, activityRes] = await Promise.all([
    authUserId
      ? getEffectivePermissions(authUserId, staffRole)
      : Promise.resolve(null),
    authUserId
      ? service
          .from("user_sessions")
          .select(
            "created_at, last_active_at, ip_address, device_type, browser, os, status",
          )
          .eq("user_id", authUserId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    authUserId
      ? service
          .from("audit_logs")
          .select(
            "id, module, action_type, action_description, status, ip_address, created_at",
          )
          .eq("user_id", authUserId)
          .order("created_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
  ]);

  return {
    data: {
      profile: profileData,
      staffType,
      canEditPhoto:
        ctx.role === "super_admin" ||
        (ctx.role === "admin" && staffType === "teacher") ||
        authUserId === ctx.user.id,
      permissions,
      lastLogin: lastSessionRes.data,
      recentActivity: activityRes.data ?? [],
    },
  };
}

// 11. UPDATE PROFILE PHOTO URL (Admin, Teacher, or Student)
export async function updateProfileAvatarAction(
  entityType: "admin" | "teacher" | "student",
  recordId: string,
  avatarUrl: string,
) {
  const ctx = await getAuthedUserContext();
  if (!ctx) return { error: "Not authenticated." };

  const service = getServiceClient();
  if (!service) return { error: "Server configuration missing." };

  const table =
    entityType === "admin"
      ? "admins"
      : entityType === "teacher"
        ? "teachers"
        : "students";

  const { error } = await service
    .from(table)
    .update({ avatar_url: avatarUrl })
    .eq("id", recordId);

  if (error) return { error: error.message };

  await writeAuditLog({
    userId: ctx.user.id,
    userName: ctx.displayName,
    userEmail: ctx.email,
    userRole: ctx.role,
    module:
      entityType === "admin"
        ? "admins"
        : entityType === "teacher"
          ? "faculty"
          : "students",
    actionType: "profile_photo_updated",
    actionDescription: `Updated profile photograph (${entityType})`,
    status: "success",
  });

  return { success: true };
}
