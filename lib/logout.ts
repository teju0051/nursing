"use client";

import { createClient } from "@/lib/supabase/client";

let isLoggingOut = false;

export async function performInstantLogout() {
  if (isLoggingOut) return;
  isLoggingOut = true;

  // 1. Trigger server session/audit log cleanup without blocking the UI
  try {
    fetch("/api/auth/logout", {
      method: "POST",
      keepalive: true,
      credentials: "include",
    }).catch(() => {});
  } catch {
    // ignore network errors
  }

  // Tiny yield so the browser attaches current cookies to the keepalive request
  await new Promise((resolve) => setTimeout(resolve, 60));

  // 2. Clear Supabase auth cookies locally (instant — no remote network wait)
  try {
    const supabase = createClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // ignore
  }

  // 3. Hard redirect clears Next.js Router Cache and prevents stale "Signing in..." state
  window.location.replace("/login");
}
