import { supabase } from "@/integrations/supabase/client";
import {
  PLAY_SUBSCRIPTION_PRODUCT_ID,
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
  ) => void;
  restore?: (callbackId: string) => void;
  openManageSubscriptions?: (productId: string) => void;
};

type BillingBridgePayload = {
  callbackId: string;
  ok: boolean;
  error?: string;
  cancelled?: boolean;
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
}): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> {
  const basePlanId = playBasePlanIdFor(params.childCount, params.period);
  const res = await callNativeBridge((bridge, cb) =>
    bridge.purchase?.(
      cb,
      PLAY_SUBSCRIPTION_PRODUCT_ID,
      basePlanId,
      params.householdId,
      params.existingPurchaseToken ?? "",
    ),
  );
  if (res.cancelled) return { ok: false, cancelled: true };
  if (!res.ok || !res.purchaseToken) {
    return { ok: false, error: res.error ?? "Google Play purchase could not be completed." };
  }

  const { data, error } = await supabase.functions.invoke("verify-google-play-purchase", {
    body: {
      householdId: params.householdId,
      productId: res.productId ?? PLAY_SUBSCRIPTION_PRODUCT_ID,
      basePlanId: res.basePlanId ?? basePlanId,
      purchaseToken: res.purchaseToken,
      licensedChildren: billedChildTier(params.childCount),
      billingPeriod: params.period,
    },
  });

  if (error) {
    return {
      ok: false,
      error:
        error.message ||
        "Purchase completed on Google Play, but server verification is still being set up. Tap Restore purchases shortly.",
    };
  }
  const respObj = data as { ok?: boolean; error?: string } | null;
  if (respObj?.error) return { ok: false, error: respObj.error };
  return { ok: true };
}

export async function restorePlayPurchases(
  householdId: string,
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
    const { error } = await supabase.functions.invoke("verify-google-play-purchase", {
      body: {
        householdId,
        productId: p.productId || PLAY_SUBSCRIPTION_PRODUCT_ID,
        purchaseToken: p.purchaseToken,
      },
    });
    if (!error) verified += 1;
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
  const { data, error } = await supabase.functions.invoke("create-stripe-checkout", {
    body: {
      householdId: params.householdId,
      childCount: billedChildTier(params.childCount),
      period: params.period,
      successUrl: `${origin}/dashboard?billing=success`,
      cancelUrl: `${origin}/dashboard?billing=cancelled`,
    },
  });
  if (error) {
    return {
      ok: false,
      error:
        error.message ||
        "Stripe checkout is not yet enabled on the server. Complete the Stripe setup in Lovable first.",
    };
  }
  const url = (data as { url?: string; error?: string } | null)?.url;
  const errMsg = (data as { error?: string } | null)?.error;
  if (errMsg) return { ok: false, error: errMsg };
  if (!url) return { ok: false, error: "No checkout URL was returned by the server." };
  if (typeof window !== "undefined") {
    window.location.assign(url);
  }
  return { ok: true };
}

export async function openStripePortal(
  householdId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (isRunningInPlayStoreApp()) {
    return { ok: false, error: "Manage Google Play subscriptions in the Play Store." };
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "https://chorepot.co.uk";
  const { data, error } = await supabase.functions.invoke("create-stripe-portal", {
    body: {
      householdId,
      returnUrl: `${origin}/dashboard`,
    },
  });
  if (error) {
    return {
      ok: false,
      error: error.message || "Could not open the Stripe billing portal.",
    };
  }
  const url = (data as { url?: string; error?: string } | null)?.url;
  if (!url) return { ok: false, error: "No billing portal URL was returned." };
  if (typeof window !== "undefined") {
    window.location.assign(url);
  }
  return { ok: true };
}

export async function requestAccountDeletion(params: {
  householdId?: string;
  deleteHousehold?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.functions.invoke("delete-account", {
    body: {
      householdId: params.householdId ?? null,
      deleteHousehold: Boolean(params.deleteHousehold),
    },
  });
  if (error) {
    return {
      ok: false,
      error:
        error.message ||
        "Self-service account deletion is being connected. Please email support@chorepot.co.uk and we will erase your account within 48 hours.",
    };
  }
  const errMsg = (data as { error?: string } | null)?.error;
  if (errMsg) return { ok: false, error: errMsg };
  await supabase.auth.signOut();
  return { ok: true };
}
