import { describe, expect, it } from "vitest";
import { isFounderAdminEmail } from "../features/family/admin-types";
import {
  buildTrackedUrl,
  normalizeTrafficChannel,
  parseAttributionFromUrl,
} from "../features/family/attribution";
import { computeFounderAnalytics } from "../features/family/admin.server";

describe("Founder admin access allowlist", () => {
  it("allows both founder Gmail accounts case-insensitively and rejects everyone else", () => {
    expect(isFounderAdminEmail("officialkevinandrews@gmail.com")).toBe(true);
    expect(isFounderAdminEmail("OfficialKevinAndrews@gmail.com ")).toBe(true);
    expect(isFounderAdminEmail("careerdrivenkevin@gmail.com")).toBe(true);
    expect(isFounderAdminEmail("CAREERDRIVENKEVIN@GMAIL.COM")).toBe(true);

    expect(isFounderAdminEmail("parent@example.co.uk")).toBe(false);
    expect(isFounderAdminEmail("officialkevinandrews@gmail.co.uk")).toBe(false);
    expect(isFounderAdminEmail("")).toBe(false);
    expect(isFounderAdminEmail(null)).toBe(false);
    expect(isFounderAdminEmail(undefined)).toBe(false);
  });

  it("supports extra admin emails from CHOREPOT_ADMIN_EMAILS env CSV", () => {
    expect(isFounderAdminEmail("partner@chorepot.co.uk", "partner@chorepot.co.uk, ops@chorepot.co.uk")).toBe(
      true,
    );
    expect(isFounderAdminEmail("ops@chorepot.co.uk", "partner@chorepot.co.uk, ops@chorepot.co.uk")).toBe(
      true,
    );
    expect(isFounderAdminEmail("stranger@chorepot.co.uk", "partner@chorepot.co.uk")).toBe(false);
  });
});

describe("Traffic source attribution & UTM builder", () => {
  it("normalizes UTM sources and referrers into clean UK marketing channels", () => {
    expect(normalizeTrafficChannel("youtube", null)).toBe("YouTube");
    expect(normalizeTrafficChannel("yt", null)).toBe("YouTube");
    expect(normalizeTrafficChannel(null, "youtu.be")).toBe("YouTube");
    expect(normalizeTrafficChannel("tiktok", null)).toBe("TikTok");
    expect(normalizeTrafficChannel(null, "vm.tiktok.com")).toBe("TikTok");
    expect(normalizeTrafficChannel("ig", null)).toBe("Instagram");
    expect(normalizeTrafficChannel(null, "l.instagram.com")).toBe("Instagram");
    expect(normalizeTrafficChannel("fb", null)).toBe("Facebook");
    expect(normalizeTrafficChannel(null, "m.facebook.com")).toBe("Facebook");
    expect(normalizeTrafficChannel(null, "www.google.co.uk")).toBe("Google Search");
    expect(normalizeTrafficChannel(null, "old.reddit.com")).toBe("Reddit");
    expect(normalizeTrafficChannel(null, "www.mumsnet.com")).toBe("Mumsnet");
    expect(normalizeTrafficChannel(null, "wa.me")).toBe("WhatsApp");
    expect(normalizeTrafficChannel(null, "t.co")).toBe("X / Twitter");
    expect(normalizeTrafficChannel("mumblog_uk", null)).toBe("Other Referral");
    expect(normalizeTrafficChannel(null, "chorepot.co.uk")).toBe("Direct");
    expect(normalizeTrafficChannel(null, null)).toBe("Direct");
  });

  it("parses UTM parameters cleanly from landing URLs and preserves external referrer host", () => {
    const attr = parseAttributionFromUrl(
      "?utm_source=youtube&utm_medium=video&utm_campaign=walkthrough_v5&utm_content=description_link",
      "/",
      "https://www.youtube.com/watch?v=Yf5dWBGU-i0",
      "Mobile Web",
      "2026-12-20T12:00:00.000Z",
    );
    expect(attr).toEqual({
      channel: "YouTube",
      utmSource: "youtube",
      utmMedium: "video",
      utmCampaign: "walkthrough_v5",
      utmContent: "description_link",
      utmTerm: null,
      referrerHost: "youtube.com",
      landingPath: "/",
      device: "Mobile Web",
      capturedAt: "2026-12-20T12:00:00.000Z",
    });
  });

  it("builds valid tracked URLs for social bios and campaigns", () => {
    const url = buildTrackedUrl({
      source: "TikTok",
      medium: "Social Bio",
      campaign: "UK Launch",
      content: "Link in Bio",
    });
    expect(url).toBe(
      "https://chorepot.co.uk/?utm_source=tiktok&utm_medium=social_bio&utm_campaign=uk_launch&utm_content=link_in_bio",
    );
  });
});

describe("computeFounderAnalytics engine", () => {
  const nowIso = "2026-12-20T15:00:00.000Z";
  const nowMs = Date.parse(nowIso);

  const fixtureInput = {
    adminEmail: "officialkevinandrews@gmail.com",
    range: "30d" as const,
    excludeFounderOwned: true,
    nowMs,
    households: [
      // 1. Founder's own household (should be hidden when excludeFounderOwned=true)
      {
        id: "hh-founder",
        name: "Andrews Family",
        code: "KVN123",
        state: { chores: [], goals: [], ledger: [], notifications: [] },
        version: 1,
      },
      // 2. Active trial expiring in 2 days (YouTube walkthrough) — with managed child + approved chore + Buddy active
      {
        id: "hh-trial-expiring",
        name: "Smith Family",
        code: "SMT111",
        state: {
          chores: [
            { id: "c1", title: "Tidy room", childId: "mc-1", value: 100, status: "approved", day: 1 },
          ],
          goals: [{ id: "g1", title: "Lego", childId: "mc-1", target: 1500, saved: 300 }],
          ledger: [
            { id: "l1", childId: "mc-1", type: "earning", amount: 100, date: "2026-12-19T10:00:00.000Z", note: "Tidy room" },
          ],
          notifications: [],
        },
        version: 3,
      },
      // 3. Paying Stripe monthly family (3 children = £4/mo = £48/yr) from TikTok
      {
        id: "hh-paid-stripe",
        name: "Patel Family",
        code: "PTL222",
        state: {
          chores: [
            { id: "c2", title: "Wash up", childId: "u-child-1", value: 150, status: "approved", day: 2 },
          ],
          goals: [],
          ledger: [
            { id: "l2", childId: "u-child-1", type: "earning", amount: 150, date: "2026-12-18T10:00:00.000Z", note: "Wash up" },
            { id: "l3", childId: "u-child-1", type: "payment", amount: -150, date: "2026-12-19T18:00:00.000Z", note: "Friday payday" },
          ],
          notifications: [],
        },
        version: 5,
      },
      // 4. Paying Google Play yearly family (6 children -> capped at 5+ = £60/yr -> £5/mo MRR) — Untracked pre-analytics
      {
        id: "hh-paid-play",
        name: "Davies Family",
        code: "DVS333",
        state: { chores: [], goals: [], ledger: [], notifications: [] },
        version: 2,
      },
      // 5. Expired unconverted trial from Facebook
      {
        id: "hh-expired",
        name: "Jones Family",
        code: "JNS444",
        state: { chores: [], goals: [], ledger: [], notifications: [] },
        version: 1,
      },
      // 6. Beta tester granted Free Lifetime Access
      {
        id: "hh-beta-free",
        name: "Perrin Family",
        code: "PRN555",
        state: { chores: [], goals: [], ledger: [], notifications: [] },
        version: 1,
      },
    ],
    subscriptions: [
      {
        household_id: "hh-founder",
        status: "founder_free",
        provider: "founder",
        billing_period: null,
        licensed_children: 5,
        is_founder_free: true,
        comped_note: "Founder account",
        trial_starts_at: "2026-12-01T09:00:00.000Z",
        trial_ends_at: "2026-12-15T09:00:00.000Z",
        current_period_end: null,
        cancel_at_period_end: false,
        stripe_customer_id: null,
        stripe_subscription_id: null,
        google_play_base_plan_id: null,
        google_play_purchase_token: null,
        updated_at: "2026-12-19T12:00:00.000Z",
      },
      {
        household_id: "hh-trial-expiring",
        status: "trialing",
        provider: "trial",
        billing_period: null,
        licensed_children: 1,
        is_founder_free: false,
        comped_note: null,
        trial_starts_at: "2026-12-08T10:00:00.000Z",
        trial_ends_at: "2026-12-22T10:00:00.000Z",
        current_period_end: null,
        cancel_at_period_end: false,
        stripe_customer_id: null,
        stripe_subscription_id: null,
        google_play_base_plan_id: null,
        google_play_purchase_token: null,
        updated_at: "2026-12-19T10:00:00.000Z",
      },
      {
        household_id: "hh-paid-stripe",
        status: "active",
        provider: "stripe",
        billing_period: "monthly",
        licensed_children: 3,
        is_founder_free: false,
        comped_note: null,
        trial_starts_at: "2026-12-02T10:00:00.000Z",
        trial_ends_at: "2026-12-16T10:00:00.000Z",
        current_period_end: "2027-01-16T10:00:00.000Z",
        cancel_at_period_end: false,
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        google_play_base_plan_id: null,
        google_play_purchase_token: null,
        updated_at: "2026-12-16T10:05:00.000Z",
      },
      {
        household_id: "hh-paid-play",
        status: "active",
        provider: "google_play",
        billing_period: "yearly",
        licensed_children: 6,
        is_founder_free: false,
        comped_note: null,
        trial_starts_at: "2026-12-03T10:00:00.000Z",
        trial_ends_at: "2026-12-17T10:00:00.000Z",
        current_period_end: "2027-12-17T10:00:00.000Z",
        cancel_at_period_end: false,
        stripe_customer_id: null,
        stripe_subscription_id: null,
        google_play_base_plan_id: "child-5plus-yearly",
        google_play_purchase_token: "tok_abc",
        updated_at: "2026-12-17T10:05:00.000Z",
      },
      {
        household_id: "hh-expired",
        status: "trialing",
        provider: "trial",
        billing_period: null,
        licensed_children: 1,
        is_founder_free: false,
        comped_note: null,
        trial_starts_at: "2026-12-01T10:00:00.000Z",
        trial_ends_at: "2026-12-15T10:00:00.000Z",
        current_period_end: null,
        cancel_at_period_end: false,
        stripe_customer_id: null,
        stripe_subscription_id: null,
        google_play_base_plan_id: null,
        google_play_purchase_token: null,
        updated_at: "2026-12-01T10:00:00.000Z",
      },
      {
        household_id: "hh-beta-free",
        status: "trialing",
        provider: "trial",
        billing_period: null,
        licensed_children: 2,
        is_founder_free: true,
        comped_note: "Google Play Beta Tester",
        trial_starts_at: "2026-12-20T09:00:00.000Z",
        trial_ends_at: "2027-01-03T09:00:00.000Z",
        current_period_end: null,
        cancel_at_period_end: false,
        stripe_customer_id: null,
        stripe_subscription_id: null,
        google_play_base_plan_id: null,
        google_play_purchase_token: null,
        updated_at: "2026-12-20T09:30:00.000Z",
      },
    ],
    roles: [
      { id: "r1", user_id: "u-founder", household_id: "hh-founder", role: "primary_parent" },
      { id: "r2", user_id: "u-smith", household_id: "hh-trial-expiring", role: "primary_parent" },
      { id: "r3", user_id: "u-patel", household_id: "hh-paid-stripe", role: "primary_parent" },
      { id: "r4", user_id: "u-child-1", household_id: "hh-paid-stripe", role: "child" },
      { id: "r5", user_id: "u-davies", household_id: "hh-paid-play", role: "primary_parent" },
      { id: "r6", user_id: "u-jones", household_id: "hh-expired", role: "primary_parent" },
      { id: "r7", user_id: "u-perrin", household_id: "hh-beta-free", role: "primary_parent" },
    ],
    profiles: [
      { id: "u-founder", name: "Kevin", avatar: "🦊", preferences: {} },
      {
        id: "u-smith",
        name: "Sarah Smith",
        avatar: "🦊",
        preferences: {
          householdConfig: {
            managedChildren: [{ id: "mc-1", name: "Alfie", avatar: "fox", role: "child", isManaged: true }],
            childBuddies: {
              "mc-1": { xp: 45, totalStarsEarned: 30, lastCheckInDate: "2026-12-19" },
            },
            updatedAt: "2026-12-19T14:00:00.000Z",
          },
        },
      },
      { id: "u-patel", name: "Priya Patel", avatar: "🦊", preferences: {} },
      { id: "u-child-1", name: "Maya", avatar: "bunny", preferences: {} },
      { id: "u-davies", name: "Gareth Davies", avatar: "🦊", preferences: {} },
      { id: "u-jones", name: "Claire Jones", avatar: "🦊", preferences: {} },
      { id: "u-perrin", name: "Susan Perrin", avatar: "🦊", preferences: {} },
    ],
    authUsers: [
      {
        id: "u-founder",
        email: "officialkevinandrews@gmail.com",
        created_at: "2026-12-01T09:00:00.000Z",
        last_sign_in_at: "2026-12-20T14:00:00.000Z",
        email_confirmed_at: "2026-12-01T09:00:00.000Z",
      },
      {
        id: "u-smith",
        email: "sarah@example.co.uk",
        created_at: "2026-12-08T10:00:00.000Z",
        last_sign_in_at: "2026-12-19T14:00:00.000Z",
        email_confirmed_at: "2026-12-08T10:01:00.000Z",
        app_metadata: {
          signupAttribution: {
            channel: "YouTube",
            utmSource: "youtube",
            utmMedium: "video",
            utmCampaign: "walkthrough_v5",
            device: "Mobile Web",
            capturedAt: "2026-12-08T09:58:00.000Z",
          },
        },
      },
      {
        id: "u-patel",
        email: "priya@example.co.uk",
        created_at: "2026-12-02T10:00:00.000Z",
        last_sign_in_at: "2026-12-20T08:00:00.000Z",
        email_confirmed_at: "2026-12-02T10:01:00.000Z",
        app_metadata: {
          signupAttribution: {
            channel: "TikTok",
            utmSource: "tiktok",
            utmMedium: "social",
            utmCampaign: "profile_bio",
            device: "Android App",
            capturedAt: "2026-12-02T09:59:00.000Z",
          },
        },
      },
      {
        id: "u-child-1",
        email: "maya@example.co.uk",
        created_at: "2026-12-02T11:00:00.000Z",
        email_confirmed_at: "2026-12-02T11:00:00.000Z",
      },
      {
        id: "u-davies",
        email: "gareth@example.co.uk",
        created_at: "2026-12-03T10:00:00.000Z",
        email_confirmed_at: "2026-12-03T10:00:00.000Z",
      },
      {
        id: "u-jones",
        email: "claire@example.co.uk",
        created_at: "2026-12-01T10:00:00.000Z",
        email_confirmed_at: "2026-12-01T10:00:00.000Z",
        app_metadata: {
          signupAttribution: {
            channel: "Facebook",
            utmSource: "facebook",
            utmMedium: "post",
            utmCampaign: "founding_families_beta",
            device: "Desktop Web",
            capturedAt: "2026-12-01T09:55:00.000Z",
          },
        },
      },
      {
        id: "u-perrin",
        email: "susan@example.co.uk",
        created_at: "2026-12-20T09:00:00.000Z",
        email_confirmed_at: "2026-12-20T09:00:00.000Z",
        app_metadata: {
          signupAttribution: {
            channel: "WhatsApp",
            utmSource: "whatsapp",
            utmMedium: "referral",
            utmCampaign: "beta_testers",
            device: "Mobile Web",
            capturedAt: "2026-12-20T08:59:00.000Z",
          },
        },
      },
      // Incomplete signup (no household row in user_roles)
      {
        id: "u-incomplete",
        email: "dropped@example.co.uk",
        created_at: "2026-12-20T12:00:00.000Z",
        email_confirmed_at: "2026-12-20T12:01:00.000Z",
      },
    ],
  };

  it("computes accurate KPIs, MRR/ARR, conversion rate, funnel, and channel stats while hiding founder account", () => {
    const res = computeFounderAnalytics(fixtureInput);

    expect(res.excludedHouseholdCount).toBe(1);
    expect(res.kpis.totalFamilies).toBe(5);
    expect(res.kpis.activeTrials).toBe(1);
    expect(res.kpis.expiringSoonTrials).toBe(1);
    expect(res.kpis.trialsStartedToday).toBe(1); // hh-beta-free started on 2026-12-20
    expect(res.kpis.expiredUnconvertedTrials).toBe(1);
    expect(res.kpis.payingFamilies).toBe(2);
    expect(res.kpis.stripePayingFamilies).toBe(1);
    expect(res.kpis.playPayingFamilies).toBe(1);
    expect(res.kpis.monthlyPayingFamilies).toBe(1);
    expect(res.kpis.yearlyPayingFamilies).toBe(1);
    expect(res.kpis.founderFreeFamilies).toBe(1);

    // 2 paid / (2 paid + 1 expired unconverted) = 66.7%
    expect(res.kpis.trialToPaidRatePct).toBe(66.7);

    // Stripe 3-child monthly (£4/mo = 400p, £48/yr = 4800p) + Play 5+ cap yearly (£60/yr = 6000p -> 500p/mo)
    expect(res.kpis.mrrPence).toBe(900);
    expect(res.kpis.arrPence).toBe(10800);

    // Engagement metrics (including managed child mc-1!)
    expect(res.kpis.totalChildren).toBe(2);
    expect(res.kpis.totalChoresCreated).toBe(2);
    expect(res.kpis.totalApprovedChores).toBe(2);
    expect(res.kpis.totalPaydaysSettled).toBe(1);
    expect(res.kpis.incompleteSignups).toBe(1);

    // Funnel verification
    const stepById = new Map(res.funnel.map((s) => [s.id, s]));
    expect(stepById.get("started_trial")?.count).toBe(5);
    expect(stepById.get("added_child")?.count).toBe(2);
    expect(stepById.get("approved_chore")?.count).toBe(2);
    expect(stepById.get("buddy_active")?.count).toBe(1);
    expect(stepById.get("payday_settled")?.count).toBe(1);
    expect(stepById.get("upgraded_paid")?.count).toBe(2);

    // Traffic channels (pre-analytics Davies family cleanly labeled Untracked, not mislabeled Direct!)
    const chByName = new Map(res.channels.map((c) => [c.channel, c]));
    expect(chByName.get("YouTube")?.activeTrials).toBe(1);
    expect(chByName.get("TikTok")?.paid).toBe(1);
    expect(chByName.get("Facebook")?.expired).toBe(1);
    expect(chByName.get("WhatsApp")?.founderFree).toBe(1);
    expect(chByName.get("Untracked (Pre-Analytics)")?.paid).toBe(1);
  });

  it("includes founder household when excludeFounderOwned is toggled off", () => {
    const res = computeFounderAnalytics({
      ...fixtureInput,
      excludeFounderOwned: false,
    });
    expect(res.excludedHouseholdCount).toBe(0);
    expect(res.kpis.totalFamilies).toBe(6);
    expect(res.kpis.founderFreeFamilies).toBe(2);
  });
});
