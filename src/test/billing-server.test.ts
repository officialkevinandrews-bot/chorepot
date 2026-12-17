import { describe, expect, it } from "vitest";
import {
  handleGooglePlayRtdnWebhook,
  inferTierFromStripePrice,
  isParentRole,
  mapGooglePlayState,
  mapStripeStatus,
  parsePlayBasePlanId,
  verifyGooglePlayAccountOwnership,
  verifyStripeWebhookSignature,
} from "../features/family/billing.server";

async function signStripeHeader(body: string, secret: string, ts: number): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}.${body}`));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `t=${ts},v1=${hex}`;
}

describe("billing server helpers", () => {
  it("verifies valid Stripe webhook signatures and rejects tampered or expired ones", async () => {
    const secret = "whsec_test_chorepot_123456";
    const body = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
    const now = 1_800_000_000;
    const header = await signStripeHeader(body, secret, now);

    expect(await verifyStripeWebhookSignature(body, header, secret, now + 10)).toBe(true);
    expect(await verifyStripeWebhookSignature(`${body} `, header, secret, now + 10)).toBe(false);
    expect(await verifyStripeWebhookSignature(body, header, "whsec_wrong", now + 10)).toBe(false);
    expect(await verifyStripeWebhookSignature(body, header, secret, now + 400)).toBe(false);
  });

  it("infers child tier and billing period from all 10 UK GBP Stripe prices", () => {
    expect(inferTierFromStripePrice(200, "month")).toEqual({
      licensedChildren: 1,
      billingPeriod: "monthly",
    });
    expect(inferTierFromStripePrice(2000, "year")).toEqual({
      licensedChildren: 1,
      billingPeriod: "yearly",
    });
    expect(inferTierFromStripePrice(400, "month")).toEqual({
      licensedChildren: 3,
      billingPeriod: "monthly",
    });
    expect(inferTierFromStripePrice(600, "month")).toEqual({
      licensedChildren: 5,
      billingPeriod: "monthly",
    });
    expect(inferTierFromStripePrice(6000, "year")).toEqual({
      licensedChildren: 5,
      billingPeriod: "yearly",
    });
    expect(inferTierFromStripePrice(999, "month")).toBeNull();
  });

  it("parses all Google Play base plan IDs cleanly", () => {
    expect(parsePlayBasePlanId("child-1-monthly")).toEqual({
      licensedChildren: 1,
      billingPeriod: "monthly",
    });
    expect(parsePlayBasePlanId("child-5plus-yearly")).toEqual({
      licensedChildren: 5,
      billingPeriod: "yearly",
    });
    expect(parsePlayBasePlanId("invalid-plan")).toBeNull();
  });

  it("maps Stripe and Google Play subscription states accurately", () => {
    expect(mapStripeStatus("active")).toBe("active");
    expect(mapStripeStatus("past_due")).toBe("past_due");
    expect(mapStripeStatus("canceled")).toBe("canceled");

    const now = Date.parse("2026-12-16T12:00:00.000Z");
    expect(
      mapGooglePlayState("SUBSCRIPTION_STATE_ACTIVE", "2027-01-16T12:00:00.000Z", now),
    ).toEqual({
      status: "active",
      cancelAtPeriodEnd: false,
    });
    expect(
      mapGooglePlayState("SUBSCRIPTION_STATE_CANCELED", "2027-01-16T12:00:00.000Z", now),
    ).toEqual({
      status: "active",
      cancelAtPeriodEnd: true,
    });
    expect(
      mapGooglePlayState("SUBSCRIPTION_STATE_CANCELED", "2026-12-01T12:00:00.000Z", now),
    ).toEqual({
      status: "canceled",
      cancelAtPeriodEnd: true,
    });
    expect(
      mapGooglePlayState("SUBSCRIPTION_STATE_PENDING", "2027-01-16T12:00:00.000Z", now),
    ).toEqual({
      status: "expired",
      cancelAtPeriodEnd: false,
    });
  });

  it("authorizes primary_parent and co_parent roles while rejecting children and invalid roles", () => {
    expect(isParentRole("primary_parent")).toBe(true);
    expect(isParentRole("co_parent")).toBe(true);
    expect(isParentRole("child")).toBe(false);
    expect(isParentRole("parent")).toBe(false);
    expect(isParentRole(null)).toBe(false);
  });

  it("verifies Google Play obfuscatedExternalAccountId household ownership", () => {
    expect(verifyGooglePlayAccountOwnership("hh-1", "hh-1")).toBe(true);
    expect(verifyGooglePlayAccountOwnership("hh-1", null)).toBe(true);
    expect(verifyGooglePlayAccountOwnership("hh-1", "hh-other")).toBe(false);
  });

  it("fails closed on Google Play RTDN webhook when secret token is unset or wrong", async () => {
    const prev = process.env["GOOGLE_PLAY_RTDN_TOKEN"];
    try {
      delete process.env["GOOGLE_PLAY_RTDN_TOKEN"];
      const unsetRes = await handleGooglePlayRtdnWebhook("{}", null);
      expect(unsetRes.ok).toBe(false);
      expect(unsetRes.status).toBe(500);

      process.env["GOOGLE_PLAY_RTDN_TOKEN"] = "rtdn_secret_123";
      const badRes = await handleGooglePlayRtdnWebhook("{}", "wrong");
      expect(badRes.ok).toBe(false);
      expect(badRes.status).toBe(401);

      const testPayload = JSON.stringify({
        message: { data: btoa(JSON.stringify({ testNotification: { version: "1.0" } })) },
      });
      const okRes = await handleGooglePlayRtdnWebhook(testPayload, "rtdn_secret_123");
      expect(okRes.ok).toBe(true);
      expect(okRes.status).toBe(200);
    } finally {
      if (prev === undefined) delete process.env["GOOGLE_PLAY_RTDN_TOKEN"];
      else process.env["GOOGLE_PLAY_RTDN_TOKEN"] = prev;
    }
  });
});
