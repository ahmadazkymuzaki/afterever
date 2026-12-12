"use client";

import { memo, type CSSProperties } from "react";

/**
 * Original, procedurally drawn dried-flower ornaments (pampas plumes, dried palm spears,
 * paper roses, eucalyptus) for the Pampas Blush theme. Pure SVG — no raster assets.
 * Everything is deterministic so server and client render identical markup.
 */

const TAU = Math.PI * 2;
const rad = (deg: number) => (deg * Math.PI) / 180;
const f = (n: number) => Math.round(n * 10) / 10;

function polar(cx: number, cy: number, len: number, deg: number): [number, number] {
  return [cx + Math.cos(rad(deg)) * len, cy + Math.sin(rad(deg)) * len];
}

/** Feathery pampas plume: a curved stem with tapered fronds on both sides. */
function Plume({ x, y, angle, length, color, density = 36 }: { x: number; y: number; angle: number; length: number; color: string; density?: number }) {
  const strokes: string[] = [];
  const [ex, ey] = polar(x, y, length, angle);
  const bend = angle + 8;
  const [cx, cy] = polar(x, y, length * 0.55, bend);
  const stem = `M${f(x)} ${f(y)} Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`;
  const startT = 0.32;
  for (let i = 0; i < density; i++) {
    const t = startT + ((1 - startT) * i) / (density - 1);
    // point on quadratic curve
    const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * ex;
    const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ey;
    const taper = Math.sin(Math.PI * ((t - startT) / (1 - startT))) * 0.85 + 0.15;
    const frond = length * 0.26 * taper;
    for (const side of [-1, 1]) {
      const a = angle + side * (32 + (i % 3) * 6);
      const [fx, fy] = polar(px, py, frond * (0.8 + ((i * 7) % 5) / 12), a);
      strokes.push(`M${f(px)} ${f(py)} L${f(fx)} ${f(fy)}`);
    }
  }
  return (
    <g stroke={color} strokeLinecap="round" fill="none">
      <path d={stem} strokeWidth={1.6} strokeOpacity={0.9} />
      <path d={strokes.join(" ")} strokeWidth={1.5} strokeOpacity={0.7} />
    </g>
  );
}

/** Dried palm spear: a fan of thin blades radiating from one point. */
function PalmFan({ x, y, angle, length, spread, blades, color }: { x: number; y: number; angle: number; length: number; spread: number; blades: number; color: string }) {
  const paths: string[] = [];
  for (let i = 0; i < blades; i++) {
    const a = angle - spread / 2 + (spread * i) / (blades - 1);
    const l = length * (0.72 + 0.28 * Math.sin((Math.PI * i) / (blades - 1)));
    const [tx, ty] = polar(x, y, l, a);
    const [lx, ly] = polar(x, y, l * 0.35, a - 2.2);
    const [rx, ry] = polar(x, y, l * 0.35, a + 2.2);
    paths.push(`M${f(x)} ${f(y)} L${f(lx)} ${f(ly)} L${f(tx)} ${f(ty)} L${f(rx)} ${f(ry)} Z`);
  }
  return <path d={paths.join(" ")} fill={color} fillOpacity={0.88} stroke={color} strokeOpacity={0.4} strokeWidth={0.4} />;
}

/** Layered paper rose seen from above. */
function Rose({ x, y, r, petal, center, edge }: { x: number; y: number; r: number; petal: string; center: string; edge: string }) {
  const rings = [1, 0.74, 0.5];
  return (
    <g>
      {rings.map((k, ri) => {
        const n = 6 - ri;
        const petals = Array.from({ length: n }, (_, i) => {
          const a = (TAU * i) / n + ri * 0.6;
          const px = x + Math.cos(a) * r * k * 0.45;
          const py = y + Math.sin(a) * r * k * 0.45;
          return (
            <ellipse
              key={i}
              cx={f(px)}
              cy={f(py)}
              rx={f(r * k * 0.62)}
              ry={f(r * k * 0.48)}
              transform={`rotate(${f((a * 180) / Math.PI)} ${f(px)} ${f(py)})`}
              fill={ri === 2 ? center : petal}
              stroke={edge}
              strokeOpacity={0.35}
              strokeWidth={0.6}
            />
          );
        })
        return <g key={ri}>{petals}</g>;
      })}
      <path
        d={`M${f(x - r * 0.18)} ${f(y)} q${f(r * 0.18)} ${f(-r * 0.25)} ${f(r * 0.32)} 0 q${f(-r * 0.05)} ${f(r * 0.2)} ${f(-r * 0.24)} ${f(r * 0.1)}`}
        fill="none"
        stroke={edge}
        strokeOpacity={0.55}
        strokeWidth={0.8}
      />
    </g>
  );
}

/** Eucalyptus-like leaf sprig. */
function Sprig({ x, y, angle, length, color }: { x: number; y: number; angle: number; length: number; color: string }) {
  const [ex, ey] = polar(x, y, length, angle);
  const leaves = Array.from({ length: 5 }, (_, i) => {
    const t = 0.25 + i * 0.17;
    const px = x + (ex - x) * t;
    const py = y + (ey - y) * t;
    const side = i % 2 ? 1 : -1;
    const [lx, ly] = polar(px, py, 7, angle + side * 55);
    return (
      <ellipse
        key={i}
        cx={f(lx)}
        cy={f(ly)}
        rx={6.5 - i * 0.6}
        ry={3.4 - i * 0.3}
        transform={`rotate(${f(angle + side * 55)} ${f(lx)} ${f(ly)})`}
        fill={color}
        fillOpacity={0.85}
      />
    );
  });
  return (
    <g>
      <path d={`M${f(x)} ${f(y)} L${f(ex)} ${f(ey)}`} stroke={color} strokeWidth={0.9} />
      {leaves}
    </g>
  );
}

export interface PampasPalette {
  plume: string;
  plumeLight: string;
  palm: string;
  palmDark: string;
  rose: string;
  roseCenter: string;
  roseCream: string;
  edge: string;
  leaf: string;
}

export const DEFAULT_PAMPAS_PALETTE: PampasPalette = {
  plume: "#C9B396",
  plumeLight: "#E3D5C1",
  palm: "#D8C3A5",
  palmDark: "#B59670",
  rose: "#C99481",
  roseCenter: "#9C6A55",
  roseCream: "#EFE2D3",
  edge: "#7A5444",
  leaf: "#A9A48C",
};

/** A full corner bouquet drawn for the top-left corner (origin = the corner). */
export const PampasBouquet = memo(function PampasBouquet({ palette = DEFAULT_PAMPAS_PALETTE }: { palette?: PampasPalette }) {
  const p = palette;
  return (
    <svg viewBox="0 0 220 220" className="h-full w-full overflow-visible" aria-hidden="true">
      {/* back layer */}
      <PalmFan x={-6} y={-6} angle={58} length={150} spread={30} blades={13} color={p.palm} />
      <Plume x={-4} y={8} angle={22} length={190} color={p.plume} />
      <Plume x={6} y={-4} angle={70} length={175} color={p.plumeLight} density={22} />
      <PalmFan x={0} y={0} angle={12} length={120} spread={26} blades={11} color={p.palmDark} />
      <Sprig x={8} y={10} angle={44} length={118} color={p.leaf} />
      <Plume x={2} y={2} angle={40} length={150} color={p.plumeLight} density={20} />
      <PalmFan x={4} y={4} angle={84} length={96} spread={22} blades={9} color={p.palmDark} />
      {/* blooms */}
      <Rose x={46} y={40} r={22} petal={p.rose} center={p.roseCenter} edge={p.edge} />
      <Rose x={84} y={22} r={15} petal={p.roseCream} center={p.plume} edge={p.edge} />
      <Rose x={22} y={86} r={16} petal={p.roseCream} center={p.plume} edge={p.edge} />
      <Rose x={78} y={66} r={11} petal={p.rose} center={p.roseCenter} edge={p.edge} />
      {/* dried bunny-tail dots */}
      {[
        [110, 44],
        [118, 30],
        [60, 104],
        [40, 122],
        [100, 84],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={4.2} fill={p.plumeLight} stroke={p.plume} strokeWidth={0.6} />
          <path d={`M${cx} ${cy} L${f(cx! * 0.6)} ${f(cy! * 0.6)}`} stroke={p.plume} strokeWidth={0.7} />
        </g>
      ))}
    </svg>
  );
});

/**
 * Corner placement helper. The bouquet sways very gently around its corner
 * (transform-only CSS animation; disabled under prefers-reduced-motion).
 */
export function PampasCorner({
  corner,
  size = 150,
  className,
  style,
  palette,
  delay = 0,
}: {
  corner: "tl" | "tr" | "bl" | "br";
  size?: number;
  className?: string;
  style?: CSSProperties;
  palette?: PampasPalette;
  delay?: number;
}) {
  const flip =
    corner === "tl" ? "" : corner === "tr" ? "scaleX(-1)" : corner === "bl" ? "scaleY(-1)" : "scale(-1,-1)";
  const pos: CSSProperties =
    corner === "tl"
      ? { top: 0, left: 0 }
      : corner === "tr"
        ? { top: 0, right: 0 }
        : corner === "bl"
          ? { bottom: 0, left: 0 }
          : { bottom: 0, right: 0 };
  return (
    <div
      className={`pointer-events-none absolute ${className ?? ""}`}
      style={{ ...pos, width: size, height: size, transform: flip, ...style }}
      aria-hidden="true"
    >
      <div className="ea-sway h-full w-full" style={{ animationDelay: `${delay}s` }}>
        <PampasBouquet palette={palette} />
      </div>
    </div>
  );
}

/** Small cluster tucked against a circular photo frame (bottom-right of the ring). */
export function FrameSpray({ palette = DEFAULT_PAMPAS_PALETTE, className }: { palette?: PampasPalette; className?: string }) {
  const p = palette;
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden="true">
      <PalmFan x={60} y={120} angle={-95} length={92} spread={34} blades={12} color={p.palm} />
      <Plume x={60} y={124} angle={-70} length={110} color={p.plume} density={20} />
      <Plume x={58} y={124} angle={-118} length={96} color={p.plumeLight} density={18} />
      <PalmFan x={60} y={122} angle={-50} length={70} spread={24} blades={9} color={p.palmDark} />
      <Sprig x={60} y={122} angle={-150} length={60} color={p.leaf} />
      <Rose x={56} y={96} r={14} petal={p.roseCream} center={p.plume} edge={p.edge} />
      <Rose x={76} y={108} r={10} petal={p.rose} center={p.roseCenter} edge={p.edge} />
      <Rose x={40} y={110} r={9} petal={p.rose} center={p.roseCenter} edge={p.edge} />
    </svg>
  );
}
