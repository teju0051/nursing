"use client";

import { useEffect, useState } from "react";
import {
  getStudentProfileDetailsAction,
  recordExamAndAwardXpAction,
  type StudentProfileDetails,
} from "@/app/actions/gamification";
import GamificationCard from "./GamificationCard";

export default function StudentProfileModal({
  studentId,
  viewerRole,
  onClose,
  onXpUpdated,
}: {
  studentId: string | null;
  viewerRole: "admin" | "teacher" | "student";
  onClose: () => void;
  onXpUpdated?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<StudentProfileDetails | null>(null);

  // Staff-only: Record Exam & Auto-Award XP
  const [showExamForm, setShowExamForm] = useState(false);
  const [examTitle, setExamTitle] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [score, setScore] = useState("85");
  const [maxScore, setMaxScore] = useState("100");
  const [examDate, setExamDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [savingExam, setSavingExam] = useState(false);

  async function loadDetails(id: string) {
    setLoading(true);
    setError(null);
    const res = await getStudentProfileDetailsAction(id);
    setLoading(false);
    if ("error" in res && res.error) {
      setError(res.error);
      return;
    }
    if (res.data) setDetails(res.data);
  }

  useEffect(() => {
    if (studentId) {
      loadDetails(studentId);
    } else {
      setDetails(null);
    }
  }, [studentId]);

  if (!studentId) return null;

  async function handleRecordExam(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId || !examTitle.trim()) return;
    setSavingExam(true);

    const res = await recordExamAndAwardXpAction({
      studentId,
      examTitle,
      subjectName,
      score: Number(score),
      maxScore: Number(maxScore),
      examDate,
    });

    setSavingExam(false);
    if (res.error) {
      setError(res.error);
      return;
    }

    setExamTitle("");
    setSubjectName("");
    setShowExamForm(false);
    await loadDetails(studentId);
    onXpUpdated?.();
  }

  const st = details?.student;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#7C3AED] text-base font-bold text-white">
              {(st?.full_name || "ST").slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {st?.full_name || "Student Profile"}
              </h2>
              <p className="text-xs text-slate-500">
                {st
                  ? `${st.course_program} • ${st.academic_year} • Division ${st.division} • Batch ${st.batch}`
                  : "Loading profile..."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {loading && (
          <div className="py-12 text-center text-sm font-medium text-slate-500">
            Loading student academic profile...
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {!loading && details && st && (
          <div className="space-y-5">
            {/* Contact & Identity Grid */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold text-slate-400">
                  Assigned LMS Email
                </p>
                <p className="mt-0.5 break-all font-mono font-bold text-[#6D28D9]">
                  {st.assigned_email}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Personal Email</p>
                <p className="mt-0.5 break-all font-semibold text-slate-800">
                  {st.personal_email || "—"}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Contact Number</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {st.phone || "—"}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-400">Academic Status</p>
                <span className="mt-0.5 inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-800">
                  {st.academic_status}
                </span>
              </div>
            </div>

            {/* Gamification & League Status */}
            <GamificationCard xp={st.total_xp} />

            {/* Course Completion Status */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-700">Course Completion Status</span>
                <span className="text-[#6D28D9]">
                  {details.completedLessonsCount} / {details.totalLessonsCount}{" "}
                  modules ({details.completionPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#7C3AED] transition-all"
                  style={{ width: `${details.completionPct}%` }}
                />
              </div>
            </div>

            {/* Examination History */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Examination History &amp; Performance ({details.exams.length})
                </h3>
                {(viewerRole === "admin" || viewerRole === "teacher") && (
                  <button
                    type="button"
                    onClick={() => setShowExamForm((p) => !p)}
                    className="cursor-pointer rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                  >
                    {showExamForm ? "Cancel" : "+ Record Exam & Award XP"}
                  </button>
                )}
              </div>

              {showExamForm && (
                <form
                  onSubmit={handleRecordExam}
                  className="mb-4 grid grid-cols-1 gap-2.5 rounded-xl border border-purple-200 bg-[#F4F0FF]/40 p-3.5 sm:grid-cols-2"
                >
                  <input
                    type="text"
                    required
                    placeholder="Exam Title (e.g., Anatomy Unit Test)"
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Subject Name"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      required
                      min={0}
                      placeholder="Score"
                      value={score}
                      onChange={(e) => setScore(e.target.value)}
                      className="w-1/2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="Max"
                      value={maxScore}
                      onChange={(e) => setMaxScore(e.target.value)}
                      className="w-1/2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    type="date"
                    required
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={savingExam}
                    className="cursor-pointer rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-bold text-white sm:col-span-2 disabled:opacity-50"
                  >
                    {savingExam ? "Saving..." : "Save Exam & Auto-Calculate XP"}
                  </button>
                </form>
              )}

              {details.exams.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No examinations recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase">
                      <tr>
                        <th className="py-2 pr-3">Exam</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {details.exams.map((ex) => {
                        const pct = Math.round(
                          (Number(ex.score) /
                            Math.max(1, Number(ex.max_score))) *
                            100,
                        );
                        return (
                          <tr key={ex.id}>
                            <td className="py-2.5 pr-3">
                              <p className="font-bold text-slate-900">
                                {ex.exam_title}
                              </p>
                              {ex.subject_name && (
                                <p className="text-[11px] text-slate-500">
                                  {ex.subject_name}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">
                              {ex.exam_date}
                            </td>
                            <td className="py-2.5 text-right font-bold text-slate-900">
                              {ex.score}/{ex.max_score}{" "}
                              <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
                                {pct}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent XP Activity */}
            {details.recentXpEvents.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-2.5 text-sm font-bold text-slate-900">
                  Recent XP Activity
                </h3>
                <div className="space-y-2">
                  {details.recentXpEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-slate-700">
                        {ev.description || ev.activity_type.replace("_", " ")}
                      </span>
                      <span className="shrink-0 font-bold text-emerald-600">
                        +{ev.xp_amount} XP
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
