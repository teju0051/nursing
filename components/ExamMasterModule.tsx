"use client";

const TEACHER_EXAM_MASTER_URL = "https://zt-exam-master.vercel.app/auth/login";
const STUDENT_EXAM_MASTER_URL = "https://zt-exam-master.vercel.app/login";

const TEACHER_STEPS = [
  {
    step: "01",
    title: "Log In with Your Zen-Tech Auth Code",
    desc: "Click Create Exam to open Exam Master. Enter your Full Name and the official Auth Code provided by the Zen-Tech Team to unlock full Teacher Dashboard access.",
  },
  {
    step: "02",
    title: "Download the Sample Excel Template",
    desc: "Inside the Teacher Dashboard, go to Create Exam and download the ready-made Sample Excel Template.",
  },
  {
    step: "03",
    title: "Build Your Question Paper in 5 Minutes (AI Ready)",
    desc: "Fill in your questions directly—or upload the Sample Template to ChatGPT or Gemini and ask it to generate your questions in the exact same Excel format.",
  },
  {
    step: "04",
    title: "Configure Test Name, Timer & Start Mode",
    desc: "Upload your Excel file, set the Test Name, Timer, Date, and Time. Choose either Auto-Start (starts automatically at the scheduled date/time) or Manual Start (you start it when the class is ready).",
  },
  {
    step: "05",
    title: "Preview & Publish to Get the 4-Digit Code",
    desc: "Use Preview to double-check all questions before going live. Once verified, click Publish Exam in the top-right corner to generate a unique 4-digit Exam Code and share it with your students.",
  },
  {
    step: "06",
    title: "Sit Back & Relax — Auto-Submit Built In",
    desc: "Remind students to enter their Full Name and Roll No. accurately. When the end time is reached, the exam closes automatically and redirects students back to the Exam Portal login page.",
  },
];

const STUDENT_STEPS = [
  {
    step: "01",
    title: "Open Exam Master & Enter Your Full Name",
    desc: "Click Take Exam to open the Exam Master portal. Type your complete official Full Name accurately—do not use nicknames.",
  },
  {
    step: "02",
    title: "Enter Your Enrollment / Roll Number",
    desc: "In the Enrollment No. field, enter your college Roll No. or the official Enrollment Number provided by your institute.",
  },
  {
    step: "03",
    title: "Type the 4-Digit Faculty Auth PIN",
    desc: "Carefully enter the 4-digit Auth PIN shared by your faculty for this specific exam.",
  },
  {
    step: "04",
    title: "Verify You Are on the Rules Page",
    desc: "Once logged in, confirm that you see the Exam Rules page on your screen. If you do not see the Rules page, you have not entered the exam—re-check your details and 4-digit PIN and try again.",
  },
  {
    step: "05",
    title: "Waiting Lobby? Play Tic-Tac-Toe to Relax",
    desc: "For scheduled exams that auto-start at a set time, enjoy the built-in Tic-Tac-Toe mini-game while waiting so you can refresh and relax your mind until the test begins automatically.",
  },
];

export default function ExamMasterModule({
  role,
}: {
  role: "teacher" | "student";
}) {
  const isTeacher = role === "teacher";
  const examMasterUrl = isTeacher
    ? TEACHER_EXAM_MASTER_URL
    : STUDENT_EXAM_MASTER_URL;

  return (
    <div className="space-y-6">
      {/* HERO ACTION CARD */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#F4F0FF] px-3 py-1 text-[11px] font-bold tracking-wide text-[#6D28D9] uppercase">
                Exam Master Portal
              </span>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                {isTeacher
                  ? "5-Minute Excel Exam Builder"
                  : "Live Proctored Online Exam"}
              </span>
            </div>

            <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
              {isTeacher
                ? "Create & Launch Online Exams in 5 Minutes"
                : "Ready for Your Exam? Read the Rules & Join"}
            </h2>
            <p className="max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              {isTeacher
                ? "Upload an Excel sheet (manual or generated with ChatGPT/Gemini), preview every question, publish with a 4-digit PIN, and let Exam Master handle auto-start, proctoring logs, and auto-ending."
                : "Use your official Full Name, Roll/Enrollment Number, and the 4-digit Auth PIN shared by your faculty to enter Exam Master safely."}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <a
              href={examMasterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-6 py-3 text-sm font-bold whitespace-nowrap text-white transition hover:bg-[#6D28D9]"
            >
              <span>{isTeacher ? "Create Exam" : "Take Exam"}</span>
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          </div>
        </div>

        {/* Direct Portal Link Reference */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
          <span className="font-semibold text-slate-600">
            Official Exam Portal Link:
          </span>
          <a
            href={examMasterUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-mono font-bold text-[#6D28D9] hover:underline"
          >
            {examMasterUrl}
          </a>
        </div>
      </section>

      {/* TEACHER VIEW */}
      {isTeacher ? (
        <>
          {/* Quick Highlights */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-[#6D28D9] uppercase">
                Access Requirement
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                Full Name + Zen-Tech Auth Code
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Use the official teacher Auth Code provided by the Zen-Tech Team
                to unlock the dashboard.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-[#2563EB] uppercase">
                Flexible Start Modes
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                Auto-Start or Manual Start
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Schedule an automatic start date &amp; time, or trigger the exam
                manually whenever students are seated.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-emerald-700 uppercase">
                Zero Manual Tracking
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                Auto-End &amp; Tab-Switch Logs
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Exams close automatically on time and log any student tab
                switches straight to your faculty report.
              </p>
            </div>
          </section>

          {/* Step-by-Step Teacher Guide */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="mb-5 border-b border-slate-100 pb-4">
              <h3 className="text-base font-bold text-slate-900">
                Step-by-Step Guide: How to Create &amp; Publish an Exam
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Follow these 6 simple steps to prepare and conduct your exam in
                under 5 minutes.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {TEACHER_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] font-mono text-xs font-bold text-white">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900">
                      {item.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Important Faculty Checklist */}
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-slate-800">
              <p className="font-bold text-amber-900">
                Important Reminder Before Sharing the 4-Digit Code:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                <li>
                  Always use <strong>Preview</strong> before clicking{" "}
                  <strong>Publish Exam</strong> (top-right corner) to verify
                  questions, options, and timer.
                </li>
                <li>
                  Instruct every student to enter their{" "}
                  <strong>Full Name</strong> and{" "}
                  <strong>Roll No. / Enrollment No.</strong> accurately so their
                  marks match your attendance register.
                </li>
                <li>
                  At the scheduled end time, the quiz automatically ends and
                  redirects all students back to the Exam Portal login page.
                </li>
              </ul>
            </div>
          </section>
        </>
      ) : (
        <>
          {/* STUDENT ANTI-CHEATING WARNING BANNER */}
          <section className="rounded-2xl border-2 border-red-200 bg-red-50 p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white">
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-red-900">
                  Strict Exam Integrity &amp; Monitoring Notice
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-red-800">
                  Do <strong>NOT</strong> use any third-party device, phone, or
                  external help to cheat. Switching browser tabs, opening other
                  apps, or leaving the exam window is{" "}
                  <strong>
                    automatically detected, logged, and sent directly to your
                    faculty member
                  </strong>
                  .
                </p>
              </div>
            </div>
          </section>

          {/* Step-by-Step Student Guide */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="mb-5 border-b border-slate-100 pb-4">
              <h3 className="text-base font-bold text-slate-900">
                How to Join &amp; Take Your Exam
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Read every step carefully before clicking{" "}
                <strong>Take Exam</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {STUDENT_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] font-mono text-xs font-bold text-white">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900">
                      {item.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}

              {/* Tic-Tac-Toe & Good Luck Card */}
              <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div>
                  <p className="text-xs font-bold text-emerald-800 uppercase">
                    Stay Calm &amp; Focused
                  </p>
                  <h4 className="mt-1 text-sm font-bold text-slate-900">
                    Best of Luck for Your Exam, Students!
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    Make sure you see the <strong>Rules Page</strong> after
                    entering your PIN. If your exam is scheduled to auto-start,
                    play the built-in <strong>Tic-Tac-Toe</strong> game while
                    waiting to stay relaxed. When the timer finishes, your exam
                    submits automatically.
                  </p>
                </div>

                <div className="mt-4">
                  <a
                    href={examMasterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <span>Launch Exam Master</span>
                    <span>→</span>
                  </a>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
