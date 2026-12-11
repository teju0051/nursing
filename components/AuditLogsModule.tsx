"use client";

import { useMemo, useState } from "react";

export type AuditLogRecord = {
  id: string;
  user_id: string | null;
  user_name: string;
  user_email: string;
  user_role: string;
  session_id: string;
  ip_address: string;
  device_info: string;
  module: string;
  action_type: string;
  action_description: string;
  status: "success" | "failed" | "denied";
  metadata: Record<string, unknown>;
  created_at: string;
};

export default function AuditLogsModule({
  initialLogs,
  activeSessionsCount,
}: {
  initialLogs: AuditLogRecord[];
  activeSessionsCount: number;
}) {
  const [searchText, setSearchText] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [moduleFilter, setModuleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);

  const modules = useMemo(() => {
    const s = new Set<string>();
    initialLogs.forEach((l) => s.add(l.module));
    return ["All", ...Array.from(s).sort()];
  }, [initialLogs]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return initialLogs.filter((l) => {
      if (roleFilter !== "All" && l.user_role !== roleFilter) return false;
      if (moduleFilter !== "All" && l.module !== moduleFilter) return false;
      if (statusFilter !== "All" && l.status !== statusFilter) return false;
      const dateStr = l.created_at.slice(0, 10);
      if (dateFrom && dateStr < dateFrom) return false;
      if (dateTo && dateStr > dateTo) return false;
      if (!q) return true;
      return (
        l.user_name.toLowerCase().includes(q) ||
        (l.user_id || "").toLowerCase().includes(q) ||
        l.user_email.toLowerCase().includes(q) ||
        l.ip_address.toLowerCase().includes(q) ||
        l.session_id.toLowerCase().includes(q) ||
        l.action_type.toLowerCase().includes(q) ||
        l.action_description.toLowerCase().includes(q)
      );
    });
  }, [
    initialLogs,
    searchText,
    roleFilter,
    moduleFilter,
    statusFilter,
    dateFrom,
    dateTo,
  ]);

  const failedLogins = initialLogs.filter(
    (l) => l.action_type === "login_failed",
  ).length;
  const permissionChanges = initialLogs.filter(
    (l) => l.module === "rbac",
  ).length;
  const suspiciousEvents = initialLogs.filter(
    (l) => l.status === "denied" || l.status === "failed",
  ).length;

  return (
    <div className="space-y-6">
      {/* Audit KPI Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold text-slate-500">
            Total Recorded Activities
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {initialLogs.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold text-slate-500">
            Active Sessions
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {activeSessionsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
          <p className="text-[11px] font-semibold text-rose-700">
            Failed Login Attempts
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-700">
            {failedLogins}
          </p>
        </div>
        <div className="rounded-2xl border border-purple-200 bg-[#F4F0FF]/40 p-4">
          <p className="text-[11px] font-semibold text-[#6D28D9]">
            Permission Changes
          </p>
          <p className="mt-1 text-2xl font-bold text-[#6D28D9]">
            {permissionChanges}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
          <p className="text-[11px] font-semibold text-amber-800">
            Denied / Unusual Alerts
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {suspiciousEvents}
          </p>
        </div>
      </div>

      {/* Filters + Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Platform Audit Log ({filtered.length})
            </h2>
            <p className="text-xs text-slate-500">
              Server-generated, tamper-resistant record of all logins,
              administrative changes, and access denials.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="search"
              placeholder="User, ID, IP, Session, Action..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs lg:col-span-2"
            />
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
              <option value="unknown">Unknown</option>
            </select>
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              {modules.map((m) => (
                <option key={m} value={m}>
                  Module: {m}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All Statuses</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
              <option value="denied">Denied</option>
            </select>
            <div className="flex gap-1.5">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                title="From Date"
                className="w-1/2 rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                title="To Date"
                className="w-1/2 rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">User &amp; Role</th>
                <th className="px-4 py-3">Module &amp; Action</th>
                <th className="px-4 py-3">IP &amp; Device</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No audit records found.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">
                        {log.user_name}
                      </p>
                      <p className="text-[10px] text-slate-500 uppercase">
                        {log.user_role}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                        {log.module}
                      </span>
                      <p className="mt-1 font-semibold text-slate-800">
                        {log.action_description}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-[11px] text-slate-700">
                        {log.ip_address}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {log.device_info}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          log.status === "success"
                            ? "bg-emerald-100 text-emerald-800"
                            : log.status === "denied"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="cursor-pointer rounded-lg bg-[#F4F0FF] px-2.5 py-1 text-[11px] font-bold text-[#6D28D9]"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log Detail Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Audit Entry Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="cursor-pointer px-2 py-1 text-slate-500"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              <p>
                <strong>Timestamp:</strong>{" "}
                {new Date(selectedLog.created_at).toLocaleString()}
              </p>
              <p>
                <strong>User:</strong> {selectedLog.user_name} (
                {selectedLog.user_email || "—"})
              </p>
              <p>
                <strong>User ID:</strong>{" "}
                <span className="font-mono">{selectedLog.user_id || "—"}</span>
              </p>
              <p>
                <strong>Role:</strong> {selectedLog.user_role}
              </p>
              <p>
                <strong>Session ID:</strong>{" "}
                <span className="font-mono">
                  {selectedLog.session_id || "—"}
                </span>
              </p>
              <p>
                <strong>IP Address:</strong>{" "}
                <span className="font-mono">{selectedLog.ip_address}</span>
              </p>
              <p>
                <strong>Device:</strong> {selectedLog.device_info}
              </p>
              <p>
                <strong>Module / Action:</strong> {selectedLog.module} /{" "}
                {selectedLog.action_type}
              </p>
              <p>
                <strong>Description:</strong> {selectedLog.action_description}
              </p>
              <p>
                <strong>Status:</strong> {selectedLog.status.toUpperCase()}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
