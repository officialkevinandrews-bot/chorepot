import { supabase } from "@/integrations/supabase/client";
import { deleteAccount } from "./account.functions";
import {
  createStripeCheckout,
  createStripePortal,
  verifyGooglePlayPurchase,
} from "./billing.functions";
import {
  PLAY_SUBSCRIPTION_PRODUCT_ID,
  SUPPORT_EMAIL,
  billedChildTier,
  isRunningInPlayStoreApp,
  playBasePlanIdFor,
  type HouseholdSubscription,
  type SubscriptionPeriod,
  type SubscriptionProvider,
  type SubscriptionStatus,
} from "./model";

export type PlayPlanOffer = {
  basePlanId: string;
  productId: string;
  formattedPrice: string;
  priceAmountMicros: number;
  priceCurrencyCode: string;
  billingPeriod: string;
};

type NativeBillingBridge = {
  isAvailable?: () => boolean;
  queryPlans?: (callbackId: string) => void;
  purchase?: (
    callbackId: string,
    productId: string,
    basePlanId: string,
    householdId: string,
    existingPurchaseToken: string,
    oldBasePlanId?: string,
  ) => void;
  restore?: (callbackId: string) => void;
  openManageSubscriptions?: (productId: string) => void;
};

type BillingBridgePayload = {
  callbackId: string;
  ok: boolean;
  error?: string;
  cancelled?: boolean;
  pending?: boolean;
  event?: string;
  plans?: PlayPlanOffer[];
  purchaseToken?: string;
  productId?: string;
  basePlanId?: string;
  orderId?: string;
  purchases?: Array<{
    purchaseToken: string;
    productId: string;
    orderId?: string;
  }>;
};

const pendingCallbacks = new Map<
  string,
  { resolve: (payload: BillingBridgePayload) => void; timer: ReturnType<typeof setTimeout> }
>();
const purchaseRefreshListeners = new Set<() => void>();

export function subscribePlayPurchaseRefresh(listener: () => void): () => void {
  ensureNativeCallbackReceiver();
  purchaseRefreshListeners.add(listener);
  return () => {
    purchaseRefreshListeners.delete(listener);
  };
}

let callbackSeq = 0;

function ensureNativeCallbackReceiver() {
  if (typeof window === "undefined") return;
  const win = window as unknown as {
    __chorepotBillingEvent?: (raw: string | BillingBridgePayload) => void;
  };
  if (!win.__chorepotBillingEvent) {
    win.__chorepotBillingEvent = (raw: string | BillingBridgePayload) => {
      try {
        const payload: BillingBridgePayload =
          typeof raw === "string" ? (JSON.parse(raw) as BillingBridgePayload) : raw;
        if (payload.event === "purchases_updated") {
          for (const listener of purchaseRefreshListeners) listener();
          return;
        }
        const entry = pendingCallbacks.get(payload.callbackId);
        if (!entry) return;
        clearTimeout(entry.timer);
        pendingCallbacks.delete(payload.callbackId);
        entry.resolve(payload);
      } catch {
        // Ignore malformed bridge events
      }
    };
  }
}

function getNativeBillingBridge(): NativeBillingBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as unknown as { ChorepotBilling?: NativeBillingBridge }).ChorepotBilling;
  return bridge ?? null;
}

export function isPlayBillingAvailable(): boolean {
  const bridge = getNativeBillingBridge();
  return Boolean(bridge && typeof bridge.isAvailable === "function" && bridge.isAvailable());
}

function callNativeBridge(
  invoke: (bridge: NativeBillingBridge, callbackId: string) => void,
  timeoutMs = 120_000,
): Promise<BillingBridgePayload> {
  ensureNativeCallbackReceiver();
  const bridge = getNativeBillingBridge();
  if (!bridge) {
    return Promise.resolve({
      callbackId: "",
      ok: false,
      error: "Google Play Billing is only available inside the Chorepot Android app.",
    });
  }
  const callbackId = `cb_${Date.now()}_${++callbackSeq}`;
  return new Promise<BillingBridgePayload>((resolve) => {
    const timer = setTimeout(() => {
      pendingCallbacks.delete(callbackId);
      resolve({
        callbackId,
        ok: false,
        error: "Google Play took too long to respond. Please try again.",
      });
    }, timeoutMs);
    pendingCallbacks.set(callbackId, { resolve, timer });
    try {
      invoke(bridge, callbackId);
    } catch (err) {
      clearTimeout(timer);
      pendingCallbacks.delete(callbackId);
      resolve({
        callbackId,
        ok: false,
        error: err instanceof Error ? err.message : "Could not open Google Play Billing.",
      });
    }
  });
}

function normalizeStatus(raw: unknown): SubscriptionStatus {
  const val = typeof raw === "string" ? raw : "";
  if (
    val === "trialing" ||
    val === "active" ||
    val === "past_due" ||
    val === "canceled" ||
    val === "expired" ||
    val === "founder_free"
  ) {
    return val;
  }
  return "expired";
}

function normalizeProvider(raw: unknown): SubscriptionProvider {
  const val = typeof raw === "string" ? raw : "";
  if (val === "trial" || val === "stripe" || val === "google_play" || val === "founder") {
    return val;
  }
  return "trial";
}

function normalizePeriod(raw: unknown): SubscriptionPeriod | null {
  if (raw === "monthly" || raw === "yearly") return raw;
  return null;
}

/**
 * Loads the server-managed subscription row for a household.
 * Returns null gracefully if the household_subscriptions migration has not been applied yet.
 */
export async function fetchHouseholdSubscription(
  householdId: string,
): Promise<HouseholdSubscription | null> {
  try {
    const client = supabase as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (
            col: string,
            val: string,
          ) => {
            maybeSingle: () => Promise<{
              data: Record<string, unknown> | null;
              error: { code?: string; message?: string } | null;
            }>;
          };
        };
      };
    };
    const { data, error } = await client
      .from("household_subscriptions")
      .select(
        "household_id,status,provider,billing_period,licensed_children,trial_starts_at,trial_ends_at,current_period_end,cancel_at_period_end,is_founder_free,comped_note,google_play_purchase_token,google_play_base_plan_id,updated_at",
      )
      .eq("household_id", householdId)
      .maybeSingle();

    if (error) {
      // Missing relation / schema cache before migration is deployed -> fall back smoothly
      if (
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        error.message?.includes("does not exist") ||
        error.message?.includes("schema cache")
      ) {
        return null;
      }
      return null;
    }
    if (!data) return null;

    return {
      householdId: String(data["household_id"] ?? householdId),
      status: normalizeStatus(data["status"]),
      provider: normalizeProvider(data["provider"]),
      billingPeriod: normalizePeriod(data["billing_period"]),
      licensedChildren: Number(data["licensed_children"] ?? 1),
      trialStartsAt: typeof data["trial_starts_at"] === "string" ? data["trial_starts_at"] : null,
      trialEndsAt: typeof data["trial_ends_at"] === "string" ? data["trial_ends_at"] : null,
      currentPeriodEnd:
        typeof data["current_period_end"] === "string" ? data["current_period_end"] : null,
      cancelAtPeriodEnd: Boolean(data["cancel_at_period_end"]),
      isFounderFree: Boolean(data["is_founder_free"]),
      compedNote: typeof data["comped_note"] === "string" ? data["comped_note"] : null,
      googlePlayPurchaseToken:
        typeof data["google_play_purchase_token"] === "string"
          ? data["google_play_purchase_token"]
          : null,
      googlePlayBasePlanId:
        typeof data["google_play_base_plan_id"] === "string"
          ? data["google_play_base_plan_id"]
          : null,
      updatedAt: typeof data["updated_at"] === "string" ? data["updated_at"] : null,
    };
  } catch {
    return null;
  }
}

export async function queryPlayBillingPlans(): Promise<PlayPlanOffer[]> {
  if (!isPlayBillingAvailable()) return [];
  const res = await callNativeBridge((bridge, cb) => bridge.queryPlans?.(cb), 15_000);
  if (!res.ok || !Array.isArray(res.plans)) return [];
  return res.plans;
}

export async function startPlaySubscription(params: {
  householdId: string;
  childCount: number;
  period: SubscriptionPeriod;
  existingPurchaseToken?: string | null;
  oldBasePlanId?: string | null;
}): Promise<{ ok: boolean; cancelled?: boolean; pending?: boolean; error?: string }> {
  const basePlanId = playBasePlanIdFor(params.childCount, params.period);
  const res = await callNativeBridge((bridge, cb) =>
    bridge.purchase?.(
      cb,
      PLAY_SUBSCRIPTION_PRODUCT_ID,
      basePlanId,
      params.householdId,
      params.existingPurchaseToken ?? "",
      params.oldBasePlanId ?? "",
    ),
  );
  if (res.cancelled) return { ok: false, cancelled: true };
  if (res.pending) {
    return {
      ok: false,
      pending: true,
      error:
        res.error ??
        "Your Google Play purchase is pending approval. Your subscription will activate automatically once completed.",
    };
  }
  if (!res.ok || !res.purchaseToken) {
    return { ok: false, error: res.error ?? "Google Play purchase could not be completed." };
  }

  try {
    await verifyGooglePlayPurchase({
      data: {
        purchaseToken: res.purchaseToken,
        basePlanId: res.basePlanId ?? basePlanId,
        licensedChildren: billedChildTier(params.childCount),
        billingPeriod: params.period,
      },
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        (err instanceof Error && err.message) ||
        "Purchase completed on Google Play, but server verification is still being set up. Tap Restore purchases shortly.",
    };
  }
}

export async function restorePlayPurchases(
  _householdId: string,
): Promise<{ ok: boolean; restoredCount: number; error?: string }> {
  if (!isPlayBillingAvailable()) {
    return { ok: false, restoredCount: 0, error: "Google Play Billing is not available here." };
  }
  const res = await callNativeBridge((bridge, cb) => bridge.restore?.(cb), 20_000);
  if (!res.ok) {
    return { ok: false, restoredCount: 0, error: res.error ?? "Could not query Google Play." };
  }
  const purchases = res.purchases ?? [];
  if (purchases.length === 0) {
    return { ok: true, restoredCount: 0 };
  }
  let verified = 0;
  for (const p of purchases) {
    try {
      await verifyGooglePlayPurchase({
        data: {
          purchaseToken: p.purchaseToken,
        },
      });
      verified += 1;
    } catch {
      // Continue attempting remaining tokens
    }
  }
  return { ok: verified > 0, restoredCount: verified };
}

export function openPlaySubscriptionManagement(): boolean {
  const bridge = getNativeBillingBridge();
  if (bridge && typeof bridge.openManageSubscriptions === "function") {
    bridge.openManageSubscriptions(PLAY_SUBSCRIPTION_PRODUCT_ID);
    return true;
  }
  if (typeof window !== "undefined") {
    window.open(
      `https://play.google.com/store/account/subscriptions?sku=${encodeURIComponent(PLAY_SUBSCRIPTION_PRODUCT_ID)}&package=app.chorepot.family`,
      "_blank",
      "noopener,noreferrer",
    );
    return true;
  }
  return false;
}

export async function startStripeCheckout(params: {
  householdId: string;
  childCount: number;
  period: SubscriptionPeriod;
}): Promise<{ ok: boolean; error?: string }> {
  if (isRunningInPlayStoreApp()) {
    return {
      ok: false,
      error: "Please subscribe using Google Play inside the Android app.",
    };
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "https://chorepot.co.uk";
  try {
    const data = await createStripeCheckout({
      data: {
        childCount: billedChildTier(params.childCount),
        period: params.period,
        successUrl: `${origin}/dashboard?billing=success`,
        cancelUrl: `${origin}/dashboard?billing=cancelled`,
      },
    });
    if (!data?.url) return { ok: false, error: "No checkout URL was returned by the server." };
    if (typeof window !== "undefined") {
      window.location.assign(data.url);
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        (err instanceof Error && err.message) ||
        "Stripe checkout is not yet enabled on the server. Add STRIPE_SECRET_KEY in Lovable Secrets.",
    };
  }
}

export async function openStripePortal(
  _householdId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (isRunningInPlayStoreApp()) {
    return { ok: false, error: "Manage Google Play subscriptions in the Play Store." };
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "https://chorepot.co.uk";
  try {
    const data = await createStripePortal({
      data: { returnUrl: `${origin}/dashboard` },
    });
    if (!data?.url) return { ok: false, error: "No billing portal URL was returned." };
    if (typeof window !== "undefined") {
      window.location.assign(data.url);
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: (err instanceof Error && err.message) || "Could not open the Stripe billing portal.",
    };
  }
}

export async function requestAccountDeletion(params: {
  householdId?: string;
  deleteHousehold?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    await deleteAccount({ data: { deleteHousehold: Boolean(params.deleteHousehold) } });
  } catch (err) {
    return {
      ok: false,
      error:
        (err instanceof Error && err.message) ||
        `We could not delete your account. Please email ${SUPPORT_EMAIL} and we will erase it within 48 hours.`,
    };
  }
  await supabase.auth.signOut();
  return { ok: true };
}
