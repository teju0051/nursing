"use client";

import { useEffect, useState } from "react";

export default function AppVersionBadge() {
  const [version, setVersion] = useState<string>(
    process.env.NEXT_PUBLIC_APP_VERSION || "",
  );

  useEffect(() => {
    let active = true;

    fetch("/api/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { version?: string } | null) => {
        if (active && data?.version) {
          setVersion(data.version);
        }
      })
      .catch(() => {
        // Keep the build-time env value if the fetch fails
      });

    return () => {
      active = false;
    };
  }, []);

  if (!version) return null;

  return <>Version {version}</>;
}
