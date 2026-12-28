import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#172B40",
        borderRadius: 38,
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "10px solid #FFFFFF",
          borderRadius: "12px 48px 48px 12px",
          width: 102,
          height: 92,
          paddingLeft: 10,
        }}
      >
        <div
          style={{
            width: 48,
            height: 44,
            borderRadius: "4px 24px 24px 4px",
            background: "#8FC9F4",
          }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          top: 28,
          right: 28,
          width: 22,
          height: 22,
          borderRadius: 999,
          background: "#8FC9F4",
        }}
      />
    </div>,
    { ...size },
  );
}
