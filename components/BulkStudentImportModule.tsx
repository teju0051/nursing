"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import {
  bulkImportStudentsAction,
  type BulkStudentRow,
} from "@/app/actions/commercial";

type ExistingStudentLite = {
  id: string;
  full_name: string;
  phone: string;
  personal_email: string;
  assigned_email: string;
  course_program: string;
  academic_year: string;
  division?: string;
  batch?: string;
  academic_status?: string;
};

export default function BulkStudentImportModule({
  existingStudents = [],
  onImported,
  onNotify,
}: {
  existingStudents?: ExistingStudentLite[];
  onImported?: () => void;
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  const [parsedRows, setParsedRows] = useState<BulkStudentRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<{
    inserted: number;
    skipped: string[];
  } | null>(null);

  function handleDownloadTemplate() {
    const sampleData = [
      {
        "Full Name": "Aarav Kulkarni",
        Phone: "9876543210",
        "Personal Email": "aarav.k@gmail.com",
        Program: "B.Sc. Nursing",
        Year: "1st Year",
        Division: "A",
        Batch: "2026-2030",
      },
      {
        "Full Name": "Sneha Patil",
        Phone: "9822110099",
        "Personal Email": "sneha.p@gmail.com",
        Program: "GNM Nursing",
        Year: "1st Year",
        Division: "A",
        Batch: "2026-2029",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "Nursing_Student_Import_Template.xlsx");
  }

  function handleExportCurrentRoster() {
    if (existingStudents.length === 0) {
      onNotify("error", "No students available to export.");
      return;
    }
    const exportRows = existingStudents.map((s, idx) => ({
      "Sr No": idx + 1,
      "Full Name": s.full_name,
      "Assigned Login Email": s.assigned_email,
      "Personal Email": s.personal_email,
      Phone: s.phone,
      Program: s.course_program,
      Year: s.academic_year,
      Division: s.division || "A",
      Batch: s.batch || "2026-2030",
      Status: s.academic_status || "active",
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Student Roster");
    XLSX.writeFile(
      wb,
      `Student_Roster_${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setSummary(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        firstSheet,
        { defval: "" },
      );

      const mapped: BulkStudentRow[] = rawJson
        .map((r) => {
          const pick = (keys: string[]) => {
            for (const k of keys) {
              const found = Object.keys(r).find(
                (rk) => rk.trim().toLowerCase() === k.toLowerCase(),
              );
              if (found && String(r[found]).trim()) {
                return String(r[found]).trim();
              }
            }
            return "";
          };

          return {
            full_name: pick(["Full Name", "Name", "Student Name", "full_name"]),
            phone: pick(["Phone", "Mobile", "Contact", "phone"]),
            personal_email: pick(["Personal Email", "Email", "personal_email"]),
            course_program:
              pick(["Program", "Course", "Class", "course_program"]) ||
              "B.Sc. Nursing",
            academic_year:
              pick(["Year", "Academic Year", "academic_year"]) || "1st Year",
            division: pick(["Division", "Div", "division"]) || "A",
            batch: pick(["Batch", "batch"]) || "2026-2030",
          };
        })
        .filter((row) => row.full_name.length > 0);

      if (mapped.length === 0) {
        onNotify(
          "error",
          "No valid student rows found. Make sure the sheet has a 'Full Name' column.",
        );
        setParsedRows([]);
        return;
      }

      setParsedRows(mapped);
    } catch {
      onNotify(
        "error",
        "Could not read file. Upload a valid .xlsx or .csv file.",
      );
    }
  }

  async function handleConfirmImport() {
    if (parsedRows.length === 0) return;
    setImporting(true);
    const res = await bulkImportStudentsAction(parsedRows);
    setImporting(false);

    if (res.error && !res.insertedCount) {
      onNotify("error", res.error);
      return;
    }

    setSummary({
      inserted: res.insertedCount ?? 0,
      skipped: res.skipped ?? [],
    });
    setParsedRows([]);
    setFileName("");
    onNotify(
      "success",
      `Imported ${res.insertedCount ?? 0} students successfully.`,
    );
    onImported?.();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Bulk Excel Student Import &amp; Roster Export
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Upload an Excel (.xlsx) or CSV sheet to onboard an entire Nursing
              batch at once with auto-generated college email IDs.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#7C3AED] hover:text-[#6D28D9]"
            >
              Download Excel Template
            </button>
            <button
              type="button"
              onClick={handleExportCurrentRoster}
              className="cursor-pointer rounded-xl bg-[#111827] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Export Current Roster ({existingStudents.length})
            </button>
          </div>
        </div>

        {/* Upload Dropzone */}
        <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-8 text-center transition hover:border-[#7C3AED] hover:bg-[#F4F0FF]/30">
          <svg
            className="h-9 w-9 text-[#7C3AED]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <p className="mt-3 text-sm font-bold text-slate-900">
            {fileName
              ? `Selected: ${fileName}`
              : "Click to choose Excel (.xlsx, .xls) or CSV file"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Expected columns: Full Name, Phone, Personal Email, Program, Year,
            Division, Batch
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileSelect}
            className="hidden"
          />
        </label>

        {summary && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
            <p className="font-bold">
              Import Complete: {summary.inserted} students added to the
              directory.
            </p>
            {summary.skipped.length > 0 && (
              <div className="mt-2 text-amber-800">
                <p className="font-semibold">
                  Skipped ({summary.skipped.length}):
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {summary.skipped.slice(0, 8).map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* PREVIEW TABLE BEFORE COMMIT */}
      {parsedRows.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Preview Ready ({parsedRows.length} Students)
              </h2>
              <p className="text-xs text-slate-500">
                Verify columns below before creating student directory records.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setParsedRows([]);
                  setFileName("");
                }}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
              >
                {importing
                  ? "Importing..."
                  : `Import ${parsedRows.length} Students`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Personal Email</th>
                  <th className="px-4 py-3">Program &amp; Year</th>
                  <th className="px-4 py-3">Batch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {parsedRows.slice(0, 25).map((row, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-2.5 text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-900">
                      {row.full_name}
                    </td>
                    <td className="px-4 py-2.5">{row.phone || " "}</td>
                    <td className="px-4 py-2.5 font-mono text-[#6D28D9]">
                      {row.personal_email || " "}
                    </td>
                    <td className="px-4 py-2.5">
                      {row.course_program} • {row.academic_year} (Div{" "}
                      {row.division})
                    </td>
                    <td className="px-4 py-2.5">{row.batch}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsedRows.length > 25 && (
            <p className="mt-2 text-xs text-slate-500">
              Showing first 25 of {parsedRows.length} rows. All rows will be
              imported.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
