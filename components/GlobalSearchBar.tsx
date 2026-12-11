"use client";

import { useEffect, useRef, useState } from "react";
import {
  globalSearchAction,
  type GlobalSearchResultItem,
} from "@/app/actions/search";

export default function GlobalSearchBar({
  placeholder = "Search students, faculty, subjects, timetable...",
  onSelectResult,
}: {
  placeholder?: string;
  onSelectResult: (item: GlobalSearchResultItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<GlobalSearchResultItem[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      const res = await globalSearchAction(trimmed);
      setLoading(false);
      if (res.error) {
        setError(res.error);
        setResults([]);
      } else {
        setResults(res.results);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [query]);

  // Group results by category
  const grouped = results.reduce<Record<string, GlobalSearchResultItem[]>>(
    (acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    },
    {},
  );

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative">
        <svg
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>

        <input
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
        />
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute right-0 left-0 z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
          {loading && (
            <div className="px-4 py-6 text-center text-xs font-medium text-slate-500">
              Searching platform...
            </div>
          )}

          {!loading && error && (
            <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {!loading && !error && results.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              No matching results found for &ldquo;{query.trim()}&rdquo;.
            </div>
          )}

          {!loading &&
            !error &&
            Object.entries(grouped).map(([category, items]) => (
              <div key={category} className="mb-2 last:mb-0">
                <p className="px-3 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {category}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectResult(item);
                        setOpen(false);
                      }}
                      className="flex w-full cursor-pointer flex-col rounded-xl px-3 py-2 text-left transition hover:bg-[#F4F0FF]"
                    >
                      <span className="truncate text-xs font-bold text-slate-900">
                        {item.title}
                      </span>
                      <span className="truncate text-[11px] text-slate-500">
                        {item.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
