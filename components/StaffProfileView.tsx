"use client";

import { useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { updateProfileAvatarAction } from "@/app/actions/security";
import { RBAC_MODULES, type EffectivePermissionMap } from "@/lib/rbac-config";
import type { UserSessionRecord } from "./SessionsModule";
import type { AuditLogRecord } from "./AuditLogsModule";

type TeachingAssignment = {
  department: string;
  years: string[];
  subjects: string;
};

type StaffInnerTab = "profile" | "access" | "activity" | "security";

function formatDate(dateStr?: string | null) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB");
}

function formatDateTime(dateStr?: string | null) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function getAccessLevelBadge(p: {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_manage: boolean;
  can_approve: boolean;
}) {
  if (p.can_view && p.can_create && p.can_edit && p.can_delete) {
    return {
      label: "Full Access",
      cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    };
  }
  if (p.can_manage || p.can_create || p.can_edit || p.can_approve) {
    return {
      label: "Manage",
      cls: "bg-blue-50 text-blue-700 border border-blue-200",
    };
  }
  return {
    label: "View Only",
    cls: "bg-purple-50 text-[#6D28D9] border border-purple-200",
  };
}

export default function StaffProfileView({
  role,
  recordId,
  staffCode,
  fullName,
  email,
  phone = "",
  designation,
  department,
  avatarUrl = "",
  createdAt,
  isActive = true,
  permissions,
  assignedClasses = [],
  sessions = [],
  auditLogs = [],
  onAvatarUpdated,
  onNavigate,
  onNotify,
}: {
  role: "super_admin" | "admin" | "teacher";
  recordId: string | null;
  staffCode: string;
  fullName: string;
  email: string;
  phone?: string;
  designation?: string;
  department?: string;
  avatarUrl?: string;
  createdAt?: string;
  isActive?: boolean;
  permissions?: EffectivePermissionMap;
  assignedClasses?: TeachingAssignment[];
  sessions?: UserSessionRecord[];
  auditLogs?: AuditLogRecord[];
  onAvatarUpdated?: (newUrl: string) => void;
  onNavigate?: (section: string) => void;
  onNotify?: (type: "success" | "error", text: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [innerTab, setInnerTab] = useState<StaffInnerTab>("profile");
  const [photo, setPhoto] = useState(avatarUrl);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const isAdminRole = role === "admin" || role === "super_admin";
  const roleLabel =
    role === "super_admin"
      ? "Super Administrator"
      : role === "admin"
        ? "Administrator"
        : designation || "Nursing Faculty";

  const initials = (fullName || "MG")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const visiblePermissions = useMemo(() => {
    if (!isAdminRole || !permissions) return [];
    return RBAC_MODULES.filter((m) => permissions[m.id]?.can_view).map((m) => {
      const p = permissions[m.id];
      const actions = [
        p.can_view && "View",
        p.can_create && "Create",
        p.can_edit && "Edit",
        p.can_delete && "Delete",
        p.can_manage && "Manage",
        p.can_export && "Export",
        p.can_approve && "Approve",
      ].filter(Boolean) as string[];
      return {
        ...m,
        actions,
        badge: getAccessLevelBadge(p),
      };
    });
  }, [isAdminRole, permissions]);

  const uniqueDeviceTypes = useMemo(() => {
    const set = new Set(sessions.map((s) => s.device_type).filter(Boolean));
    return Math.max(set.size, sessions.length > 0 ? 1 : 0);
  }, [sessions]);

  const latestSession = sessions[0] ?? null;

  const activityItems = useMemo(() => {
    if (auditLogs.length > 0) {
      return auditLogs.slice(0, 8).map((log) => ({
        id: log.id,
        title: log.action_description || log.action_type.replace(/_/g, " "),
        subtitle: `${log.device_info || "Web"} • ${formatDateTime(log.created_at)}`,
        tone:
          log.status === "denied" || log.status === "failed"
            ? "amber"
            : log.action_type.includes("login")
              ? "emerald"
              : "blue",
      }));
    }
    return sessions.slice(0, 8).map((s) => ({
      id: s.id,
      title:
        s.status === "active"
          ? "Successful Login"
          : s.status === "terminated"
            ? "Session Terminated"
            : "User Signed Out",
      subtitle: `${s.browser} • ${s.os} • ${formatDateTime(s.created_at)}`,
      tone:
        s.status === "active"
          ? "emerald"
          : s.status === "terminated"
            ? "amber"
            : "blue",
    }));
  }, [auditLogs, sessions]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify?.("error", "Photograph must be under 3 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "png";
      const folder = isAdminRole ? "admin" : "teacher";
      const path = `${folder}/${recordId || "self"}-${Date.now()}.${ext}`;

      let finalUrl = "";
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true });

      if (!uploadError) {
        const { data } = supabase.storage.from("avatars").getPublicUrl(path);
        finalUrl = data.publicUrl;
      } else {
        finalUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Could not read image."));
          reader.readAsDataURL(file);
        });
      }

      if (recordId && finalUrl) {
        const res = await updateProfileAvatarAction(
          isAdminRole ? "admin" : "teacher",
          recordId,
          finalUrl,
        );
        if (res.error) {
          onNotify?.("error", res.error);
          setUploadingPhoto(false);
          return;
        }
      }

      setPhoto(finalUrl);
      onAvatarUpdated?.(finalUrl);
      onNotify?.("success", "Profile photograph updated.");
    } catch {
      onNotify?.("error", "Could not upload photograph. Please try again.");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const iconPalette = [
    "bg-amber-100 text-amber-700",
    "bg-sky-100 text-sky-700",
    "bg-rose-100 text-rose-700",
    "bg-orange-100 text-orange-700",
    "bg-indigo-100 text-indigo-700",
    "bg-emerald-100 text-emerald-700",
    "bg-purple-100 text-[#6D28D9]",
  ];

  return (
    <div className="w-full space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileSelect}
      />

      {/* HERO BANNER */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-r from-[#F4F0FF] via-[#EEF2FF] to-[#E0E7FF] p-5 shadow-xs sm:p-7">
        {/* Right-side Architectural Campus Illustration */}
        <svg
          viewBox="0 0 460 180"
          className="pointer-events-none absolute top-0 right-0 hidden h-full w-[420px] opacity-90 lg:block"
          fill="none"
          aria-hidden="true"
        >
          <path d="M90 0H460V180H0L90 0Z" fill="url(#staffCampusBg)" />
          <defs>
            <linearGradient
              id="staffCampusBg"
              x1="0"
              y1="0"
              x2="460"
              y2="180"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#EDE9FE" stopOpacity="0.1" />
              <stop offset="0.45" stopColor="#DDD6FE" stopOpacity="0.55" />
              <stop offset="1" stopColor="#C7D2FE" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <rect
            x="155"
            y="42"
            width="245"
            height="122"
            rx="6"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <rect
            x="172"
            y="28"
            width="210"
            height="26"
            rx="4"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <text
            x="277"
            y="45"
            textAnchor="middle"
            fill="#1E293B"
            fontSize="11"
            fontWeight="800"
            letterSpacing="1.2"
          >
            MGM NURSING
          </text>
          {[0, 1, 2, 3, 4].map((col) => (
            <g key={col}>
              <rect
                x={175 + col * 42}
                y="68"
                width="28"
                height="24"
                rx="3"
                fill="#6366F1"
                fillOpacity="0.22"
                stroke="#6366F1"
                strokeOpacity="0.4"
              />
              <rect
                x={175 + col * 42}
                y="102"
                width="28"
                height="24"
                rx="3"
                fill="#7C3AED"
                fillOpacity="0.18"
                stroke="#7C3AED"
                strokeOpacity="0.35"
              />
            </g>
          ))}
          <rect
            x="255"
            y="134"
            width="44"
            height="30"
            rx="3"
            fill="#312E81"
            fillOpacity="0.85"
          />
          <circle cx="412" cy="144" r="26" fill="#10B981" fillOpacity="0.28" />
          <circle cx="132" cy="150" r="20" fill="#10B981" fillOpacity="0.22" />
          <rect
            x="110"
            y="164"
            width="330"
            height="8"
            rx="4"
            fill="#94A3B8"
            fillOpacity="0.25"
          />
        </svg>

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* Circular Avatar + Active Pill */}
          <div className="relative flex shrink-0 flex-col items-center self-start sm:self-center">
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-2xl font-extrabold text-white shadow-md">
              {photo ? (
                <img
                  src={photo}
                  alt={fullName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                initials
              )}
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                title="Change photograph"
                className="absolute right-0 bottom-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white shadow-xs transition hover:bg-[#7C3AED]"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </button>
            </div>
            <span
              className={`-mt-2.5 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold text-white shadow-xs ${
                isActive ? "bg-emerald-500" : "bg-rose-500"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              {isActive ? "Active" : "Inactive"}
            </span>
          </div>

          {/* Identity Text */}
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {fullName}
              </h2>
              <span
                title="Verified Staff Account"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-white"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            </div>

            <p className="text-sm font-medium text-slate-600">
              {roleLabel} • ID:{" "}
              <span className="font-mono font-bold text-slate-800">
                {staffCode}
              </span>
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white/90 px-3 py-1 text-xs font-bold text-[#4F46E5]">
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 21h18" />
                  <path d="M5 21V7l8-4v18" />
                  <path d="M19 21V11l-6-4" />
                </svg>
                {department || "MGM Nursing"}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {isAdminRole
                  ? "Managing Excellence in Nursing Education"
                  : "Dedicated to Clinical & Academic Nursing Excellence"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI SUMMARY CARDS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F4F0FF] text-[#7C3AED]">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div>
            <p className="text-xl font-extrabold text-slate-900">
              {isAdminRole ? visiblePermissions.length : assignedClasses.length}
            </p>
            <p className="text-xs font-medium text-slate-500">
              {isAdminRole ? "Permission Modules" : "Assigned Programs"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
          </div>
          <div>
            <p className="text-xl font-extrabold text-slate-900">
              {uniqueDeviceTypes}
            </p>
            <p className="text-xs font-medium text-slate-500">Device Types</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div>
            <p className="text-xl font-extrabold text-slate-900">
              {formatDate(createdAt)}
            </p>
            <p className="text-xs font-medium text-slate-500">
              Account Created
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div>
            <p className="text-xl font-extrabold text-slate-900">
              {isActive ? "Active" : "Inactive"}
            </p>
            <p className="text-xs font-medium text-slate-500">Account Status</p>
          </div>
        </div>
      </section>

      {/* SUB-NAVIGATION BAR */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        {(
          [
            { id: "profile", label: "Profile" },
            {
              id: "access",
              label: isAdminRole ? "Permissions" : "Assigned Classes",
            },
            { id: "activity", label: "Activity Logs" },
            { id: "security", label: "Security" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setInnerTab(tab.id)}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
              innerTab === tab.id
                ? "bg-[#7C3AED] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="ml-auto cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-[#7C3AED] hover:text-[#6D28D9]"
          >
            Settings &amp; Password →
          </button>
        )}
      </div>

      {/* TAB: FULL PROFILE VIEW */}
      {innerTab === "profile" && (
        <div className="space-y-5">
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* LEFT CARD: PERSONAL INFORMATION */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
              <div className="mb-5 flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F0FF] text-[#7C3AED]">
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Personal Information
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Official identity and contact details
                    </p>
                  </div>
                </div>

                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate("settings")}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#7C3AED] hover:text-[#6D28D9]"
                  >
                    Edit
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="flex shrink-0 flex-col items-center">
                  <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-2xl font-extrabold text-white shadow-sm">
                    {photo ? (
                      <img
                        src={photo}
                        alt={fullName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      title="Upload photo"
                      className="absolute right-1.5 bottom-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-[#6D28D9] shadow-sm transition hover:bg-[#F4F0FF]"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="4" />
                      </svg>
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 cursor-pointer text-[11px] font-bold text-[#6D28D9] hover:underline"
                  >
                    {uploadingPhoto ? "Uploading..." : "Change Photo"}
                  </button>
                  <span className="text-[10px] text-slate-400">
                    PNG, JPG, WebP • Max 3MB
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {fullName}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Account {isActive ? "Active" : "Inactive"}
                    </p>
                  </div>

                  <dl className="divide-y divide-slate-100 text-xs">
                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="font-medium text-slate-400">
                        {isAdminRole ? "Administrator ID" : "Faculty ID"}
                      </dt>
                      <dd className="font-mono font-bold text-slate-900">
                        {staffCode}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="font-medium text-slate-400">
                        Email Address
                      </dt>
                      <dd className="truncate font-mono font-semibold text-[#6D28D9]">
                        {email}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="font-medium text-slate-400">
                        Contact Number
                      </dt>
                      <dd className="font-semibold text-slate-800">
                        {phone || "—"}
                      </dd>
                    </div>
                    {!isAdminRole && (
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="font-medium text-slate-400">
                          Department
                        </dt>
                        <dd className="font-semibold text-slate-800">
                          {department || "Nursing"}
                        </dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="font-medium text-slate-400">
                        Account Created
                      </dt>
                      <dd className="font-semibold text-slate-800">
                        {formatDate(createdAt)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>

            {/* RIGHT CARD: ASSIGNED PERMISSIONS (ADMIN/SUPER ADMIN ONLY) OR ASSIGNED CLASSES (TEACHER) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {isAdminRole
                        ? "Assigned Permissions"
                        : "Assigned Classes & Subjects"}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {isAdminRole
                        ? "Modules and active access levels"
                        : "Programs, years, and subjects mapped to your profile"}
                    </p>
                  </div>
                </div>

                {isAdminRole && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate("rbac")}
                    className="cursor-pointer rounded-lg border border-purple-200 bg-[#F4F0FF] px-3 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-purple-100"
                  >
                    Manage
                  </button>
                )}
              </div>

              {isAdminRole ? (
                <div className="max-h-[310px] space-y-2 overflow-y-auto pr-1">
                  {visiblePermissions.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2.5 transition hover:border-slate-200 hover:bg-white"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold ${
                            iconPalette[idx % iconPalette.length]
                          }`}
                        >
                          {item.label.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {item.label}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {item.actions.join(", ")}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${item.badge.cls}`}
                      >
                        {item.badge.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : assignedClasses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  Department: <strong>{department || "Nursing Faculty"}</strong>{" "}
                  • Contact Admin to map specific academic year batches.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {assignedClasses.map((cls, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold ${
                            iconPalette[idx % iconPalette.length]
                          }`}
                        >
                          {cls.department.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {cls.department}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {cls.subjects || "General Nursing Curriculum"}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full border border-purple-200 bg-[#F4F0FF] px-2.5 py-0.5 text-[10px] font-bold text-[#6D28D9]">
                        {cls.years.join(", ")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* BOTTOM 2-COLUMN ROW: LAST LOGIN + RECENT ACTIVITY */}
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* LAST LOGIN INFORMATION */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="2" y="3" width="20" height="14" rx="2" />
                      <line x1="8" y1="21" x2="16" y2="21" />
                      <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    Last Login Information
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dl className="flex-1 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Device</dt>
                    <dd className="text-right font-bold text-slate-900">
                      {latestSession
                        ? `${latestSession.device_type} (${latestSession.browser} / ${latestSession.os})`
                        : "Current Browser Session"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">IP Address</dt>
                    <dd className="font-mono font-bold text-slate-900">
                      {latestSession?.ip_address || "127.0.0.1"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Login Time</dt>
                    <dd className="font-semibold text-slate-700">
                      {formatDateTime(latestSession?.created_at)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Session ID</dt>
                    <dd className="font-mono font-semibold text-[#6D28D9]">
                      {latestSession?.session_id || "—"}
                    </dd>
                  </div>
                </dl>

                {/* Subtle Location Pin Illustration */}
                <svg
                  viewBox="0 0 110 80"
                  className="hidden h-20 w-28 shrink-0 opacity-80 sm:block"
                  fill="none"
                  aria-hidden="true"
                >
                  <ellipse cx="55" cy="44" rx="46" ry="26" fill="#F1F5F9" />
                  <path
                    d="M24 38C32 30 46 32 54 36C64 40 76 34 86 42C82 54 68 60 52 58C38 56 26 50 24 38Z"
                    fill="#E2E8F0"
                  />
                  <path
                    d="M64 20C58.477 20 54 24.477 54 30C54 37.5 64 48 64 48C64 48 74 37.5 74 30C74 24.477 69.523 20 64 20Z"
                    fill="#7C3AED"
                  />
                  <circle cx="64" cy="30" r="3.5" fill="#FFFFFF" />
                </svg>
              </div>
            </div>

            {/* RECENT ACCOUNT ACTIVITY */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F0FF] text-[#7C3AED]">
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    Recent Account Activity
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInnerTab("activity")}
                  className="cursor-pointer rounded-lg bg-slate-50 px-3 py-1 text-xs font-bold text-[#6D28D9] hover:bg-[#F4F0FF]"
                >
                  View All →
                </button>
              </div>

              {activityItems.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No recent activity recorded yet.
                </p>
              ) : (
                <div className="relative space-y-3.5 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-[2px] before:bg-slate-100">
                  {activityItems.slice(0, 4).map((ev) => (
                    <div
                      key={ev.id}
                      className="relative flex items-start gap-3"
                    >
                      <span
                        className={`absolute -left-5 mt-1 h-3.5 w-3.5 rounded-full border-2 border-white shadow-2xs ${
                          ev.tone === "emerald"
                            ? "bg-emerald-500"
                            : ev.tone === "amber"
                              ? "bg-amber-500"
                              : "bg-[#2563EB]"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {ev.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {ev.subtitle}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB: PERMISSIONS / CLASSES FULL VIEW */}
      {innerTab === "access" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              {isAdminRole
                ? `All Assigned Permissions (${visiblePermissions.length})`
                : `Assigned Nursing Classes (${assignedClasses.length})`}
            </h3>
            {isAdminRole && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("rbac")}
                className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white"
              >
                Open RBAC Manager →
              </button>
            )}
          </div>

          {isAdminRole ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {visiblePermissions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.actions.join(" • ")}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${item.badge.cls}`}
                  >
                    {item.badge.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {assignedClasses.map((cls, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <p className="text-sm font-bold text-slate-900">
                    {cls.department}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#6D28D9]">
                    Years: {cls.years.join(", ")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Subjects: {cls.subjects || "General Curriculum"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: ACTIVITY LOGS FULL VIEW */}
      {innerTab === "activity" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h3 className="mb-4 text-base font-bold text-slate-900">
            Recent Account Activity ({activityItems.length})
          </h3>
          {activityItems.length === 0 ? (
            <p className="text-xs text-slate-500">No activity recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {activityItems.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-xs"
                >
                  <span className="font-bold text-slate-900">{ev.title}</span>
                  <span className="text-slate-500">{ev.subtitle}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: SECURITY SESSIONS SUMMARY */}
      {innerTab === "security" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Tracked Login Sessions ({sessions.length})
              </h3>
              <p className="text-xs text-slate-500">
                Manage passwords, MFA, and sign out devices from Settings.
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("settings")}
                className="cursor-pointer rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white"
              >
                Open Security Settings →
              </button>
            )}
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Session ID</th>
                  <th className="px-4 py-3">Device &amp; Browser</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3">Login Time</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sessions.slice(0, 12).map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#6D28D9]">
                      {s.session_id}
                    </td>
                    <td className="px-4 py-3">
                      {s.device_type} • {s.browser} ({s.os})
                    </td>
                    <td className="px-4 py-3 font-mono">{s.ip_address}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateTime(s.created_at)}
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
