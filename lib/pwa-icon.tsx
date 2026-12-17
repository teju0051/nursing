import { ImageResponse } from "next/og";

const MGM_LOGO_URL = "https://mgmmcha.org/images/logos/mgmlogo.png";
const SUPPORTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/jpg"]);

export async function createPwaIconResponse(size: 192 | 512) {
  const padding = Math.round(size * 0.14);
  const imgSize = size - padding * 2;

  try {
    const res = await fetch(MGM_LOGO_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "image/png,image/jpeg,*/*",
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      throw new Error(`Logo fetch failed with status ${res.status}`);
    }

    const rawType = (res.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const contentType = rawType === "image/jpg" ? "image/jpeg" : rawType;

    if (!SUPPORTED_IMAGE_TYPES.has(contentType)) {
      throw new Error(
        `Unsupported logo content-type: ${contentType || "unknown"}`,
      );
    }

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error("Empty logo response");
    }

    const base64 = Buffer.from(buffer).toString("base64");
    const dataUrl = `data:${contentType};base64,${base64}`;

    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FFFFFF",
          padding: `${padding}px`,
        }}
      >
        <img
          src={dataUrl}
          alt=""
          width={imgSize}
          height={imgSize}
          style={{
            width: `${imgSize}px`,
            height: `${imgSize}px`,
            objectFit: "contain",
          }}
        />
      </div>,
      {
        width: size,
        height: size,
        headers: {
          "Cache-Control": "public, max-age=86400, s-maxage=86400",
        },
      },
    );
  } catch {
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0F172A 0%, #7C3AED 100%)",
          color: "#FFFFFF",
          fontSize: Math.round(size * 0.34),
          fontWeight: 800,
          fontFamily: "sans-serif",
        }}
      >
        KH
      </div>,
      {
        width: size,
        height: size,
        headers: {
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  }
}
