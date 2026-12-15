import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Check,
  CreditCard,
  Crown,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isPlayBillingAvailable,
  openPlaySubscriptionManagement,
  openStripePortal,
  queryPlayBillingPlans,
  requestAccountDeletion,
  restorePlayPurchases,
  startPlaySubscription,
  startStripeCheckout,
  type PlayPlanOffer,
} from "./billing-client";
import {
  MAX_BILLED_CHILDREN,
  SUPPORT_EMAIL,
  TRIAL_DAYS,
  billedChildTier,
  isRunningInPlayStoreApp,
  money,
  playBasePlanIdFor,
  resolveSubscriptionEntitlement,
  subscriptionPence,
  subscriptionYearlySavingPence,
  tierLabelFor,
  type HouseholdSubscription,
  type SubscriptionPeriod,
} from "./model";

export function SubscriptionStatusBanner({
  subscription,
  childCount,
  onOpenBilling,
}: {
  subscription: HouseholdSubscription | null | undefined;
  childCount: number;
  onOpenBilling: () => void;
}) {
  const ent = resolveSubscriptionEntitlement(subscription, childCount);

  if (ent.mode === "pre_billing" || ent.mode === "founder_free") return null;

  if (ent.mode === "expired") {
    return (
      <div
        role="status"
        className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
      >
        <div className="min-w-0 flex-1">
          <strong className="block font-extrabold">
            Your {TRIAL_DAYS}-day free trial has ended — read-only mode
          </strong>
          <span className="text-xs text-amber-900/90">
            All pocket-money balances, avatars, and Buddy items are safely preserved. Subscribe in
            Parent Settings to keep approving chores and payouts.
          </span>
        </div>
        <Button type="button" size="sm" onClick={onOpenBilling}>
          <Crown size={14} /> View plans
        </Button>
      </div>
    );
  }

  if (ent.needsSeatUpgrade) {
    return (
      <div
        role="status"
        className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-foreground"
      >
        <div className="min-w-0 flex-1">
          <strong className="block font-extrabold">
            Your family grew to {childCount} children!
          </strong>
          <span className="text-xs text-muted-foreground">
            Your current plan covers {tierLabelFor(ent.licensedTier)}. Upgrade to{" "}
            {tierLabelFor(ent.requiredTier)} (
            {money(subscriptionPence(childCount, ent.billingPeriod ?? "yearly"))}/
            {ent.billingPeriod === "monthly" ? "mo" : "yr"}) anytime.
          </span>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onOpenBilling}>
          Update plan
        </Button>
      </div>
    );
  }

  if (ent.mode === "trialing" && ent.trialDaysLeft <= 5) {
    return (
      <div
        role="status"
        className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm text-emerald-950"
      >
        <span>
          <Sparkles size={14} className="mr-1.5 inline text-emerald-700" />
          <strong>
            {ent.trialDaysLeft} {ent.trialDaysLeft === 1 ? "day" : "days"} left
          </strong>{" "}
          in your free trial. Pick a plan anytime—starting from{" "}
          {money(subscriptionPence(childCount, "yearly"))}/year.
        </span>
        <Button type="button" size="sm" variant="outline" onClick={onOpenBilling}>
          Choose plan
        </Button>
      </div>
    );
  }

  return null;
}

export function ParentBillingPanel({
  householdId,
  subscription,
  childCount,
  onSubscriptionChanged,
}: {
  householdId: string;
  subscription: HouseholdSubscription | null | undefined;
  childCount: number;
  onSubscriptionChanged: () => void;
}) {
  const ent = resolveSubscriptionEntitlement(subscription, childCount);
  const [period, setPeriod] = useState<SubscriptionPeriod>(subscription?.billingPeriod ?? "yearly");
  const [playPlans, setPlayPlans] = useState<PlayPlanOffer[]>([]);
  const [busy, setBusy] = useState(false);
  const [inPlayApp, setInPlayApp] = useState(false);

  useEffect(() => {
    const playMode = isRunningInPlayStoreApp() || isPlayBillingAvailable();
    setInPlayApp(playMode);
    if (playMode && isPlayBillingAvailable()) {
      void queryPlayBillingPlans().then(setPlayPlans);
    }
  }, []);

  const billedCount = billedChildTier(childCount);
  const activeBasePlanId = playBasePlanIdFor(childCount, period);
  const playOffer = playPlans.find((p) => p.basePlanId === activeBasePlanId);
  const displayPrice = playOffer?.formattedPrice ?? money(subscriptionPence(childCount, period));
  const unitLabel = period === "yearly" ? "per year" : "per month";
  const yearlySaving = subscriptionYearlySavingPence(childCount);

  async function handleSubscribe() {
    setBusy(true);
    try {
      if (inPlayApp) {
        const res = await startPlaySubscription({
          householdId,
          childCount,
          period,
          existingPurchaseToken: subscription?.googlePlayPurchaseToken ?? null,
        });
        if (res.cancelled) return;
        if (!res.ok) {
          toast.error(res.error ?? "Google Play subscription could not be completed.");
          return;
        }
        toast.success("Welcome to Chorepot! Your family subscription is now active.");
        onSubscriptionChanged();
      } else {
        const res = await startStripeCheckout({ householdId, childCount, period });
        if (!res.ok) {
          toast.error(res.error ?? "Could not open Stripe Checkout.");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore() {
    setBusy(true);
    try {
      const res = await restorePlayPurchases(householdId);
      if (!res.ok && res.error) {
        toast.error(res.error);
      } else if (res.restoredCount > 0) {
        toast.success("Google Play subscription restored!");
        onSubscriptionChanged();
      } else {
        toast.message("No active Chorepot subscription was found on this Google Play account.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleManage() {
    if (inPlayApp || ent.provider === "google_play") {
      openPlaySubscriptionManagement();
      return;
    }
    setBusy(true);
    try {
      const res = await openStripePortal(householdId);
      if (!res.ok) toast.error(res.error ?? "Could not open billing portal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-extrabold">
          <Crown size={15} className="text-primary" /> Family Subscription
        </span>
        {ent.mode === "founder_free" && (
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-900">
            ★ Founder Free Access
          </span>
        )}
        {ent.mode === "trialing" && (
          <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-extrabold text-primary">
            Free trial · {ent.trialDaysLeft} {ent.trialDaysLeft === 1 ? "day" : "days"} left
          </span>
        )}
        {ent.mode === "active" && (
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-900">
            Active · {tierLabelFor(ent.licensedTier)}
          </span>
        )}
        {ent.mode === "expired" && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
            Trial ended · Read-only
          </span>
        )}
        {ent.mode === "pre_billing" && (
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-secondary-foreground">
            {TRIAL_DAYS}-day free trial included
          </span>
        )}
      </div>

      {ent.mode === "founder_free" ? (
        <p className="text-xs text-muted-foreground">
          Your household has complimentary lifetime Chorepot access—no payment is ever required.
          {subscription?.compedNote ? ` (${subscription.compedNote})` : ""}
        </p>
      ) : (
        <>
          <div className="flex gap-1.5 rounded-lg bg-background p-1 border border-border">
            <button
              type="button"
              onClick={() => setPeriod("monthly")}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                period === "monthly"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setPeriod("yearly")}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                period === "yearly"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Yearly <span className="ml-1 opacity-90">(2 months free)</span>
            </button>
          </div>

          <div className="rounded-lg bg-background p-3 border border-border/70">
            <div className="flex items-baseline justify-between gap-2">
              <strong className="text-xl font-black text-foreground">
                {displayPrice}{" "}
                <span className="text-xs font-semibold text-muted-foreground">{unitLabel}</span>
              </strong>
              <span className="text-xs font-bold text-primary">{tierLabelFor(billedCount)}</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {billedCount >= MAX_BILLED_CHILDREN
                ? `Big Family cap applied — 5+ children never pay more than ${money(subscriptionPence(MAX_BILLED_CHILDREN, period))} ${unitLabel}.`
                : `£2/mo (£20/yr) first child + £1/mo (£10/yr) each extra child · capped at 5+ children.`}
              {period === "yearly" ? ` Saves ${money(yearlySaving)} a year.` : ""}
            </p>
            <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <Check size={12} className="text-primary" /> Parents & co-parents always free
              </li>
              <li className="flex items-center gap-1.5">
                <Check size={12} className="text-primary" /> Zero ads · Care Stars are chore-earned
                only
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap gap-2">
            {ent.mode !== "active" || ent.needsSeatUpgrade ? (
              <Button
                type="button"
                size="sm"
                className="flex-1"
                disabled={busy}
                onClick={() => void handleSubscribe()}
              >
                <CreditCard size={14} />{" "}
                {busy
                  ? "Opening checkout…"
                  : ent.needsSeatUpgrade
                    ? `Upgrade to ${tierLabelFor(billedCount)}`
                    : inPlayApp
                      ? "Subscribe with Google Play"
                      : "Subscribe now"}
              </Button>
            ) : null}

            {ent.mode === "active" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void handleManage()}
              >
                <ExternalLink size={13} />{" "}
                {inPlayApp || ent.provider === "google_play"
                  ? "Manage in Google Play"
                  : "Manage billing & cancel"}
              </Button>
            )}

            {inPlayApp && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void handleRestore()}
              >
                <RefreshCw size={13} /> Restore purchases
              </Button>
            )}
          </div>

          {ent.currentPeriodEnd && ent.mode === "active" && (
            <p className="text-[11px] text-muted-foreground">
              {ent.cancelAtPeriodEnd ? "Access ends" : "Renews"} on{" "}
              <strong>{new Date(ent.currentPeriodEnd).toLocaleDateString("en-GB")}</strong>.
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function ParentAccountDeletionSection({ householdId }: { householdId: string }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [confirmWord, setConfirmWord] = useState("");
  const [deleteHousehold, setDeleteHousehold] = useState(true);
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (confirmWord.trim().toUpperCase() !== "DELETE") {
      toast.error("Type DELETE to permanently remove your account.");
      return;
    }
    setBusy(true);
    const res = await requestAccountDeletion({ householdId, deleteHousehold });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not delete account right now.");
      return;
    }
    toast.success("Your Chorepot account has been permanently deleted.");
    void navigate({ to: "/" });
  }

  return (
    <div className="space-y-3 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <ShieldCheck size={14} className="text-primary" />
        <Link to="/privacy" className="font-semibold underline hover:text-primary">
          Privacy Policy
        </Link>
        <Link to="/terms" className="font-semibold underline hover:text-primary">
          Terms
        </Link>
        <Link to="/delete-account" className="font-semibold underline hover:text-primary">
          Data deletion
        </Link>
      </div>

      {!expanded ? (
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive hover:underline"
          onClick={() => setExpanded(true)}
        >
          <Trash2 size={13} /> Delete my account & family data
        </button>
      ) : (
        <div className="space-y-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
          <strong className="block text-destructive">Permanently delete account</strong>
          <p className="text-muted-foreground">
            This permanently erases your login and (if ticked) your household’s child profiles,
            chores, ledger history, Buddy items, and chore proof photos. Cancel any active Google
            Play subscription first. Need help? Email{" "}
            <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
          <label className="flex items-start gap-2 text-foreground">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={deleteHousehold}
              onChange={(e) => setDeleteHousehold(e.target.checked)}
            />
            <span>Delete entire household data (all children, chores & photos)</span>
          </label>
          <Input
            value={confirmWord}
            onChange={(e) => setConfirmWord(e.target.value)}
            placeholder="Type DELETE to confirm"
            autoComplete="off"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busy || confirmWord.trim().toUpperCase() !== "DELETE"}
              onClick={() => void handleDelete()}
            >
              <Trash2 size={13} /> {busy ? "Deleting…" : "Confirm delete"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setExpanded(false);
                setConfirmWord("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
