/**
 * Responsive image variants (WebP, 480/960/1600 px wide). Originals are always kept.
 *  - Bundled demo photos: pre-generated files in /public/demo/_v (scripts/generate-demo-image-variants.ts).
 *  - Uploaded public media: /api/public-media/<id>?w=960, generated on first request and cached on disk.
 * Pure module: safe on server and client.
 */
export const IMAGE_VARIANT_WIDTHS = [480, 960, 1600] as const;
export type ImageVariantWidth = (typeof IMAGE_VARIANT_WIDTHS)[number];

const PUBLIC_MEDIA = /^\/api\/(?:public-media|demo-media)\/[A-Za-z0-9_-]+$/;
const DEMO_PHOTO = /^\/demo\/(?!_v\/)[A-Za-z0-9/_.-]+\.(?:jpe?g|png)$/i;

export function isVariantWidth(w: number): w is ImageVariantWidth {
  return (IMAGE_VARIANT_WIDTHS as readonly number[]).includes(w);
}

/** /demo/nature/x.jpg → /demo/_v/nature/x-960.webp */
export function demoVariantPath(url: string, width: ImageVariantWidth): string {
  return url.replace(/^\/demo\//, "/demo/_v/").replace(/\.(jpe?g|png)$/i, `-${width}.webp`);
}

/** URL of one variant, or the original when the source has no variants (external URL, SVG…). */
export function imageVariantUrl(url: string, width: ImageVariantWidth): string {
  if (PUBLIC_MEDIA.test(url)) return `${url}?w=${width}`;
  if (DEMO_PHOTO.test(url) && !url.includes("..")) return demoVariantPath(url, width);
  return url;
}

/** srcset for a photo we can resize, otherwise undefined (the browser just uses src). */
export function buildSrcSet(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (!PUBLIC_MEDIA.test(url) && !(DEMO_PHOTO.test(url) && !url.includes(".."))) return undefined;
  return IMAGE_VARIANT_WIDTHS.map((w) => `${imageVariantUrl(url, w)} ${w}w`).join(", ");
}

/** Storage key of a cached variant next to the original upload. */
export function variantStorageKey(storageKey: string, width: ImageVariantWidth): string {
  return `${storageKey}.w${width}.webp`;
}
