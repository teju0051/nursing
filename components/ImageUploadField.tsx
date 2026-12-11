"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ImageUploadField({
  value,
  onUploaded,
  label = "Profile Photograph",
  folder = "profiles",
  disabled = false,
}: {
  value?: string;
  onUploaded: (publicUrl: string) => void;
  label?: string;
  folder?: string;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError("Image must be under 3 MB.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "png";
      const filePath = `${folder}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setError(uploadError.message);
        setUploading(false);
        return;
      }

      const { data: pub } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      if (pub?.publicUrl) {
        onUploaded(pub.publicUrl);
      }
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-bold text-slate-700">
          {label}
        </label>
      )}

      <div
        onClick={() => !disabled && !uploading && inputRef.current?.click()}
        className={`flex items-center gap-4 rounded-2xl border-2 border-dashed border-slate-200 bg-white p-4 transition ${
          disabled
            ? "cursor-default opacity-80"
            : "cursor-pointer hover:border-slate-300 hover:bg-slate-50/60"
        }`}
      >
        {/* White Placeholder / Uploaded Image Preview */}
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
          {value ? (
            <img
              src={value}
              alt={label}
              className="h-full w-full bg-white object-cover"
            />
          ) : (
            <svg
              className="h-7 w-7 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-700">
            {uploading
              ? "Uploading photo..."
              : value
                ? "Click to replace photograph"
                : "Upload photograph"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            PNG, JPG, or WebP up to 3 MB
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          disabled={disabled || uploading}
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
}
