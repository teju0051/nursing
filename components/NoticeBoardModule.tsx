"use client";

import { useMemo, useState } from "react";
import {
  createNoticeAction,
  deleteNoticeAction,
  type NoticeRecord,
} from "@/app/actions/commercial";

const PROGRAMS = [
  "All",
  "B.Sc. Nursing",
  "GNM Nursing",
  "ANM Nursing",
  "Post Basic B.Sc. Nursing",
  "M.Sc. Nursing",
];
const YEARS = ["All", "1st Year", "2nd Year", "3rd Year", "4th Year"];
const CATEGORIES = [
  "General",
  "Academic",
  "Clinical Duty",
  "Examinations",
  "Inspection",
];

export default function NoticeBoardModule({
  role,
  currentUserName,
  initialNotices = [],
  onNotify,
}: {
  role: "super_admin" | "admin" | "teacher" | "student";
  currentUserId?: string;
  currentUserName: string;
  studentProgram?: string;
  studentYear?: string;
  initialNotices?: NoticeRecord[];
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  const isTeacher = role === "teacher";

  const [notices, setNotices] = useState<NoticeRecord[]>(initialNotices);
  const [filterCategory, setFilterCategory] = useState("All");

  // Publish Form
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState<"normal" | "important" | "urgent">(
    "normal",
  );
  const [targetAudience, setTargetAudience] = useState<
    "all" | "students" | "teachers"
  >(isTeacher ? "students" : "all");
  const [targetProgram, setTargetProgram] = useState("All");
  const [targetYear, setTargetYear] = useState("All");
  const [isPinned, setIsPinned] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const visibleNotices = useMemo(() => {
    return notices.filter((n) => {
      if (filterCategory !== "All" && n.category !== filterCategory) {
        return false;
      }
      return true;
    });
  }, [notices, filterCategory]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPublishing(true);

    const res = await createNoticeAction({
      title,
      body,
      category,
      priority,
      target_audience: isTeacher ? "students" : targetAudience,
      target_program: targetProgram,
      target_year: targetYear,
      is_pinned: isPinned,
      author_name: currentUserName,
      author_role: role,
    });
    setPublishing(false);

    if (res.error || !res.data) {
      onNotify("error", res.error || "Could not send notice.");
      return;
    }

    setNotices((prev) => [res.data!, ...prev]);
    setTitle("");
    setBody("");
    setIsPinned(false);
    onNotify(
      "success",
      isTeacher
        ? "Notice sent! It is now scrolling on the Student Dashboard."
        : "Notice published! It is now live on the target Dashboard marquee.",
    );
  }

  async function handleDelete(noticeId: string) {
    const res = await deleteNoticeAction(noticeId);
    if (res.error) {
      onNotify("error", res.error);
      return;
    }
    setNotices((prev) => prev.filter((n) => n.id !== noticeId));
    onNotify("success", "Notice removed.");
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* LEFT: SEND NOTICE FORM */}
      <form
        onSubmit={handlePublish}
        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            {isTeacher ? "Send Notice to Students" : "Publish Official Notice"}
          </h2>
          <p className="text-xs text-slate-500">
            {isTeacher
              ? "Notices appear immediately in the red scrolling marquee on the Student Dashboard."
              : "Notices appear immediately in the red scrolling marquee on Student and/or Faculty Dashboards."}
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Notice Title *
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Clinical Ward Posting Schedule Updated"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as "normal" | "important" | "urgent")
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="normal">Normal</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent Alert</option>
            </select>
          </div>
        </div>

        <div
          className={`grid gap-2 ${isTeacher ? "grid-cols-2" : "grid-cols-3"}`}
        >
          {!isTeacher && (
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Send To
              </label>
              <select
                value={targetAudience}
                onChange={(e) =>
                  setTargetAudience(
                    e.target.value as "all" | "students" | "teachers",
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
              >
                <option value="all">Students &amp; Faculty</option>
                <option value="students">Students Only</option>
                <option value="teachers">Faculty Only</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Program
            </label>
            <select
              value={targetProgram}
              onChange={(e) => setTargetProgram(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              {PROGRAMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Year
            </label>
            <select
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Notice Message *
          </label>
          <textarea
            rows={4}
            required
            placeholder="Write a clear announcement that will scroll across the dashboard..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={isPinned}
            onChange={(e) => setIsPinned(e.target.checked)}
            className="h-4 w-4 rounded accent-[#7C3AED]"
          />
          Show first in marquee (Pinned)
        </label>

        <button
          type="submit"
          disabled={publishing}
          className="min-h-[44px] w-full cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
        >
          {publishing ? "Sending..." : "Send Notice"}
        </button>
      </form>

      {/* RIGHT: ACTIVE PUBLISHED NOTICES LIST */}
      <div className="space-y-4 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <h1 className="text-base font-bold text-slate-900">
              Active Notices ({visibleNotices.length})
            </h1>
            <p className="text-xs text-slate-500">
              Live announcements currently running on dashboard marquees
            </p>
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
          >
            <option value="All">Category: All</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {visibleNotices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            No active notices right now.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleNotices.map((notice) => (
              <article
                key={notice.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {notice.is_pinned && (
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                          Pinned
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          notice.priority === "urgent"
                            ? "bg-red-100 text-red-700"
                            : notice.priority === "important"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-[#F4F0FF] text-[#6D28D9]"
                        }`}
                      >
                        {notice.priority}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {notice.category}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        To: {notice.target_audience} • {notice.target_program} •{" "}
                        {notice.target_year}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                      {notice.title}
                    </h3>
                  </div>

                  <span className="text-[11px] font-medium text-slate-400">
                    {new Date(notice.created_at).toLocaleString()}
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">
                  {notice.body}
                </p>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500">
                    Sent by{" "}
                    <strong className="text-slate-800">
                      {notice.author_name}
                    </strong>
                  </span>

                  {(role === "super_admin" ||
                    role === "admin" ||
                    notice.author_role === "teacher") && (
                    <button
                      type="button"
                      onClick={() => handleDelete(notice.id)}
                      className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-3 py-1 font-bold text-red-700 hover:bg-red-100"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
