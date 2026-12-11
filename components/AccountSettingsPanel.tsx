"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  terminateSessionAction,
  updateProfileAvatarAction,
} from "@/app/actions/security";
import {
  RBAC_MODULES,
  type AppRole,
  type EffectivePermissionMap,
} from "@/lib/rbac-config";
import ImageUploadField from "./ImageUploadField";
import type { UserSessionRecord } from "./SessionsModule";

export default function AccountSettingsPanel({
  role,
  recordId,
  fullName,
  email,
  phone,
  codeOrClass,
  avatarUrl,
  permissions,
  mySessions,
  onAvatarUpdated,
  onNotify,
  extraSection,
}: {
  role: AppRole;
  recordId: string | null;
  fullName: string;
  email: string;
  phone?: string;
  codeOrClass?: string;
  avatarUrl?: string;
  permissions?: EffectivePermissionMap;
  mySessions: UserSessionRecord[];
  onAvatarUpdated?: (newUrl: string) => void;
  onNotify?: (type: "success" | "error", text: string) => void;
  extraSection?: React.ReactNode;
}) {
  const [photo, setPhoto] = useState(avatarUrl || "");
  const [sessions, setSessions] = useState<UserSessionRecord[]>(mySessions);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPass, setChangingPass] = useState(false);

  const isAdminViewer = role === "admin" || role === "super_admin";

  const entityType = isAdminViewer
    ? "admin"
    : role === "teacher"
      ? "teacher"
      : "student";

  async function handlePhotoSave(url: string) {
    setPhoto(url);
    if (!recordId) return;
    const res = await updateProfileAvatarAction(entityType, recordId, url);
    if (res.error) {
      onNotify?.("error", res.error);
    } else {
      onAvatarUpdated?.(url);
      onNotify?.("success", "Profile photograph updated.");
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      onNotify?.("error", "Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify?.("error", "Passwords do not match.");
      return;
    }
    setChangingPass(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPass(false);

    if (error) {
      onNotify?.("error", error.message);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    onNotify?.("success", "Password updated successfully.");
  }

  async function handleEndOwnSession(s: UserSessionRecord) {
    if (!window.confirm(`End session ${s.session_id} (${s.device_type})?`))
      return;
    const res = await terminateSessionAction(s.id);
    if (res.error) {
      onNotify?.("error", res.error);
      return;
    }
    setSessions((prev) =>
      prev.map((item) =>
        item.id === s.id ? { ...item, status: "terminated" } : item,
      ),
    );
    onNotify?.("success", `Session ${s.session_id} terminated.`);
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Profile Summary + White Photo Upload + Change Password */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
          <div className="mb-4 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Account Profile &amp; Identity
            </h2>
            <p className="text-xs text-slate-500">
              Your official MGM Nursing portal credentials and photograph.
            </p>
          </div>

          <div className="space-y-4">
            {recordId && (
              <ImageUploadField
                label="Profile Photograph"
                value={photo}
                folder={entityType}
                onUploaded={handlePhotoSave}
              />
            )}

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold text-slate-400">Full Name</p>
                <p className="mt-0.5 font-bold text-slate-900">{fullName}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Role</p>
                <p className="mt-0.5 font-bold uppercase text-[#6D28D9]">
                  {role.replace("_", " ")}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Assigned Email</p>
                <p className="mt-0.5 break-all font-mono font-semibold text-slate-800">
                  {email}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">ID / Class Info</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {codeOrClass || phone || "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
          <div className="mb-4 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Password &amp; Security
            </h2>
            <p className="text-xs text-slate-500">
              Update your login password anytime.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                New Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={changingPass}
              className="min-h-[42px] cursor-pointer rounded-xl bg-[#0F172A] px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {changingPass ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>

      {/* Role-Specific Extra Section (e.g., Student Name Correction Form) */}
      {extraSection}

      {/* Row 2: My Active & Recent Login Sessions / Devices */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900">
            My Logged-In Devices &amp; Sessions ({sessions.length})
          </h2>
          <p className="text-xs text-slate-500">
            Review every browser and device signed into your account.
          </p>
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs text-slate-500">
            No tracked sessions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Session ID</th>
                  <th className="px-4 py-3">Device &amp; Browser</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3">Login Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#6D28D9]">
                      {s.session_id}
                    </td>
                    <td className="px-4 py-3">
                      {s.device_type} • {s.browser} ({s.os})
                    </td>
                    <td className="px-4 py-3 font-mono">{s.ip_address}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {new Date(s.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          s.status === "active"
                            ? "bg-emerald-100 text-emerald-800"
                            : s.status === "terminated"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => handleEndOwnSession(s)}
                          className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                        >
                          Sign Out Device
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 3: My Assigned Module Permissions — ADMIN & SUPER ADMIN ONLY */}
      {isAdminViewer && permissions && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            My Assigned Module Permissions
          </h2>
          <div className="flex flex-wrap gap-2">
            {RBAC_MODULES.filter((m) => permissions[m.id]?.can_view).map(
              (m) => {
                const p = permissions[m.id];
                const allowed = [
                  p.can_view && "View",
                  p.can_create && "Create",
                  p.can_edit && "Edit",
                  p.can_delete && "Delete",
                  p.can_manage && "Manage",
                  p.can_export && "Export",
                  p.can_approve && "Approve",
                ].filter(Boolean);
                return (
                  <span
                    key={m.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
                  >
                    <strong className="text-slate-900">{m.label}:</strong>{" "}
                    {allowed.join(", ")}
                  </span>
                );
              },
            )}
          </div>
        </div>
      )}
    </div>
  );
}
