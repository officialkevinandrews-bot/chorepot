import { SITE_ORIGIN, isRunningInApk } from "./model";

export type TrafficChannel =
  | "YouTube"
  | "TikTok"
  | "Instagram"
  | "Facebook"
  | "Google Search"
  | "Reddit"
  | "Mumsnet"
  | "WhatsApp"
  | "X / Twitter"
  | "Other Referral"
  | "Direct";

export type SignupDevice = "Android App" | "Mobile Web" | "Tablet Web" | "Desktop Web";

export type TrafficAttribution = {
  channel: TrafficChannel;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  referrerHost: string | null;
  landingPath: string | null;
  device: SignupDevice;
  capturedAt: string;
};

const STORAGE_KEY = "chorepot_attribution_v1";
const SYNCED_KEY = "chorepot_attribution_synced_v1";
const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const INTERNAL_HOSTS = new Set([
  "chorepot.co.uk",
  "localhost",
  "127.0.0.1",
]);

function isInternalHost(host: string): boolean {
  if (!host) return true;
  if (INTERNAL_HOSTS.has(host)) return true;
  if (host.endsWith(".chorepot.co.uk")) return true;
  if (host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com")) return true;
  return false;
}

export function extractHostname(urlStr: string | null | undefined): string | null {
  if (!urlStr) return null;
  const trimmed = urlStr.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return host || null;
  } catch {
    return null;
  }
}

function cleanParam(value: string | null | undefined, maxLen = 120): string | null {
  if (!value) return null;
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeTrafficChannel(
  utmSource: string | null | undefined,
  referrerHost: string | null | undefined,
): TrafficChannel {
  const src = (utmSource ?? "").trim().toLowerCase();
  if (src) {
    if (src === "youtube" || src === "yt" || src.includes("youtube") || src === "youtu.be") {
      return "YouTube";
    }
    if (src === "tiktok" || src === "tt" || src.includes("tiktok")) {
      return "TikTok";
    }
    if (src === "instagram" || src === "ig" || src === "insta" || src.includes("instagram")) {
      return "Instagram";
    }
    if (src === "facebook" || src === "fb" || src === "meta" || src.includes("facebook")) {
      return "Facebook";
    }
    if (
      src === "google" ||
      src === "gads" ||
      src === "google_search" ||
      src === "google-search" ||
      src.includes("google")
    ) {
      return "Google Search";
    }
    if (src === "reddit" || src.includes("reddit")) {
      return "Reddit";
    }
    if (src === "mumsnet" || src.includes("mumsnet")) {
      return "Mumsnet";
    }
    if (src === "whatsapp" || src === "wa" || src.includes("whatsapp")) {
      return "WhatsApp";
    }
    if (src === "twitter" || src === "x" || src === "x.com" || src.includes("twitter")) {
      return "X / Twitter";
    }
    if (src === "direct" || src === "none" || src === "(direct)") {
      return "Direct";
    }
    return "Other Referral";
  }

  const host = (referrerHost ?? "").trim().toLowerCase().replace(/^www\./, "");
  if (!host || isInternalHost(host)) {
    return "Direct";
  }
  if (host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com")) {
    return "YouTube";
  }
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    return "TikTok";
  }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    return "Instagram";
  }
  if (
    host === "facebook.com" ||
    host.endsWith(".facebook.com") ||
    host === "fb.com" ||
    host === "fb.me"
  ) {
    return "Facebook";
  }
  if (
    host === "google.com" ||
    host === "google.co.uk" ||
    host.startsWith("google.") ||
    host.includes(".google.")
  ) {
    return "Google Search";
  }
  if (host === "reddit.com" || host.endsWith(".reddit.com") || host === "redd.it") {
    return "Reddit";
  }
  if (host === "mumsnet.com" || host.endsWith(".mumsnet.com")) {
    return "Mumsnet";
  }
  if (host === "whatsapp.com" || host.endsWith(".whatsapp.com") || host === "wa.me") {
    return "WhatsApp";
  }
  if (host === "t.co" || host === "twitter.com" || host === "x.com" || host.endsWith(".twitter.com")) {
    return "X / Twitter";
  }
  return "Other Referral";
}

export function detectSignupDevice(
  userAgent?: string,
  screenWidth?: number,
  isApkOverride?: boolean,
): SignupDevice {
  const apk = isApkOverride ?? isRunningInApk();
  if (apk) return "Android App";
  const ua = (
    userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "")
  ).toLowerCase();
  const width =
    screenWidth ?? (typeof window !== "undefined" ? window.innerWidth : 1280);

  if (
    ua.includes("ipad") ||
    (ua.includes("android") && !ua.includes("mobile")) ||
    ua.includes("tablet")
  ) {
    return "Tablet Web";
  }
  if (
    ua.includes("mobi") ||
    ua.includes("iphone") ||
    ua.includes("ipod") ||
    ua.includes("android") ||
    width < 768
  ) {
    return "Mobile Web";
  }
  if (width >= 768 && width <= 1024 && ua.includes("macintosh") && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1) {
    return "Tablet Web";
  }
  return "Desktop Web";
}

export function parseAttributionFromUrl(
  search: string,
  pathname: string,
  referrer: string,
  device = detectSignupDevice(),
  nowIso = new Date().toISOString(),
): TrafficAttribution {
  const params = new URLSearchParams(search);
  const utmSource = cleanParam(params.get("utm_source") ?? params.get("ref") ?? params.get("src"));
  const utmMedium = cleanParam(params.get("utm_medium"));
  const utmCampaign = cleanParam(params.get("utm_campaign"));
  const utmContent = cleanParam(params.get("utm_content"));
  const utmTerm = cleanParam(params.get("utm_term"));

  const rawRefHost = extractHostname(referrer);
  const referrerHost = rawRefHost && !isInternalHost(rawRefHost) ? rawRefHost : null;
  const channel = normalizeTrafficChannel(utmSource, referrerHost);

  return {
    channel,
    utmSource,
    utmMedium,
    utmCampaign,
    utmContent,
    utmTerm,
    referrerHost,
    landingPath: cleanParam(pathname, 160) ?? "/",
    device,
    capturedAt: nowIso,
  };
}

export function readStoredAttribution(nowMs = Date.now()): TrafficAttribution | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrafficAttribution>;
    if (!parsed || typeof parsed.channel !== "string" || typeof parsed.capturedAt !== "string") {
      return null;
    }
    const capturedMs = Date.parse(parsed.capturedAt);
    if (Number.isNaN(capturedMs) || nowMs - capturedMs > ATTRIBUTION_TTL_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return {
      channel: parsed.channel as TrafficChannel,
      utmSource: cleanParam(parsed.utmSource ?? null),
      utmMedium: cleanParam(parsed.utmMedium ?? null),
      utmCampaign: cleanParam(parsed.utmCampaign ?? null),
      utmContent: cleanParam(parsed.utmContent ?? null),
      utmTerm: cleanParam(parsed.utmTerm ?? null),
      referrerHost: cleanParam(parsed.referrerHost ?? null),
      landingPath: cleanParam(parsed.landingPath ?? null) ?? "/",
      device: (parsed.device as SignupDevice) || detectSignupDevice(),
      capturedAt: parsed.capturedAt,
    };
  } catch {
    return null;
  }
}

/**
 * Privacy-safe, first-party parent acquisition attribution capture.
 * Called ONLY on public landing / auth pages — NEVER inside Kid Mode or child views.
 * Zero cookies, zero third-party ad pixels.
 */
export function captureTrafficAttribution(): TrafficAttribution | null {
  if (typeof window === "undefined") return null;
  try {
    const incoming = parseAttributionFromUrl(
      window.location.search,
      window.location.pathname,
      document.referrer,
    );
    const existing = readStoredAttribution();
    const incomingHasExplicitCampaign = Boolean(incoming.utmSource || incoming.utmCampaign);
    const incomingHasExternalSource =
      incoming.channel !== "Direct" || Boolean(incoming.referrerHost);

    // Preserve prior non-direct attribution across internal navigation (/ -> /auth),
    // while allowing a newer explicit UTM link or external referrer to upgrade a Direct visit.
    if (existing) {
      const shouldReplace =
        incomingHasExplicitCampaign ||
        (existing.channel === "Direct" && incomingHasExternalSource);
      if (!shouldReplace) {
        return existing;
      }
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(incoming));
    return incoming;
  } catch {
    return null;
  }
}

export function isAttributionSyncedForUser(userId: string): boolean {
  if (typeof window === "undefined" || !userId) return false;
  try {
    const raw = window.localStorage.getItem(SYNCED_KEY);
    if (!raw) return false;
    const ids = JSON.parse(raw) as unknown;
    return Array.isArray(ids) && ids.includes(userId);
  } catch {
    return false;
  }
}

export function markAttributionSyncedForUser(userId: string): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    const raw = window.localStorage.getItem(SYNCED_KEY);
    const existing = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(existing)
      ? existing.filter((x): x is string => typeof x === "string")
      : [];
    if (!list.includes(userId)) {
      list.push(userId);
    }
    window.localStorage.setItem(SYNCED_KEY, JSON.stringify(list.slice(-20)));
  } catch {
    // Non-fatal storage error
  }
}

export type TrackedLinkOptions = {
  origin?: string;
  path?: string;
  source: string;
  medium?: string;
  campaign?: string;
  content?: string;
};

export function buildTrackedUrl(opts: TrackedLinkOptions): string {
  const base = (opts.origin ?? SITE_ORIGIN).replace(/\/+$/, "");
  const cleanPath = opts.path ? (opts.path.startsWith("/") ? opts.path : `/${opts.path}`) : "/";
  const url = new URL(`${base}${cleanPath}`);
  const setSlug = (key: string, val?: string) => {
    const clean = (val ?? "").trim().toLowerCase().replace(/\s+/g, "_");
    if (clean) url.searchParams.set(key, clean);
  };
  setSlug("utm_source", opts.source);
  setSlug("utm_medium", opts.medium);
  setSlug("utm_campaign", opts.campaign);
  setSlug("utm_content", opts.content);
  return url.toString();
}
