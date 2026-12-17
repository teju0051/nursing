import { ImageResponse } from "next/og";

export const alt = "KH Nursing LMS & ERP Portal";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background:
          "linear-gradient(135deg, #0F172A 0%, #312E81 55%, #7C3AED 100%)",
        padding: "64px 72px",
        color: "#FFFFFF",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "56px",
            height: "56px",
            borderRadius: "16px",
            background: "rgba(255,255,255,0.16)",
            fontSize: "26px",
            fontWeight: 800,
          }}
        >
          KH
        </div>
        <div
          style={{
            display: "flex",
            fontSize: "24px",
            fontWeight: 700,
            opacity: 0.9,
          }}
        >
          kh-nursing.vercel.app
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div
          style={{
            display: "flex",
            fontSize: "64px",
            fontWeight: 800,
            lineHeight: 1.08,
          }}
        >
          KH Nursing LMS &amp; ERP
        </div>
        <div
          style={{
            display: "flex",
            fontSize: "28px",
            opacity: 0.9,
            maxWidth: "900px",
          }}
        >
          Student Learning, Faculty Portal, Timetables, Notices &amp; Exam
          Master
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "20px",
          opacity: 0.8,
        }}
      >
        <div style={{ display: "flex" }}>
          Nursing Education Management Platform
        </div>
        <div style={{ display: "flex" }}>Powered by Zen-Tech</div>
      </div>
    </div>,
    { ...size },
  );
}
