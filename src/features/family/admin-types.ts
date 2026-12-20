import type { SignupDevice, TrafficAttribution, TrafficChannel } from "./attribution";

export const DEFAULT_FOUNDER_ADMIN_EMAILS = [
  "officialkevinandrews@gmail.com",
  "careerdrivenkevin@gmail.com",
] as const;

export function parseAdminEmailAllowlist(extraEnvCsv?: string | null): Set<string> {
  const set = new Set<string>(DEFAULT_FOUNDER_ADMIN_EMAILS.map((e) => e.toLowerCase()));
  if (extraEnvCsv) {
    for (const part of extraEnvCsv.split(",")) {
      const clean = part.trim().toLowerCase();
      if (clean && clean.includes("@")) {
        set.add(clean);
      }
    }
  }
  return set;
}

export function isFounderAdminEmail(
  email: string | null | undefined,
  extraEnvCsv?: string | null,
): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  return parseAdminEmailAllowlist(extraEnvCsv).has(clean);
}

export type AdminTimeRange = "7d" | "30d" | "90d" | "all";

export type AdminHouseholdStatus =
  | "trialing"
  | "expiring_soon"
  | "active_paid"
  | "past_due"
  | "expired"
  | "founder_free";

export type AdminHouseholdRow = {
  householdId: string;
  householdName: string;
  familyCode: string;
  primaryParentId: string | null;
  primaryParentName: string;
  primaryEmail: string | null;
  memberEmails: string[];
  coParentCount: number;
  childrenCount: number;
  choresCount: number;
  completedChoresCount: number;
  approvedChoresCount: number;
  paidEntriesCount: number;
  goalsCount: number;
  buddyActiveCount: number;
  createdAt: string;
  lastActiveAt: string | null;
  status: AdminHouseholdStatus;
  rawSubStatus: string;
  provider: "trial" | "stripe" | "google_play" | "founder";
  billingPeriod: "monthly" | "yearly" | null;
  licensedChildren: number;
  monthlyEquivalentPence: number;
  annualizedPence: number;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  trialDaysLeft: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  isFounderFree: boolean;
  compedNote: string | null;
  isFounderOwned: boolean;
  isMarkedTest: boolean;
  attribution: TrafficAttribution | null;
};

export type AdminPendingUserRow = {
  userId: string;
  email: string | null;
  name: string;
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
  isFounderOwned: boolean;
  isMarkedTest: boolean;
  attribution: TrafficAttribution | null;
};

export type AdminDailyPoint = {
  date: string;
  label: string;
  trialsStarted: number;
  paidConversions: number;
  founderGranted: number;
  cumulativeFamilies: number;
};

export type AdminChannelLabel = TrafficChannel | "Untracked (Pre-Analytics)";

export type AdminChannelStat = {
  channel: AdminChannelLabel;
  signups: number;
  activeTrials: number;
  paid: number;
  founderFree: number;
  expired: number;
  conversionRatePct: number | null;
};

export type AdminCampaignStat = {
  campaign: string;
  source: string;
  medium: string;
  signups: number;
  paid: number;
};

export type AdminDeviceStat = {
  device: SignupDevice | "Untracked";
  signups: number;
  paid: number;
};

export type AdminFunnelStep = {
  id: string;
  label: string;
  description: string;
  count: number;
  pctOfSignups: number;
};

export type FounderAnalyticsSummary = {
  generatedAt: string;
  adminEmail: string;
  range: AdminTimeRange;
  excludeFounderOwned: boolean;
  excludedHouseholdCount: number;
  excludedPendingUserCount: number;
  kpis: {
    totalFamilies: number;
    familiesInRange: number;
    activeTrials: number;
    trialsStartedToday: number;
    trialsStarted7d: number;
    trialsStarted30d: number;
    expiringSoonTrials: number;
    expiredUnconvertedTrials: number;
    payingFamilies: number;
    pastDueFamilies: number;
    stripePayingFamilies: number;
    playPayingFamilies: number;
    monthlyPayingFamilies: number;
    yearlyPayingFamilies: number;
    founderFreeFamilies: number;
    trialToPaidRatePct: number | null;
    mrrPence: number;
    arrPence: number;
    totalChildren: number;
    totalChoresCreated: number;
    totalApprovedChores: number;
    totalPaydaysSettled: number;
    incompleteSignups: number;
  };
  dailySeries: AdminDailyPoint[];
  funnel: AdminFunnelStep[];
  channels: AdminChannelStat[];
  campaigns: AdminCampaignStat[];
  devices: AdminDeviceStat[];
  households: AdminHouseholdRow[];
  incompleteUsers: AdminPendingUserRow[];
};

export const PRESET_TRACKED_LINKS: Array<{
  id: string;
  label: string;
  placement: string;
  source: string;
  medium: string;
  campaign: string;
  content?: string;
  path?: string;
}> = [
  {
    id: "yt-bio",
    label: "YouTube Channel Bio & Links",
    placement: "YouTube @chorepotuk",
    source: "youtube",
    medium: "social",
    campaign: "channel_bio",
  },
  {
    id: "yt-walkthrough",
    label: "YouTube Walkthrough Description",
    placement: "Walkthrough Video (Yf5dWBGU-i0)",
    source: "youtube",
    medium: "video",
    campaign: "walkthrough_v5",
    content: "description_link",
  },
  {
    id: "yt-shorts",
    label: "YouTube Shorts Pinned Comment",
    placement: "Shorts (BQVxVzfSAus)",
    source: "youtube",
    medium: "shorts",
    campaign: "parent_reel_v4",
  },
  {
    id: "tt-bio",
    label: "TikTok Profile Bio",
    placement: "TikTok @chorepotuk",
    source: "tiktok",
    medium: "social",
    campaign: "profile_bio",
  },
  {
    id: "ig-bio",
    label: "Instagram Profile Bio",
    placement: "Instagram @chorepotuk",
    source: "instagram",
    medium: "social",
    campaign: "profile_bio",
  },
  {
    id: "fb-page",
    label: "Facebook Page Website / CTA",
    placement: "Facebook Chorepot UK",
    source: "facebook",
    medium: "social",
    campaign: "page_cta",
  },
  {
    id: "fb-beta",
    label: "Founding Families Beta Post",
    placement: "Facebook / Parenting Groups",
    source: "facebook",
    medium: "post",
    campaign: "founding_families_beta",
  },
  {
    id: "reddit-uk",
    label: "Reddit UK Parenting Post",
    placement: "r/UKParenting / r/CasualUK",
    source: "reddit",
    medium: "community",
    campaign: "uk_launch",
  },
  {
    id: "mumsnet",
    label: "Mumsnet / UK Forum Link",
    placement: "Mumsnet",
    source: "mumsnet",
    medium: "community",
    campaign: "uk_launch",
  },
  {
    id: "whatsapp-share",
    label: "WhatsApp Friends & Beta Testers",
    placement: "Direct WhatsApp Invite",
    source: "whatsapp",
    medium: "referral",
    campaign: "beta_testers",
  },
];
