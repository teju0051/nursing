"use client";

import type { NoticeRecord } from "@/app/actions/commercial";

export default function NoticeMarquee({
  notices,
  label = "NOTICE",
}: {
  notices: NoticeRecord[];
  label?: string;
}) {
  if (!notices || notices.length === 0) return null;

  const combinedLength = notices.reduce(
    (sum, n) => sum + n.title.length + n.body.length + 20,
    0,
  );
  const durationSeconds = Math.max(
    18,
    Math.min(65, Math.round(combinedLength / 7)),
  );

  return (
    <div className="mgm-marquee-wrap relative flex h-10 w-full shrink-0 items-center overflow-hidden bg-red-600 text-white shadow-xs">
      <style>{`
        @keyframes mgmNoticeScrollRtl {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-100%);
          }
        }
        .mgm-marquee-track {
          display: inline-flex;
          align-items: center;
          white-space: nowrap;
          padding-left: 100%;
          animation: mgmNoticeScrollRtl ${durationSeconds}s linear infinite;
          will-change: transform;
        }
        .mgm-marquee-wrap:hover .mgm-marquee-track {
          animation-play-state: paused;
        }
      `}</style>

      {/* Fixed Left Tag */}
      <div className="z-10 flex h-full shrink-0 items-center gap-1.5 bg-red-700 px-3.5 text-[11px] font-extrabold tracking-wider text-white uppercase shadow-sm">
        <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
        <span>{label}</span>
      </div>

      {/* Right-to-Left Scrolling Ticker */}
      <div className="relative flex-1 overflow-hidden">
        <div className="mgm-marquee-track gap-10 text-xs font-semibold tracking-wide text-white sm:text-sm">
          {notices.map((notice) => (
            <span key={notice.id} className="inline-flex items-center gap-2">
              {notice.priority === "urgent" && (
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-red-700 uppercase">
                  URGENT
                </span>
              )}
              <strong className="font-extrabold">{notice.title}:</strong>
              <span className="font-medium text-white/95">{notice.body}</span>
              <span className="text-[11px] text-red-100">
                — {notice.author_name}
              </span>
              <span className="mx-3 opacity-60">•</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
