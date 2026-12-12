import { ImageResponse } from "next/og";
import { resolveTemplateDefinition } from "@/lib/invitations/templates-registry";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default async function DemoOpenGraphImage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const template = resolveTemplateDefinition(code);

  const bg = template?.palette.background ?? "#FAF8F5";
  const fg = template?.palette.text ?? "#1F2421";
  const primary = template?.palette.primary ?? "#5C7C67";
  const surface = template?.palette.surface ?? "#FFFFFF";
  const eyebrowText = `EVERAFTER LIVE DEMO · ${template?.categoryLabel ?? "DIGITAL INVITATION"}`;
  const titleText = template?.name ?? "EverAfter Invitation";
  const taglineText = template?.tagline ?? "Interactive Digital Wedding Invitation Platform";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bg,
          color: fg,
          padding: "56px",
          fontFamily: "serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            backgroundColor: surface,
            borderRadius: "36px",
            border: `4px solid ${primary}`,
            padding: "48px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 24,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: primary,
              fontWeight: 700,
              textAlign: "center",
            }}
          >
            {eyebrowText}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 72,
              fontWeight: 700,
              marginTop: 22,
              textAlign: "center",
            }}
          >
            {titleText}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              opacity: 0.78,
              marginTop: 18,
              textAlign: "center",
              maxWidth: "840px",
            }}
          >
            {taglineText}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
