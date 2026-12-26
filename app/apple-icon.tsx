import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ position: "relative", display: "flex", width: 180, height: 180, background: "#0E0E0D" }}>
        <div
          style={{ position: "absolute", left: 40, top: 30, width: 100, height: 100, borderRadius: 999, background: "#B8864B" }}
        />
        <div style={{ position: "absolute", left: 0, top: 92, width: 180, height: 88, background: "#0E0E0D" }} />
        <div style={{ position: "absolute", left: 24, top: 90, width: 132, height: 4, background: "#B8864B" }} />
      </div>
    ),
    { ...size },
  );
}
