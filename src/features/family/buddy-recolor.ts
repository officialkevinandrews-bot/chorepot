import { useEffect, useState } from "react";
import { getItemColorZones, type ItemColorZone } from "./buddy-color-zones";

export type ItemColorOverrides = Record<string, string>;

export function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
        break;
      case gn:
        h = ((bn - rn) / d + 2) * 60;
        break;
      case bn:
        h = ((rn - gn) / d + 4) * 60;
        break;
    }
  }
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s <= 0.0001) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hueDistanceDeg(a: number, b: number): number {
  const d = Math.abs(a - b);
  return Math.min(d, 360 - d);
}

/**
 * Checks whether any colour override actually differs from the item's default zone colours.
 */
export function hasActiveColorOverrides(
  itemId: string,
  overrides?: ItemColorOverrides | null,
): boolean {
  if (!overrides) return false;
  const zones = getItemColorZones(itemId);
  if (zones.length === 0) return false;
  for (const z of zones) {
    const ov = overrides[z.id];
    if (ov && ov.toLowerCase() !== z.defaultHex.toLowerCase() && parseHexRgb(ov)) {
      return true;
    }
  }
  return false;
}

/**
 * Pure pixel-buffer luminance-preserving multi-zone recolouring.
 * Protects warm dark-brown anime ink outlines and bright white specular highlights,
 * softly classifies every other pixel across the item's colour zones, and shifts ONLY
 * the zones with custom RGB overrides while preserving original cel-shading contrast!
 */
export function recolorRgbaBuffer(
  data: Uint8ClampedArray,
  zones: ItemColorZone[],
  overrides: ItemColorOverrides,
): void {
  if (zones.length === 0) return;

  // Precompute target HSL per zone (null if unchanged)
  const targets = zones.map((z) => {
    const hex = overrides[z.id];
    if (!hex || hex.toLowerCase() === z.defaultHex.toLowerCase()) return null;
    const rgb = parseHexRgb(hex);
    if (!rgb) return null;
    const [th, ts, tl] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    return { th, ts, tl };
  });

  if (targets.every((t) => t === null)) return;

  const singleZone = zones.length === 1;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!;
    if (a < 18) continue;

    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const [h, s, l] = rgbToHsl(r, g, b);

    // 1. Protect warm dark-brown anime outlines smoothly (keep crisp ink linework untouched!)
    let outlineKeep = 1;
    const isWarmDark = h >= 6 && h <= 52 && s < 0.62;
    if (isWarmDark && l < 0.3) {
      // Smooth ramp: below 0.21 = 100% protected ink; 0.21..0.30 fades in cleanly
      outlineKeep = clamp((l - 0.2) / 0.1, 0, 1);
    } else if (l < 0.14 && !zones.some((z) => z.isNeutral && z.l < 0.36)) {
      outlineKeep = clamp((l - 0.08) / 0.06, 0, 1);
    }
    if (outlineKeep <= 0.01) continue;

    // 2. Protect pure bright specular anime glints smoothly (unless target itself is dark on a white item)
    let glintKeep = 1;
    if (l > 0.94 && s < 0.09 && !zones.some((z) => z.isNeutral && z.l > 0.72)) {
      glintKeep = clamp((0.985 - l) / 0.045, 0, 1);
    }
    if (glintKeep <= 0.01) continue;

    // 3. Soft multi-zone membership weighting
    let targetR = r;
    let targetG = g;
    let targetB = b;

    if (singleZone) {
      const t = targets[0];
      const z = zones[0]!;
      if (!t) continue;
      const relL = l - z.l;
      const newL = clamp(t.tl + relL * 0.84, 0.07, 0.96);
      const satRatio = z.isNeutral ? 1 : z.s > 0.12 ? clamp(s / z.s, 0.45, 1.25) : 1;
      const newS = clamp(t.ts * satRatio, 0, 1);
      [targetR, targetG, targetB] = hslToRgb(t.th, newS, newL);
    } else {
      let totalW = 0;
      let accR = 0;
      let accG = 0;
      let accB = 0;

      for (let k = 0; k < zones.length; k++) {
        const z = zones[k]!;
        let dist: number;
        if (z.isNeutral) {
          // Neutral zone matches low-saturation pixels with similar lightness
          const ds = Math.max(0, s - 0.16) * 3.2;
          const dl = Math.abs(l - z.l) * 2.1;
          dist = Math.sqrt(ds * ds + dl * dl);
        } else {
          // Chromatic zone matches primarily by hue, penalizing very desaturated pixels
          const dh = (hueDistanceDeg(h, z.h) / 180) * 3.4;
          const ds = s < 0.15 ? (0.18 - s) * 4.0 : Math.abs(s - z.s) * 0.45;
          const dl = Math.abs(l - z.l) * 0.35;
          dist = Math.sqrt(dh * dh + ds * ds + dl * dl);
        }

        // Sharp yet anti-aliased Gaussian-like weight so edges stay silky smooth with zero colour bleed
        const w = Math.exp(-(dist * dist) * 14);
        totalW += w;

        const t = targets[k];
        if (t) {
          const relL = l - z.l;
          const newL = clamp(t.tl + relL * 0.82, 0.07, 0.96);
          const satRatio = z.isNeutral ? 1 : z.s > 0.12 ? clamp(s / z.s, 0.5, 1.25) : 1;
          const newS = clamp(t.ts * satRatio, 0, 1);
          const [cr, cg, cb] = hslToRgb(t.th, newS, newL);
          accR += cr * w;
          accG += cg * w;
          accB += cb * w;
        } else {
          accR += r * w;
          accG += g * w;
          accB += b * w;
        }
      }

      if (totalW > 1e-6) {
        targetR = accR / totalW;
        targetG = accG / totalW;
        targetB = accB / totalW;
      }
    }

    const blend = outlineKeep * glintKeep;
    data[i] = Math.round(r + (targetR - r) * blend);
    data[i + 1] = Math.round(g + (targetG - g) * blend);
    data[i + 2] = Math.round(b + (targetB - b) * blend);
  }
}

// Fast in-memory LRU cache of recoloured image data URLs (shared across Stage, Badges, Wardrobe, Siblings!)
const MAX_CACHE_ENTRIES = 160;
const recolorCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string>>();

function buildCacheKey(src: string, itemId: string, overrides: ItemColorOverrides): string {
  const parts = Object.entries(overrides)
    .filter(([, v]) => Boolean(v))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v.toLowerCase()}`)
    .join("&");
  return `${src}|${itemId}|${parts}`;
}

export async function renderRecoloredImage(
  src: string,
  itemId: string,
  overrides?: ItemColorOverrides | null,
): Promise<string> {
  if (typeof window === "undefined" || typeof document === "undefined") return src;
  if (!overrides || !hasActiveColorOverrides(itemId, overrides)) return src;

  const key = buildCacheKey(src, itemId, overrides);
  const cached = recolorCache.get(key);
  if (cached) {
    // Refresh LRU order
    recolorCache.delete(key);
    recolorCache.set(key, cached);
    return cached;
  }

  const pending = inFlight.get(key);
  if (pending) return pending;

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(src);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        recolorRgbaBuffer(imgData.data, getItemColorZones(itemId), overrides);
        ctx.putImageData(imgData, 0, 0);
        const dataUrl = canvas.toDataURL("image/png");
        if (recolorCache.size >= MAX_CACHE_ENTRIES) {
          const oldest = recolorCache.keys().next().value;
          if (oldest) recolorCache.delete(oldest);
        }
        recolorCache.set(key, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(src);
      } finally {
        inFlight.delete(key);
      }
    };
    img.onerror = () => {
      inFlight.delete(key);
      resolve(src);
    };
    img.src = src;
  });

  inFlight.set(key, promise);
  return promise;
}

/**
 * React hook returning either the original image URL (zero overhead when uncoloured)
 * or the cached multi-zone RGB recoloured URL (updates live in <10ms on colour changes).
 */
export function useRecoloredImageUrl(
  src: string | undefined,
  itemId: string | undefined,
  overrides?: ItemColorOverrides | null,
): string | undefined {
  const active = Boolean(src && itemId && hasActiveColorOverrides(itemId, overrides));
  const key = active && src && itemId && overrides ? buildCacheKey(src, itemId, overrides) : "";
  const [resolved, setResolved] = useState<string | undefined>(() =>
    active && key ? (recolorCache.get(key) ?? src) : src,
  );

  useEffect(() => {
    if (!src) {
      setResolved(undefined);
      return;
    }
    if (!active || !itemId || !overrides) {
      setResolved(src);
      return;
    }
    const hit = recolorCache.get(key);
    if (hit) {
      setResolved(hit);
      return;
    }
    let cancelled = false;
    void renderRecoloredImage(src, itemId, overrides).then((url) => {
      if (!cancelled) setResolved(url);
    });
    return () => {
      cancelled = true;
    };
  }, [src, itemId, active, key, overrides]);

  return active ? (resolved ?? src) : src;
}
