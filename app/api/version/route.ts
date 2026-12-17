import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const ENV_KEY = "NEXT_PUBLIC_APP_VERSION";

function readVersionFromDotEnv(): string | null {
  for (const fileName of [".env.local", ".env"]) {
    try {
      const content = readFileSync(path.join(process.cwd(), fileName), "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;

        const match = line.match(
          /^NEXT_PUBLIC_APP_VERSION\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s#]+))/,
        );
        if (match) {
          const value = (match[1] ?? match[2] ?? match[3] ?? "").trim();
          if (value) return value;
        }
      }
    } catch {
      // .env.local does not exist on Vercel (expected in production)
    }
  }
  return null;
}

export async function GET(request: Request) {
  void request.url;

  const version =
    readVersionFromDotEnv() ||
    process.env[ENV_KEY]?.trim() ||
    process.env.APP_VERSION?.trim() ||
    "";

  return NextResponse.json(
    { version },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    },
  );
}
