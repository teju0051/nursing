"use client";

import { useState } from "react";
import {
  updateCollegeSettingsAction,
  type CollegeSettings,
} from "@/app/actions/commercial";

const ACCENT_PRESETS = [
  { name: "EdTech Purple (Default)", hex: "#7C3AED" },
  { name: "Clinical Scrub Teal", hex: "#0D9488" },
  { name: "Medical Royal Blue", hex: "#2563EB" },
  { name: "Deep Indigo", hex: "#4F46E5" },
  { name: "Emerald Care", hex: "#059669" },
];

export default function WhiteLabelSettingsModule({
  initialSettings,
  onSaved,
  onNotify,
}: {
  initialSettings: CollegeSettings;
  onSaved?: (settings: CollegeSettings) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}) {
  const [form, setForm] = useState<CollegeSettings>(initialSettings);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.college_name.trim()) return;
    setSaving(true);
    const res = await updateCollegeSettingsAction({
      college_name: form.college_name,
      short_name: form.short_name,
      tagline: form.tagline,
      logo_url: form.logo_url,
      primary_color: form.primary_color,
      email_domain: form.email_domain,
      contact_email: form.contact_email,
      contact_phone: form.contact_phone,
      campus_address: form.campus_address,
    });
    setSaving(false);

    if (res.error || !res.data) {
      onNotify("error", res.error || "Could not update college branding.");
      return;
    }
    setForm(res.data);
    onSaved?.(res.data);
    onNotify(
      "success",
      "White-label branding saved. New domain and identity are live.",
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7"
      >
        <div className="border-b border-slate-100 pb-4">
          <h1 className="text-lg font-bold text-slate-900">
            White-Label College Branding
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Customize institution name, logo, theme accent, and auto-generated
            student email domain without editing source code.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Full Institution Name *
            </label>
            <input
              type="text"
              required
              value={form.college_name}
              onChange={(e) =>
                setForm({ ...form, college_name: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Short Portal Name *
            </label>
            <input
              type="text"
              required
              value={form.short_name}
              onChange={(e) => setForm({ ...form, short_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Portal Tagline
          </label>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Official Logo URL
            </label>
            <input
              type="url"
              placeholder="https://college.edu/logo.png"
              value={form.logo_url}
              onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Student / Staff Email Domain *
            </label>
            <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-[#7C3AED]">
              <span className="bg-slate-50 px-3 py-2.5 font-mono text-xs font-bold text-slate-500">
                @
              </span>
              <input
                type="text"
                required
                placeholder="nursingcollege.edu.in"
                value={form.email_domain}
                onChange={(e) =>
                  setForm({ ...form, email_domain: e.target.value })
                }
                className="w-full px-3 py-2.5 font-mono text-sm outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold text-slate-700">
            Primary Theme Color
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                onClick={() => setForm({ ...form, primary_color: preset.hex })}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  form.primary_color.toLowerCase() === preset.hex.toLowerCase()
                    ? "border-slate-900 bg-slate-50 text-slate-900"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: preset.hex }}
                />
                {preset.name}
              </button>
            ))}
            <input
              type="color"
              value={form.primary_color}
              onChange={(e) =>
                setForm({ ...form, primary_color: e.target.value })
              }
              title="Custom hex color"
              className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Admin Helpdesk Email
            </label>
            <input
              type="email"
              value={form.contact_email}
              onChange={(e) =>
                setForm({ ...form, contact_email: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Campus Contact Phone
            </label>
            <input
              type="tel"
              value={form.contact_phone}
              onChange={(e) =>
                setForm({ ...form, contact_phone: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Campus Address
          </label>
          <input
            type="text"
            value={form.campus_address}
            onChange={(e) =>
              setForm({ ...form, campus_address: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] cursor-pointer rounded-xl px-6 py-3 text-sm font-bold text-white transition disabled:opacity-50"
          style={{ backgroundColor: form.primary_color || "#7C3AED" }}
        >
          {saving ? "Saving Branding..." : "Save White-Label Configuration"}
        </button>
      </form>

      {/* LIVE WHITE-LABEL PREVIEW CARD */}
      <div className="space-y-4 xl:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-bold tracking-wider text-slate-400 uppercase">
            Live Institution Preview
          </p>
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
            <div
              className="p-5 text-white"
              style={{ backgroundColor: form.primary_color || "#7C3AED" }}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                  {form.logo_url ? (
                    <img
                      src={form.logo_url}
                      alt={form.short_name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-xs font-bold text-slate-800">
                      LOGO
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold">
                    {form.short_name || "College Name"}
                  </p>
                  <p className="truncate text-xs text-white/85">
                    {form.college_name}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-white/90">{form.tagline}</p>
            </div>
            <div className="space-y-2 bg-slate-50 p-4 text-xs text-slate-600">
              <div className="flex justify-between">
                <span className="text-slate-400">Sample Student ID:</span>
                <span className="font-mono font-bold text-slate-900">
                  priya.sharma@{form.email_domain || "college.edu"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Campus:</span>
                <span className="font-semibold text-slate-800">
                  {form.campus_address || "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
