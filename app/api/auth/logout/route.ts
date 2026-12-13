import { NextResponse } from "next/server";
import { recordLogoutSessionAction } from "@/app/actions/security";

export async function POST() {
  try {
    await recordLogoutSessionAction();
  } catch {
    // Never block user sign-out if audit logging fails
  }

  return NextResponse.json({ ok: true });
}
