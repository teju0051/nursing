import { NextResponse } from "next/server";
import versionData from "@/version.json";

export async function GET(request: Request) {
  void request.headers.get("cache-control");

  return NextResponse.json(
    { version: versionData?.version ?? "" },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    },
  );
}
