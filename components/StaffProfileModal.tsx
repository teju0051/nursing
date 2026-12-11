"use client";

import { useEffect, useState } from "react";
import {
  getStaffProfileAction,
  updateProfileAvatarAction,
} from "@/app/actions/security";
import { RBAC_MODULES, type EffectivePermissionMap } from "@/lib/rbac-config";
import ImageUploadField from "./ImageUploadField";

type StaffPayload = {
  profile: {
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
  };
  staffType: "admin" | "teacher";
  canEditPhoto: boolean;
  permissions: EffectivePermissionMap | null;
  lastLogin: {
    created_at: string;
    last_active_at: string;
    ip_address: string;
    device_type: string;
    browser: string;
    os: string;
    status: string;
  } | null;
  recentActivity: {
    id: string;
    module: string;
    action_type: string;
    action_description: string;
    status: string;
    ip_address: string;
    created_at: string;
  }[];
};

export default function StaffProfileModal({
  staffType,
  recordOrAuthId,
  onClose,
}: {
  staffType: "admin" | "teacher" | null;
  recordOrAuthId: string | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<StaffPayload | null>(null);

  useEffect(() => {
    if (!staffType || !recordOrAuthId) {
      setPayload(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    getStaffProfileAction(staffType, recordOrAuthId).then((res) => {
      if (!active) return;
      setLoading(false);
      if ("error" in res && res.error) {
        setError(res.error);
      } else if (res.data) {
        setPayload(res.data as StaffPayload);
      }
    });
    return () => {
      active = false;
    };
  }, [staffType, recordOrAuthId]);

  if (!staffType || !recordOrAuthId) return null;

  async function handleAvatarUploaded(url: string) {
    if (!payload) return;
    const res = await updateProfileAvatarAction(
      payload.staffType,
      payload.profile.id,
      url,
    );
    if (!res.error) {
      setPayload((prev) =>
        prev ? { ...prev, profile: { ...prev.profile, avatarUrl: url } } : prev,
      );
    }
  }

  const p = payload?.profile;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white text-base font-bold text-[#6D28D9]">
              {p?.avatarUrl ? (
                <img
                  src={p.avatarUrl}
                  alt={p.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                (p?.fullName || "ST").slice(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  {p?.fullName || "Staff Profile"}
                </h2>
                {p && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      p.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {p.isActive ? "Active" : "Deactivated"}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500">
                {p ? `${p.roleLabel} • ID: ${p.code}` : "Loading profile..."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {loading && (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading profile details...
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        {!loading && payload && p && (
          <div className="space-y-5">
            {/* White-background Profile Photo Upload */}
            {payload.canEditPhoto && (
              <ImageUploadField
                label="Profile Photograph"
                value={p.avatarUrl}
                folder={payload.staffType}
                onUploaded={handleAvatarUploaded}
              />
            )}

            {/* Contact & Identity Details */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold text-slate-400">
                  {payload.staffType === "admin"
                    ? "Administrator ID"
                    : "Teacher ID"}
                </p>
                <p className="mt-0.5 font-mono font-bold text-slate-900">
                  {p.code}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Email Address</p>
                <p className="mt-0.5 break-all font-mono font-bold text-[#6D28D9]">
                  {p.email}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Contact Number</p>
                <p className="mt-0.5 font-semibold text-slate-800">{p.phone}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Account Created</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {new Date(p.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            {/* Teacher-Specific Teaching Assignments */}
            {payload.staffType === "teacher" && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Assigned Classes, Divisions &amp; Subjects
                </h3>
                {p.assignedClasses && p.assignedClasses.length > 0 ? (
                  <div className="space-y-2">
                    {p.assignedClasses.map((a, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-purple-100 bg-[#F4F0FF]/50 px-3.5 py-2.5 text-xs"
                      >
                        <p className="font-bold text-[#5B21B6]">
                          {a.department} — {a.years.join(", ")}
                        </p>
                        {a.subjects && (
                          <p className="mt-0.5 text-slate-600">
                            Subjects: {a.subjects}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    Department: {p.department || "General Nursing"}
                  </p>
                )}
              </div>
            )}

            {/* Assigned Permissions Summary */}
            {payload.permissions && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Assigned Permissions
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {RBAC_MODULES.filter(
                    (m) => payload.permissions?.[m.id]?.can_view,
                  ).map((m) => {
                    const perms = payload.permissions![m.id];
                    const tags = [
                      perms.can_view && "View",
                      perms.can_create && "Create",
                      perms.can_edit && "Edit",
                      perms.can_delete && "Delete",
                      perms.can_manage && "Manage",
                      perms.can_approve && "Approve",
                    ].filter(Boolean);
                    return (
                      <span
                        key={m.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        <strong className="text-slate-900">{m.label}:</strong>{" "}
                        {tags.join(", ")}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Last Login Information */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Last Login Information
              </h3>
              {payload.lastLogin ? (
                <div className="grid grid-cols-1 gap-2 text-xs text-slate-700 sm:grid-cols-2">
                  <p>
                    <strong>Device:</strong> {payload.lastLogin.device_type} (
                    {payload.lastLogin.browser} / {payload.lastLogin.os})
                  </p>
                  <p>
                    <strong>IP Address:</strong>{" "}
                    <span className="font-mono">
                      {payload.lastLogin.ip_address}
                    </span>
                  </p>
                  <p>
                    <strong>Login Time:</strong>{" "}
                    {new Date(payload.lastLogin.created_at).toLocaleString()}
                  </p>
                  <p>
                    <strong>Last Active:</strong>{" "}
                    {new Date(
                      payload.lastLogin.last_active_at,
                    ).toLocaleString()}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No tracked login sessions recorded yet.
                </p>
              )}
            </div>

            {/* Recent Account Activity */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Recent Account Activity
              </h3>
              {payload.recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500">No recent activity.</p>
              ) : (
                <div className="space-y-2">
                  {payload.recentActivity.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 text-xs last:border-b-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800">
                          {ev.action_description}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {ev.module} •{" "}
                          {new Date(ev.created_at).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ev.status === "success"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {ev.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
