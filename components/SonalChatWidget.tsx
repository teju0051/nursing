"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  getSonalQuickPrompts,
  getSonalReply,
  getSonalRoleMeta,
  getSonalWelcome,
  type SonalQuickAction,
  type SonalRole,
} from "@/lib/sonal-bot";

type ChatMessage = {
  id: string;
  sender: "sonal" | "user";
  text: string;
  action?: SonalQuickAction;
  blocked?: boolean;
  time: string;
};

function normalizeMessageText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) {
    return value.map(normalizeMessageText).filter(Boolean).join("\n");
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const candidate =
      obj.text ??
      obj.reply ??
      obj.message ??
      obj.answer ??
      obj.content ??
      obj.response;
    if (typeof candidate === "string") return candidate;
    return "";
  }
  return String(value);
}

function getActionTarget(action: SonalQuickAction | undefined): string | null {
  if (!action || typeof action !== "object") return null;
  const obj = action as unknown as Record<string, unknown>;
  const candidate =
    obj.targetSection ?? obj.sectionId ?? obj.section ?? obj.target;
  return typeof candidate === "string" && candidate.trim() ? candidate : null;
}

function renderFormattedText(text: unknown) {
  const safeText = normalizeMessageText(text);
  const parts = safeText.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function nowTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function SonalChatWidget({
  role,
  userName,
  onNavigate,
}: {
  role: SonalRole;
  userName: string;
  onNavigate?: (sectionId: string) => void;
}) {
  const meta = useMemo(() => getSonalRoleMeta(role), [role]);
  const quickPrompts = useMemo(() => getSonalQuickPrompts(role), [role]);

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      sender: "sonal",
      text: normalizeMessageText(getSonalWelcome(role, userName)),
      time: "",
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === "welcome" && !m.time ? { ...m, time: nowTime() } : m,
      ),
    );
  }, []);

  useEffect(() => {
    if (isOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  function sendQuery(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: trimmed,
      time: nowTime(),
    };

    const reply = getSonalReply(trimmed, role);
    const replyRecord = reply as unknown as Record<string, unknown>;
    const botMsg: ChatMessage = {
      id: `b-${Date.now() + 1}`,
      sender: "sonal",
      text: normalizeMessageText(reply?.text ?? reply),
      action: reply?.action,
      blocked: Boolean(replyRecord?.blocked ?? replyRecord?.isBlocked),
      time: nowTime(),
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendQuery(input);
  }

  function handleReset() {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: "sonal",
        text: normalizeMessageText(getSonalWelcome(role, userName)),
        time: nowTime(),
      },
    ]);
    setInput("");
  }

  return (
    <div className="pointer-events-none absolute right-4 bottom-14 z-40 flex flex-col items-end">
      {/* EXPANDED CHAT WINDOW */}
      {isOpen && (
        <div className="pointer-events-auto mb-3 flex h-[470px] max-h-[calc(100vh-10rem)] w-[335px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[375px]">
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-[#0F172A] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7C3AED] text-xs font-extrabold text-white">
                SN
                <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-[#0F172A] bg-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-bold leading-tight text-white">
                  {meta.title}
                </p>
                <p className="text-[11px] font-medium text-slate-300">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Start fresh"
                className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Sonal chat"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-sm font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-3.5"
          >
            {messages.map((msg) => {
              const actionTarget = getActionTarget(msg.action);
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === "user"
                        ? "rounded-br-sm bg-[#7C3AED] font-medium text-white"
                        : msg.blocked
                          ? "rounded-bl-sm border border-amber-200 bg-amber-50 text-slate-800"
                          : "rounded-bl-sm border border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <p className="whitespace-pre-line">
                      {msg.sender === "user"
                        ? msg.text
                        : renderFormattedText(msg.text)}
                    </p>

                    {msg.action && actionTarget && onNavigate && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(actionTarget);
                          if (window.innerWidth < 768) {
                            setIsOpen(false);
                          }
                        }}
                        className="mt-2.5 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#F4F0FF] px-2.5 py-1.5 text-[11px] font-bold text-[#6D28D9] transition hover:bg-purple-100"
                      >
                        <span>{msg.action.label}</span>
                        <span>→</span>
                      </button>
                    )}
                  </div>
                  {msg.time && (
                    <span className="mt-1 px-1 text-[10px] text-slate-400">
                      {msg.sender === "sonal" ? "Sonal" : "You"} • {msg.time}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Quick Help Buttons */}
            {messages.length <= 2 && (
              <div className="pt-1">
                <p className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Quick Portal Help
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuery(prompt)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition hover:border-[#7C3AED] hover:bg-[#F4F0FF] hover:text-[#6D28D9]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Sonal in simple words..."
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#7C3AED]"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#7C3AED] text-white transition hover:bg-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </form>

          <div className="shrink-0 border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-center text-[10px] font-medium text-slate-400">
            Powered by 5onam AI
          </div>
        </div>
      )}

      {/* BOTTOM-RIGHT FLOATING LAUNCHER BUTTON */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close Sonal Helper" : "Open Sonal Helper"}
        className="pointer-events-auto flex cursor-pointer items-center gap-2.5 rounded-full border border-[#6D28D9] bg-[#7C3AED] px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:bg-[#6D28D9] active:scale-[0.98]"
      >
        <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-[#7C3AED]">
          {isOpen ? (
            "✕"
          ) : (
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          )}
          {!isOpen && (
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#7C3AED] bg-emerald-400" />
          )}
        </span>
        <span>{isOpen ? "Close" : "Ask Sonal"}</span>
      </button>
    </div>
  );
}
