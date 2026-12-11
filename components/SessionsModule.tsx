"use client";

import { useMemo, useState } from "react";
import {
  revokeAllUserSessionsAction,
  terminateSessionAction,
} from "@/app/actions/security";

export type UserSessionRecord = {
  id: string;
  session_id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_role: string;
  device_type: string;
  browser: string;
  os: string;
  ip_address: string;
  status: "active" | "expired" | "terminated";
  created_at: string;
  last_active_at: string;
  expires_at: string;
};

export default function SessionsModule({
  initialSessions,
  canManage,
  onNotify,
}: {
  initialSessions: UserSessionRecord[];
  canManage: boolean;
  onNotify?: (type: "success" | "error", text: string) => void;
}) {
  const [sessions, setSessions] =
    useState<UserSessionRecord[]>(initialSessions);
  const [statusFilter, setStatusFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Detect accounts with multiple distinct active IPs (unusual login indicator)
  const suspiciousUserIds = useMemo(() => {
    const ipMap = new Map<string, Set<string>>();
    for (const s of sessions) {
      if (s.status !== "active") continue;
      if (!ipMap.has(s.user_id)) ipMap.set(s.user_id, new Set());
      ipMap.get(s.user_id)!.add(s.ip_address);
    }
    const flagged = new Set<string>();
    ipMap.forEach((ips, uid) => {
      if (ips.size > 1) flagged.add(uid);
    });
    return flagged;
  }, [sessions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (statusFilter !== "All" && s.status !== statusFilter) return false;
      if (roleFilter !== "All" && s.user_role !== roleFilter) return false;
      if (!q) return true;
      return (
        s.user_name.toLowerCase().includes(q) ||
        s.user_email.toLowerCase().includes(q) ||
        s.session_id.toLowerCase().includes(q) ||
        s.ip_address.toLowerCase().includes(q) ||
        s.browser.toLowerCase().includes(q) ||
        s.os.toLowerCase().includes(q)
      );
    });
  }, [sessions, statusFilter, roleFilter, query]);

  async function handleTerminate(s: UserSessionRecord) {
    if (
      !window.confirm(
        `Terminate active session ${s.session_id} for ${s.user_name}?`,
      )
    )
      return;
    setBusyId(s.id);
    const res = await terminateSessionAction(s.id);
    setBusyId(null);

    if (res.error) {
      onNotify?.("error", res.error);
      return;
    }
    setSessions((prev) =>
      prev.map((item) =>
        item.id === s.id ? { ...item, status: "terminated" } : item,
      ),
    );
    onNotify?.("success", `Terminated session ${s.session_id}.`);
  }

  async function handleRevokeAll(s: UserSessionRecord) {
    if (
      !window.confirm(
        `Revoke ALL active sessions for ${s.user_name} (${s.user_email}) across every device?`,
      )
    )
      return;
    setBusyId(`all-${s.user_id}`);
    const res = await revokeAllUserSessionsAction(s.user_id);
    setBusyId(null);

    if (res.error) {
      onNotify?.("error", res.error);
      return;
    }
    setSessions((prev) =>
      prev.map((item) =>
        item.user_id === s.user_id && item.status === "active"
          ? { ...item, status: "terminated" }
          : item,
      ),
    );
    onNotify?.("success", `Revoked all active sessions for ${s.user_name}.`);
  }

  const activeCount = sessions.filter((s) => s.status === "active").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Active Sessions
          </p>
          <p className="mt-1 text-3xl font-bold text-emerald-600">
            {activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Total Tracked Logins
          </p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {sessions.length}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
          <p className="text-xs font-semibold text-amber-800">
            Multi-IP / Unusual Accounts
          </p>
          <p className="mt-1 text-3xl font-bold text-amber-700">
            {suspiciousUserIds.size}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Session Management &amp; Device Tracking ({filtered.length})
            </h2>
            <p className="text-xs text-slate-500">
              Monitor logged-in devices, browsers, IP addresses, and revoke
              compromised sessions in real time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              placeholder="Search user, Session ID, IP..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All Statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="terminated">Terminated</option>
            </select>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All Roles</option>
              <option value="super_admin">Super Admin</option>
              <option value="admin">Admin</option>
              <option value="teacher">Teacher</option>
              <option value="student">Student</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">User &amp; Role</th>
                <th className="px-4 py-3">Session ID</th>
                <th className="px-4 py-3">Device / Browser / OS</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Login &amp; Last Active</th>
                <th className="px-4 py-3">Status</th>
                {canManage && (
                  <th className="px-4 py-3 text-right">Controls</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No sessions match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const isFlagged = suspiciousUserIds.has(s.user_id);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900">
                            {s.user_name}
                          </span>
                          {isFlagged && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Multi-IP
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {s.user_email} •{" "}
                          <span className="uppercase">{s.user_role}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#6D28D9]">
                        {s.session_id}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">
                          {s.device_type}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {s.browser} • {s.os}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {s.ip_address}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-600">
                        <p>In: {new Date(s.created_at).toLocaleString()}</p>
                        <p>
                          Last: {new Date(s.last_active_at).toLocaleString()}
                        </p>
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
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          {s.status === "active" ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === s.id}
                                onClick={() => handleTerminate(s)}
                                className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                Terminate
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `all-${s.user_id}`}
                                onClick={() => handleRevokeAll(s)}
                                className="cursor-pointer rounded-lg bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                              >
                                Revoke All
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              Closed
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
