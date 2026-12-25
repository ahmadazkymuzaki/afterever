"use client";

import { hexWithAlpha, type DecorationLevel, type OrnamentPackId } from "@/lib/invitations/types";

interface OrnamentProps {
  pack: OrnamentPackId;
  color: string;
  secondaryColor?: string;
  level?: DecorationLevel;
  className?: string;
}

export function CornerOrnament({
  pack,
  color,
  secondaryColor,
  level = "balanced",
  position = "top-left",
  className = "",
}: OrnamentProps & { position?: "top-left" | "top-right" | "bottom-left" | "bottom-right" }) {
  if (level === "minimal") return null;

  const flipMap: Record<string, string> = {
    "top-left": "",
    "top-right": "scale-x-[-1]",
    "bottom-left": "scale-y-[-1]",
    "bottom-right": "scale-x-[-1] scale-y-[-1]",
  };

  const sizeClass = level === "ornate" ? "w-24 h-24 sm:w-32 sm:h-32" : "w-16 h-16 sm:w-24 sm:h-24";
  const sec = secondaryColor || color;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none ${sizeClass} ${flipMap[position]} ${className}`}
      style={{ color }}
    >
      {pack === "art-deco-gold" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M6 112V14C6 9.5 9.5 6 14 6H112" stroke="currentColor" strokeWidth="1.8" opacity="0.7" />
          <path d="M18 96V24C18 20.7 20.7 18 24 18H96" stroke="currentColor" strokeWidth="1" opacity="0.45" />
          <path d="M6 48C26 48 48 26 48 6" stroke={sec} strokeWidth="1.4" opacity="0.7" />
          <polygon points="18,18 32,12 26,26 12,32" fill="currentColor" opacity="0.45" />
          <circle cx="48" cy="18" r="2.2" fill="currentColor" opacity="0.65" />
          <circle cx="18" cy="48" r="2.2" fill="currentColor" opacity="0.65" />
        </svg>
      )}

      {(pack === "editorial-lines" || pack === "cinema-35mm") && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M10 68V10H68" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
          <line x1="10" y1="20" x2="42" y2="20" stroke={sec} strokeWidth="0.9" opacity="0.35" />
          {pack === "cinema-35mm" && (
            <>
              <rect x="14" y="28" width="6" height="8" rx="1" stroke="currentColor" strokeWidth="1" opacity="0.45" />
              <rect x="14" y="42" width="6" height="8" rx="1" stroke="currentColor" strokeWidth="1" opacity="0.45" />
            </>
          )}
        </svg>
      )}

      {(pack === "watercolor-floral" || pack === "pastel-lace" || pack === "tropical-coast") && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path
            d="M12 96C14 54 34 22 92 14"
            stroke="currentColor"
            strokeWidth="1.5"
            opacity="0.65"
          />
          <ellipse cx="32" cy="48" rx="14" ry="6" transform="rotate(-38 32 48)" fill="currentColor" opacity="0.22" />
          <ellipse cx="52" cy="28" rx="15" ry="6.5" transform="rotate(-14 52 28)" fill={sec} opacity="0.28" />
          <ellipse cx="22" cy="70" rx="12" ry="5" transform="rotate(-62 22 70)" fill="currentColor" opacity="0.2" />
          <circle cx="24" cy="24" r="9" fill={sec} opacity="0.28" />
          <circle cx="24" cy="24" r="4" fill="currentColor" opacity="0.55" />
          {pack === "pastel-lace" && (
            <path d="M8 46Q28 28 46 8" stroke="currentColor" strokeDasharray="3 3" strokeWidth="1.2" opacity="0.5" />
          )}
        </svg>
      )}

      {(pack === "javanese-gunungan" ||
        pack === "sundanese-siger" ||
        pack === "batik-parang" ||
        pack === "minang-gadang" ||
        pack === "bali-candi") && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M8 100V16C8 11 11 8 16 8H100" stroke="currentColor" strokeWidth="1.8" opacity="0.65" />
          <path
            d="M14 68C14 38 36 16 68 14C46 28 28 46 14 68Z"
            fill="currentColor"
            opacity="0.18"
          />
          <path
            d="M18 54C24 34 38 22 58 18C44 30 30 42 18 54Z"
            stroke={sec}
            strokeWidth="1.3"
            opacity="0.7"
          />
          <circle cx="20" cy="20" r="4.5" stroke="currentColor" strokeWidth="1.3" opacity="0.7" />
        </svg>
      )}

      {pack === "islamic-geometry" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M8 94V24C8 14 14 8 24 8H94" stroke="currentColor" strokeWidth="1.5" opacity="0.65" />
          {/* 8-pointed Rub el Hizb */}
          <g transform="translate(30,30)" opacity="0.6">
            <rect x="-12" y="-12" width="24" height="24" stroke="currentColor" strokeWidth="1.2" />
            <rect
              x="-12"
              y="-12"
              width="24"
              height="24"
              transform="rotate(45)"
              stroke={sec}
              strokeWidth="1.2"
            />
            <circle cx="0" cy="0" r="3" fill="currentColor" />
          </g>
        </svg>
      )}

      {pack === "rustic-pampas" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M12 104Q24 44 82 14" stroke="currentColor" strokeWidth="1.6" opacity="0.65" />
          <path d="M22 66Q42 52 54 38" stroke={sec} strokeWidth="1.3" opacity="0.55" />
          <ellipse cx="44" cy="40" rx="16" ry="5" transform="rotate(-35 44 40)" fill={sec} opacity="0.22" />
          <ellipse cx="64" cy="24" rx="14" ry="4.5" transform="rotate(-20 64 24)" fill="currentColor" opacity="0.22" />
        </svg>
      )}

      {pack === "aurora-orbital" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <circle cx="16" cy="16" r="46" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />
          <circle cx="16" cy="16" r="24" stroke={sec} strokeWidth="1.2" opacity="0.55" />
          <circle cx="46" cy="50" r="3" fill="currentColor" opacity="0.7" />
          <circle cx="60" cy="20" r="2.2" fill={sec} opacity="0.8" />
        </svg>
      )}

      {pack === "lampung-siger" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M6 68 L22 24 L36 46 L52 14 L68 42 L84 22 L98 52 L110 68" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M12 74 Q58 60 108 74" stroke={sec} strokeWidth="1.6" />
          <circle cx="52" cy="14" r="3.5" fill={sec} />
          <path d="M16 82 L28 96 M40 80 L52 96 M64 80 L76 96" stroke="currentColor" strokeWidth="1.3" opacity="0.7" />
        </svg>
      )}

      {pack === "paris-filigree" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M8 8 C46 8 64 26 68 54 C42 46 28 32 14 68" stroke="currentColor" strokeWidth="1.6" />
          <path d="M16 16 C36 20 50 38 42 54 C30 50 22 40 24 28" stroke={sec} strokeWidth="1.3" />
          <path d="M72 18 L76 28 L86 30 L76 32 L72 42 L68 32 L58 30 L68 28 Z" fill={sec} opacity="0.75" />
        </svg>
      )}

      {pack === "santorini-dome" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M10 92 V46 C10 22 30 10 52 10 C74 10 94 22 94 46 V92" stroke="currentColor" strokeWidth="1.7" />
          <path d="M22 92 V48 C22 30 35 20 52 20 C69 20 82 30 82 48 V92" stroke={sec} strokeWidth="1.2" opacity="0.65" />
          <path d="M8 96 Q28 88 48 96 T88 96 T116 96" stroke={sec} strokeWidth="1.5" opacity="0.8" />
        </svg>
      )}

      {pack === "neon-prism" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <polygon points="10,10 94,16 48,74" stroke="currentColor" strokeWidth="1.8" />
          <polygon points="22,22 76,26 48,62" stroke={sec} strokeWidth="1.4" opacity="0.85" />
          <line x1="10" y1="10" x2="104" y2="104" stroke={sec} strokeWidth="1" strokeDasharray="3 4" opacity="0.65" />
        </svg>
      )}

      {pack === "diamond-facet" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <polygon points="48,8 84,36 48,88 12,36" stroke="currentColor" strokeWidth="1.6" />
          <polygon points="48,18 72,36 48,72 24,36" stroke={sec} strokeWidth="1.2" opacity="0.8" />
          <path d="M12 36 H84 M48 8 V88" stroke="currentColor" strokeWidth="1" opacity="0.5" />
        </svg>
      )}

      {pack === "chandelier-royal" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M52 6 V28 C34 28 20 42 14 58 M52 28 C70 28 84 42 90 58" stroke="currentColor" strokeWidth="1.6" />
          <path d="M22 60 Q52 78 82 60" stroke={sec} strokeWidth="1.4" />
          <circle cx="14" cy="64" r="3.5" fill={sec} />
          <circle cx="52" cy="76" r="4" fill={sec} />
          <circle cx="90" cy="64" r="3.5" fill={sec} />
          <circle cx="52" cy="6" r="3" fill="currentColor" />
        </svg>
      )}

      {pack === "mountain-ridge" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M4 58 L30 22 L48 44 L70 16 L96 52 L112 58" stroke="currentColor" strokeWidth="1.4" opacity="0.6" strokeLinejoin="round" />
          <path d="M12 66 Q58 58 108 66" stroke={sec} strokeWidth="1.1" opacity="0.48" />
          <circle cx="70" cy="16" r="2.2" fill={sec} opacity="0.7" />
        </svg>
      )}

      {pack === "botanical-mist" && (
        <svg viewBox="0 0 120 120" fill="none" className="h-full w-full">
          <path d="M10 100 C22 62 46 34 88 18" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
          <ellipse cx="42" cy="48" rx="14" ry="4" transform="rotate(-32 42 48)" stroke={sec} strokeWidth="1.1" opacity="0.55" />
          <ellipse cx="66" cy="30" rx="11" ry="3.5" transform="rotate(-18 66 30)" fill={sec} opacity="0.18" />
          <path d="M16 14 Q42 18 68 10" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" opacity="0.35" />
        </svg>
      )}
    </div>
  );
}

export function SectionDivider({
  pack,
  color,
  secondaryColor,
  level = "balanced",
  className = "",
}: OrnamentProps) {
  const sec = secondaryColor || color;

  if (level === "minimal") {
    return (
      <div className={`mx-auto my-3 h-px w-16 opacity-35 ${className}`} style={{ backgroundColor: color }} />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`mx-auto flex items-center justify-center gap-3 py-2 ${className}`}
      style={{ color }}
    >
      <span className="h-px w-10 sm:w-16 opacity-35" style={{ backgroundColor: color }} />
      {pack === "javanese-gunungan" && (
        <svg width="34" height="34" viewBox="0 0 40 40" fill="none">
          <path d="M20 4C14 14 10 23 10 33H30C30 23 26 14 20 4Z" stroke="currentColor" strokeWidth="1.5" fill={sec} fillOpacity="0.14" />
          <path d="M20 9V33M15 21H25" stroke="currentColor" strokeWidth="1.2" opacity="0.75" />
        </svg>
      )}
      {pack === "sundanese-siger" && (
        <svg width="36" height="28" viewBox="0 0 48 32" fill="none">
          <path d="M4 26L14 10L24 4L34 10L44 26Z" stroke="currentColor" strokeWidth="1.5" fill={sec} fillOpacity="0.14" />
          <circle cx="24" cy="16" r="3" fill="currentColor" />
        </svg>
      )}
      {pack === "minang-gadang" && (
        <svg width="42" height="28" viewBox="0 0 56 32" fill="none">
          <path d="M4 10Q18 22 28 8Q38 22 52 10L46 28H10Z" stroke="currentColor" strokeWidth="1.5" fill={sec} fillOpacity="0.16" />
        </svg>
      )}
      {pack === "bali-candi" && (
        <svg width="38" height="30" viewBox="0 0 48 36" fill="none">
          <path d="M6 32H18V12L12 4L6 12ZM30 32H42V12L36 4L30 12Z" stroke="currentColor" strokeWidth="1.4" fill={sec} fillOpacity="0.15" />
          <circle cx="24" cy="18" r="2.5" fill="currentColor" />
        </svg>
      )}
      {pack === "islamic-geometry" && (
        <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
          <rect x="10" y="10" width="20" height="20" stroke="currentColor" strokeWidth="1.3" />
          <rect x="10" y="10" width="20" height="20" transform="rotate(45 20 20)" stroke={sec} strokeWidth="1.3" />
          <circle cx="20" cy="20" r="3.5" fill="currentColor" />
        </svg>
      )}
      {(pack === "art-deco-gold" || pack === "batik-parang") && (
        <svg width="36" height="26" viewBox="0 0 48 32" fill="none">
          <polygon points="24,4 32,16 24,28 16,16" stroke="currentColor" strokeWidth="1.4" fill={sec} fillOpacity="0.16" />
          <circle cx="24" cy="16" r="2.5" fill="currentColor" />
          <path d="M6 16H14M34 16H42" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
        </svg>
      )}
      {(pack === "watercolor-floral" || pack === "pastel-lace" || pack === "rustic-pampas" || pack === "tropical-coast") && (
        <svg width="36" height="26" viewBox="0 0 48 32" fill="none">
          <path d="M8 18C16 10 22 10 24 16C26 10 32 10 40 18" stroke="currentColor" strokeWidth="1.4" fill="none" />
          <circle cx="24" cy="14" r="3.5" fill={sec} />
          <circle cx="15" cy="17" r="2" fill="currentColor" opacity="0.65" />
          <circle cx="33" cy="17" r="2" fill="currentColor" opacity="0.65" />
        </svg>
      )}
      {(pack === "editorial-lines" || pack === "aurora-orbital" || pack === "cinema-35mm" || pack === "neon-prism" || pack === "santorini-dome") && (
        <svg width="28" height="22" viewBox="0 0 36 28" fill="none">
          <circle cx="18" cy="14" r="5" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="18" cy="14" r="1.8" fill={sec} />
        </svg>
      )}
      {(pack === "lampung-siger" || pack === "paris-filigree" || pack === "diamond-facet" || pack === "chandelier-royal") && (
        <svg width="34" height="22" viewBox="0 0 40 28" fill="none">
          <polygon points="20,3 28,14 20,25 12,14" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="20" cy="14" r="2.5" fill={sec} />
          <path d="M2 14 H10 M30 14 H38" stroke={sec} strokeWidth="1.1" opacity="0.75" />
        </svg>
      )}
      {pack === "mountain-ridge" && (
        <svg width="44" height="20" viewBox="0 0 56 24" fill="none">
          <path d="M4 20 L18 6 L28 16 L38 4 L52 20" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="38" cy="4" r="1.8" fill={sec} />
        </svg>
      )}
      {pack === "botanical-mist" && (
        <svg width="40" height="22" viewBox="0 0 48 24" fill="none">
          <path d="M6 16 Q18 6 24 14 Q30 6 42 16" stroke="currentColor" strokeWidth="1.2" fill="none" />
          <circle cx="24" cy="14" r="2.2" fill={sec} />
        </svg>
      )}
      <span className="h-px w-10 sm:w-16 opacity-35" style={{ backgroundColor: color }} />
    </div>
  );
}

export function AmbientParticles({
  effect,
  color,
  contained = false,
}: {
  effect:
    | "none"
    | "petals"
    | "stars"
    | "gold-dust"
    | "aurora"
    | "fireflies"
    | "waves"
    | "mist"
    | "clouds";
  color: string;
  contained?: boolean;
}) {
  if (effect === "none") return null;
  const posClass = contained ? "absolute" : "fixed";

  if (effect === "mist" || effect === "clouds") {
    return (
      <div
        aria-hidden="true"
        className={`${posClass} inset-0 pointer-events-none overflow-hidden z-0`}
      >
        {/* Soft radial gradients instead of animated blur filters: same haze, a fraction of the paint cost. */}
        <div
          className={`${effect === "mist" ? "ea-animate-mist" : "ea-animate-cloud-slow"} absolute -top-32 -left-28 h-[26rem] w-[36rem] rounded-full`}
          style={{
            backgroundImage: `radial-gradient(closest-side, ${hexWithAlpha(color, effect === "mist" ? 0.1 : 0.07)}, transparent)`,
          }}
        />
        <div
          className={`${effect === "mist" ? "ea-animate-mist" : "ea-animate-cloud-mid"} absolute top-1/3 -right-28 h-[28rem] w-[36rem] rounded-full`}
          style={{
            backgroundImage: `radial-gradient(closest-side, ${hexWithAlpha(color, effect === "mist" ? 0.09 : 0.06)}, transparent)`,
            animationDelay: "3s",
          }}
        />
      </div>
    );
  }

  if (effect === "aurora") {
    return (
      <div
        aria-hidden="true"
        className={`${posClass} inset-0 pointer-events-none overflow-hidden z-0`}
      >
        <div
          className="ea-animate-aurora absolute -top-40 left-[18%] h-[28rem] w-[28rem] rounded-full"
          style={{ backgroundImage: `radial-gradient(closest-side, ${hexWithAlpha(color, 0.14)}, transparent)` }}
        />
        <div
          className="ea-animate-aurora absolute top-[28%] right-[10%] h-[30rem] w-[30rem] rounded-full"
          style={{ backgroundImage: `radial-gradient(closest-side, ${hexWithAlpha(color, 0.11)}, transparent)`, animationDelay: "2.5s" }}
        />
      </div>
    );
  }

  const items = [
    { left: "8%", delay: "0s", size: 8, top: "14%" },
    { left: "22%", delay: "1.4s", size: 6, top: "32%" },
    { left: "41%", delay: "2.8s", size: 9, top: "18%" },
    { left: "63%", delay: "0.7s", size: 7, top: "42%" },
    { left: "78%", delay: "2.1s", size: 8, top: "24%" },
    { left: "90%", delay: "3.3s", size: 6, top: "36%" },
  ];

  if (effect === "stars" || effect === "fireflies") {
    return (
      <div
        aria-hidden="true"
        className={`${posClass} inset-0 pointer-events-none overflow-hidden z-0`}
      >
        {items.map((item, idx) => (
          <span
            key={idx}
            className="ea-animate-twinkle absolute rounded-full"
            style={{
              left: item.left,
              top: item.top,
              width: `${item.size}px`,
              height: `${item.size}px`,
              backgroundColor: color,
              boxShadow: effect === "fireflies" ? `0 0 12px ${color}` : undefined,
              animationDelay: item.delay,
              opacity: 0.45,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === "waves") {
    return null;
  }

  // Petals or gold-dust floating downwards gently
  return (
    <div
      aria-hidden="true"
      className={`${posClass} inset-0 pointer-events-none overflow-hidden z-0`}
    >
      {items.map((item, idx) => (
        <span
          key={idx}
          className="ea-animate-petal absolute top-0 rounded-full"
          style={{
            left: item.left,
            width: effect === "petals" ? `${item.size + 4}px` : `${item.size - 1}px`,
            height: effect === "petals" ? `${item.size}px` : `${item.size - 1}px`,
            borderRadius: effect === "petals" ? "65% 35% 70% 30%" : "9999px",
            backgroundColor: color,
            animationDelay: item.delay,
            opacity: 0.35,
          }}
        />
      ))}
    </div>
  );
}
