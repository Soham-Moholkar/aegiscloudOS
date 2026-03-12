import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background:
            "linear-gradient(135deg, rgba(143,170,196,0.24), rgba(7,17,26,1) 55%), linear-gradient(180deg, #09131d 0%, #07111a 100%)",
          color: "#edf3f6",
          padding: 56,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            border: "1px solid rgba(143,170,196,0.22)",
            borderRadius: 28,
            padding: 42,
            background: "rgba(11,21,33,0.82)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 999,
                  border: "1px solid rgba(143,170,196,0.28)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#8faac4",
                  fontSize: 22,
                  fontWeight: 700,
                }}
              >
                AC
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ fontSize: 24, letterSpacing: 4, textTransform: "uppercase" }}>AegisCloud</div>
                <div style={{ fontSize: 16, letterSpacing: 4, textTransform: "uppercase", color: "#9caab8" }}>
                  OS control plane
                </div>
              </div>
            </div>
            <div style={{ fontSize: 18, color: "#77c1b3" }}>Managed cloud + AI operations</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 860 }}>
            <div style={{ fontSize: 74, lineHeight: 1.02, fontWeight: 600 }}>
              Integrate once. Hand operations, AI observability, and optimization to a real control plane.
            </div>
            <div style={{ fontSize: 28, lineHeight: 1.4, color: "#c6d8ea" }}>
              Hybrid cloud ownership, approval-aware automation, savings attribution, and operator-grade dashboards.
            </div>
          </div>

          <div style={{ display: "flex", gap: 18 }}>
            {[
              "Mode A or B deployment",
              "Runtime graph and audit trail",
              "Pricing and savings visibility",
            ].map((item) => (
              <div
                key={item}
                style={{
                  display: "flex",
                  padding: "14px 20px",
                  borderRadius: 999,
                  border: "1px solid rgba(143,170,196,0.18)",
                  background: "rgba(15,29,44,0.82)",
                  fontSize: 20,
                  color: "#d8e5ef",
                }}
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
