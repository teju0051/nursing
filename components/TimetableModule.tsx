"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  adminSetLectureStatusAction,
  deleteTimetableEntryAction,
  saveTimetableEntryAction,
  teacherRespondLectureAction,
  type TimetableEntry,
} from "@/app/actions/timetable";

type TeacherOption = {
  id: string;
  full_name: string;
  display_name?: string | null;
};

type CalendarView = "day" | "week" | "month";

const NURSING_PROGRAMS = [
  "B.Sc. Nursing",
  "GNM Nursing",
  "ANM Nursing",
  "Post Basic B.Sc. Nursing",
  "M.Sc. Nursing",
];

const ACADEMIC_YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
const DIVISIONS = ["A", "B", "C", "All"];

// 7am to 10pm grid (matches reference calendar)
const START_HOUR = 7;
const END_HOUR = 22;
const HOUR_HEIGHT = 58; // px per hour
const HOURS = Array.from(
  { length: END_HOUR - START_HOUR + 1 },
  (_, i) => START_HOUR + i,
);

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toDateKey(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDays(d: Date, days: number) {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  return copy;
}

function startOfWeek(d: Date) {
  const day = d.getDay(); // 0 = Sun
  return addDays(d, -day);
}

function formatHourLabel(hour: number) {
  if (hour === 12) return "12pm";
  if (hour > 12) return `${hour - 12}pm`;
  return `${hour}am`;
}

function formatTime12(t: string) {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  const h = Number(hStr);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${mStr} ${ampm}`;
}

function formatTimeShort(t: string) {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  return `${Number(hStr)}:${mStr}`;
}

function timeToMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function TimetableModule({
  role,
  initialEntries,
  teachers = [],
  studentClassInfo,
  onNotify,
}: {
  role: "admin" | "teacher" | "student";
  initialEntries: TimetableEntry[];
  teachers?: TeacherOption[];
  studentClassInfo?: {
    courseProgram: string;
    academicYear: string;
    division: string;
  };
  onNotify?: (type: "success" | "error", text: string) => void;
}) {
  const supabase = createClient();
  const [entries, setEntries] = useState<TimetableEntry[]>(initialEntries);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  // Calendar Navigation & View State
  const [view, setView] = useState<CalendarView>("week");
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [now, setNow] = useState<Date>(() => new Date());

  // Top Bar Filters
  const [filterCourse, setFilterCourse] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");

  // Modals: Admin Schedule/Edit Modal + Lecture Detail/Action Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<TimetableEntry | null>(
    null,
  );

  // Admin Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [subjectTitle, setSubjectTitle] = useState("");
  const [courseProgram, setCourseProgram] = useState(NURSING_PROGRAMS[0]);
  const [academicYear, setAcademicYear] = useState("1st Year");
  const [division, setDivision] = useState("A");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? "");
  const [lectureDate, setLectureDate] = useState(() => toDateKey(new Date()));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [roomLocation, setRoomLocation] = useState("");
  const [saving, setSaving] = useState(false);

  // Update red current-time indicator every minute
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Real-time synchronization across Admin, Teacher, and Student
  useEffect(() => {
    const channel = supabase
      .channel("timetable-realtime-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "timetable_entries" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const added = payload.new as TimetableEntry;
            setEntries((prev) =>
              prev.some((e) => e.id === added.id) ? prev : [...prev, added],
            );
            setLiveNotice(`Schedule updated: "${added.subject_title}" added.`);
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as TimetableEntry;
            setEntries((prev) =>
              prev.map((e) => (e.id === updated.id ? updated : e)),
            );
            setSelectedEntry((prev) =>
              prev && prev.id === updated.id ? updated : prev,
            );
            if (
              updated.status === "cancelled_by_teacher" ||
              updated.status === "cancelled_by_admin"
            ) {
              setLiveNotice(
                `Lecture Cancelled: "${updated.subject_title}" on ${updated.lecture_date}.`,
              );
            } else {
              setLiveNotice(`Schedule updated: "${updated.subject_title}".`);
            }
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id: string }).id;
            setEntries((prev) => prev.filter((e) => e.id !== deletedId));
            setSelectedEntry((prev) =>
              prev && prev.id === deletedId ? null : prev,
            );
            setLiveNotice("A lecture entry was removed from the timetable.");
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  // Calendar Navigation Helpers
  function goToday() {
    setCurrentDate(new Date());
  }

  function goPrev() {
    if (view === "day") setCurrentDate((d) => addDays(d, -1));
    else if (view === "week") setCurrentDate((d) => addDays(d, -7));
    else setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  }

  function goNext() {
    if (view === "day") setCurrentDate((d) => addDays(d, 1));
    else if (view === "week") setCurrentDate((d) => addDays(d, 7));
    else setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  }

  // Admin: Open Create Modal (optionally pre-filled from clicking a time slot)
  function openCreateModal(dateStr?: string, hour?: number) {
    if (role !== "admin") return;
    setEditingId(null);
    setSubjectTitle("");
    setRoomLocation("");
    setLectureDate(dateStr || toDateKey(currentDate));
    if (hour !== undefined) {
      setStartTime(`${pad2(hour)}:00`);
      setEndTime(`${pad2(Math.min(23, hour + 1))}:00`);
    } else {
      setStartTime("09:00");
      setEndTime("10:00");
    }
    setFormModalOpen(true);
  }

  function openEditModal(entry: TimetableEntry) {
    setSelectedEntry(null);
    setEditingId(entry.id);
    setSubjectTitle(entry.subject_title);
    setCourseProgram(entry.course_program);
    setAcademicYear(entry.academic_year);
    setDivision(entry.division || "A");
    setTeacherId(entry.teacher_id || "");
    setLectureDate(entry.lecture_date);
    setStartTime(entry.start_time.slice(0, 5));
    setEndTime(entry.end_time.slice(0, 5));
    setRoomLocation(entry.room_location || "");
    setFormModalOpen(true);
  }

  async function handleAdminSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await saveTimetableEntryAction({
      id: editingId ?? undefined,
      subjectTitle,
      courseProgram,
      academicYear,
      division,
      teacherId,
      lectureDate,
      startTime,
      endTime,
      roomLocation,
    });
    setSaving(false);

    if (res.error || !res.entry) {
      onNotify?.("error", res.error || "Failed to save lecture.");
      return;
    }

    if (editingId) {
      setEntries((prev) =>
        prev.map((item) => (item.id === editingId ? res.entry! : item)),
      );
      onNotify?.("success", `Updated lecture "${res.entry.subject_title}".`);
    } else {
      setEntries((prev) =>
        prev.some((i) => i.id === res.entry!.id) ? prev : [...prev, res.entry!],
      );
      onNotify?.("success", `Scheduled "${res.entry.subject_title}".`);
    }
    setFormModalOpen(false);
  }

  async function handleAdminToggleCancel(entry: TimetableEntry) {
    const isCancelled =
      entry.status === "cancelled_by_admin" ||
      entry.status === "cancelled_by_teacher";
    const nextStatus = isCancelled ? "scheduled" : "cancelled_by_admin";
    const note = !isCancelled
      ? window.prompt("Optional cancellation note for students/faculty:", "") ||
        ""
      : "";

    const res = await adminSetLectureStatusAction(entry.id, nextStatus, note);
    if (res.error || !res.entry) {
      onNotify?.("error", res.error || "Could not update lecture status.");
      return;
    }
    setEntries((prev) =>
      prev.map((item) => (item.id === entry.id ? res.entry! : item)),
    );
    setSelectedEntry(res.entry);
    onNotify?.(
      "success",
      nextStatus === "cancelled_by_admin"
        ? `Cancelled "${entry.subject_title}".`
        : `Reinstated "${entry.subject_title}".`,
    );
  }

  async function handleAdminDelete(entry: TimetableEntry) {
    if (!window.confirm(`Delete "${entry.subject_title}" from the timetable?`))
      return;
    const res = await deleteTimetableEntryAction(entry.id);
    if (res.error) {
      onNotify?.("error", res.error);
      return;
    }
    setEntries((prev) => prev.filter((item) => item.id !== entry.id));
    setSelectedEntry(null);
    onNotify?.("success", `Removed "${entry.subject_title}".`);
  }

  async function handleTeacherResponse(
    entry: TimetableEntry,
    decision: "confirmed" | "cancelled_by_teacher",
  ) {
    let note = "";
    if (decision === "cancelled_by_teacher") {
      const reason = window.prompt(
        `Declining "${entry.subject_title}" will show "Lecture Cancelled" to students. Reason (optional):`,
        "",
      );
      if (reason === null) return;
      note = reason;
    }

    const res = await teacherRespondLectureAction(entry.id, decision, note);
    if (res.error || !res.entry) {
      onNotify?.("error", res.error || "Could not update status.");
      return;
    }

    setEntries((prev) =>
      prev.map((item) => (item.id === entry.id ? res.entry! : item)),
    );
    setSelectedEntry(res.entry);
    onNotify?.(
      "success",
      decision === "confirmed"
        ? `Confirmed lecture "${entry.subject_title}".`
        : `Marked "${entry.subject_title}" as Lecture Cancelled.`,
    );
  }

  // Filtered Entries
  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (filterCourse !== "All" && e.course_program !== filterCourse)
        return false;
      if (filterStatus !== "All") {
        if (filterStatus === "cancelled") {
          if (
            e.status !== "cancelled_by_admin" &&
            e.status !== "cancelled_by_teacher"
          ) {
            return false;
          }
        } else if (e.status !== filterStatus) {
          return false;
        }
      }
      return true;
    });
  }, [entries, filterCourse, filterStatus]);

  // Visible Days for Day / Week View
  const weekStart = useMemo(() => startOfWeek(currentDate), [currentDate]);
  const visibleDays = useMemo(() => {
    if (view === "day") return [currentDate];
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  }, [view, currentDate, weekStart]);

  // Month Grid Days (6 rows x 7 cols = 42 cells)
  const monthDays = useMemo(() => {
    const first = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      1,
    );
    const gridStart = addDays(first, -first.getDay());
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [currentDate]);

  // Header Range Label (e.g. "Dec 6 – 12, 2026")
  const headerRangeLabel = useMemo(() => {
    if (view === "day") {
      return `${MONTH_SHORT[currentDate.getMonth()]} ${currentDate.getDate()}, ${currentDate.getFullYear()}`;
    }
    if (view === "month") {
      return `${MONTH_LONG[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
    }
    const end = addDays(weekStart, 6);
    if (weekStart.getMonth() === end.getMonth()) {
      return `${MONTH_SHORT[weekStart.getMonth()]} ${weekStart.getDate()} – ${end.getDate()}, ${end.getFullYear()}`;
    }
    return `${MONTH_SHORT[weekStart.getMonth()]} ${weekStart.getDate()} – ${MONTH_SHORT[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
  }, [view, currentDate, weekStart]);

  const todayKey = toDateKey(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine =
    currentMinutes >= START_HOUR * 60 && currentMinutes <= (END_HOUR + 1) * 60;
  const nowLineTop = ((currentMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT;

  function getEventStyle(status: TimetableEntry["status"]) {
    if (status === "cancelled_by_admin" || status === "cancelled_by_teacher") {
      return "bg-rose-500 hover:bg-rose-600 text-white border-rose-600";
    }
    if (status === "confirmed") {
      return "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700";
    }
    // Scheduled (Indigo-Blue matching the RoomFlow screenshot)
    return "bg-[#5B63F6] hover:bg-[#4F46E5] text-white border-[#4F46E5]";
  }

  return (
    <div className="space-y-4">
      {liveNotice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-800">
          <span>Live Sync: {liveNotice}</span>
          <button
            type="button"
            onClick={() => setLiveNotice(null)}
            className="cursor-pointer underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TOP FILTER & STATUS LEGEND BAR (Matches RoomFlow screenshot) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {role === "admin" && (
            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#5B63F6]"
            >
              <option value="All">All Courses</option>
              {NURSING_PROGRAMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#5B63F6]"
          >
            <option value="All">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Lecture Cancelled</option>
          </select>

          {role === "student" && studentClassInfo && (
            <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
              {studentClassInfo.courseProgram} • {studentClassInfo.academicYear}{" "}
              (Div {studentClassInfo.division})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Status Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-emerald-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Live
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#5B63F6]" />
              Scheduled
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Confirmed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              Cancelled
            </span>
          </div>

          {role === "admin" && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="min-h-[38px] cursor-pointer rounded-xl bg-[#5B63F6] px-4 py-2 text-xs font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#4F46E5]"
            >
              + Schedule Lecture
            </button>
          )}
        </div>
      </div>

      {/* MAIN INTERACTIVE CALENDAR CARD */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {/* Calendar Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous"
                className="flex h-9 w-9 cursor-pointer items-center justify-center border-r border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next"
                className="flex h-9 w-9 cursor-pointer items-center justify-center text-slate-600 hover:bg-slate-50"
              >
                ›
              </button>
            </div>
            <button
              type="button"
              onClick={goToday}
              className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              today
            </button>
          </div>

          <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            {headerRangeLabel}
          </h2>

          <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5">
            {(["day", "week", "month"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`h-8 cursor-pointer rounded-md px-3.5 text-xs font-semibold capitalize transition ${
                  view === v
                    ? "bg-[#5B63F6] text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* DAY & WEEK TIME-GRID VIEW */}
        {(view === "week" || view === "day") && (
          <div className="overflow-x-auto">
            <div
              className={view === "week" ? "min-w-[780px]" : "min-w-[320px]"}
            >
              {/* Day Column Headers */}
              <div
                className="grid border-b border-slate-200 bg-white"
                style={{
                  gridTemplateColumns: `68px repeat(${visibleDays.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="border-r border-slate-100 py-3 text-center text-[11px] font-medium text-slate-400">
                  all-day
                </div>
                {visibleDays.map((day) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  return (
                    <div
                      key={key}
                      className={`border-r border-slate-100 py-3 text-center text-xs font-bold last:border-r-0 ${
                        isToday
                          ? "bg-indigo-50/60 text-[#4F46E5]"
                          : "text-slate-700"
                      }`}
                    >
                      {DAY_SHORT[day.getDay()]} {day.getMonth() + 1}/
                      {day.getDate()}
                    </div>
                  );
                })}
              </div>

              {/* Time Slots + Positioned Lecture Blocks */}
              <div
                className="relative grid"
                style={{
                  gridTemplateColumns: `68px repeat(${visibleDays.length}, minmax(0, 1fr))`,
                }}
              >
                {/* Left Time Axis */}
                <div className="border-r border-slate-200 bg-white">
                  {HOURS.map((hour) => (
                    <div
                      key={hour}
                      style={{ height: `${HOUR_HEIGHT}px` }}
                      className="border-b border-slate-100 pr-2.5 pt-1 text-right text-[11px] font-medium text-slate-500"
                    >
                      {formatHourLabel(hour)}
                    </div>
                  ))}
                </div>

                {/* Day Columns */}
                {visibleDays.map((day) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  const dayEntries = filteredEntries.filter(
                    (e) => e.lecture_date === key,
                  );

                  return (
                    <div
                      key={key}
                      className={`relative border-r border-slate-100 last:border-r-0 ${
                        isToday ? "bg-indigo-50/30" : "bg-white"
                      }`}
                    >
                      {/* Clickable Hour Grid Rows */}
                      {HOURS.map((hour) => (
                        <div
                          key={hour}
                          style={{ height: `${HOUR_HEIGHT}px` }}
                          onClick={() => openCreateModal(key, hour)}
                          title={
                            role === "admin"
                              ? `Click to schedule lecture at ${formatHourLabel(hour)}`
                              : undefined
                          }
                          className={`border-b border-slate-100 transition ${
                            role === "admin"
                              ? "cursor-pointer hover:bg-indigo-50/40"
                              : ""
                          }`}
                        />
                      ))}

                      {/* Red Current-Time Line on Today Column */}
                      {isToday && showNowLine && (
                        <div
                          style={{ top: `${nowLineTop}px` }}
                          className="pointer-events-none absolute right-0 left-0 z-20 flex items-center"
                        >
                          <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-rose-500" />
                          <div className="h-[2px] flex-1 bg-rose-500" />
                        </div>
                      )}

                      {/* Lecture Event Blocks */}
                      {dayEntries.map((entry) => {
                        const startMin = timeToMinutes(entry.start_time);
                        const endMin = Math.max(
                          startMin + 30,
                          timeToMinutes(entry.end_time),
                        );
                        const top =
                          ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                        const height = Math.max(
                          34,
                          ((endMin - startMin) / 60) * HOUR_HEIGHT - 4,
                        );
                        const isCancelled =
                          entry.status === "cancelled_by_admin" ||
                          entry.status === "cancelled_by_teacher";

                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEntry(entry);
                            }}
                            style={{
                              top: `${Math.max(2, top + 2)}px`,
                              height: `${height}px`,
                            }}
                            className={`absolute right-1 left-1 z-10 flex cursor-pointer flex-col overflow-hidden rounded-lg border px-2 py-1 text-left shadow-xs transition ${getEventStyle(
                              entry.status,
                            )}`}
                          >
                            <span className="truncate text-[10px] font-semibold opacity-90">
                              {formatTimeShort(entry.start_time)} –{" "}
                              {formatTimeShort(entry.end_time)}
                              {isCancelled ? " • CANCELLED" : ""}
                            </span>
                            <span
                              className={`truncate text-xs font-bold leading-tight ${
                                isCancelled ? "line-through" : ""
                              }`}
                            >
                              {entry.subject_title}
                            </span>
                            {height >= 48 && (
                              <span className="truncate text-[10px] opacity-90">
                                {entry.teacher_name}
                                {entry.room_location
                                  ? ` • ${entry.room_location}`
                                  : ""}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* MONTH VIEW */}
        {view === "month" && (
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
                {DAY_SHORT.map((d) => (
                  <div
                    key={d}
                    className="border-r border-slate-100 py-2.5 text-center text-xs font-bold text-slate-600 last:border-r-0"
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthDays.map((day) => {
                  const key = toDateKey(day);
                  const isToday = key === todayKey;
                  const inCurrentMonth =
                    day.getMonth() === currentDate.getMonth();
                  const dayEntries = filteredEntries.filter(
                    (e) => e.lecture_date === key,
                  );

                  return (
                    <div
                      key={key}
                      onClick={() => openCreateModal(key, 9)}
                      className={`min-h-[112px] border-r border-b border-slate-100 p-2 last:border-r-0 ${
                        isToday
                          ? "bg-indigo-50/40"
                          : inCurrentMonth
                            ? "bg-white"
                            : "bg-slate-50/50"
                      } ${role === "admin" ? "cursor-pointer hover:bg-indigo-50/30" : ""}`}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                            isToday
                              ? "bg-[#5B63F6] text-white"
                              : inCurrentMonth
                                ? "text-slate-800"
                                : "text-slate-400"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {dayEntries.slice(0, 3).map((entry) => {
                          const isCancelled =
                            entry.status === "cancelled_by_admin" ||
                            entry.status === "cancelled_by_teacher";
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEntry(entry);
                              }}
                              className={`block w-full cursor-pointer truncate rounded px-1.5 py-0.5 text-left text-[10px] font-bold ${getEventStyle(
                                entry.status,
                              )} ${isCancelled ? "line-through" : ""}`}
                            >
                              {formatTimeShort(entry.start_time)}{" "}
                              {entry.subject_title}
                            </button>
                          );
                        })}
                        {dayEntries.length > 3 && (
                          <p className="text-[10px] font-bold text-slate-500">
                            +{dayEntries.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================
          LECTURE DETAILS & ROLE-ACTION MODAL (ADMIN / TEACHER / STUDENT)
      ========================================================= */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    selectedEntry.status === "cancelled_by_admin" ||
                    selectedEntry.status === "cancelled_by_teacher"
                      ? "bg-rose-100 text-rose-700"
                      : selectedEntry.status === "confirmed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-indigo-100 text-indigo-800"
                  }`}
                >
                  {selectedEntry.status === "cancelled_by_admin" ||
                  selectedEntry.status === "cancelled_by_teacher"
                    ? "Lecture Cancelled"
                    : selectedEntry.status}
                </span>
                <h3 className="mt-2 text-lg font-bold text-slate-900">
                  {selectedEntry.subject_title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-600">
              <p>
                <strong className="text-slate-900">Date &amp; Time:</strong>{" "}
                {selectedEntry.lecture_date} •{" "}
                {formatTime12(selectedEntry.start_time)} –{" "}
                {formatTime12(selectedEntry.end_time)}
              </p>
              <p>
                <strong className="text-slate-900">Assigned Faculty:</strong>{" "}
                {selectedEntry.teacher_name}
              </p>
              <p>
                <strong className="text-slate-900">Class:</strong>{" "}
                {selectedEntry.course_program} ({selectedEntry.academic_year},
                Div {selectedEntry.division})
              </p>
              {selectedEntry.room_location && (
                <p>
                  <strong className="text-slate-900">Room / Ward:</strong>{" "}
                  {selectedEntry.room_location}
                </p>
              )}
              {selectedEntry.teacher_note && (
                <div className="rounded-xl bg-slate-50 p-3 text-slate-700">
                  <strong>Note:</strong> {selectedEntry.teacher_note}
                </div>
              )}
            </div>

            {/* ADMIN ACTIONS */}
            {role === "admin" && (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedEntry)}
                  className="min-h-[38px] cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-[#5B63F6]"
                >
                  Edit Lecture
                </button>
                <button
                  type="button"
                  onClick={() => handleAdminToggleCancel(selectedEntry)}
                  className="min-h-[38px] cursor-pointer rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  {selectedEntry.status === "cancelled_by_admin" ||
                  selectedEntry.status === "cancelled_by_teacher"
                    ? "Reinstate"
                    : "Cancel Lecture"}
                </button>
                <button
                  type="button"
                  onClick={() => handleAdminDelete(selectedEntry)}
                  className="ml-auto min-h-[38px] cursor-pointer px-2 text-xs font-bold text-rose-600 hover:underline"
                >
                  Delete
                </button>
              </div>
            )}

            {/* TEACHER ACTIONS (CONFIRM OR DECLINE ONLY) */}
            {role === "teacher" &&
              selectedEntry.status !== "cancelled_by_admin" && (
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={selectedEntry.status === "confirmed"}
                    onClick={() =>
                      handleTeacherResponse(selectedEntry, "confirmed")
                    }
                    className="min-h-[40px] flex-1 cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45"
                  >
                    {selectedEntry.status === "confirmed"
                      ? "Confirmed ✓"
                      : "Confirm Lecture"}
                  </button>
                  <button
                    type="button"
                    disabled={selectedEntry.status === "cancelled_by_teacher"}
                    onClick={() =>
                      handleTeacherResponse(
                        selectedEntry,
                        "cancelled_by_teacher",
                      )
                    }
                    className="min-h-[40px] flex-1 cursor-pointer rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-45"
                  >
                    {selectedEntry.status === "cancelled_by_teacher"
                      ? "Declined"
                      : "Decline / Cancel"}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {/* =========================================================
          ADMIN SCHEDULE / EDIT LECTURE MODAL
      ========================================================= */}
      {role === "admin" && formModalOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setFormModalOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingId
                    ? "Edit Scheduled Lecture"
                    : "Schedule New Lecture"}
                </h2>
                <p className="text-xs text-slate-500">
                  Syncs instantly to Teacher and Student calendars.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAdminSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Subject / Lecture Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Anatomy & Physiology"
                  value={subjectTitle}
                  onChange={(e) => setSubjectTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#5B63F6]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Assign Faculty *
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">Select Faculty...</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.display_name || t.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Room / Ward
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Hall 204 / ICU Lab"
                    value={roomLocation}
                    onChange={(e) => setRoomLocation(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Course *
                  </label>
                  <select
                    value={courseProgram}
                    onChange={(e) => setCourseProgram(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-semibold"
                  >
                    {NURSING_PROGRAMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Year *
                  </label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-semibold"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Division *
                  </label>
                  <select
                    value={division}
                    onChange={(e) => setDivision(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-semibold"
                  >
                    {DIVISIONS.map((d) => (
                      <option key={d} value={d}>
                        Div {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={lectureDate}
                    onChange={(e) => setLectureDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Start Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    End Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-xl bg-[#5B63F6] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#4F46E5] disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Lecture"
                      : "Publish Lecture"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
