import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  MAX_BILLED_CHILDREN,
  PLAY_SUBSCRIPTION_PRODUCT_ID,
  billedChildTier,
  playBasePlanIdFor,
  subscriptionPence,
  type SubscriptionPeriod,
  type SubscriptionStatus,
} from "./model";

const ANDROID_PACKAGE_NAME = "app.chorepot.family";
const STRIPE_API_BASE = "https://api.stripe.com/v1";

// ============================================================================
// Pure helpers (exported for unit tests)
// ============================================================================

export function parsePlayBasePlanId(
  basePlanId: string | null | undefined,
): { licensedChildren: 1 | 2 | 3 | 4 | 5; billingPeriod: SubscriptionPeriod } | null {
  if (!basePlanId) return null;
  const match = /^child-(1|2|3|4|5plus)-(monthly|yearly)$/.exec(basePlanId.trim());
  if (!match) return null;
  const tierRaw = match[1];
  const period = match[2] as SubscriptionPeriod;
  const licensedChildren = (tierRaw === "5plus" ? MAX_BILLED_CHILDREN : Number(tierRaw)) as
    1 | 2 | 3 | 4 | 5;
  return { licensedChildren, billingPeriod: period };
}

export function inferTierFromStripePrice(
  unitAmountPence: number | null | undefined,
  interval: string | null | undefined,
): { licensedChildren: 1 | 2 | 3 | 4 | 5; billingPeriod: SubscriptionPeriod } | null {
  if (!unitAmountPence || !interval) return null;
  const billingPeriod: SubscriptionPeriod | null =
    interval === "month" ? "monthly" : interval === "year" ? "yearly" : null;
  if (!billingPeriod) return null;
  for (let tier = 1; tier <= MAX_BILLED_CHILDREN; tier++) {
    if (subscriptionPence(tier, billingPeriod) === unitAmountPence) {
      return { licensedChildren: tier as 1 | 2 | 3 | 4 | 5, billingPeriod };
    }
  }
  return null;
}

export function mapStripeStatus(stripeStatus: string | null | undefined): SubscriptionStatus {
  switch (stripeStatus) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
      return "canceled";
    default:
      return "expired";
  }
}

export function isParentRole(role: string | null | undefined): boolean {
  return role === "primary_parent" || role === "co_parent";
}

export function verifyGooglePlayAccountOwnership(
  expectedHouseholdId: string | null | undefined,
  obfuscatedExternalAccountId: string | null | undefined,
): boolean {
  if (!expectedHouseholdId || !obfuscatedExternalAccountId) return true;
  return expectedHouseholdId.trim() === obfuscatedExternalAccountId.trim();
}

export function mapGooglePlayState(
  state: string | null | undefined,
  expiryTimeIso: string | null | undefined,
  nowMs = Date.now(),
): { status: SubscriptionStatus; cancelAtPeriodEnd: boolean } {
  const expiryMs = expiryTimeIso ? Date.parse(expiryTimeIso) : Number.NaN;
  const stillValid = !Number.isNaN(expiryMs) && expiryMs > nowMs;
  switch (state) {
    case "SUBSCRIPTION_STATE_ACTIVE":
      return { status: "active", cancelAtPeriodEnd: false };
    case "SUBSCRIPTION_STATE_IN_GRACE_PERIOD":
      return { status: "past_due", cancelAtPeriodEnd: false };
    case "SUBSCRIPTION_STATE_CANCELED":
      return stillValid
        ? { status: "active", cancelAtPeriodEnd: true }
        : { status: "canceled", cancelAtPeriodEnd: true };
    case "SUBSCRIPTION_STATE_ON_HOLD":
    case "SUBSCRIPTION_STATE_PAUSED":
      return { status: "past_due", cancelAtPeriodEnd: false };
    case "SUBSCRIPTION_STATE_PENDING":
      return { status: "expired", cancelAtPeriodEnd: false };
    default:
      return { status: "expired", cancelAtPeriodEnd: true };
  }
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;
  let timestamp = "";
  const v1Sigs: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key === "t") timestamp = val;
    else if (key === "v1") v1Sigs.push(val);
  }
  if (!timestamp || v1Sigs.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) return false;

  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBytes = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    enc.encode(`${timestamp}.${rawBody}`),
  );
  const expectedHex = Array.from(new Uint8Array(sigBytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return v1Sigs.some((sig) => timingSafeEqualHex(sig.toLowerCase(), expectedHex));
}

// ============================================================================
// Parent authorization lookup (always server-side via userId)
// ============================================================================

async function requireParentHousehold(userId: string): Promise<{
  householdId: string;
  email: string | null;
  householdName: string;
}> {
  const { data: roleRow, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("household_id,role")
    .eq("user_id", userId)
    .maybeSingle();

  if (roleError || !roleRow) {
    throw new Error("We could not find your family household.");
  }
  if (!isParentRole(roleRow.role)) {
    throw new Error("Only a parent account can manage the family subscription.");
  }

  const [{ data: hh }, { data: authUser }] = await Promise.all([
    supabaseAdmin.from("households").select("name").eq("id", roleRow.household_id).maybeSingle(),
    supabaseAdmin.auth.admin.getUserById(userId),
  ]);

  return {
    householdId: roleRow.household_id,
    email: authUser.user?.email ?? null,
    householdName: hh?.name ?? "Chorepot Family",
  };
}

// ============================================================================
// Stripe server integration (zero npm deps — pure fetch + Web Crypto)
// ============================================================================

function getStripeSecretKey(): string {
  const key = process.env["STRIPE_SECRET_KEY"]?.trim();
  if (!key) {
    throw new Error("Stripe is not connected yet (missing STRIPE_SECRET_KEY in Lovable Secrets).");
  }
  return key;
}

async function stripeRequest<T = Record<string, unknown>>(
  path: string,
  options: { method?: "GET" | "POST" | "DELETE"; form?: Record<string, string> } = {},
): Promise<T> {
  const key = getStripeSecretKey();
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
  };
  let body: string | undefined;
  if (options.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(options.form).toString();
  }
  const res = await fetch(`${STRIPE_API_BASE}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body } : {}),
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const errObj = json["error"] as { message?: string } | undefined;
    throw new Error(errObj?.message || `Stripe API error (${res.status}).`);
  }
  return json as T;
}

type CachedStripePriceMap = { fetchedAt: number; keyPrefix: string; map: Record<string, string> };
let cachedStripePrices: CachedStripePriceMap | null = null;

async function resolveStripePriceId(
  childCount: number,
  period: SubscriptionPeriod,
): Promise<string> {
  const planKey = playBasePlanIdFor(childCount, period);

  // 1. Explicit STRIPE_PRICE_MAP_JSON secret takes priority if configured
  const rawMap = process.env["STRIPE_PRICE_MAP_JSON"]?.trim();
  if (rawMap) {
    try {
      const parsed = JSON.parse(rawMap) as Record<string, unknown>;
      const explicit = parsed[planKey];
      if (typeof explicit === "string" && explicit.startsWith("price_")) {
        return explicit;
      }
    } catch {
      console.error(
        "Invalid STRIPE_PRICE_MAP_JSON secret format; falling back to Stripe API lookup.",
      );
    }
  }

  // 2. Auto-discover matching UK GBP recurring prices from the active "Chorepot Family" product!
  const keyPrefix = getStripeSecretKey().slice(0, 12);
  if (
    cachedStripePrices &&
    cachedStripePrices.keyPrefix === keyPrefix &&
    Date.now() - cachedStripePrices.fetchedAt < 5 * 60_000 &&
    cachedStripePrices.map[planKey]
  ) {
    return cachedStripePrices.map[planKey];
  }

  const list = await stripeRequest<{
    data?: Array<{
      id: string;
      active?: boolean;
      currency?: string;
      unit_amount?: number;
      recurring?: { interval?: string; interval_count?: number } | null;
      product?: string | { id?: string; name?: string; active?: boolean };
    }>;
  }>("/prices?active=true&currency=gbp&limit=100&expand[]=data.product");

  const prices = list.data ?? [];
  const preferred = prices.filter((p) => {
    if (!p.active || p.currency?.toLowerCase() !== "gbp" || !p.recurring) return false;
    if ((p.recurring.interval_count ?? 1) !== 1) return false;
    if (typeof p.product === "object" && p.product !== null) {
      if (p.product.active === false) return false;
      return (p.product.name ?? "").toLowerCase().includes("chorepot");
    }
    return true;
  });
  const pool = preferred.length > 0 ? preferred : prices;

  const discovered: Record<string, string> = {};
  for (let tier = 1; tier <= MAX_BILLED_CHILDREN; tier++) {
    for (const per of ["monthly", "yearly"] as const) {
      const targetAmount = subscriptionPence(tier, per);
      const targetInterval = per === "yearly" ? "year" : "month";
      const found = pool.find(
        (p) =>
          p.active &&
          p.currency?.toLowerCase() === "gbp" &&
          p.unit_amount === targetAmount &&
          p.recurring?.interval === targetInterval &&
          (p.recurring.interval_count ?? 1) === 1,
      );
      if (found) {
        discovered[playBasePlanIdFor(tier, per)] = found.id;
      }
    }
  }

  cachedStripePrices = { fetchedAt: Date.now(), keyPrefix, map: discovered };
  const resolved = discovered[planKey];
  if (!resolved) {
    throw new Error(
      `No active UK GBP Stripe price found for ${planKey} (£${(subscriptionPence(childCount, period) / 100).toFixed(2)}/${period === "yearly" ? "yr" : "mo"}).`,
    );
  }
  return resolved;
}

export async function createStripeCheckoutForUser(params: {
  userId: string;
  childCount: number;
  period: SubscriptionPeriod;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url: string }> {
  const { householdId, email, householdName } = await requireParentHousehold(params.userId);
  const tier = billedChildTier(params.childCount);
  const priceId = await resolveStripePriceId(tier, params.period);

  const { data: subRow } = await supabaseAdmin
    .from("household_subscriptions")
    .select("stripe_customer_id,stripe_subscription_id,is_founder_free,status,provider")
    .eq("household_id", householdId)
    .maybeSingle();

  if (subRow?.is_founder_free) {
    throw new Error("Your household already has complimentary Founder Free Access.");
  }

  if (
    subRow?.provider === "google_play" &&
    (subRow.status === "active" || subRow.status === "past_due")
  ) {
    throw new Error(
      "Your family is already subscribed through Google Play. Manage or cancel that plan in the Google Play Store first to avoid being billed twice.",
    );
  }

  // If the household already has an active Stripe subscription, upgrade/switch its price in place
  // with automatic proration instead of creating a duplicate subscription.
  if (
    subRow?.stripe_subscription_id &&
    (subRow.status === "active" || subRow.status === "past_due")
  ) {
    const existing = await stripeRequest<{
      id?: string;
      status?: string;
      items?: { data?: Array<{ id?: string }> };
    }>(`/subscriptions/${encodeURIComponent(subRow.stripe_subscription_id)}`);
    const firstItemId = existing.items?.data?.[0]?.id;
    if (
      firstItemId &&
      (existing.status === "active" ||
        existing.status === "past_due" ||
        existing.status === "trialing")
    ) {
      const updatedSub = await stripeRequest<Record<string, unknown>>(
        `/subscriptions/${encodeURIComponent(subRow.stripe_subscription_id)}`,
        {
          method: "POST",
          form: {
            "items[0][id]": firstItemId,
            "items[0][price]": priceId,
            proration_behavior: "create_prorations",
            "metadata[household_id]": householdId,
            "metadata[licensed_children]": String(tier),
            "metadata[billing_period]": params.period,
          },
        },
      );
      await syncStripeSubscriptionObject(updatedSub, householdId, subRow.stripe_customer_id);
      return { url: params.successUrl };
    }
  }

  let customerId = subRow?.stripe_customer_id ?? null;
  if (!customerId) {
    const customer = await stripeRequest<{ id: string }>("/customers", {
      method: "POST",
      form: {
        ...(email ? { email } : {}),
        name: householdName,
        "metadata[household_id]": householdId,
      },
    });
    customerId = customer.id;
    await supabaseAdmin.from("household_subscriptions").upsert(
      {
        household_id: householdId,
        stripe_customer_id: customerId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "household_id" },
    );
  }

  const session = await stripeRequest<{ url?: string }>("/checkout/sessions", {
    method: "POST",
    form: {
      mode: "subscription",
      customer: customerId,
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      allow_promotion_codes: "true",
      "metadata[household_id]": householdId,
      "metadata[licensed_children]": String(tier),
      "metadata[billing_period]": params.period,
      "subscription_data[metadata][household_id]": householdId,
      "subscription_data[metadata][licensed_children]": String(tier),
      "subscription_data[metadata][billing_period]": params.period,
    },
  });

  if (!session.url) {
    throw new Error("Stripe did not return a checkout URL.");
  }
  return { url: session.url };
}

export async function createStripePortalForUser(params: {
  userId: string;
  returnUrl: string;
}): Promise<{ url: string }> {
  const { householdId } = await requireParentHousehold(params.userId);
  const { data: subRow } = await supabaseAdmin
    .from("household_subscriptions")
    .select("stripe_customer_id")
    .eq("household_id", householdId)
    .maybeSingle();

  if (!subRow?.stripe_customer_id) {
    throw new Error("No Stripe billing account was found for this household yet.");
  }

  const portal = await stripeRequest<{ url?: string }>("/billing_portal/sessions", {
    method: "POST",
    form: {
      customer: subRow.stripe_customer_id,
      return_url: params.returnUrl,
    },
  });

  if (!portal.url) {
    throw new Error("Stripe did not return a billing portal URL.");
  }
  return { url: portal.url };
}

async function upsertSubscriptionPreservingFounder(
  householdId: string,
  patch: {
    status: SubscriptionStatus;
    provider: "stripe" | "google_play";
    billing_period: SubscriptionPeriod | null;
    licensed_children: number;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
    stripe_customer_id?: string | null;
    stripe_subscription_id?: string | null;
    google_play_purchase_token?: string | null;
    google_play_base_plan_id?: string | null;
  },
) {
  const { data: existing } = await supabaseAdmin
    .from("household_subscriptions")
    .select("is_founder_free")
    .eq("household_id", householdId)
    .maybeSingle();

  if (existing?.is_founder_free) return;

  await supabaseAdmin.from("household_subscriptions").upsert(
    {
      household_id: householdId,
      ...patch,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "household_id" },
  );
}

export async function handleStripeWebhookEvent(
  rawBody: string,
  signatureHeader: string | null,
): Promise<{ ok: boolean; status: number; message: string }> {
  const secret = process.env["STRIPE_WEBHOOK_SECRET"]?.trim();
  if (!secret) {
    return { ok: false, status: 500, message: "STRIPE_WEBHOOK_SECRET is not configured." };
  }
  const valid = await verifyStripeWebhookSignature(rawBody, signatureHeader, secret);
  if (!valid) {
    return { ok: false, status: 400, message: "Invalid Stripe signature." };
  }

  const event = JSON.parse(rawBody) as {
    type?: string;
    data?: { object?: Record<string, unknown> };
  };
  const obj = event.data?.object ?? {};

  if (event.type === "checkout.session.completed") {
    const subscriptionId = typeof obj["subscription"] === "string" ? obj["subscription"] : null;
    const customerId = typeof obj["customer"] === "string" ? obj["customer"] : null;
    const meta = (obj["metadata"] as Record<string, string> | undefined) ?? {};
    if (subscriptionId) {
      const sub = await stripeRequest<Record<string, unknown>>(
        `/subscriptions/${encodeURIComponent(subscriptionId)}`,
      );
      await syncStripeSubscriptionObject(sub, meta["household_id"], customerId);
    }
    return { ok: true, status: 200, message: "Handled checkout.session.completed" };
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    await syncStripeSubscriptionObject(obj);
    return { ok: true, status: 200, message: `Handled ${event.type}` };
  }

  if (event.type === "invoice.payment_failed") {
    const subscriptionId = typeof obj["subscription"] === "string" ? obj["subscription"] : null;
    const customerId = typeof obj["customer"] === "string" ? obj["customer"] : null;
    if (subscriptionId) {
      const sub = await stripeRequest<Record<string, unknown>>(
        `/subscriptions/${encodeURIComponent(subscriptionId)}`,
      );
      await syncStripeSubscriptionObject(sub, undefined, customerId);
    }
    return { ok: true, status: 200, message: "Handled invoice.payment_failed" };
  }

  return { ok: true, status: 200, message: `Ignored ${event.type ?? "unknown"}` };
}

async function syncStripeSubscriptionObject(
  sub: Record<string, unknown>,
  fallbackHouseholdId?: string,
  fallbackCustomerId?: string | null,
) {
  const subscriptionId = typeof sub["id"] === "string" ? sub["id"] : null;
  const customerId =
    typeof sub["customer"] === "string" ? sub["customer"] : (fallbackCustomerId ?? null);
  const meta = (sub["metadata"] as Record<string, string> | undefined) ?? {};

  let householdId: string | null = meta["household_id"] || fallbackHouseholdId || null;
  if (!householdId && subscriptionId) {
    const { data } = await supabaseAdmin
      .from("household_subscriptions")
      .select("household_id")
      .eq("stripe_subscription_id", subscriptionId)
      .maybeSingle();
    householdId = data?.household_id ?? null;
  }
  if (!householdId && customerId) {
    const { data } = await supabaseAdmin
      .from("household_subscriptions")
      .select("household_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    householdId = data?.household_id ?? null;
  }
  if (!householdId) return;

  // Read live Stripe item price so Portal upgrades/switches always sync exact child tier & interval!
  const items = (
    sub["items"] as
      | { data?: Array<{ price?: { unit_amount?: number; recurring?: { interval?: string } } }> }
      | undefined
  )?.data;
  const firstPrice = items?.[0]?.price;
  const inferred = inferTierFromStripePrice(
    firstPrice?.unit_amount,
    firstPrice?.recurring?.interval,
  );

  const licensedChildren =
    inferred?.licensedChildren ?? billedChildTier(Number(meta["licensed_children"] || 1));
  const billingPeriod: SubscriptionPeriod | null =
    inferred?.billingPeriod ??
    (meta["billing_period"] === "monthly" || meta["billing_period"] === "yearly"
      ? meta["billing_period"]
      : null);

  const currentPeriodEndSec =
    typeof sub["current_period_end"] === "number"
      ? sub["current_period_end"]
      : typeof (items?.[0] as { current_period_end?: number } | undefined)?.current_period_end ===
          "number"
        ? (items?.[0] as { current_period_end?: number }).current_period_end
        : null;

  await upsertSubscriptionPreservingFounder(householdId, {
    status: mapStripeStatus(typeof sub["status"] === "string" ? sub["status"] : undefined),
    provider: "stripe",
    billing_period: billingPeriod,
    licensed_children: licensedChildren,
    current_period_end: currentPeriodEndSec
      ? new Date(currentPeriodEndSec * 1000).toISOString()
      : null,
    cancel_at_period_end: Boolean(sub["cancel_at_period_end"]),
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
  });
}

// ============================================================================
// Google Play Developer API v3 (pure Web Crypto JWT — works on Node & Workers)
// ============================================================================

let cachedGoogleToken: { token: string; expiresAtMs: number } | null = null;

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGooglePlayAccessToken(): Promise<string> {
  if (cachedGoogleToken && Date.now() < cachedGoogleToken.expiresAtMs - 300_000) {
    return cachedGoogleToken.token;
  }
  const raw = process.env["GOOGLE_PLAY_SERVICE_ACCOUNT_JSON"]?.trim();
  if (!raw) {
    throw new Error(
      "Google Play verification is not connected yet (missing GOOGLE_PLAY_SERVICE_ACCOUNT_JSON in Lovable Secrets).",
    );
  }
  const creds = JSON.parse(raw) as {
    client_email?: string;
    private_key?: string;
    token_uri?: string;
  };
  if (!creds.client_email || !creds.private_key) {
    throw new Error("Invalid GOOGLE_PLAY_SERVICE_ACCOUNT_JSON secret.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const enc = new TextEncoder();
  const header = base64UrlEncode(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claim = base64UrlEncode(
    enc.encode(
      JSON.stringify({
        iss: creds.client_email,
        scope: "https://www.googleapis.com/auth/androidpublisher",
        aud: creds.token_uri || "https://oauth2.googleapis.com/token",
        iat: nowSec,
        exp: nowSec + 3600,
      }),
    ),
  );

  const signingInput = `${header}.${claim}`;
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(creds.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    enc.encode(signingInput),
  );
  const assertion = `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch(creds.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
  });
  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(`Google OAuth token failed: ${tokenJson.error ?? tokenRes.status}`);
  }
  cachedGoogleToken = {
    token: tokenJson.access_token,
    expiresAtMs: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
  };
  return cachedGoogleToken.token;
}

type GooglePlaySubV2 = {
  subscriptionState?: string;
  acknowledgementState?: string;
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
  lineItems?: Array<{
    productId?: string;
    expiryTime?: string;
    offerDetails?: { basePlanId?: string };
    autoRenewingPlan?: { autoRenewEnabled?: boolean };
  }>;
};

async function fetchAndSyncGooglePlayToken(params: {
  purchaseToken: string;
  householdId?: string | null;
  fallbackBasePlanId?: string | null;
  fallbackLicensedChildren?: number | null;
  fallbackBillingPeriod?: SubscriptionPeriod | null;
}): Promise<{ ok: boolean; householdId: string | null; status: SubscriptionStatus }> {
  const accessToken = await getGooglePlayAccessToken();
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(ANDROID_PACKAGE_NAME)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(params.purchaseToken)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Google Play verify failed (${res.status}).`);
  }
  const sub = (await res.json()) as GooglePlaySubV2;
  const line = sub.lineItems?.[0];
  const productId = line?.productId || PLAY_SUBSCRIPTION_PRODUCT_ID;
  const basePlanId = line?.offerDetails?.basePlanId || params.fallbackBasePlanId || null;
  const parsedPlan = parsePlayBasePlanId(basePlanId);
  const expiryTime = line?.expiryTime ?? null;

  // Guard against applying another household's Play purchase token to this household
  if (
    !verifyGooglePlayAccountOwnership(
      params.householdId,
      sub.externalAccountIdentifiers?.obfuscatedExternalAccountId,
    )
  ) {
    throw new Error(
      "This Google Play subscription is already linked to a different Chorepot household.",
    );
  }

  // Acknowledge immediately if needed (Google Play auto-refunds unacknowledged purchases after 3 days!)
  if (
    sub.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED" &&
    (sub.subscriptionState === "SUBSCRIPTION_STATE_ACTIVE" ||
      sub.subscriptionState === "SUBSCRIPTION_STATE_IN_GRACE_PERIOD")
  ) {
    const ackUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(ANDROID_PACKAGE_NAME)}/purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(params.purchaseToken)}:acknowledge`;
    const ackRes = await fetch(ackUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });
    if (!ackRes.ok) {
      const ackErrText = await ackRes.text().catch(() => "");
      console.error("Google Play acknowledge failed", ackRes.status, ackErrText);
      throw new Error(
        `Google Play purchase acknowledgement failed (${ackRes.status}). Please tap Restore purchases to retry.`,
      );
    }
  }

  let householdId =
    params.householdId || sub.externalAccountIdentifiers?.obfuscatedExternalAccountId || null;
  if (!householdId) {
    const { data } = await supabaseAdmin
      .from("household_subscriptions")
      .select("household_id")
      .eq("google_play_purchase_token", params.purchaseToken)
      .maybeSingle();
    householdId = data?.household_id ?? null;
  }

  const mapped = mapGooglePlayState(sub.subscriptionState, expiryTime);
  const cancelAtPeriodEnd =
    mapped.cancelAtPeriodEnd || line?.autoRenewingPlan?.autoRenewEnabled === false;

  if (householdId) {
    await upsertSubscriptionPreservingFounder(householdId, {
      status: mapped.status,
      provider: "google_play",
      billing_period: parsedPlan?.billingPeriod ?? params.fallbackBillingPeriod ?? null,
      licensed_children:
        parsedPlan?.licensedChildren ?? billedChildTier(params.fallbackLicensedChildren ?? 1),
      current_period_end: expiryTime,
      cancel_at_period_end: cancelAtPeriodEnd,
      google_play_purchase_token: params.purchaseToken,
      google_play_base_plan_id: basePlanId,
    });
  }

  return { ok: true, householdId, status: mapped.status };
}

export async function verifyGooglePlayPurchaseForUser(params: {
  userId: string;
  purchaseToken: string;
  basePlanId?: string | null;
  licensedChildren?: number | null;
  billingPeriod?: SubscriptionPeriod | null;
}): Promise<{ ok: boolean; status: SubscriptionStatus }> {
  const { householdId } = await requireParentHousehold(params.userId);
  const result = await fetchAndSyncGooglePlayToken({
    purchaseToken: params.purchaseToken,
    householdId,
    fallbackBasePlanId: params.basePlanId ?? null,
    fallbackLicensedChildren: params.licensedChildren ?? null,
    fallbackBillingPeriod: params.billingPeriod ?? null,
  });
  return { ok: result.ok, status: result.status };
}

export async function handleGooglePlayRtdnWebhook(
  rawBody: string,
  providedToken: string | null,
): Promise<{ ok: boolean; status: number; message: string }> {
  const expectedToken = process.env["GOOGLE_PLAY_RTDN_TOKEN"]?.trim();
  if (!expectedToken) {
    return { ok: false, status: 500, message: "GOOGLE_PLAY_RTDN_TOKEN is not configured." };
  }
  if (!providedToken || !timingSafeEqualHex(providedToken.trim(), expectedToken)) {
    return { ok: false, status: 401, message: "Invalid RTDN token." };
  }

  const envelope = JSON.parse(rawBody) as { message?: { data?: string } };
  const b64 = envelope.message?.data;
  if (!b64) {
    return { ok: true, status: 200, message: "Empty Pub/Sub message acknowledged." };
  }

  const decoded = JSON.parse(atob(b64)) as {
    subscriptionNotification?: { purchaseToken?: string; subscriptionId?: string };
    testNotification?: { version?: string };
  };

  if (decoded.testNotification) {
    return { ok: true, status: 200, message: "Google Play test notification received." };
  }

  const purchaseToken = decoded.subscriptionNotification?.purchaseToken;
  if (!purchaseToken) {
    return { ok: true, status: 200, message: "No subscriptionNotification token." };
  }

  await fetchAndSyncGooglePlayToken({ purchaseToken });
  return { ok: true, status: 200, message: "Synced Google Play subscription notification." };
}
