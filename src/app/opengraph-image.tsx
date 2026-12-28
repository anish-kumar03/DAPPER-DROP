import { ImageResponse } from "next/og";

export const alt = "Dapper Drop — Style Drops. Smarter Finds.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: "linear-gradient(135deg, #F7FAFD 0%, #EAF5FF 58%, #8FC9F4 100%)",
        color: "#172B40",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 18,
            background: "#172B40",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#8FC9F4",
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: -1,
          }}
        >
          DD
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>
            DAPPER DROP
          </span>
          <span style={{ fontSize: 18, color: "#4E6075", fontWeight: 500 }}>
            dapperdrop.online
          </span>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 880 }}>
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            padding: "8px 18px",
            borderRadius: 999,
            background: "#FFFFFF",
            border: "1px solid #E5EDF5",
            fontSize: 20,
            fontWeight: 600,
            color: "#172B40",
          }}
        >
          Men&apos;s Fashion • Footwear • Accessories • Grooming
        </div>
        <div
          style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.06, letterSpacing: -2 }}
        >
          Style Drops. Smarter Finds.
        </div>
        <div style={{ fontSize: 26, color: "#4E6075", lineHeight: 1.4 }}>
          Curated menswear essentials and transparent deal discovery across trusted
          partner retailers.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: "1px solid rgba(23, 43, 64, 0.14)",
          paddingTop: 24,
          fontSize: 20,
          color: "#172B40",
          fontWeight: 600,
        }}
      >
        <span>Curated Style &amp; Deal Radar</span>
        <span>https://dapperdrop.online</span>
      </div>
    </div>,
    { ...size },
  );
}
