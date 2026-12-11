"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { verifyActiveSessionAction } from "@/app/actions/security";

export default function SessionGuard() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function check() {
      const res = await verifyActiveSessionAction();
      if (!active) return;
      if (
        !res.valid &&
        (res.reason === "terminated" || res.reason === "expired")
      ) {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.push("/login");
        router.refresh();
      }
    }

    check();
    const id = setInterval(check, 60_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [router]);

  return null;
}
