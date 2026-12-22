import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  MAX_BILLED_CHILDREN,
  TRIAL_DAYS,
  billedChildTier,
  resolveSubscriptionEntitlement,
  subscriptionPence,
  type Chore,
  type ChoreOverride,
  type Entry,
  type FamilyState,
  type Goal,
  type HouseholdConfig,
  type HouseholdSubscription,
  type SubscriptionPeriod,
  type SubscriptionProvider,
  type SubscriptionStatus,
} from "./model";
import type { BuddyState } from "./buddy";
import {
  normalizeTrafficChannel,
  type SignupDevice,
  type TrafficAttribution,
} from "./attribution";
import {
  isFounderAdminEmail,
  type AdminCampaignStat,
  type AdminChannelLabel,
  type AdminChannelStat,
  type AdminDailyPoint,
  type AdminDeviceStat,
  type AdminFunnelStep,
  type AdminHouseholdRow,
  type AdminHouseholdStatus,
  type AdminPendingUserRow,
  type AdminTimeRange,
  type FounderAnalyticsSummary,
} from "./admin-types";

const MS_PER_DAY = 86_400_000;

export type RawAuthUser = {
  id: string;
  email?: string | null;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
};

type HouseholdDbRow = Database["public"]["Tables"]["households"]["Row"];
type SubscriptionDbRow = Database["public"]["Tables"]["household_subscriptions"]["Row"];
type RoleDbRow = Database["public"]["Tables"]["user_roles"]["Row"];
type ProfileDbRow = Database["public"]["Tables"]["profiles"]["Row"];

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asIsoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

function parseAttributionFromAppMetadata(
  appMetadata: Record<string, unknown> | null | undefined,
): TrafficAttribution | null {
  const raw = asRecord(appMetadata)["signupAttribution"];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const utmSource = typeof obj["utmSource"] === "string" && obj["utmSource"].trim() ? obj["utmSource"].trim() : null;
  const referrerHost =
    typeof obj["referrerHost"] === "string" && obj["referrerHost"].trim()
      ? obj["referrerHost"].trim()
      : null;
  const channel = normalizeTrafficChannel(utmSource, referrerHost);
  const deviceRaw = obj["device"];
  const device: SignupDevice =
    deviceRaw === "Android App" ||
    deviceRaw === "Mobile Web" ||
    deviceRaw === "Tablet Web" ||
    deviceRaw === "Desktop Web"
      ? deviceRaw
      : "Desktop Web";
  return {
    channel,
    utmSource,
    utmMedium:
      typeof obj["utmMedium"] === "string" && obj["utmMedium"].trim()
        ? obj["utmMedium"].trim()
        : null,
    utmCampaign:
      typeof obj["utmCampaign"] === "string" && obj["utmCampaign"].trim()
        ? obj["utmCampaign"].trim()
        : null,
    utmContent:
      typeof obj["utmContent"] === "string" && obj["utmContent"].trim()
        ? obj["utmContent"].trim()
        : null,
    utmTerm:
      typeof obj["utmTerm"] === "string" && obj["utmTerm"].trim() ? obj["utmTerm"].trim() : null,
    referrerHost,
    landingPath:
      typeof obj["landingPath"] === "string" && obj["landingPath"].trim()
        ? obj["landingPath"].trim()
        : "/",
    device,
    capturedAt: asIsoOrNull(obj["capturedAt"]) ?? new Date().toISOString(),
  };
}

function isUserMarkedTest(appMetadata: Record<string, unknown> | null | undefined): boolean {
  return asRecord(appMetadata)["isTestAccount"] === true;
}

function mapDbSubToModel(row: SubscriptionDbRow | undefined): HouseholdSubscription | null {
  if (!row) return null;
  const status = (row.status || "trialing") as SubscriptionStatus;
  const provider = (row.provider || "trial") as SubscriptionProvider;
  const billingPeriod =
    row.billing_period === "monthly" || row.billing_period === "yearly"
      ? (row.billing_period as SubscriptionPeriod)
      : null;
  return {
    householdId: row.household_id,
    status,
    provider,
    billingPeriod,
    licensedChildren: Number(row.licensed_children || 1),
    trialStartsAt: row.trial_starts_at ?? null,
    trialEndsAt: row.trial_ends_at ?? null,
    currentPeriodEnd: row.current_period_end ?? null,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    isFounderFree: Boolean(row.is_founder_free),
    compedNote: row.comped_note ?? null,
    googlePlayPurchaseToken: row.google_play_purchase_token ?? null,
    googlePlayBasePlanId: row.google_play_base_plan_id ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function extractHouseholdMetrics(
  household: HouseholdDbRow,
  roles: RoleDbRow[],
  profilesById: Map<string, ProfileDbRow>,
): {
  childrenCount: number;
  choresCount: number;
  completedChoresCount: number;
  approvedChoresCount: number;
  paidEntriesCount: number;
  goalsCount: number;
  buddyActiveCount: number;
  latestConfigUpdatedAt: string | null;
} {
  const parentRoles = roles.filter((r) => r.role !== "child");
  const childRoles = roles.filter((r) => r.role === "child");

  const parentConfigs: HouseholdConfig[] = [];
  for (const pr of parentRoles) {
    const prof = profilesById.get(pr.user_id);
    const prefs = asRecord(prof?.preferences);
    if (prefs["householdConfig"] && typeof prefs["householdConfig"] === "object") {
      parentConfigs.push(prefs["householdConfig"] as HouseholdConfig);
    }
  }
  parentConfigs.sort((a, b) => (a.updatedAt ?? "").localeCompare(b.updatedAt ?? ""));
  const latestConfig = parentConfigs[parentConfigs.length - 1];

  // Reconstruct child count identically to family-client.ts (real child roles + deduped managed children)
  const realChildIds = new Set(childRoles.map((r) => r.user_id));
  const realChildNames = new Set(
    childRoles.map((r) => (profilesById.get(r.user_id)?.name ?? "").trim().toLowerCase()).filter(Boolean),
  );
  const managedChildren = (latestConfig?.managedChildren ?? []).filter(
    (mc) => !realChildIds.has(mc.id) && !realChildNames.has((mc.name ?? "").trim().toLowerCase()),
  );
  const allChildIds = [
    ...childRoles.map((r) => r.user_id),
    ...managedChildren.map((mc) => mc.id),
  ];

  // Merge chore overrides across parents
  const choreOverrides: Record<string, ChoreOverride> = {};
  for (const cfg of parentConfigs) {
    for (const [id, ov] of Object.entries(cfg.choreOverrides ?? {})) {
      const prev = choreOverrides[id];
      if (!prev || (ov.updatedAt ?? "").localeCompare(prev.updatedAt ?? "") >= 0) {
        choreOverrides[id] = { ...(prev ?? {}), ...ov };
      }
    }
  }

  const rawState = asRecord(household.state) as Partial<FamilyState>;
  const rawChores = Array.isArray(rawState.chores) ? rawState.chores : [];
  const rawGoals = Array.isArray(rawState.goals) ? rawState.goals : [];
  const rawLedger = Array.isArray(rawState.ledger) ? rawState.ledger : [];

  const customChores = Array.isArray(latestConfig?.customChores) ? latestConfig.customChores : [];
  const customLedger = Array.isArray(latestConfig?.customLedger) ? latestConfig.customLedger : [];

  const seenChores = new Set<string>();
  const chores: Chore[] = [];
  for (const ch of [...rawChores, ...customChores]) {
    if (!ch || typeof ch.id !== "string" || seenChores.has(ch.id)) continue;
    seenChores.add(ch.id);
    const ov = choreOverrides[ch.id];
    if (ov?.deleted || ov?.replacedById) continue;
    chores.push({
      ...ch,
      ...(ov?.status !== undefined ? { status: ov.status } : {}),
      ...(ov?.completedDays !== undefined ? { completedDays: ov.completedDays } : {}),
    });
  }

  const ledger: Entry[] = [...rawLedger, ...customLedger];
  const earningEntries = ledger.filter((e) => e && e.type === "earning" && Number(e.amount) > 0);
  const paymentEntries = ledger.filter((e) => e && e.type === "payment");

  const goalIds = new Set<string>();
  for (const g of rawGoals) {
    if (g?.id) goalIds.add(g.id);
  }
  for (const r of roles) {
    const prefs = asRecord(profilesById.get(r.user_id)?.preferences);
    if (Array.isArray(prefs["customGoals"])) {
      for (const g of prefs["customGoals"] as Goal[]) {
        if (g?.id) goalIds.add(g.id);
      }
    }
    const hc = asRecord(prefs["householdConfig"]);
    if (Array.isArray(hc["customGoals"])) {
      for (const g of hc["customGoals"] as Goal[]) {
        if (g?.id) goalIds.add(g.id);
      }
    }
  }

  // Count children with active Buddy engagement
  const mergedParentBuddies: Record<string, BuddyState> = {};
  for (const cfg of parentConfigs) {
    for (const [cid, b] of Object.entries(cfg.childBuddies ?? {})) {
      if (!b) continue;
      const prev = mergedParentBuddies[cid];
      if (!prev || (b.updatedAt ?? "").localeCompare(prev.updatedAt ?? "") >= 0) {
        mergedParentBuddies[cid] = b;
      }
    }
  }

  let buddyActiveCount = 0;
  for (const cid of allChildIds) {
    const ownPrefs = asRecord(profilesById.get(cid)?.preferences);
    const ownBuddy = ownPrefs["buddyState"] as BuddyState | undefined;
    const parentBuddy = mergedParentBuddies[cid];
    const b =
      ownBuddy && parentBuddy
        ? (ownBuddy.updatedAt ?? "").localeCompare(parentBuddy.updatedAt ?? "") >= 0
          ? ownBuddy
          : parentBuddy
        : (ownBuddy ?? parentBuddy);
    if (
      b &&
      (Number(b.xp || 0) > 0 ||
        Number(b.totalStarsEarned || 0) > 0 ||
        Boolean(b.lastCheckInDate) ||
        Boolean(b.dailyChestClaimedDate) ||
        (Array.isArray(b.unlockedWearableIds) && b.unlockedWearableIds.length > 0))
    ) {
      buddyActiveCount += 1;
    }
  }

  const approvedChoresRaw = chores.filter((c) => c.status === "approved").length;
  const pendingOrDoneChores = chores.filter(
    (c) =>
      c.status === "pending" ||
      c.status === "approved" ||
      (Array.isArray(c.completedDays) && c.completedDays.length > 0),
  ).length;

  const approvedChoresCount = Math.max(approvedChoresRaw, earningEntries.length);
  const completedChoresCount = Math.max(pendingOrDoneChores, approvedChoresCount);

  return {
    childrenCount: allChildIds.length,
    choresCount: chores.length,
    completedChoresCount,
    approvedChoresCount,
    paidEntriesCount: paymentEntries.length,
    goalsCount: goalIds.size,
    buddyActiveCount,
    latestConfigUpdatedAt: asIsoOrNull(latestConfig?.updatedAt),
  };
}

function utcDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shortDayLabel(dateKey: string): string {
  const parts = dateKey.split("-");
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function rangeDaysFor(range: AdminTimeRange): number | null {
  switch (range) {
    case "7d":
      return 7;
    case "30d":
      return 30;
    case "90d":
      return 90;
    case "all":
      return null;
  }
}

export type ComputeFounderAnalyticsInput = {
  adminEmail: string;
  range: AdminTimeRange;
  excludeFounderOwned: boolean;
  nowMs?: number;
  extraAdminEmailsCsv?: string | null;
  households: HouseholdDbRow[];
  subscriptions: SubscriptionDbRow[];
  roles: RoleDbRow[];
  profiles: ProfileDbRow[];
  authUsers: RawAuthUser[];
};

/**
 * Pure analytics computation engine (exported for exhaustive unit testing).
 * Computes 100% live metrics from real Chorepot database rows — zero placeholders.
 */
export function computeFounderAnalytics(
  input: ComputeFounderAnalyticsInput,
): FounderAnalyticsSummary {
  const nowMs = input.nowMs ?? Date.now();
  const generatedAt = new Date(nowMs).toISOString();

  const authById = new Map<string, RawAuthUser>();
  for (const u of input.authUsers) {
    authById.set(u.id, u);
  }
  const profilesById = new Map<string, ProfileDbRow>();
  for (const p of input.profiles) {
    profilesById.set(p.id, p);
  }
  const subsByHouseholdId = new Map<string, SubscriptionDbRow>();
  for (const s of input.subscriptions) {
    subsByHouseholdId.set(s.household_id, s);
  }
  const rolesByHouseholdId = new Map<string, RoleDbRow[]>();
  const userIdsWithHousehold = new Set<string>();
  for (const r of input.roles) {
    userIdsWithHousehold.add(r.user_id);
    const list = rolesByHouseholdId.get(r.household_id) ?? [];
    list.push(r);
    rolesByHouseholdId.set(r.household_id, list);
  }

  const allHouseholdRows: AdminHouseholdRow[] = [];

  for (const hh of input.households) {
    const hhRoles = rolesByHouseholdId.get(hh.id) ?? [];
    const primaryRole =
      hhRoles.find((r) => r.role === "primary_parent") ??
      hhRoles.find((r) => r.role === "co_parent") ??
      hhRoles[0] ??
      null;
    const coParentCount = hhRoles.filter((r) => r.role === "co_parent").length;

    const primaryAuth = primaryRole ? authById.get(primaryRole.user_id) : undefined;
    const primaryProfile = primaryRole ? profilesById.get(primaryRole.user_id) : undefined;

    const memberEmails: string[] = [];
    let isFounderOwned = false;
    let isMarkedTest = false;
    let attribution: TrafficAttribution | null = null;
    const activityTimestamps: number[] = [];

    // Prefer primary parent attribution, fall back to any co-parent
    const orderedParents = [
      ...hhRoles.filter((r) => r.role === "primary_parent"),
      ...hhRoles.filter((r) => r.role === "co_parent"),
    ];
    for (const r of hhRoles) {
      const u = authById.get(r.user_id);
      if (u?.email) {
        memberEmails.push(u.email);
        if (isFounderAdminEmail(u.email, input.extraAdminEmailsCsv)) {
          isFounderOwned = true;
        }
      }
      if (isUserMarkedTest(u?.app_metadata)) {
        isMarkedTest = true;
      }
      if (u?.last_sign_in_at) {
        const ms = Date.parse(u.last_sign_in_at);
        if (!Number.isNaN(ms)) activityTimestamps.push(ms);
      }
    }
    for (const pr of orderedParents) {
      const u = authById.get(pr.user_id);
      const attr = parseAttributionFromAppMetadata(u?.app_metadata);
      if (attr) {
        attribution = attr;
        break;
      }
    }

    const dbSub = subsByHouseholdId.get(hh.id);
    const modelSub = mapDbSubToModel(dbSub);
    const metrics = extractHouseholdMetrics(hh, hhRoles, profilesById);

    if (metrics.latestConfigUpdatedAt) {
      const ms = Date.parse(metrics.latestConfigUpdatedAt);
      if (!Number.isNaN(ms)) activityTimestamps.push(ms);
    }
    if (dbSub?.updated_at) {
      const ms = Date.parse(dbSub.updated_at);
      if (!Number.isNaN(ms)) activityTimestamps.push(ms);
    }

    const entitlement = resolveSubscriptionEntitlement(modelSub, metrics.childrenCount, nowMs);

    let status: AdminHouseholdStatus;
    if (entitlement.mode === "founder_free") {
      status = "founder_free";
    } else if (entitlement.mode === "active") {
      status = entitlement.isPastDue ? "past_due" : "active_paid";
    } else if (entitlement.mode === "trialing") {
      status = entitlement.trialDaysLeft <= 3 ? "expiring_soon" : "trialing";
    } else if (entitlement.mode === "pre_billing") {
      status = "trialing";
    } else {
      status = "expired";
    }

    const provider: "trial" | "stripe" | "google_play" | "founder" =
      status === "founder_free"
        ? "founder"
        : dbSub?.provider === "stripe"
          ? "stripe"
          : dbSub?.provider === "google_play"
            ? "google_play"
            : "trial";

    const billingPeriod: "monthly" | "yearly" | null =
      dbSub?.billing_period === "monthly" || dbSub?.billing_period === "yearly"
        ? dbSub.billing_period
        : null;

    const licensedChildren = billedChildTier(
      dbSub?.licensed_children ?? Math.max(1, metrics.childrenCount),
    );

    let monthlyEquivalentPence = 0;
    let annualizedPence = 0;
    if ((status === "active_paid" || status === "past_due") && !modelSub?.isFounderFree) {
      const effectivePeriod: SubscriptionPeriod = billingPeriod ?? "monthly";
      if (effectivePeriod === "yearly") {
        annualizedPence = subscriptionPence(licensedChildren, "yearly");
        monthlyEquivalentPence = Math.round(annualizedPence / 12);
      } else {
        monthlyEquivalentPence = subscriptionPence(licensedChildren, "monthly");
        annualizedPence = monthlyEquivalentPence * 12;
      }
    }

    // Earliest known creation timestamp for this household
    const candidateCreatedMs: number[] = [];
    if (dbSub?.trial_starts_at) {
      const ms = Date.parse(dbSub.trial_starts_at);
      if (!Number.isNaN(ms)) candidateCreatedMs.push(ms);
    }
    if (primaryAuth?.created_at) {
      const ms = Date.parse(primaryAuth.created_at);
      if (!Number.isNaN(ms)) candidateCreatedMs.push(ms);
    }
    const createdAt =
      candidateCreatedMs.length > 0
        ? new Date(Math.min(...candidateCreatedMs)).toISOString()
        : generatedAt;

    const lastActiveAt =
      activityTimestamps.length > 0
        ? new Date(Math.max(...activityTimestamps)).toISOString()
        : null;

    allHouseholdRows.push({
      householdId: hh.id,
      householdName: hh.name || "Unnamed family",
      familyCode: hh.code || "",
      primaryParentId: primaryRole?.user_id ?? null,
      primaryParentName:
        primaryProfile?.name ||
        (typeof asRecord(primaryAuth?.user_metadata)["name"] === "string"
          ? String(asRecord(primaryAuth?.user_metadata)["name"])
          : primaryAuth?.email?.split("@")[0] ?? "Parent"),
      primaryEmail: primaryAuth?.email ?? null,
      memberEmails,
      coParentCount,
      childrenCount: metrics.childrenCount,
      choresCount: metrics.choresCount,
      completedChoresCount: metrics.completedChoresCount,
      approvedChoresCount: metrics.approvedChoresCount,
      paidEntriesCount: metrics.paidEntriesCount,
      goalsCount: metrics.goalsCount,
      buddyActiveCount: metrics.buddyActiveCount,
      createdAt,
      lastActiveAt,
      status,
      rawSubStatus: dbSub?.status ?? "trialing",
      provider,
      billingPeriod,
      licensedChildren,
      monthlyEquivalentPence,
      annualizedPence,
      trialStartsAt: asIsoOrNull(dbSub?.trial_starts_at),
      trialEndsAt: asIsoOrNull(dbSub?.trial_ends_at),
      trialDaysLeft: entitlement.trialDaysLeft,
      currentPeriodEnd: asIsoOrNull(dbSub?.current_period_end),
      cancelAtPeriodEnd: Boolean(dbSub?.cancel_at_period_end),
      isFounderFree: Boolean(modelSub?.isFounderFree || modelSub?.status === "founder_free"),
      compedNote: dbSub?.comped_note ?? null,
      isFounderOwned,
      isMarkedTest,
      attribution,
    });
  }

  // Auth users who signed up but haven't created/joined a household yet
  const allPendingUsers: AdminPendingUserRow[] = [];
  for (const u of input.authUsers) {
    if (userIdsWithHousehold.has(u.id)) continue;
    const prof = profilesById.get(u.id);
    const meta = asRecord(u.user_metadata);
    allPendingUsers.push({
      userId: u.id,
      email: u.email ?? null,
      name:
        prof?.name ||
        (typeof meta["full_name"] === "string"
          ? meta["full_name"]
          : typeof meta["name"] === "string"
            ? meta["name"]
            : u.email?.split("@")[0] ?? "New user"),
      createdAt: asIsoOrNull(u.created_at) ?? generatedAt,
      lastSignInAt: asIsoOrNull(u.last_sign_in_at),
      emailConfirmed: Boolean(u.email_confirmed_at || u.confirmed_at),
      isFounderOwned: isFounderAdminEmail(u.email, input.extraAdminEmailsCsv),
      isMarkedTest: isUserMarkedTest(u.app_metadata),
      attribution: parseAttributionFromAppMetadata(u.app_metadata),
    });
  }

  const isExcluded = (row: { isFounderOwned: boolean; isMarkedTest: boolean }) =>
    input.excludeFounderOwned && (row.isFounderOwned || row.isMarkedTest);

  const excludedHouseholdCount = allHouseholdRows.filter(isExcluded).length;
  const excludedPendingUserCount = allPendingUsers.filter(isExcluded).length;

  const visibleHouseholds = allHouseholdRows
    .filter((h) => !isExcluded(h))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const visiblePendingUsers = allPendingUsers
    .filter((u) => !isExcluded(u))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const rangeDays = rangeDaysFor(input.range);
  const rangeStartMs = rangeDays !== null ? nowMs - rangeDays * MS_PER_DAY : null;
  const todayKey = utcDateKey(nowMs);
  const sevenDaysAgoMs = nowMs - 7 * MS_PER_DAY;
  const thirtyDaysAgoMs = nowMs - 30 * MS_PER_DAY;

  const householdsInRange = visibleHouseholds.filter((h) => {
    if (rangeStartMs === null) return true;
    const ms = Date.parse(h.createdAt);
    return !Number.isNaN(ms) && ms >= rangeStartMs;
  });

  // Headline KPIs
  let activeTrials = 0;
  let expiringSoonTrials = 0;
  let expiredUnconvertedTrials = 0;
  let payingFamilies = 0;
  let pastDueFamilies = 0;
  let stripePayingFamilies = 0;
  let playPayingFamilies = 0;
  let monthlyPayingFamilies = 0;
  let yearlyPayingFamilies = 0;
  let founderFreeFamilies = 0;
  let trialsStartedToday = 0;
  let trialsStarted7d = 0;
  let trialsStarted30d = 0;
  let mrrPence = 0;
  let arrPence = 0;
  let totalChildren = 0;
  let totalChoresCreated = 0;
  let totalApprovedChores = 0;
  let totalPaydaysSettled = 0;

  for (const h of visibleHouseholds) {
    const createdMs = Date.parse(h.createdAt);
    if (!Number.isNaN(createdMs)) {
      if (utcDateKey(createdMs) === todayKey) trialsStartedToday += 1;
      if (createdMs >= sevenDaysAgoMs) trialsStarted7d += 1;
      if (createdMs >= thirtyDaysAgoMs) trialsStarted30d += 1;
    }

    if (h.status === "trialing") {
      activeTrials += 1;
    } else if (h.status === "expiring_soon") {
      activeTrials += 1;
      expiringSoonTrials += 1;
    } else if (h.status === "expired") {
      expiredUnconvertedTrials += 1;
    } else if (h.status === "active_paid" || h.status === "past_due") {
      payingFamilies += 1;
      if (h.status === "past_due") pastDueFamilies += 1;
      if (h.provider === "stripe") stripePayingFamilies += 1;
      if (h.provider === "google_play") playPayingFamilies += 1;
      if (h.billingPeriod === "yearly") yearlyPayingFamilies += 1;
      else monthlyPayingFamilies += 1;
      mrrPence += h.monthlyEquivalentPence;
      arrPence += h.annualizedPence;
    } else if (h.status === "founder_free") {
      founderFreeFamilies += 1;
    }

    totalChildren += h.childrenCount;
    totalChoresCreated += h.choresCount;
    totalApprovedChores += h.approvedChoresCount;
    totalPaydaysSettled += h.paidEntriesCount;
  }

  const conversionDenominator = payingFamilies + expiredUnconvertedTrials;
  const trialToPaidRatePct =
    conversionDenominator > 0
      ? Math.round((payingFamilies / conversionDenominator) * 1000) / 10
      : null;

  // Daily time-series chart
  const chartDays = (() => {
    if (rangeDays !== null) return rangeDays;
    if (visibleHouseholds.length === 0) return 14;
    const earliestMs = Math.min(
      ...visibleHouseholds
        .map((h) => Date.parse(h.createdAt))
        .filter((ms) => !Number.isNaN(ms)),
    );
    const spanDays = Math.ceil((nowMs - earliestMs) / MS_PER_DAY) + 1;
    return Math.max(14, Math.min(180, spanDays));
  })();

  const dailyBuckets = new Map<
    string,
    { trialsStarted: number; paidConversions: number; founderGranted: number }
  >();
  const startDayMs = nowMs - (chartDays - 1) * MS_PER_DAY;
  const orderedDateKeys: string[] = [];
  for (let i = 0; i < chartDays; i++) {
    const key = utcDateKey(startDayMs + i * MS_PER_DAY);
    orderedDateKeys.push(key);
    dailyBuckets.set(key, { trialsStarted: 0, paidConversions: 0, founderGranted: 0 });
  }

  let baselineCumulative = 0;
  const firstBucketKey = orderedDateKeys[0] ?? todayKey;

  for (const h of visibleHouseholds) {
    const createdMs = Date.parse(h.createdAt);
    if (Number.isNaN(createdMs)) continue;
    const key = utcDateKey(createdMs);
    if (key < firstBucketKey) {
      baselineCumulative += 1;
    }
    const bucket = dailyBuckets.get(key);
    if (bucket) {
      bucket.trialsStarted += 1;
      if (h.status === "active_paid" || h.status === "past_due") {
        bucket.paidConversions += 1;
      } else if (h.status === "founder_free") {
        bucket.founderGranted += 1;
      }
    }
  }

  let runningCumulative = baselineCumulative;
  const dailySeries: AdminDailyPoint[] = orderedDateKeys.map((date) => {
    const b = dailyBuckets.get(date)!;
    runningCumulative += b.trialsStarted;
    return {
      date,
      label: shortDayLabel(date),
      trialsStarted: b.trialsStarted,
      paidConversions: b.paidConversions,
      founderGranted: b.founderGranted,
      cumulativeFamilies: runningCumulative,
    };
  });

  // Activation funnel (for selected range so Kevin can compare recent cohorts vs all-time!)
  const funnelTotal = householdsInRange.length;
  const pct = (n: number) => (funnelTotal > 0 ? Math.round((n / funnelTotal) * 1000) / 10 : 0);
  const addedChildCount = householdsInRange.filter((h) => h.childrenCount > 0).length;
  const createdChoreCount = householdsInRange.filter((h) => h.choresCount > 0).length;
  const completedChoreCount = householdsInRange.filter((h) => h.completedChoresCount > 0).length;
  const approvedChoreCount = householdsInRange.filter((h) => h.approvedChoresCount > 0).length;
  const buddyActiveHouseholds = householdsInRange.filter((h) => h.buddyActiveCount > 0).length;
  const paydayCount = householdsInRange.filter((h) => h.paidEntriesCount > 0).length;
  const upgradedPaidCount = householdsInRange.filter(
    (h) => h.status === "active_paid" || h.status === "past_due",
  ).length;

  const funnel: AdminFunnelStep[] = [
    {
      id: "started_trial",
      label: "Started 14-Day Trial",
      description: "Created a family workspace in Chorepot",
      count: funnelTotal,
      pctOfSignups: funnelTotal > 0 ? 100 : 0,
    },
    {
      id: "added_child",
      label: "Added ≥1 Child",
      description: "Finished adding at least one child profile",
      count: addedChildCount,
      pctOfSignups: pct(addedChildCount),
    },
    {
      id: "created_chore",
      label: "Created ≥1 Chore",
      description: "Set up at least one routine or pocket-money task",
      count: createdChoreCount,
      pctOfSignups: pct(createdChoreCount),
    },
    {
      id: "completed_chore",
      label: "First Chore Completed",
      description: "A child ticked off at least one chore",
      count: completedChoreCount,
      pctOfSignups: pct(completedChoreCount),
    },
    {
      id: "approved_chore",
      label: "Parent Approved Chore",
      description: "Parent tapped approve & credited pocket money",
      count: approvedChoreCount,
      pctOfSignups: pct(approvedChoreCount),
    },
    {
      id: "buddy_active",
      label: "Interacted with Buddy",
      description: "Child checked in, cared for, or dressed up their Buddy",
      count: buddyActiveHouseholds,
      pctOfSignups: pct(buddyActiveHouseholds),
    },
    {
      id: "payday_settled",
      label: "Settled First Payday",
      description: "Parent marked pocket money as paid",
      count: paydayCount,
      pctOfSignups: pct(paydayCount),
    },
    {
      id: "upgraded_paid",
      label: "Upgraded to Paid Plan",
      description: "Active Stripe web or Google Play family subscription",
      count: upgradedPaidCount,
      pctOfSignups: pct(upgradedPaidCount),
    },
  ];

  // Traffic Channel, Campaign & Device Attribution (scoped to selected range)
  const channelMap = new Map<
    AdminChannelLabel,
    { signups: number; activeTrials: number; paid: number; founderFree: number; expired: number }
  >();
  const campaignMap = new Map<
    string,
    { campaign: string; source: string; medium: string; signups: number; paid: number }
  >();
  const deviceMap = new Map<SignupDevice | "Untracked", { signups: number; paid: number }>();

  for (const h of householdsInRange) {
    const chLabel: AdminChannelLabel = h.attribution?.channel ?? "Untracked (Pre-Analytics)";
    const chEntry = channelMap.get(chLabel) ?? {
      signups: 0,
      activeTrials: 0,
      paid: 0,
      founderFree: 0,
      expired: 0,
    };
    chEntry.signups += 1;
    const isPaid = h.status === "active_paid" || h.status === "past_due";
    if (h.status === "trialing" || h.status === "expiring_soon") chEntry.activeTrials += 1;
    else if (isPaid) chEntry.paid += 1;
    else if (h.status === "founder_free") chEntry.founderFree += 1;
    else if (h.status === "expired") chEntry.expired += 1;
    channelMap.set(chLabel, chEntry);

    if (h.attribution?.utmCampaign || h.attribution?.utmSource) {
      const source = h.attribution.utmSource ?? h.attribution.channel.toLowerCase();
      const medium = h.attribution.utmMedium ?? "organic";
      const campaign = h.attribution.utmCampaign ?? "(no campaign)";
      const key = `${source}::${medium}::${campaign}`;
      const cEntry = campaignMap.get(key) ?? {
        campaign,
        source,
        medium,
        signups: 0,
        paid: 0,
      };
      cEntry.signups += 1;
      if (isPaid) cEntry.paid += 1;
      campaignMap.set(key, cEntry);
    }

    const devLabel: SignupDevice | "Untracked" = h.attribution?.device ?? "Untracked";
    const dEntry = deviceMap.get(devLabel) ?? { signups: 0, paid: 0 };
    dEntry.signups += 1;
    if (isPaid) dEntry.paid += 1;
    deviceMap.set(devLabel, dEntry);
  }

  const channels: AdminChannelStat[] = Array.from(channelMap.entries())
    .map(([channel, stats]) => {
      const denom = stats.paid + stats.expired;
      return {
        channel,
        ...stats,
        conversionRatePct: denom > 0 ? Math.round((stats.paid / denom) * 1000) / 10 : null,
      };
    })
    .sort((a, b) => b.signups - a.signups || a.channel.localeCompare(b.channel));

  const campaigns: AdminCampaignStat[] = Array.from(campaignMap.values()).sort(
    (a, b) => b.signups - a.signups || a.campaign.localeCompare(b.campaign),
  );

  const devices: AdminDeviceStat[] = Array.from(deviceMap.entries())
    .map(([device, stats]) => ({ device, ...stats }))
    .sort((a, b) => b.signups - a.signups);

  return {
    generatedAt,
    adminEmail: input.adminEmail,
    range: input.range,
    excludeFounderOwned: input.excludeFounderOwned,
    excludedHouseholdCount,
    excludedPendingUserCount,
    kpis: {
      totalFamilies: visibleHouseholds.length,
      familiesInRange: householdsInRange.length,
      activeTrials,
      trialsStartedToday,
      trialsStarted7d,
      trialsStarted30d,
      expiringSoonTrials,
      expiredUnconvertedTrials,
      payingFamilies,
      pastDueFamilies,
      stripePayingFamilies,
      playPayingFamilies,
      monthlyPayingFamilies,
      yearlyPayingFamilies,
      founderFreeFamilies,
      trialToPaidRatePct,
      mrrPence,
      arrPence,
      totalChildren,
      totalChoresCreated,
      totalApprovedChores,
      totalPaydaysSettled,
      incompleteSignups: visiblePendingUsers.length,
    },
    dailySeries,
    funnel,
    channels,
    campaigns,
    devices,
    households: visibleHouseholds,
    incompleteUsers: visiblePendingUsers,
  };
}

// ============================================================================
// Server-enforced Admin Authorization & Supabase Admin Queries
// ============================================================================

async function getVerifiedAuthUser(userId: string): Promise<RawAuthUser | null> {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data?.user) return null;
  return data.user as unknown as RawAuthUser;
}

export async function checkIsFounderAdminForUser(
  userId: string,
): Promise<{ isAdmin: boolean; email: string | null }> {
  const user = await getVerifiedAuthUser(userId);
  const email = user?.email ?? null;
  const emailVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);
  const isAdmin =
    emailVerified && isFounderAdminEmail(email, process.env["CHOREPOT_ADMIN_EMAILS"]);
  return { isAdmin, email };
}

export async function assertFounderAdmin(userId: string): Promise<string> {
  const { isAdmin, email } = await checkIsFounderAdminForUser(userId);
  if (!isAdmin || !email) {
    throw new Error("Forbidden: Founder admin access is restricted.");
  }
  return email;
}

async function listAllAuthUsers(): Promise<RawAuthUser[]> {
  const all: RawAuthUser[] = [];
  const perPage = 1000;
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Failed to load auth users: ${error.message}`);
    }
    const batch = (data?.users ?? []) as unknown as RawAuthUser[];
    all.push(...batch);
    if (batch.length < perPage) break;
  }
  return all;
}

export async function fetchFounderAnalyticsForAdmin(params: {
  userId: string;
  range: AdminTimeRange;
  excludeFounderOwned: boolean;
}): Promise<FounderAnalyticsSummary> {
  const adminEmail = await assertFounderAdmin(params.userId);

  const [householdsRes, subsRes, rolesRes, profilesRes, authUsers] = await Promise.all([
    supabaseAdmin.from("households").select("*"),
    supabaseAdmin.from("household_subscriptions").select("*"),
    supabaseAdmin.from("user_roles").select("*"),
    supabaseAdmin.from("profiles").select("*"),
    listAllAuthUsers(),
  ]);

  if (householdsRes.error) {
    throw new Error(`Failed to load households: ${householdsRes.error.message}`);
  }
  if (subsRes.error) {
    throw new Error(`Failed to load subscriptions: ${subsRes.error.message}`);
  }
  if (rolesRes.error) {
    throw new Error(`Failed to load user roles: ${rolesRes.error.message}`);
  }
  if (profilesRes.error) {
    throw new Error(`Failed to load profiles: ${profilesRes.error.message}`);
  }

  return computeFounderAnalytics({
    adminEmail,
    range: params.range,
    excludeFounderOwned: params.excludeFounderOwned,
    extraAdminEmailsCsv: process.env["CHOREPOT_ADMIN_EMAILS"] ?? null,
    households: householdsRes.data ?? [],
    subscriptions: subsRes.data ?? [],
    roles: rolesRes.data ?? [],
    profiles: profilesRes.data ?? [],
    authUsers,
  });
}

export async function setHouseholdFounderFreeForAdmin(params: {
  adminUserId: string;
  householdId: string;
  isFounderFree: boolean;
  compedNote: string | null;
}): Promise<{
  householdId: string;
  isFounderFree: boolean;
  compedNote: string | null;
  status: string;
}> {
  await assertFounderAdmin(params.adminUserId);
  const nowIso = new Date().toISOString();
  const cleanNote = params.compedNote?.trim().slice(0, 160) || null;

  const { data: existing, error: readErr } = await supabaseAdmin
    .from("household_subscriptions")
    .select("*")
    .eq("household_id", params.householdId)
    .maybeSingle();

  if (readErr) {
    throw new Error(`Could not read household subscription: ${readErr.message}`);
  }

  if (params.isFounderFree) {
    if (existing) {
      const { error: updateErr } = await supabaseAdmin
        .from("household_subscriptions")
        .update({
          is_founder_free: true,
          comped_note: cleanNote,
          updated_at: nowIso,
        })
        .eq("household_id", params.householdId);
      if (updateErr) {
        throw new Error(`Could not grant free lifetime access: ${updateErr.message}`);
      }
      return {
        householdId: params.householdId,
        isFounderFree: true,
        compedNote: cleanNote,
        status: "founder_free",
      };
    }

    const trialEnds = new Date(Date.now() + TRIAL_DAYS * MS_PER_DAY).toISOString();
    const { error: insertErr } = await supabaseAdmin.from("household_subscriptions").insert({
      household_id: params.householdId,
      status: "founder_free",
      provider: "founder",
      licensed_children: MAX_BILLED_CHILDREN,
      is_founder_free: true,
      comped_note: cleanNote,
      trial_starts_at: nowIso,
      trial_ends_at: trialEnds,
      updated_at: nowIso,
    });
    if (insertErr) {
      throw new Error(`Could not create founder subscription: ${insertErr.message}`);
    }
    return {
      householdId: params.householdId,
      isFounderFree: true,
      compedNote: cleanNote,
      status: "founder_free",
    };
  }

  // Revoking free lifetime access: gracefully restore underlying Stripe / Play / trial status
  if (!existing) {
    return {
      householdId: params.householdId,
      isFounderFree: false,
      compedNote: null,
      status: "expired",
    };
  }

  const nowMs = Date.now();
  const periodEndMs = existing.current_period_end ? Date.parse(existing.current_period_end) : Number.NaN;
  const trialEndMs = existing.trial_ends_at ? Date.parse(existing.trial_ends_at) : Number.NaN;

  let nextStatus = existing.status;
  let nextProvider = existing.provider;
  if (existing.status === "founder_free" || existing.provider === "founder") {
    if (
      (existing.stripe_subscription_id || existing.google_play_purchase_token) &&
      !Number.isNaN(periodEndMs) &&
      periodEndMs > nowMs
    ) {
      nextStatus = "active";
      nextProvider = existing.stripe_subscription_id ? "stripe" : "google_play";
    } else if (!Number.isNaN(trialEndMs) && trialEndMs > nowMs) {
      nextStatus = "trialing";
      nextProvider = "trial";
    } else {
      nextStatus = "expired";
      nextProvider = "trial";
    }
  }

  const { error: revokeErr } = await supabaseAdmin
    .from("household_subscriptions")
    .update({
      is_founder_free: false,
      status: nextStatus,
      provider: nextProvider,
      comped_note: cleanNote,
      updated_at: nowIso,
    })
    .eq("household_id", params.householdId);

  if (revokeErr) {
    throw new Error(`Could not revoke free lifetime access: ${revokeErr.message}`);
  }

  return {
    householdId: params.householdId,
    isFounderFree: false,
    compedNote: cleanNote,
    status: nextStatus,
  };
}

export async function extendHouseholdTrialForAdmin(params: {
  adminUserId: string;
  householdId: string;
  extraDays: number;
}): Promise<{ householdId: string; trialEndsAt: string; status: string }> {
  await assertFounderAdmin(params.adminUserId);
  const days = Math.max(1, Math.min(90, Math.floor(params.extraDays)));
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const { data: existing, error: readErr } = await supabaseAdmin
    .from("household_subscriptions")
    .select("*")
    .eq("household_id", params.householdId)
    .maybeSingle();

  if (readErr) {
    throw new Error(`Could not read household subscription: ${readErr.message}`);
  }

  const existingTrialEndMs = existing?.trial_ends_at ? Date.parse(existing.trial_ends_at) : Number.NaN;
  const baseMs = !Number.isNaN(existingTrialEndMs) && existingTrialEndMs > nowMs ? existingTrialEndMs : nowMs;
  const nextTrialEndsAt = new Date(baseMs + days * MS_PER_DAY).toISOString();

  if (!existing) {
    const { error: insertErr } = await supabaseAdmin.from("household_subscriptions").insert({
      household_id: params.householdId,
      status: "trialing",
      provider: "trial",
      licensed_children: 1,
      is_founder_free: false,
      trial_starts_at: nowIso,
      trial_ends_at: nextTrialEndsAt,
      updated_at: nowIso,
    });
    if (insertErr) {
      throw new Error(`Could not extend trial: ${insertErr.message}`);
    }
    return { householdId: params.householdId, trialEndsAt: nextTrialEndsAt, status: "trialing" };
  }

  const nextStatus =
    existing.status === "expired" || existing.status === "canceled" ? "trialing" : existing.status;
  const nextProvider =
    existing.status === "expired" || existing.status === "canceled" ? "trial" : existing.provider;

  const { error: updateErr } = await supabaseAdmin
    .from("household_subscriptions")
    .update({
      trial_ends_at: nextTrialEndsAt,
      status: nextStatus,
      provider: nextProvider,
      updated_at: nowIso,
    })
    .eq("household_id", params.householdId);

  if (updateErr) {
    throw new Error(`Could not extend trial: ${updateErr.message}`);
  }

  return { householdId: params.householdId, trialEndsAt: nextTrialEndsAt, status: nextStatus };
}

export async function setHouseholdTestFlagForAdmin(params: {
  adminUserId: string;
  householdId: string;
  isMarkedTest: boolean;
}): Promise<{ householdId: string; isMarkedTest: boolean }> {
  await assertFounderAdmin(params.adminUserId);
  const { data: roles, error: roleErr } = await supabaseAdmin
    .from("user_roles")
    .select("user_id,role")
    .eq("household_id", params.householdId);

  if (roleErr || !roles || roles.length === 0) {
    throw new Error("Could not find a parent user for this household.");
  }
  const targetRole =
    roles.find((r) => r.role === "primary_parent") ??
    roles.find((r) => r.role === "co_parent") ??
    roles[0]!;

  const user = await getVerifiedAuthUser(targetRole.user_id);
  if (!user) {
    throw new Error("Could not find auth account for this household.");
  }

  const existingMeta = asRecord(user.app_metadata);
  const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(targetRole.user_id, {
    app_metadata: {
      ...existingMeta,
      isTestAccount: params.isMarkedTest,
    },
  });

  if (updateErr) {
    throw new Error(`Could not update test account flag: ${updateErr.message}`);
  }

  return { householdId: params.householdId, isMarkedTest: params.isMarkedTest };
}

export async function setUserTestFlagForAdmin(params: {
  adminUserId: string;
  targetUserId: string;
  isMarkedTest: boolean;
}): Promise<{ userId: string; isMarkedTest: boolean }> {
  await assertFounderAdmin(params.adminUserId);
  const user = await getVerifiedAuthUser(params.targetUserId);
  if (!user) {
    throw new Error("Could not find user account.");
  }

  const existingMeta = asRecord(user.app_metadata);
  const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(params.targetUserId, {
    app_metadata: {
      ...existingMeta,
      isTestAccount: params.isMarkedTest,
    },
  });

  if (updateErr) {
    throw new Error(`Could not update test account flag: ${updateErr.message}`);
  }

  return { userId: params.targetUserId, isMarkedTest: params.isMarkedTest };
}

export async function recordSignupAttributionForUser(params: {
  userId: string;
  attribution: TrafficAttribution;
}): Promise<{ recorded: boolean; reason?: string }> {
  // Never record acquisition attribution on child accounts (strict family privacy)
  const { data: roleRow } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", params.userId)
    .maybeSingle();

  if (roleRow?.role === "child") {
    return { recorded: false, reason: "child_account" };
  }

  const user = await getVerifiedAuthUser(params.userId);
  if (!user) {
    return { recorded: false, reason: "user_not_found" };
  }

  const existingMeta = asRecord(user.app_metadata);
  const existingAttr = parseAttributionFromAppMetadata(existingMeta);

  const sanitized: TrafficAttribution = {
    channel: normalizeTrafficChannel(params.attribution.utmSource, params.attribution.referrerHost),
    utmSource: params.attribution.utmSource?.trim().slice(0, 120) || null,
    utmMedium: params.attribution.utmMedium?.trim().slice(0, 120) || null,
    utmCampaign: params.attribution.utmCampaign?.trim().slice(0, 120) || null,
    utmContent: params.attribution.utmContent?.trim().slice(0, 120) || null,
    utmTerm: params.attribution.utmTerm?.trim().slice(0, 120) || null,
    referrerHost: params.attribution.referrerHost?.trim().slice(0, 160) || null,
    landingPath: params.attribution.landingPath?.trim().slice(0, 160) || "/",
    device: params.attribution.device,
    capturedAt: asIsoOrNull(params.attribution.capturedAt) ?? new Date().toISOString(),
  };

  // First-touch preservation: only upgrade an existing "Direct" record if a tagged source arrives within 24h of signup
  if (existingAttr) {
    const createdMs = user.created_at ? Date.parse(user.created_at) : Number.NaN;
    const within24h = !Number.isNaN(createdMs) && Date.now() - createdMs < MS_PER_DAY;
    const canUpgradeDirect =
      existingAttr.channel === "Direct" && sanitized.channel !== "Direct" && within24h;
    if (!canUpgradeDirect) {
      return { recorded: false, reason: "already_recorded" };
    }
  }

  const { error } = await supabaseAdmin.auth.admin.updateUserById(params.userId, {
    app_metadata: {
      ...existingMeta,
      signupAttribution: sanitized as unknown as Json,
    },
  });

  if (error) {
    throw new Error(`Could not save attribution: ${error.message}`);
  }

  return { recorded: true };
}
