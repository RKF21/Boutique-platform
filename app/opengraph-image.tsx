import { ImageResponse } from "next/og";

// Default share card for every page that does not set its own image (stay pages use their hero photo).
export const alt = "Solenne, boutique stays and private experiences";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const OBSIDIAN = "#0E0E0D";
const IVORY = "#F5F0E8";
const BRONZE = "#B8864B";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: OBSIDIAN,
          color: IVORY,
          padding: 80,
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* The mark: a sun resting on the horizon. */}
          <div style={{ position: "relative", display: "flex", width: 56, height: 56 }}>
            <div
              style={{
                position: "absolute",
                left: 6,
                top: 6,
                width: 44,
                height: 44,
                borderRadius: 999,
                background: BRONZE,
              }}
            />
            <div style={{ position: "absolute", left: 0, top: 30, width: 56, height: 26, background: OBSIDIAN }} />
            <div style={{ position: "absolute", left: 0, top: 29, width: 56, height: 2, background: BRONZE }} />
          </div>
          <div style={{ marginLeft: 24, fontSize: 30, letterSpacing: 10 }}>SOLENNE</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, lineHeight: 1.02, maxWidth: 940 }}>Stay somewhere that stays with you.</div>
          <div style={{ marginTop: 32, fontSize: 30, color: BRONZE }}>
            Boutique hotels, private villas and the experiences that go with them
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
