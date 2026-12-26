import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

// Fonts are bundled in ./fonts (latin subset, SIL Open Font License, from Google Fonts) so that
// `next build` never has to reach fonts.googleapis.com; some servers cannot.
const cormorant = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-serif",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
});

const jakarta = localFont({
  src: [
    { path: "./fonts/plus-jakarta-sans-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-sans",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const playfair = localFont({
  src: [
    { path: "./fonts/playfair-display-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-playfair",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
});

const cinzel = localFont({
  src: [
    { path: "./fonts/cinzel-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-cinzel",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
});

const greatVibes = localFont({
  src: [
    { path: "./fonts/great-vibes-400.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-script",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
});

const spaceGrotesk = localFont({
  src: [
    { path: "./fonts/space-grotesk-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-grotesk",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const lora = localFont({
  src: [
    { path: "./fonts/lora-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-lora",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
});

const dmSans = localFont({
  src: [
    { path: "./fonts/dm-sans-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-dmsans",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const bodoni = localFont({
  src: [
    { path: "./fonts/bodoni-moda-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-bodoni",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
});

const manrope = localFont({
  src: [
    { path: "./fonts/manrope-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-manrope",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const montserrat = localFont({
  src: [
    { path: "./fonts/montserrat-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-montserrat",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const lato = localFont({
  src: [
    { path: "./fonts/lato-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/lato-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-lato",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const allura = localFont({
  src: [
    { path: "./fonts/allura-400.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-allura",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
  preload: false,
});

const forum = localFont({
  src: [
    { path: "./fonts/forum-400.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-forum",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
  preload: false,
});

const archivoNarrow = localFont({
  src: [
    { path: "./fonts/archivo-narrow-400-700.woff2", weight: "400 700", style: "normal" },
  ],
  variable: "--font-archivo-narrow",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
  preload: false,
});

const alegreya = localFont({
  src: [
    { path: "./fonts/alegreya-400-900.woff2", weight: "400 900", style: "normal" },
  ],
  variable: "--font-alegreya",
  display: "swap",
  fallback: ["Times New Roman", "serif"],
  adjustFontFallback: "Times New Roman",
  preload: false,
});

function resolveMetadataBase(): URL {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000");
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: "EverAfter — Your Wedding, Beautifully Planned.",
    template: "%s | EverAfter",
  },
  description:
    "Platform perencanaan pernikahan all-in-one untuk calon pengantin Indonesia. Kelola anggaran, tabungan, mahar, seserahan, vendor, tamu, undangan digital, hingga hari-H dalam satu workspace bersama.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html suppressHydrationWarning
      lang="id"
      className={`${cormorant.variable} ${jakarta.variable} ${playfair.variable} ${cinzel.variable} ${greatVibes.variable} ${spaceGrotesk.variable} ${lora.variable} ${dmSans.variable} ${bodoni.variable} ${manrope.variable} ${montserrat.variable} ${lato.variable} ${allura.variable} ${forum.variable} ${alegreya.variable} ${archivoNarrow.variable}`}
    >
      <head>
        {/* Lets staged reveals hide content before first paint; CSS reveals it anyway after 2.5s if JS never runs. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('rv-js')" }} />
      </head>
      <body className="min-h-screen bg-[#FAF8F5] text-[#1F2421] antialiased">
        {children}
        <Toaster
          position="top-right"
          richColors
          toastOptions={{
            style: {
              borderRadius: "12px",
              border: "1px solid #E8DFD3",
            },
          }}
        />
      </body>
    </html>
  );
}
