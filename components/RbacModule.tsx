"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  clearUserPermissionOverrideAction,
  createAdminAccountAction,
  toggleAdminActiveAction,
  updateRolePermissionAction,
  upsertUserPermissionOverrideAction,
} from "@/app/actions/security";
import {
  emptyPermissionSet,
  PERMISSION_ACTIONS,
  RBAC_MODULES,
  type AppRole,
  type ModulePermissionSet,
  type RbacModule as RbacModuleId,
} from "@/lib/rbac-config";

export type RolePermissionRow = {
  role: AppRole;
  module: RbacModuleId;
} & ModulePermissionSet;

export type AdminDirectoryRow = {
  id: string;
  auth_user_id: string | null;
  admin_code: string;
  full_name: string;
  email: string;
  phone: string;
  role: "admin" | "super_admin";
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
};

export type UserPickOption = {
  authUserId: string;
  name: string;
  email: string;
  role: AppRole;
};

function getBaselineRolePerm(
  role: AppRole,
  mod: RbacModuleId,
): ModulePermissionSet {
  if (role === "super_admin") {
    return {
      can_view: true,
      can_create: true,
      can_edit: true,
      can_delete: true,
      can_manage: true,
      can_export: true,
      can_approve: true,
    };
  }
  if (role === "admin") {
    const isAdminOnly = mod === "admins";
    return {
      can_view: !isAdminOnly,
      can_create: !isAdminOnly && mod !== "sessions" && mod !== "audit_logs",
      can_edit: !isAdminOnly && mod !== "sessions" && mod !== "audit_logs",
      can_delete:
        !isAdminOnly &&
        mod !== "sessions" &&
        mod !== "rbac" &&
        mod !== "audit_logs" &&
        mod !== "examinations" &&
        mod !== "corrections",
      can_manage: !isAdminOnly && mod !== "sessions" && mod !== "audit_logs",
      can_export:
        !isAdminOnly &&
        mod !== "sessions" &&
        mod !== "rbac" &&
        mod !== "corrections",
      can_approve:
        !isAdminOnly &&
        mod !== "sessions" &&
        mod !== "rbac" &&
        mod !== "audit_logs",
    };
  }
  if (role === "teacher") {
    return {
      can_view:
        mod === "students" ||
        mod === "timetable" ||
        mod === "courses" ||
        mod === "materials" ||
        mod === "examinations",
      can_create:
        mod === "courses" ||
        mod === "materials" ||
        mod === "examinations" ||
        mod === "corrections",
      can_edit:
        mod === "courses" || mod === "materials" || mod === "examinations",
      can_delete: false,
      can_manage: false,
      can_export: false,
      can_approve: mod === "timetable",
    };
  }
  return {
    can_view:
      mod === "timetable" ||
      mod === "courses" ||
      mod === "materials" ||
      mod === "examinations" ||
      mod === "corrections",
    can_create: mod === "corrections",
    can_edit: false,
    can_delete: false,
    can_manage: false,
    can_export: false,
    can_approve: false,
  };
}

export default function RbacModule({
  currentUserRole,
  canManageRbac,
  initialRolePermissions,
  initialAdmins,
  allUsers,
  onOpenAdminProfile,
  onNotify,
}: {
  currentUserRole: AppRole;
  canManageRbac: boolean;
  initialRolePermissions: RolePermissionRow[];
  initialAdmins: AdminDirectoryRow[];
  allUsers: UserPickOption[];
  onOpenAdminProfile: (adminId: string) => void;
  onNotify?: (type: "success" | "error", text: string) => void;
}) {
  const isSuperAdmin = currentUserRole === "super_admin";
  const canEditMatrix =
    isSuperAdmin || canManageRbac || currentUserRole === "admin";

  const [tab, setTab] = useState<
    "matrix" | "user_overrides" | "admins" | "mfa"
  >("matrix");

  const [selectedRole, setSelectedRole] = useState<AppRole>("teacher");
  const [roleRows, setRoleRows] = useState<RolePermissionRow[]>(
    initialRolePermissions,
  );
  const [savingCell, setSavingCell] = useState<string | null>(null);

  // Ordinary Admins can only override Teachers & Students (not Admins/Super Admins)
  const assignableUsers = isSuperAdmin
    ? allUsers.filter((u) => u.role !== "super_admin")
    : allUsers.filter((u) => u.role === "teacher" || u.role === "student");

  const [selectedUserId, setSelectedUserId] = useState<string>(
    assignableUsers[0]?.authUserId || "",
  );
  const [overrideModule, setOverrideModule] =
    useState<RbacModuleId>("students");
  const [overridePerms, setOverridePerms] = useState<ModulePermissionSet>(
    emptyPermissionSet(false),
  );
  const [savingOverride, setSavingOverride] = useState(false);

  const [admins, setAdmins] = useState<AdminDirectoryRow[]>(initialAdmins);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminPassword, setAdminPassword] = useState("Admin@123");
  const [adminRole, setAdminRole] = useState<"admin" | "super_admin">("admin");
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const [mfaQr, setMfaQr] = useState<string | null>(null);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);

  function getRowFor(role: AppRole, mod: RbacModuleId): ModulePermissionSet {
    const found = roleRows.find((r) => r.role === role && r.module === mod);
    if (!found) return getBaselineRolePerm(role, mod);
    return {
      can_view: Boolean(found.can_view),
      can_create: Boolean(found.can_create),
      can_edit: Boolean(found.can_edit),
      can_delete: Boolean(found.can_delete),
      can_manage: Boolean(found.can_manage),
      can_export: Boolean(found.can_export),
      can_approve: Boolean(found.can_approve),
    };
  }

  async function handleToggleRolePerm(
    mod: RbacModuleId,
    actionKey: keyof ModulePermissionSet,
  ) {
    if (!canEditMatrix || selectedRole === "super_admin") return;
    if (selectedRole === "admin" && !isSuperAdmin) {
      onNotify?.(
        "error",
        "Only Super Admin can modify Administrator role permissions.",
      );
      return;
    }

    const current = getRowFor(selectedRole, mod);
    const updated: ModulePermissionSet = {
      ...current,
      [actionKey]: !current[actionKey],
    };

    if (
      (actionKey === "can_manage" || actionKey === "can_delete") &&
      updated[actionKey] &&
      !window.confirm(
        `Grant "${actionKey.replace("can_", "").toUpperCase()}" on "${mod}" to all ${selectedRole} users?`,
      )
    ) {
      return;
    }

    const key = `${selectedRole}-${mod}-${actionKey}`;
    setSavingCell(key);
    const res = await updateRolePermissionAction({
      role: selectedRole,
      module: mod,
      permissions: updated,
    });
    setSavingCell(null);

    if (res.error) {
      onNotify?.("error", res.error);
      return;
    }

    setRoleRows((prev) => {
      const exists = prev.some(
        (r) => r.role === selectedRole && r.module === mod,
      );
      if (exists) {
        return prev.map((r) =>
          r.role === selectedRole && r.module === mod
            ? { ...r, ...updated }
            : r,
        );
      }
      return [...prev, { role: selectedRole, module: mod, ...updated }];
    });
    onNotify?.("success", `Updated ${selectedRole} permission on ${mod}.`);
  }

  async function handleSaveUserOverride(e: React.FormEvent) {
    e.preventDefault();
    const target = assignableUsers.find((u) => u.authUserId === selectedUserId);
    if (!target) return;

    if (
      !window.confirm(
        `Apply custom "${overrideModule}" permissions to ${target.name} (${target.email})?`,
      )
    )
      return;

    setSavingOverride(true);
    const res = await upsertUserPermissionOverrideAction({
      targetUserId: target.authUserId,
      targetUserEmail: target.email,
      module: overrideModule,
      permissions: overridePerms,
    });
    setSavingOverride(false);

    if (res.error) {
      onNotify?.("error", res.error);
      return;
    }
    onNotify?.("success", `Custom permissions saved for ${target.name}.`);
  }

  async function handleClearUserOverride() {
    const target = assignableUsers.find((u) => u.authUserId === selectedUserId);
    if (!target) return;
    const res = await clearUserPermissionOverrideAction(
      target.authUserId,
      target.email,
      overrideModule,
    );
    if (res.error) onNotify?.("error", res.error);
    else
      onNotify?.(
        "success",
        `Reset ${target.name}'s ${overrideModule} permissions to role defaults.`,
      );
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (
      !window.confirm(
        `Create new ${adminRole.toUpperCase()} account for ${adminName} (${adminEmail})?`,
      )
    )
      return;
    setCreatingAdmin(true);
    const res = await createAdminAccountAction({
      fullName: adminName,
      email: adminEmail,
      phone: adminPhone,
      password: adminPassword,
      role: adminRole,
    });
    setCreatingAdmin(false);

    if (res.error || !res.admin) {
      onNotify?.("error", res.error || "Could not create administrator.");
      return;
    }
    setAdmins((prev) => [res.admin as AdminDirectoryRow, ...prev]);
    setAdminName("");
    setAdminEmail("");
    setAdminPhone("");
    onNotify?.(
      "success",
      `Created ${adminRole} account for ${res.admin.full_name}.`,
    );
  }

  async function handleToggleAdmin(a: AdminDirectoryRow) {
    if (
      !window.confirm(
        `${a.is_active ? "Deactivate" : "Reactivate"} administrator ${a.full_name}?`,
      )
    )
      return;
    const res = await toggleAdminActiveAction(a.id, !a.is_active);
    if (res.error || !res.admin) {
      onNotify?.("error", res.error || "Action failed.");
      return;
    }
    setAdmins((prev) =>
      prev.map((item) =>
        item.id === a.id ? (res.admin as AdminDirectoryRow) : item,
      ),
    );
    onNotify?.(
      "success",
      `${a.full_name} ${a.is_active ? "deactivated" : "reactivated"}.`,
    );
  }

  async function handleStartMfaEnroll() {
    setMfaBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "MGM Nursing Authenticator",
    });
    setMfaBusy(false);
    if (error || !data) {
      onNotify?.("error", error?.message || "Could not start MFA enrollment.");
      return;
    }
    setMfaFactorId(data.id);
    setMfaQr(data.totp.qr_code);
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!mfaFactorId || !mfaCode.trim()) return;
    setMfaBusy(true);
    const supabase = createClient();
    const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge(
      {
        factorId: mfaFactorId,
      },
    );
    if (chErr || !challenge) {
      setMfaBusy(false);
      onNotify?.("error", chErr?.message || "Challenge failed.");
      return;
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId: mfaFactorId,
      challengeId: challenge.id,
      code: mfaCode.trim(),
    });
    setMfaBusy(false);
    if (verErr) {
      onNotify?.("error", verErr.message);
      return;
    }
    setMfaQr(null);
    setMfaCode("");
    onNotify?.(
      "success",
      "Two-Factor Authentication (MFA) is now active on your account!",
    );
  }

  const isRoleLocked =
    !canEditMatrix ||
    selectedRole === "super_admin" ||
    (selectedRole === "admin" && !isSuperAdmin);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("matrix")}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold ${
            tab === "matrix"
              ? "bg-[#7C3AED] text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Role Permission Matrix
        </button>
        {canEditMatrix && (
          <button
            type="button"
            onClick={() => setTab("user_overrides")}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold ${
              tab === "user_overrides"
                ? "bg-[#7C3AED] text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Individual User Overrides
          </button>
        )}
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setTab("admins")}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold ${
              tab === "admins"
                ? "bg-[#7C3AED] text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Manage Administrators ({admins.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab("mfa")}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold ${
            tab === "mfa"
              ? "bg-[#7C3AED] text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Account Security &amp; MFA
        </button>
      </div>

      {tab === "matrix" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Role Permission Matrix
              </h2>
              <p className="text-xs text-slate-500">
                Select a role to view or toggle module permissions.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(["teacher", "student", "admin", "super_admin"] as const).map(
                (r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRole(r)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold uppercase ${
                      selectedRole === r
                        ? "bg-[#0F172A] text-white"
                        : "border border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {r.replace("_", " ")}
                  </button>
                ),
              )}
            </div>
          </div>

          {isRoleLocked && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800">
              {selectedRole === "super_admin"
                ? "Super Admin retains full platform access and cannot be restricted."
                : "Only a Super Admin can modify Administrator role permissions. Switch to Teacher or Student to edit their permissions."}
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Module</th>
                  {PERMISSION_ACTIONS.map((a) => (
                    <th key={a.key} className="px-3 py-3 text-center">
                      {a.short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {RBAC_MODULES.map((mod) => {
                  const row = getRowFor(selectedRole, mod.id);
                  return (
                    <tr key={mod.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{mod.label}</p>
                        <p className="text-[11px] text-slate-400">
                          {mod.description}
                        </p>
                      </td>
                      {PERMISSION_ACTIONS.map((a) => {
                        const checked = row[a.key];
                        const cellKey = `${selectedRole}-${mod.id}-${a.key}`;
                        return (
                          <td key={a.key} className="px-3 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isRoleLocked || savingCell === cellKey}
                              onChange={() =>
                                handleToggleRolePerm(mod.id, a.key)
                              }
                              className="h-4 w-4 cursor-pointer accent-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-50"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "user_overrides" && canEditMatrix && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900">
            Assign Custom Permissions to Individual User
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Override role defaults for a specific Teacher or Student
            {isSuperAdmin ? " or Admin" : ""}.
          </p>

          {assignableUsers.length === 0 ? (
            <p className="text-xs text-slate-500">
              No eligible user accounts available to configure yet.
            </p>
          ) : (
            <form onSubmit={handleSaveUserOverride} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Select User
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                  >
                    {assignableUsers.map((u) => (
                      <option key={u.authUserId} value={u.authUserId}>
                        {u.name} ({u.role.toUpperCase()}) — {u.email}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Select Module
                  </label>
                  <select
                    value={overrideModule}
                    onChange={(e) =>
                      setOverrideModule(e.target.value as RbacModuleId)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold"
                  >
                    {RBAC_MODULES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {PERMISSION_ACTIONS.map((a) => (
                  <label
                    key={a.key}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={overridePerms[a.key]}
                      onChange={(e) =>
                        setOverridePerms((p) => ({
                          ...p,
                          [a.key]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                    <span>{a.short}</span>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={savingOverride}
                  className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white"
                >
                  {savingOverride ? "Saving..." : "Apply User Permissions"}
                </button>
                <button
                  type="button"
                  onClick={handleClearUserOverride}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700"
                >
                  Reset to Role Defaults
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === "admins" && isSuperAdmin && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Create Administrator Account (Super Admin Only)
            </h2>
            <form
              onSubmit={handleCreateAdmin}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Email * (admin@mgmccsitcoc.com)"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                required
                minLength={6}
                placeholder="Password *"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
              <select
                value={adminRole}
                onChange={(e) =>
                  setAdminRole(e.target.value as "admin" | "super_admin")
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold"
              >
                <option value="admin">Role: Admin</option>
                <option value="super_admin">Role: Super Admin</option>
              </select>
              <button
                type="submit"
                disabled={creatingAdmin}
                className="cursor-pointer rounded-xl bg-[#0F172A] px-5 py-2.5 text-xs font-bold text-white lg:col-span-5 sm:w-fit"
              >
                {creatingAdmin ? "Creating..." : "+ Create Administrator"}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Registered Administrators ({admins.length})
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Admin Name &amp; ID</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {admins.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onOpenAdminProfile(a.id)}
                          className="cursor-pointer text-left font-bold text-slate-900 hover:text-[#6D28D9] hover:underline"
                        >
                          {a.full_name}
                        </button>
                        <p className="font-mono text-[10px] text-slate-400">
                          {a.admin_code}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[#6D28D9]">
                        {a.email}
                      </td>
                      <td className="px-4 py-3 font-bold uppercase">
                        {a.role.replace("_", " ")}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            a.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {a.is_active ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenAdminProfile(a.id)}
                            className="cursor-pointer rounded-lg bg-[#F4F0FF] px-2.5 py-1 text-[11px] font-bold text-[#6D28D9]"
                          >
                            Profile
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAdmin(a)}
                            className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                          >
                            {a.is_active ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "mfa" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900">
            Two-Factor Authentication (TOTP Authenticator MFA)
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Strongly recommended for Super Admin and Administrator accounts
            using Google Authenticator or Authy.
          </p>

          {!mfaQr ? (
            <button
              type="button"
              disabled={mfaBusy}
              onClick={handleStartMfaEnroll}
              className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white"
            >
              {mfaBusy ? "Generating QR..." : "Enable Authenticator App (MFA)"}
            </button>
          ) : (
            <form onSubmit={handleVerifyMfa} className="max-w-sm space-y-4">
              <div className="inline-block rounded-2xl border border-slate-200 bg-white p-3">
                <img src={mfaQr} alt="Scan MFA QR Code" className="h-44 w-44" />
              </div>
              <input
                type="text"
                required
                placeholder="Enter 6-digit code from app"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tracking-widest"
              />
              <button
                type="submit"
                disabled={mfaBusy}
                className="cursor-pointer rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white"
              >
                {mfaBusy ? "Verifying..." : "Verify & Activate MFA"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
