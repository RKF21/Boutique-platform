import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

// A sun resting on the horizon. Delete app/favicon.ico (the create-next-app default) so this one wins.
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ position: "relative", display: "flex", width: 32, height: 32, background: "#0E0E0D" }}>
        <div
          style={{ position: "absolute", left: 7, top: 5, width: 18, height: 18, borderRadius: 999, background: "#B8864B" }}
        />
        <div style={{ position: "absolute", left: 0, top: 16, width: 32, height: 16, background: "#0E0E0D" }} />
        <div style={{ position: "absolute", left: 4, top: 15, width: 24, height: 1.5, background: "#B8864B" }} />
      </div>
    ),
    { ...size },
  );
}
