import { describe, expect, it } from "vitest";
import {
  MAX_BILLED_CHILDREN,
  billedChildTier,
  playBasePlanIdFor,
  resolveSubscriptionEntitlement,
  subscriptionPence,
  subscriptionYearlySavingPence,
  type HouseholdSubscription,
} from "../features/family/model";

const baseSub: HouseholdSubscription = {
  householdId: "hh-1",
  status: "trialing",
  provider: "trial",
  billingPeriod: null,
  licensedChildren: 1,
  trialStartsAt: "2026-12-01T00:00:00.000Z",
  trialEndsAt: "2026-12-15T00:00:00.000Z",
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  isFounderFree: false,
};

describe("parent subscription price", () => {
  it("charges £2 a month for the first child", () => {
    expect(subscriptionPence(1, "monthly")).toBe(200);
  });

  it("adds £1 a month for each additional child up to 5+", () => {
    expect(subscriptionPence(2, "monthly")).toBe(300);
    expect(subscriptionPence(4, "monthly")).toBe(500);
    expect(subscriptionPence(5, "monthly")).toBe(600);
  });

  it("caps monthly and yearly pricing at 5+ children even for very large families", () => {
    expect(MAX_BILLED_CHILDREN).toBe(5);
    expect(billedChildTier(14)).toBe(5);
    expect(subscriptionPence(6, "monthly")).toBe(600);
    expect(subscriptionPence(14, "monthly")).toBe(600);
    expect(subscriptionPence(6, "yearly")).toBe(6000);
    expect(subscriptionPence(14, "yearly")).toBe(6000);
  });

  it("charges £20 a year for the first child", () => {
    expect(subscriptionPence(1, "yearly")).toBe(2000);
  });

  it("adds £10 a year for each additional child up to 5+", () => {
    expect(subscriptionPence(2, "yearly")).toBe(3000);
    expect(subscriptionPence(4, "yearly")).toBe(5000);
    expect(subscriptionPence(5, "yearly")).toBe(6000);
  });

  it("makes yearly cheaper than twelve monthly payments", () => {
    expect(subscriptionYearlySavingPence(1)).toBe(400);
    expect(subscriptionYearlySavingPence(3)).toBe(800);
    expect(subscriptionYearlySavingPence(10)).toBe(1200);
  });

  it("maps child counts cleanly to Google Play base plan IDs", () => {
    expect(playBasePlanIdFor(1, "monthly")).toBe("child-1-monthly");
    expect(playBasePlanIdFor(3, "yearly")).toBe("child-3-yearly");
    expect(playBasePlanIdFor(5, "monthly")).toBe("child-5plus-monthly");
    expect(playBasePlanIdFor(14, "yearly")).toBe("child-5plus-yearly");
  });
});

describe("subscription entitlement resolution", () => {
  it("stays gracefully accessible before the subscription table is deployed", () => {
    const ent = resolveSubscriptionEntitlement(null, 2);
    expect(ent.mode).toBe("pre_billing");
    expect(ent.hasFullAccess).toBe(true);
    expect(ent.isReadOnly).toBe(false);
  });

  it("grants unlimited access when isFounderFree is enabled", () => {
    const ent = resolveSubscriptionEntitlement(
      { ...baseSub, status: "expired", isFounderFree: true, compedNote: "Founder" },
      8,
      Date.parse("2030-01-01T00:00:00.000Z"),
    );
    expect(ent.mode).toBe("founder_free");
    expect(ent.hasFullAccess).toBe(true);
    expect(ent.isReadOnly).toBe(false);
    expect(ent.needsSeatUpgrade).toBe(false);
  });

  it("tracks remaining days during the 14-day cardless free trial", () => {
    const ent = resolveSubscriptionEntitlement(baseSub, 2, Date.parse("2026-12-10T00:00:00.000Z"));
    expect(ent.mode).toBe("trialing");
    expect(ent.hasFullAccess).toBe(true);
    expect(ent.trialDaysLeft).toBe(5);
    expect(ent.isReadOnly).toBe(false);
  });

  it("enters calm read-only mode after trial expiry without wiping access to settings", () => {
    const ent = resolveSubscriptionEntitlement(baseSub, 2, Date.parse("2026-12-16T00:00:00.000Z"));
    expect(ent.mode).toBe("expired");
    expect(ent.hasFullAccess).toBe(false);
    expect(ent.isReadOnly).toBe(true);
  });

  it("flags when an active family adds more children than their current tier", () => {
    const ent = resolveSubscriptionEntitlement(
      {
        ...baseSub,
        status: "active",
        provider: "google_play",
        billingPeriod: "yearly",
        licensedChildren: 2,
        currentPeriodEnd: "2027-12-01T00:00:00.000Z",
      },
      3,
      Date.parse("2026-12-15T00:00:00.000Z"),
    );
    expect(ent.mode).toBe("active");
    expect(ent.hasFullAccess).toBe(true);
    expect(ent.needsSeatUpgrade).toBe(true);
    expect(ent.canDowngradeSeats).toBe(false);
    expect(ent.requiredTier).toBe(3);
  });

  it("tracks past_due grace period, seat downgrades, and lapsed paid vs expired trial copy flags", () => {
    const pastDue = resolveSubscriptionEntitlement(
      {
        ...baseSub,
        status: "past_due",
        provider: "stripe",
        billingPeriod: "monthly",
        licensedChildren: 4,
        currentPeriodEnd: "2027-01-15T00:00:00.000Z",
      },
      2,
      Date.parse("2026-12-15T00:00:00.000Z"),
    );
    expect(pastDue.mode).toBe("active");
    expect(pastDue.isPastDue).toBe(true);
    expect(pastDue.canDowngradeSeats).toBe(true);

    const lapsedPaid = resolveSubscriptionEntitlement(
      {
        ...baseSub,
        status: "canceled",
        provider: "stripe",
        billingPeriod: "monthly",
        licensedChildren: 2,
        currentPeriodEnd: "2026-12-01T00:00:00.000Z",
      },
      2,
      Date.parse("2026-12-15T00:00:00.000Z"),
    );
    expect(lapsedPaid.mode).toBe("expired");
    expect(lapsedPaid.hadPaidSubscription).toBe(true);

    const expiredTrial = resolveSubscriptionEntitlement(
      baseSub,
      2,
      Date.parse("2026-12-20T00:00:00.000Z"),
    );
    expect(expiredTrial.mode).toBe("expired");
    expect(expiredTrial.hadPaidSubscription).toBe(false);
  });
});
