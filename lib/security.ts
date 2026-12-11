import { cookies, headers } from "next/headers";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import {
  emptyPermissionSet,
  RBAC_MODULES,
  type AppRole,
  type EffectivePermissionMap,
  type ModulePermissionSet,
  type PermissionAction,
  type RbacModule,
} from "./rbac-config";

export const SESSION_COOKIE_NAME = "mgm_session_id";

export function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function parseUserAgent(ua: string) {
  const s = ua || "";

  let deviceType = "Desktop";
  if (
    /ipad|tablet|playbook|silk/i.test(s) ||
    (/android/i.test(s) && !/mobile/i.test(s))
  ) {
    deviceType = "Tablet";
  } else if (
    /mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(s)
  ) {
    deviceType = "Mobile";
  } else if (/macintosh|windows nt|linux/i.test(s)) {
    deviceType = "Laptop / Desktop";
  }

  let browser = "Unknown Browser";
  const edge = s.match(/Edg\/([\d.]+)/);
  const chrome = s.match(/Chrome\/([\d.]+)/);
  const firefox = s.match(/Firefox\/([\d.]+)/);
  const safari = s.match(/Version\/([\d.]+).*Safari/);

  if (edge) browser = `Edge ${edge[1].split(".")[0]}`;
  else if (chrome) browser = `Chrome ${chrome[1].split(".")[0]}`;
  else if (firefox) browser = `Firefox ${firefox[1].split(".")[0]}`;
  else if (safari) browser = `Safari ${safari[1].split(".")[0]}`;

  let os = "Unknown OS";
  if (/Windows NT 10/i.test(s)) os = "Windows 10/11";
  else if (/Windows/i.test(s)) os = "Windows";
  else if (/Mac OS X/i.test(s)) os = "macOS";
  else if (/Android/i.test(s)) os = "Android";
  else if (/iPhone|iPad|iOS/i.test(s)) os = "iOS";
  else if (/Linux/i.test(s)) os = "Linux";

  return {
    deviceType,
    browser,
    os,
    summary: `${deviceType} • ${browser} on ${os}`,
  };
}

export async function getRequestClientInfo() {
  const hdrs = await headers();
  const cookieStore = await cookies();
  const forwarded = hdrs.get("x-forwarded-for");
  const realIp = hdrs.get("x-real-ip");
  const ip =
    (forwarded ? forwarded.split(",")[0].trim() : realIp) || "127.0.0.1";
  const ua = hdrs.get("user-agent") || "";
  const parsed = parseUserAgent(ua);
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value || "";

  return {
    ip,
    ua,
    sessionId,
    ...parsed,
  };
}

export async function getAuthedUserContext() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .single();

  const role = (profile?.role || "student") as AppRole;
  const email = profile?.email || user.email || "";

  let displayName =
    (user.user_metadata?.full_name as string | undefined) || email;

  const service = getServiceClient();
  if (service) {
    if (role === "admin" || role === "super_admin") {
      const { data: a } = await service
        .from("admins")
        .select("full_name")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (a?.full_name) displayName = a.full_name;
    } else if (role === "teacher") {
      const { data: t } = await service
        .from("teachers")
        .select("display_name, full_name")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (t) displayName = t.display_name || t.full_name;
    } else {
      const { data: st } = await service
        .from("students")
        .select("display_name, full_name")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (st) displayName = st.display_name || st.full_name;
    }
  }

  return { supabase, user, role, email, displayName };
}

export async function getEffectivePermissions(
  userId: string,
  role: AppRole,
): Promise<EffectivePermissionMap> {
  const map = {} as EffectivePermissionMap;

  for (const mod of RBAC_MODULES) {
    if (role === "super_admin") {
      map[mod.id] = emptyPermissionSet(true);
    } else if (role === "admin") {
      const isAdminOnly = mod.id === "admins";
      map[mod.id] = {
        can_view: !isAdminOnly,
        can_create:
          !isAdminOnly && mod.id !== "sessions" && mod.id !== "audit_logs",
        can_edit:
          !isAdminOnly && mod.id !== "sessions" && mod.id !== "audit_logs",
        can_delete:
          !isAdminOnly &&
          mod.id !== "sessions" &&
          mod.id !== "rbac" &&
          mod.id !== "audit_logs" &&
          mod.id !== "examinations" &&
          mod.id !== "corrections",
        can_manage:
          !isAdminOnly && mod.id !== "sessions" && mod.id !== "audit_logs",
        can_export:
          !isAdminOnly &&
          mod.id !== "sessions" &&
          mod.id !== "rbac" &&
          mod.id !== "corrections",
        can_approve:
          !isAdminOnly &&
          mod.id !== "sessions" &&
          mod.id !== "rbac" &&
          mod.id !== "audit_logs",
      };
    } else if (role === "teacher") {
      map[mod.id] = {
        can_view:
          mod.id === "students" ||
          mod.id === "timetable" ||
          mod.id === "courses" ||
          mod.id === "materials" ||
          mod.id === "examinations",
        can_create:
          mod.id === "courses" ||
          mod.id === "materials" ||
          mod.id === "examinations" ||
          mod.id === "corrections",
        can_edit:
          mod.id === "courses" ||
          mod.id === "materials" ||
          mod.id === "examinations",
        can_delete: false,
        can_manage: false,
        can_export: false,
        can_approve: mod.id === "timetable",
      };
    } else {
      map[mod.id] = {
        can_view:
          mod.id === "timetable" ||
          mod.id === "courses" ||
          mod.id === "materials" ||
          mod.id === "examinations" ||
          mod.id === "corrections",
        can_create: mod.id === "corrections",
        can_edit: false,
        can_delete: false,
        can_manage: false,
        can_export: false,
        can_approve: false,
      };
    }
  }

  const service = getServiceClient();
  if (!service) return map;

  const [{ data: roleRows }, { data: overrideRows }] = await Promise.all([
    service.from("role_permissions").select("*").eq("role", role),
    service.from("user_permission_overrides").select("*").eq("user_id", userId),
  ]);

  for (const row of roleRows ?? []) {
    const mod = row.module as RbacModule;
    if (map[mod]) {
      map[mod] = {
        can_view: Boolean(row.can_view),
        can_create: Boolean(row.can_create),
        can_edit: Boolean(row.can_edit),
        can_delete: Boolean(row.can_delete),
        can_manage: Boolean(row.can_manage),
        can_export: Boolean(row.can_export),
        can_approve: Boolean(row.can_approve),
      };
    }
  }

  for (const ov of overrideRows ?? []) {
    const mod = ov.module as RbacModule;
    if (!map[mod]) continue;
    const keys: (keyof ModulePermissionSet)[] = [
      "can_view",
      "can_create",
      "can_edit",
      "can_delete",
      "can_manage",
      "can_export",
      "can_approve",
    ];
    for (const k of keys) {
      if (typeof ov[k] === "boolean") {
        map[mod][k] = ov[k];
      }
    }
  }

  return map;
}

export async function writeAuditLog(params: {
  userId?: string | null;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  sessionId?: string;
  module: string;
  actionType: string;
  actionDescription: string;
  status?: "success" | "failed" | "denied";
  metadata?: Record<string, unknown>;
}) {
  const service = getServiceClient();
  if (!service) return;

  const clientInfo = await getRequestClientInfo();

  const safeMeta: Record<string, unknown> = {};
  if (params.metadata) {
    for (const [k, v] of Object.entries(params.metadata)) {
      if (/password|token|secret|key/i.test(k)) continue;
      safeMeta[k] = v;
    }
  }

  await service.from("audit_logs").insert({
    user_id: params.userId ?? null,
    user_name: params.userName || "System",
    user_email: params.userEmail || "",
    user_role: params.userRole || "unknown",
    session_id: params.sessionId || clientInfo.sessionId || "",
    ip_address: clientInfo.ip,
    device_info: clientInfo.summary,
    module: params.module,
    action_type: params.actionType,
    action_description: params.actionDescription,
    status: params.status || "success",
    metadata: safeMeta,
  });
}

export async function requirePermission(
  module: RbacModule,
  action: PermissionAction,
) {
  const ctx = await getAuthedUserContext();
  if (!ctx) {
    return { error: "Not authenticated." as const };
  }

  const perms = await getEffectivePermissions(ctx.user.id, ctx.role);
  const col = `can_${action}` as keyof ModulePermissionSet;
  const allowed = perms[module]?.[col] ?? false;

  if (!allowed) {
    await writeAuditLog({
      userId: ctx.user.id,
      userName: ctx.displayName,
      userEmail: ctx.email,
      userRole: ctx.role,
      module,
      actionType: `${action}_denied`,
      actionDescription: `Unauthorized attempt to ${action} in ${module}`,
      status: "denied",
    });
    return { error: `Permission denied: ${action} on ${module}.` as const };
  }

  return { ...ctx, perms };
}
