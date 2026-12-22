import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  Check,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  FlaskConical,
  Gift,
  Globe,
  Link2,
  PoundSterling,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  AlertTriangle,
  CalendarPlus,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChorepotBrandMark } from "./brand-logo";
import { SITE_ORIGIN, money } from "./model";
import { buildTrackedUrl } from "./attribution";
import {
  PRESET_TRACKED_LINKS,
  type AdminHouseholdRow,
  type AdminHouseholdStatus,
  type AdminTimeRange,
  type FounderAnalyticsSummary,
} from "./admin-types";
import {
  extendHouseholdTrial,
  getFounderAnalytics,
  toggleHouseholdTestAccount,
  togglePendingUserTestAccount,
  updateHouseholdFounderFree,
} from "./admin.functions";

type AdminTab = "overview" | "traffic" | "families" | "links";
type FamilyStatusFilter =
  | "all"
  | "active_trials"
  | "expiring_soon"
  | "paid"
  | "founder_free"
  | "expired"
  | "past_due";

const COMPED_NOTE_PRESETS = [
  "Google Play Beta Tester",
  "Founding Family (Lifetime Free)",
  "UK Creator / Partner",
  "Friends & Family",
  "Founder Account",
];

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  return new Date(ms).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "No activity yet";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  const diffMin = Math.floor((Date.now() - ms) / 60_000);
  if (diffMin < 2) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return formatDateShort(iso);
}

function statusBadgeMeta(h: AdminHouseholdRow): { label: string; className: string } {
  switch (h.status) {
    case "founder_free":
      return {
        label: "Free Lifetime",
        className: "bg-amber-100 text-amber-900 border-amber-300",
      };
    case "active_paid": {
      const priceStr =
        h.billingPeriod === "yearly"
          ? `${money(h.annualizedPence)}/yr`
          : `${money(h.monthlyEquivalentPence)}/mo`;
      const prov = h.provider === "google_play" ? "Play" : "Stripe";
      return {
        label: `Paid · ${priceStr} (${prov})`,
        className: "bg-emerald-100 text-emerald-900 border-emerald-300",
      };
    }
    case "past_due":
      return {
        label: "Past Due",
        className: "bg-rose-100 text-rose-900 border-rose-300",
      };
    case "expiring_soon":
      return {
        label: `Trial · ${h.trialDaysLeft}d left`,
        className: "bg-orange-100 text-orange-900 border-orange-300",
      };
    case "trialing":
      return {
        label: `Trial · ${h.trialDaysLeft}d left`,
        className: "bg-sky-100 text-sky-900 border-sky-300",
      };
    case "expired":
      return {
        label: "Trial Expired",
        className: "bg-stone-200 text-stone-700 border-stone-300",
      };
  }
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function exportHouseholdsCsv(rows: AdminHouseholdRow[], range: AdminTimeRange): void {
  const headers = [
    "Household Name",
    "Family Code",
    "Primary Parent",
    "Primary Email",
    "Status",
    "Provider",
    "Billing Period",
    "Monthly Equivalent (£)",
    "Children",
    "Chores",
    "Completed Chores",
    "Approved Chores",
    "Paydays Paid",
    "Buddy Active Kids",
    "Traffic Channel",
    "UTM Source",
    "UTM Medium",
    "UTM Campaign",
    "Referrer",
    "Device",
    "Created At",
    "Trial Ends At",
    "Last Active At",
    "Free Lifetime",
    "Note",
  ];
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((h) =>
      [
        h.householdName,
        h.familyCode,
        h.primaryParentName,
        h.primaryEmail ?? "",
        h.status,
        h.provider,
        h.billingPeriod ?? "",
        (h.monthlyEquivalentPence / 100).toFixed(2),
        h.childrenCount,
        h.choresCount,
        h.completedChoresCount,
        h.approvedChoresCount,
        h.paidEntriesCount,
        h.buddyActiveCount,
        h.attribution?.channel ?? "Untracked",
        h.attribution?.utmSource ?? "",
        h.attribution?.utmMedium ?? "",
        h.attribution?.utmCampaign ?? "",
        h.attribution?.referrerHost ?? "",
        h.attribution?.device ?? "Untracked",
        h.createdAt,
        h.trialEndsAt ?? "",
        h.lastActiveAt ?? "",
        h.isFounderFree ? "Yes" : "No",
        h.compedNote ?? "",
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `chorepot-families-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function AdminDashboard() {
  const queryClient = useQueryClient();
  const [range, setRange] = useState<AdminTimeRange>("30d");
  const [excludeFounderOwned, setExcludeFounderOwned] = useState(true);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FamilyStatusFilter>("all");
  const [busyHouseholdId, setBusyHouseholdId] = useState<string | null>(null);

  // Free Lifetime Access modal state
  const [grantModalRow, setGrantModalRow] = useState<AdminHouseholdRow | null>(null);
  const [grantNote, setGrantNote] = useState("Google Play Beta Tester");
  const [revokeModalRow, setRevokeModalRow] = useState<AdminHouseholdRow | null>(null);

  // Custom UTM builder state
  const [utmSource, setUtmSource] = useState("youtube");
  const [utmMedium, setUtmMedium] = useState("social");
  const [utmCampaign, setUtmCampaign] = useState("uk_launch");
  const [utmContent, setUtmContent] = useState("");
  const [utmPath, setUtmPath] = useState<string>("/");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const analyticsQuery = useQuery<FounderAnalyticsSummary>({
    queryKey: ["founder-analytics", range, excludeFounderOwned],
    queryFn: () =>
      getFounderAnalytics({
        data: { range, excludeFounderOwned },
      }),
    staleTime: 30_000,
  });

  const data = analyticsQuery.data;

  const filteredHouseholds = useMemo(() => {
    const list = data?.households ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((h) => {
      if (statusFilter === "active_trials") {
        if (h.status !== "trialing" && h.status !== "expiring_soon") return false;
      } else if (statusFilter === "expiring_soon") {
        if (h.status !== "expiring_soon") return false;
      } else if (statusFilter === "paid") {
        if (h.status !== "active_paid" && h.status !== "past_due") return false;
      } else if (statusFilter !== "all") {
        if (h.status !== (statusFilter as AdminHouseholdStatus)) return false;
      }

      if (!q) return true;
      const haystack = [
        h.householdName,
        h.familyCode,
        h.primaryParentName,
        h.primaryEmail ?? "",
        ...h.memberEmails,
        h.compedNote ?? "",
        h.attribution?.channel ?? "",
        h.attribution?.utmSource ?? "",
        h.attribution?.utmCampaign ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data?.households, searchQuery, statusFilter]);

  const expiringWatchlist = useMemo(() => {
    return (data?.households ?? [])
      .filter((h) => h.status === "expiring_soon")
      .sort((a, b) => a.trialDaysLeft - b.trialDaysLeft);
  }, [data?.households]);

  const customTrackedUrl = useMemo(() => {
    return buildTrackedUrl({
      origin: SITE_ORIGIN,
      path: utmPath,
      source: utmSource || "direct",
      medium: utmMedium,
      campaign: utmCampaign,
      content: utmContent,
    });
  }, [utmSource, utmMedium, utmCampaign, utmContent, utmPath]);

  async function refreshAll() {
    await queryClient.invalidateQueries({ queryKey: ["founder-analytics"] });
  }

  async function copyText(key: string, text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`Copied ${label}`);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }

  function openGrantModal(row: AdminHouseholdRow) {
    setGrantModalRow(row);
    setGrantNote(row.compedNote || "Google Play Beta Tester");
  }

  async function handleConfirmGrantFree() {
    if (!grantModalRow) return;
    setBusyHouseholdId(grantModalRow.householdId);
    try {
      await updateHouseholdFounderFree({
        data: {
          householdId: grantModalRow.householdId,
          isFounderFree: true,
          compedNote: grantNote.trim() || "Founding Family (Lifetime Free)",
        },
      });
      toast.success(`Granted Free Lifetime Access to ${grantModalRow.householdName}`);
      setGrantModalRow(null);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update subscription");
    } finally {
      setBusyHouseholdId(null);
    }
  }

  async function handleConfirmRevokeFree() {
    if (!revokeModalRow) return;
    setBusyHouseholdId(revokeModalRow.householdId);
    try {
      await updateHouseholdFounderFree({
        data: {
          householdId: revokeModalRow.householdId,
          isFounderFree: false,
          compedNote: null,
        },
      });
      toast.success(`Revoked Free Lifetime Access for ${revokeModalRow.householdName}`);
      setRevokeModalRow(null);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not revoke access");
    } finally {
      setBusyHouseholdId(null);
    }
  }

  async function handleExtendTrial(row: AdminHouseholdRow, extraDays = 7) {
    setBusyHouseholdId(row.householdId);
    try {
      const res = await extendHouseholdTrial({
        data: { householdId: row.householdId, extraDays },
      });
      toast.success(
        `Extended ${row.householdName} trial by +${extraDays} days (ends ${formatDateShort(res.trialEndsAt)})`,
      );
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not extend trial");
    } finally {
      setBusyHouseholdId(null);
    }
  }

  async function handleToggleTest(row: AdminHouseholdRow) {
    setBusyHouseholdId(row.householdId);
    try {
      const next = !row.isMarkedTest;
      await toggleHouseholdTestAccount({
        data: { householdId: row.householdId, isMarkedTest: next },
      });
      toast.success(
        next
          ? `Marked ${row.householdName} as a test account`
          : `Restored ${row.householdName} to live analytics`,
      );
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update test flag");
    } finally {
      setBusyHouseholdId(null);
    }
  }

  async function handleTogglePendingUserTest(
    userId: string,
    name: string,
    currentlyMarked: boolean,
  ) {
    setBusyHouseholdId(userId);
    try {
      const next = !currentlyMarked;
      await togglePendingUserTestAccount({
        data: { userId, isMarkedTest: next },
      });
      toast.success(
        next ? `Marked ${name} as a test signup` : `Restored ${name} to live analytics`,
      );
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update test flag");
    } finally {
      setBusyHouseholdId(null);
    }
  }

  const kpis = data?.kpis;
  const totalHiddenCount = (data?.excludedHouseholdCount ?? 0) + (data?.excludedPendingUserCount ?? 0);

  return (
    <div className="min-h-screen bg-[#FAF6F1] text-stone-900">
      {/* Top sticky header */}
      <header className="sticky top-0 z-30 border-b border-orange-200/70 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl px-2 py-1 text-sm font-semibold text-stone-600 transition hover:bg-orange-50 hover:text-stone-900"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Back to App</span>
            </Link>
            <div className="h-5 w-px bg-stone-200" />
            <div className="flex items-center gap-2.5">
              <ChorepotBrandMark size="sm" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-heading text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
                    Founder Analytics
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-800">
                    <ShieldCheck size={12} /> Private
                  </span>
                </div>
                {data?.adminEmail && (
                  <p className="hidden text-xs text-stone-500 sm:block">
                    Signed in as {data.adminEmail} · Live Supabase data
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Time range selector */}
            <div
              className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-0.5"
              role="group"
              aria-label="Date range"
            >
              {(["7d", "30d", "90d", "all"] as AdminTimeRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    range === r
                      ? "bg-orange-500 text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {r === "all" ? "All time" : r.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Founder/test exclusion toggle */}
            <button
              type="button"
              onClick={() => setExcludeFounderOwned((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                excludeFounderOwned
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              }`}
              title="Toggle hiding your own founder and marked test households from metrics"
            >
              {excludeFounderOwned ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>
                {excludeFounderOwned ? "Hiding test accounts" : "Showing test accounts"}
                {excludeFounderOwned && totalHiddenCount > 0 ? ` (${totalHiddenCount})` : ""}
              </span>
            </button>

            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-stone-200 bg-white text-xs font-semibold"
              onClick={() => void refreshAll()}
              disabled={analyticsQuery.isFetching}
            >
              <RefreshCw size={14} className={analyticsQuery.isFetching ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-stone-200 bg-white text-xs font-semibold"
              disabled={!data || data.households.length === 0}
              onClick={() => data && exportHouseholdsCsv(data.households, range)}
            >
              <Download size={14} />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Error state */}
        {analyticsQuery.isError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
              <div className="space-y-2">
                <p className="font-bold">Could not load founder analytics</p>
                <p className="text-rose-800">
                  {analyticsQuery.error instanceof Error
                    ? analyticsQuery.error.message
                    : "Please refresh and try again."}
                </p>
                <Button size="sm" variant="outline" onClick={() => void refreshAll()}>
                  Try again
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Loading skeleton */}
        {analyticsQuery.isPending && !data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-2xl border border-orange-100 bg-white p-4"
              />
            ))}
          </div>
        )}

        {data && kpis && (
          <>
            {/* Headline KPI grid */}
            <section
              aria-label="Key metrics"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              {/* Active Free Trials */}
              <div className="rounded-2xl border border-sky-200/80 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                  <span>Active Free Trials</span>
                  <Clock size={15} className="text-sky-600" />
                </div>
                <div className="mt-2 font-heading text-3xl font-black text-stone-900">
                  {kpis.activeTrials}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-stone-600">
                  <span>+{kpis.trialsStartedToday} today</span>
                  <span>·</span>
                  <span>+{kpis.trialsStarted7d} (7d)</span>
                </div>
                {kpis.expiringSoonTrials > 0 && (
                  <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-800">
                    <AlertTriangle size={11} /> {kpis.expiringSoonTrials} expiring ≤3d
                  </div>
                )}
              </div>

              {/* Paying Families */}
              <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                  <span>Paying Families</span>
                  <UserCheck size={15} className="text-emerald-600" />
                </div>
                <div className="mt-2 font-heading text-3xl font-black text-emerald-700">
                  {kpis.payingFamilies}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-stone-600">
                  Stripe: <strong>{kpis.stripePayingFamilies}</strong> · Play:{" "}
                  <strong>{kpis.playPayingFamilies}</strong>
                </div>
                <div className="mt-0.5 text-[11px] text-stone-500">
                  {kpis.monthlyPayingFamilies} monthly · {kpis.yearlyPayingFamilies} yearly
                </div>
              </div>

              {/* Est. MRR */}
              <div className="rounded-2xl border border-orange-200/80 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                  <span>Est. MRR</span>
                  <PoundSterling size={15} className="text-orange-600" />
                </div>
                <div className="mt-2 font-heading text-3xl font-black text-stone-900">
                  {money(kpis.mrrPence)}
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-orange-700">
                  ARR {money(kpis.arrPence)}/yr
                </div>
                {kpis.pastDueFamilies > 0 && (
                  <div className="mt-1 text-[11px] font-bold text-rose-700">
                    {kpis.pastDueFamilies} past due
                  </div>
                )}
              </div>

              {/* Trial -> Paid Conversion */}
              <div className="rounded-2xl border border-violet-200/80 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                  <span>Trial → Paid</span>
                  <TrendingUp size={15} className="text-violet-600" />
                </div>
                <div className="mt-2 font-heading text-3xl font-black text-stone-900">
                  {kpis.trialToPaidRatePct !== null ? `${kpis.trialToPaidRatePct}%` : "—"}
                </div>
                <div className="mt-1.5 text-[11px] text-stone-600">
                  {kpis.payingFamilies} paid / {kpis.payingFamilies + kpis.expiredUnconvertedTrials}{" "}
                  finished trials
                </div>
                <div className="mt-0.5 text-[11px] text-stone-500">
                  {kpis.expiredUnconvertedTrials} expired unconverted
                </div>
              </div>

              {/* Free Lifetime */}
              <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                  <span>Free Lifetime</span>
                  <Crown size={15} className="text-amber-600" />
                </div>
                <div className="mt-2 font-heading text-3xl font-black text-amber-700">
                  {kpis.founderFreeFamilies}
                </div>
                <div className="mt-1.5 text-[11px] text-stone-600">
                  Beta testers & gifted families
                </div>
              </div>

              {/* Total Families & Usage */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                  <span>Total Families</span>
                  <Users size={15} className="text-stone-600" />
                </div>
                <div className="mt-2 font-heading text-3xl font-black text-stone-900">
                  {kpis.totalFamilies}
                </div>
                <div className="mt-1.5 text-[11px] text-stone-600">
                  {kpis.totalChildren} {kpis.totalChildren === 1 ? "kid" : "kids"} ·{" "}
                  {kpis.totalApprovedChores} chores approved
                </div>
                {kpis.incompleteSignups > 0 && (
                  <div className="mt-0.5 text-[11px] font-medium text-amber-700">
                    +{kpis.incompleteSignups} awaiting setup
                  </div>
                )}
              </div>
            </section>

            {/* Workspace tabs */}
            <nav
              aria-label="Admin sections"
              className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-3"
            >
              {(
                [
                  { id: "overview", label: "Overview & Funnel", icon: BarChart3 },
                  { id: "traffic", label: "Traffic Sources", icon: Globe },
                  {
                    id: "families",
                    label: `Families & Free Access (${data.households.length})`,
                    icon: Gift,
                  },
                  { id: "links", label: "Tracked Links (UTM)", icon: Link2 },
                ] as Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }>
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                      active
                        ? "bg-stone-900 text-white shadow-xs"
                        : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50 hover:text-stone-900"
                    }`}
                  >
                    <Icon size={16} />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* ============================================================
                TAB 1: OVERVIEW & FUNNEL
               ============================================================ */}
            {tab === "overview" && (
              <div className="space-y-6">
                {/* Expiring soon watchlist */}
                {expiringWatchlist.length > 0 && (
                  <div className="rounded-2xl border border-orange-300 bg-orange-50/80 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={18} className="text-orange-600" />
                        <h2 className="font-heading text-base font-extrabold text-orange-950">
                          Trials Expiring Within 3 Days ({expiringWatchlist.length})
                        </h2>
                      </div>
                      <span className="text-xs font-medium text-orange-800">
                        Great moment to extend or thank beta testers
                      </span>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {expiringWatchlist.map((h) => (
                        <div
                          key={h.householdId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-orange-200 bg-white p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-stone-900">
                              {h.householdName}
                            </p>
                            <p className="truncate text-xs text-stone-500">
                              {h.primaryEmail ?? h.primaryParentName} ·{" "}
                              <strong className="text-orange-700">{h.trialDaysLeft}d left</strong>
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 rounded-lg px-2 text-xs"
                              disabled={busyHouseholdId === h.householdId}
                              onClick={() => void handleExtendTrial(h, 7)}
                            >
                              +7d
                            </Button>
                            <Button
                              size="sm"
                              className="h-7 rounded-lg bg-amber-500 px-2 text-xs text-white hover:bg-amber-600"
                              disabled={busyHouseholdId === h.householdId}
                              onClick={() => openGrantModal(h)}
                            >
                              Free
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                  {/* Daily signups & cumulative growth chart */}
                  <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs lg:col-span-2">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-heading text-base font-extrabold text-stone-900">
                          Daily Trials Started & Growth
                        </h2>
                        <p className="text-xs text-stone-500">
                          New family signups per day ({kpis.familiesInRange} in selected window) +
                          cumulative total
                        </p>
                      </div>
                      <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">
                        Updated {formatRelativeTime(data.generatedAt)}
                      </span>
                    </div>

                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart
                          data={data.dailySeries}
                          margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: "#78716c" }}
                            interval="preserveStartEnd"
                            minTickGap={22}
                          />
                          <YAxis
                            yAxisId="left"
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: "#78716c" }}
                          />
                          <YAxis
                            yAxisId="right"
                            orientation="right"
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: "#78716c" }}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: "12px",
                              border: "1px solid #fed7aa",
                              backgroundColor: "#ffffff",
                              fontSize: "12px",
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                          <Bar
                            yAxisId="left"
                            dataKey="trialsStarted"
                            name="Trials Started"
                            fill="#f97316"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={28}
                          />
                          <Bar
                            yAxisId="left"
                            dataKey="paidConversions"
                            name="Paid"
                            fill="#10b981"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={28}
                          />
                          <Line
                            yAxisId="right"
                            type="monotone"
                            dataKey="cumulativeFamilies"
                            name="Total Families"
                            stroke="#1c1917"
                            strokeWidth={2}
                            dot={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Quick Snapshot card */}
                  <div className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-stone-900">
                        Family Activity Pulse
                      </h2>
                      <p className="text-xs text-stone-500">
                        Real engagement across all {kpis.totalFamilies} tracked{" "}
                        {kpis.totalFamilies === 1 ? "family" : "families"}
                      </p>

                      <dl className="mt-4 space-y-3 text-sm">
                        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5">
                          <dt className="text-stone-600">Trials started (30d)</dt>
                          <dd className="font-extrabold text-stone-900">{kpis.trialsStarted30d}</dd>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5">
                          <dt className="text-stone-600">Children added</dt>
                          <dd className="font-extrabold text-stone-900">{kpis.totalChildren}</dd>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5">
                          <dt className="text-stone-600">Chores created</dt>
                          <dd className="font-extrabold text-stone-900">
                            {kpis.totalChoresCreated}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5">
                          <dt className="text-stone-600">Chores approved</dt>
                          <dd className="font-extrabold text-emerald-700">
                            {kpis.totalApprovedChores}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5">
                          <dt className="text-stone-600">Paydays settled</dt>
                          <dd className="font-extrabold text-orange-700">
                            {kpis.totalPaydaysSettled}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {excludeFounderOwned && totalHiddenCount > 0 && (
                      <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                        Clean metrics: {totalHiddenCount} founder/test{" "}
                        {totalHiddenCount === 1 ? "record is" : "records are"} currently hidden.
                        Click <strong>Hiding test accounts</strong> above anytime to inspect them.
                      </p>
                    )}
                  </div>
                </div>

                {/* Activation Funnel */}
                <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-stone-900">
                        Family Activation Funnel
                      </h2>
                      <p className="text-xs text-stone-500">
                        How families signed up in the{" "}
                        {range === "all" ? "all-time" : `last ${range}`} cohort progress from trial
                        signup to real usage and paid subscription
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-stone-600">
                      Cohort size: {kpis.familiesInRange}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {data.funnel.map((step, index) => (
                      <div key={step.id} className="space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 text-[11px] font-extrabold text-orange-800">
                              {index + 1}
                            </span>
                            <span className="font-bold text-stone-900">{step.label}</span>
                            <span className="hidden text-xs text-stone-500 sm:inline">
                              — {step.description}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-xs">
                            <strong className="text-stone-900">{step.count}</strong>
                            <span className="w-12 text-right font-semibold text-stone-500">
                              {step.pctOfSignups}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-500"
                            style={{ width: `${Math.max(step.count > 0 ? 3 : 0, step.pctOfSignups)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* ============================================================
                TAB 2: TRAFFIC SOURCES & ATTRIBUTION
               ============================================================ */}
            {tab === "traffic" && (
              <div className="space-y-6">
                <div className="grid gap-6 lg:grid-cols-3">
                  {/* Channel Bar Chart */}
                  <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs lg:col-span-2">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-heading text-base font-extrabold text-stone-900">
                          Where Your Families Come From
                        </h2>
                        <p className="text-xs text-stone-500">
                          First-party signup attribution by channel (
                          {range === "all" ? "all time" : `last ${range}`})
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl text-xs"
                        onClick={() => setTab("links")}
                      >
                        <Link2 size={13} /> Get Tracked Social Links
                      </Button>
                    </div>

                    {data.channels.length === 0 ? (
                      <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/70 p-6 text-center">
                        <Globe size={28} className="text-stone-400" />
                        <p className="mt-2 text-sm font-bold text-stone-700">
                          No family signups in this date window yet
                        </p>
                        <p className="mt-1 max-w-md text-xs text-stone-500">
                          Share your tracked YouTube, TikTok, Instagram, or Facebook links from the{" "}
                          <strong>Tracked Links (UTM)</strong> tab and signups will appear here
                          automatically.
                        </p>
                      </div>
                    ) : (
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={data.channels}
                            layout="vertical"
                            margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e7e5e4"
                              horizontal={false}
                            />
                            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                            <YAxis
                              type="category"
                              dataKey="channel"
                              width={140}
                              tick={{ fontSize: 12, fill: "#44403c" }}
                            />
                            <Tooltip
                              contentStyle={{
                                borderRadius: "12px",
                                border: "1px solid #fed7aa",
                                fontSize: "12px",
                              }}
                            />
                            <Bar
                              dataKey="signups"
                              name="Signups"
                              fill="#f97316"
                              radius={[0, 6, 6, 0]}
                              maxBarSize={24}
                            />
                            <Bar
                              dataKey="paid"
                              name="Paid"
                              fill="#10b981"
                              radius={[0, 6, 6, 0]}
                              maxBarSize={24}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  {/* Device breakdown */}
                  <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
                    <div className="mb-4 flex items-center gap-2">
                      <Smartphone size={16} className="text-orange-600" />
                      <div>
                        <h2 className="font-heading text-base font-extrabold text-stone-900">
                          Signup Devices
                        </h2>
                        <p className="text-xs text-stone-500">Android App vs Web</p>
                      </div>
                    </div>

                    {data.devices.length === 0 ? (
                      <p className="text-xs text-stone-500">No signups recorded in this window.</p>
                    ) : (
                      <div className="space-y-3">
                        {data.devices.map((d) => {
                          const share =
                            kpis.familiesInRange > 0
                              ? Math.round((d.signups / kpis.familiesInRange) * 100)
                              : 0;
                          return (
                            <div key={d.device} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span className="text-stone-800">{d.device}</span>
                                <span className="text-stone-600">
                                  {d.signups} ({share}%) · {d.paid} paid
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                                <div
                                  className="h-full rounded-full bg-sky-500"
                                  style={{ width: `${Math.max(4, share)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="mt-5 rounded-xl bg-stone-50 p-3 text-[11px] leading-relaxed text-stone-600">
                      <strong className="text-stone-800">Privacy-first tracking:</strong> Captures
                      parent landing source (UTM parameters &amp; referrer) strictly on public pages
                      — zero tracking cookies, zero ad pixels, and never runs inside Kid Mode.
                    </div>
                  </div>
                </div>

                {/* Channel Breakdown Table */}
                <section className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs">
                  <div className="border-b border-stone-100 px-5 py-4">
                    <h2 className="font-heading text-base font-extrabold text-stone-900">
                      Channel Performance Breakdown
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-stone-50 text-xs font-bold uppercase tracking-wider text-stone-500">
                        <tr>
                          <th className="px-5 py-3">Channel</th>
                          <th className="px-4 py-3 text-right">Signups</th>
                          <th className="px-4 py-3 text-right">Active Trials</th>
                          <th className="px-4 py-3 text-right">Paid</th>
                          <th className="px-4 py-3 text-right">Free Lifetime</th>
                          <th className="px-4 py-3 text-right">Expired</th>
                          <th className="px-5 py-3 text-right">Trial → Paid</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {data.channels.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-5 py-8 text-center text-xs text-stone-500">
                              No channel data in this period yet.
                            </td>
                          </tr>
                        ) : (
                          data.channels.map((ch) => (
                            <tr key={ch.channel} className="hover:bg-orange-50/40">
                              <td className="px-5 py-3 font-bold text-stone-900">{ch.channel}</td>
                              <td className="px-4 py-3 text-right font-semibold">{ch.signups}</td>
                              <td className="px-4 py-3 text-right text-sky-700">
                                {ch.activeTrials}
                              </td>
                              <td className="px-4 py-3 text-right font-bold text-emerald-700">
                                {ch.paid}
                              </td>
                              <td className="px-4 py-3 text-right text-amber-700">
                                {ch.founderFree}
                              </td>
                              <td className="px-4 py-3 text-right text-stone-500">{ch.expired}</td>
                              <td className="px-5 py-3 text-right font-mono text-xs font-bold">
                                {ch.conversionRatePct !== null ? `${ch.conversionRatePct}%` : "—"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Campaign Breakdown */}
                <section className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs">
                  <div className="border-b border-stone-100 px-5 py-4">
                    <h2 className="font-heading text-base font-extrabold text-stone-900">
                      Tracked Campaigns
                    </h2>
                    <p className="text-xs text-stone-500">
                      Exact videos, bios, and posts driving signups (via UTM campaign tags)
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-stone-50 text-xs font-bold uppercase tracking-wider text-stone-500">
                        <tr>
                          <th className="px-5 py-3">Campaign</th>
                          <th className="px-4 py-3">Source</th>
                          <th className="px-4 py-3">Medium</th>
                          <th className="px-4 py-3 text-right">Signups</th>
                          <th className="px-5 py-3 text-right">Paid</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {data.campaigns.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-8 text-center text-xs text-stone-500">
                              No UTM-tagged signups yet — copy links from the{" "}
                              <strong>Tracked Links (UTM)</strong> tab to start attributing every
                              video and social post!
                            </td>
                          </tr>
                        ) : (
                          data.campaigns.map((c) => (
                            <tr
                              key={`${c.source}-${c.medium}-${c.campaign}`}
                              className="hover:bg-orange-50/40"
                            >
                              <td className="px-5 py-3 font-mono text-xs font-bold text-stone-900">
                                {c.campaign}
                              </td>
                              <td className="px-4 py-3 text-stone-700">{c.source}</td>
                              <td className="px-4 py-3 text-stone-500">{c.medium}</td>
                              <td className="px-4 py-3 text-right font-semibold">{c.signups}</td>
                              <td className="px-5 py-3 text-right font-bold text-emerald-700">
                                {c.paid}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* ============================================================
                TAB 3: FAMILIES & FREE LIFETIME ACCESS MANAGER
               ============================================================ */}
            {tab === "families" && (
              <div className="space-y-5">
                {/* Search + Status Filter Chips */}
                <div className="flex flex-col gap-3 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 sm:max-w-md">
                    <Search
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400"
                    />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search family, email, code, source, or note..."
                      className="rounded-xl border-stone-200 pl-9 text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Filter size={14} className="mr-1 text-stone-400" />
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "active_trials", label: "Active Trials" },
                        { id: "expiring_soon", label: "Expiring ≤3d" },
                        { id: "paid", label: "Paid" },
                        { id: "founder_free", label: "Free Lifetime" },
                        { id: "expired", label: "Expired" },
                      ] as Array<{ id: FamilyStatusFilter; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStatusFilter(f.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                          statusFilter === f.id
                            ? "bg-orange-500 text-white"
                            : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Families list (responsive cards on mobile, full table on lg+) */}
                {filteredHouseholds.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
                    <Users size={28} className="mx-auto text-stone-400" />
                    <p className="mt-2 text-sm font-bold text-stone-800">
                      No matching families found
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {excludeFounderOwned && totalHiddenCount > 0
                        ? `Your own ${totalHiddenCount} founder/test account(s) are currently hidden. Toggle "Hiding test accounts" at the top to view them.`
                        : "Try clearing your search or status filter."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredHouseholds.map((h) => {
                      const badge = statusBadgeMeta(h);
                      const isBusy = busyHouseholdId === h.householdId;
                      return (
                        <div
                          key={h.householdId}
                          className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs transition hover:border-orange-200"
                        >
                          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                            {/* Identity & Status */}
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-heading text-base font-extrabold text-stone-900">
                                  {h.householdName}
                                </h3>
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                                {h.familyCode && (
                                  <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-stone-600">
                                    {h.familyCode}
                                  </span>
                                )}
                                {(h.isFounderOwned || h.isMarkedTest) && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-bold text-purple-800">
                                    <FlaskConical size={11} />
                                    {h.isFounderOwned ? "Founder Account" : "Test Account"}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                                <span>
                                  <strong>{h.primaryParentName}</strong>
                                  {h.primaryEmail ? ` (${h.primaryEmail})` : ""}
                                </span>
                                {h.coParentCount > 0 && (
                                  <span>+{h.coParentCount} co-parent</span>
                                )}
                                <span>Joined {formatDateShort(h.createdAt)}</span>
                                <span>Active {formatRelativeTime(h.lastActiveAt)}</span>
                              </div>

                              {h.compedNote && (
                                <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
                                  <Crown size={12} className="text-amber-600" />
                                  Note: {h.compedNote}
                                </div>
                              )}

                              {/* Usage + Attribution pills */}
                              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] font-semibold">
                                <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-stone-700">
                                  {h.childrenCount} {h.childrenCount === 1 ? "child" : "children"}
                                </span>
                                <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-stone-700">
                                  {h.choresCount} chores · {h.approvedChoresCount} approved
                                </span>
                                <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-stone-700">
                                  {h.paidEntriesCount} paydays
                                </span>
                                {h.buddyActiveCount > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-pink-50 px-2 py-0.5 text-pink-800">
                                    <Sparkles size={11} /> {h.buddyActiveCount} Buddy active
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2 py-0.5 text-orange-900">
                                  <Globe size={11} />
                                  {h.attribution?.channel ?? "Untracked"}
                                  {h.attribution?.utmCampaign
                                    ? ` · ${h.attribution.utmCampaign}`
                                    : ""}
                                </span>
                                {h.attribution?.device && (
                                  <span className="rounded-lg bg-sky-50 px-2 py-0.5 text-sky-800">
                                    {h.attribution.device}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* 1-Click Founder Actions */}
                            <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                              {h.isFounderFree ? (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="rounded-xl text-xs font-semibold"
                                    disabled={isBusy}
                                    onClick={() => openGrantModal(h)}
                                  >
                                    Edit Note
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="rounded-xl border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                    disabled={isBusy}
                                    onClick={() => setRevokeModalRow(h)}
                                  >
                                    Revoke Free
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    className="rounded-xl bg-amber-500 text-xs font-bold text-white hover:bg-amber-600"
                                    disabled={isBusy}
                                    onClick={() => openGrantModal(h)}
                                  >
                                    <Crown size={14} /> Grant Free Lifetime
                                  </Button>
                                  {h.status !== "active_paid" && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="rounded-xl text-xs font-semibold"
                                      disabled={isBusy}
                                      onClick={() => void handleExtendTrial(h, 7)}
                                    >
                                      <CalendarPlus size={14} /> +7d Trial
                                    </Button>
                                  )}
                                </>
                              )}

                              {!h.isFounderOwned && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="rounded-xl text-xs text-stone-500 hover:text-stone-900"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleTest(h)}
                                  title="Mark or unmark as a test account for analytics filtering"
                                >
                                  <FlaskConical size={13} />
                                  {h.isMarkedTest ? "Unmark Test" : "Mark Test"}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Incomplete signups (created Auth account, not yet completed family setup) */}
                {data.incompleteUsers.length > 0 && (
                  <section className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-xs">
                    <div className="border-b border-amber-100 bg-amber-50/60 px-5 py-3.5">
                      <h2 className="font-heading text-sm font-extrabold text-amber-950">
                        Signed Up, Not Yet Completed Family Setup ({data.incompleteUsers.length})
                      </h2>
                      <p className="text-xs text-amber-800">
                        Users who registered an account on /auth but have not yet created or joined
                        a household
                      </p>
                    </div>
                    <div className="divide-y divide-stone-100">
                      {data.incompleteUsers.map((u) => (
                        <div
                          key={u.userId}
                          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                        >
                          <div>
                            <strong className="text-stone-900">{u.name}</strong>{" "}
                            <span className="text-stone-500">({u.email ?? "no email"})</span>
                            <span
                              className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                u.emailConfirmed
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-stone-100 text-stone-600"
                              }`}
                            >
                              {u.emailConfirmed ? "Email verified" : "Awaiting verification"}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-stone-500">
                            <span>{u.attribution?.channel ?? "Untracked"}</span>
                            <span>Signed up {formatDateShort(u.createdAt)}</span>
                            {!u.isFounderOwned && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 rounded-lg px-2 text-xs text-stone-500 hover:text-stone-900"
                                disabled={busyHouseholdId === u.userId}
                                onClick={() =>
                                  void handleTogglePendingUserTest(
                                    u.userId,
                                    u.name,
                                    u.isMarkedTest,
                                  )
                                }
                              >
                                <FlaskConical size={12} />
                                {u.isMarkedTest ? "Unmark Test" : "Mark Test"}
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* ============================================================
                TAB 4: TRACKED SOCIAL LINKS (UTM BUILDER)
               ============================================================ */}
            {tab === "links" && (
              <div className="space-y-6">
                {/* Custom UTM Link Builder */}
                <section className="rounded-2xl border border-orange-200/80 bg-white p-5 shadow-xs">
                  <div className="mb-4">
                    <h2 className="font-heading text-base font-extrabold text-stone-900">
                      Custom Tracked Link Builder
                    </h2>
                    <p className="text-xs text-stone-500">
                      Generate a tagged <strong>chorepot.co.uk</strong> link for any video, post,
                      reel, or creator — every signup from that link automatically shows up in
                      Traffic Sources.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Platform / Source</label>
                      <select
                        value={utmSource}
                        onChange={(e) => setUtmSource(e.target.value)}
                        className="h-9 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm"
                      >
                        <option value="youtube">youtube</option>
                        <option value="tiktok">tiktok</option>
                        <option value="instagram">instagram</option>
                        <option value="facebook">facebook</option>
                        <option value="reddit">reddit</option>
                        <option value="mumsnet">mumsnet</option>
                        <option value="whatsapp">whatsapp</option>
                        <option value="google">google</option>
                        <option value="newsletter">newsletter</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Medium</label>
                      <Input
                        value={utmMedium}
                        onChange={(e) => setUtmMedium(e.target.value)}
                        placeholder="social, video, reel, post"
                        className="h-9 rounded-xl text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Campaign Name</label>
                      <Input
                        value={utmCampaign}
                        onChange={(e) => setUtmCampaign(e.target.value)}
                        placeholder="e.g. uk_launch, beta_testers"
                        className="h-9 rounded-xl text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">
                        Content Tag (optional)
                      </label>
                      <Input
                        value={utmContent}
                        onChange={(e) => setUtmContent(e.target.value)}
                        placeholder="e.g. pinned_comment"
                        className="h-9 rounded-xl text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Landing Page</label>
                      <select
                        value={utmPath}
                        onChange={(e) => setUtmPath(e.target.value)}
                        className="h-9 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm"
                      >
                        <option value="/">Home Page (/)</option>
                        <option value="/auth">Direct Sign-Up (/auth)</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-2 rounded-xl border border-orange-200 bg-orange-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <code className="break-all text-xs font-semibold text-orange-950">
                      {customTrackedUrl}
                    </code>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        className="rounded-xl bg-orange-500 text-xs font-bold text-white hover:bg-orange-600"
                        onClick={() => void copyText("custom-utm", customTrackedUrl, "tracked URL")}
                      >
                        {copiedKey === "custom-utm" ? <Check size={14} /> : <Copy size={14} />}
                        {copiedKey === "custom-utm" ? "Copied!" : "Copy Link"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        asChild
                        className="rounded-xl bg-white text-xs"
                      >
                        <a href={customTrackedUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink size={13} /> Test
                        </a>
                      </Button>
                    </div>
                  </div>
                </section>

                {/* Ready-to-copy presets for every Chorepot UK social channel */}
                <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
                  <div className="mb-4">
                    <h2 className="font-heading text-base font-extrabold text-stone-900">
                      Ready-to-Use Chorepot UK Social Links
                    </h2>
                    <p className="text-xs text-stone-500">
                      Paste these directly into your YouTube, TikTok, Instagram, Facebook, and
                      parenting-group posts so every click is attributed cleanly
                    </p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {PRESET_TRACKED_LINKS.map((preset) => {
                      const url = buildTrackedUrl({
                        origin: SITE_ORIGIN,
                        ...(preset.path ? { path: preset.path } : {}),
                        source: preset.source,
                        medium: preset.medium,
                        campaign: preset.campaign,
                        ...(preset.content ? { content: preset.content } : {}),
                      });
                      const isCopied = copiedKey === preset.id;
                      return (
                        <div
                          key={preset.id}
                          className="flex flex-col justify-between gap-2.5 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-bold text-stone-900">{preset.label}</p>
                              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-800">
                                {preset.source}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500">{preset.placement}</p>
                            <code className="mt-2 block break-all rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-stone-700 ring-1 ring-stone-200">
                              {url}
                            </code>
                          </div>
                          <div className="flex justify-end">
                            <Button
                              size="sm"
                              variant={isCopied ? "default" : "outline"}
                              className="rounded-lg text-xs font-semibold"
                              onClick={() => void copyText(preset.id, url, preset.label)}
                            >
                              {isCopied ? <Check size={13} /> : <Copy size={13} />}
                              {isCopied ? "Copied!" : "Copy Link"}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {/* Grant / Edit Free Lifetime Access Modal */}
      <Dialog open={Boolean(grantModalRow)} onOpenChange={(o) => !o && setGrantModalRow(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-extrabold">
              <Crown size={18} className="text-amber-500" />
              {grantModalRow?.isFounderFree
                ? "Edit Free Lifetime Note"
                : "Grant Free Lifetime Access"}
            </DialogTitle>
            <DialogDescription>
              <strong>{grantModalRow?.householdName}</strong> (
              {grantModalRow?.primaryEmail ?? grantModalRow?.primaryParentName}) will have full
              unlimited access for 5+ children with zero billing.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700">Reason / Internal Note</label>
              <Input
                value={grantNote}
                onChange={(e) => setGrantNote(e.target.value)}
                placeholder="e.g. Google Play Beta Tester"
                maxLength={160}
                className="rounded-xl"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COMPED_NOTE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGrantNote(preset)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    grantNote === preset
                      ? "bg-amber-500 text-white"
                      : "bg-stone-100 text-stone-700 hover:bg-amber-100"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setGrantModalRow(null)}>
              Cancel
            </Button>
            <Button
              className="bg-amber-500 font-bold text-white hover:bg-amber-600"
              disabled={busyHouseholdId === grantModalRow?.householdId}
              onClick={() => void handleConfirmGrantFree()}
            >
              <Crown size={14} />
              {grantModalRow?.isFounderFree ? "Save Note" : "Grant Lifetime Access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Free Lifetime Access Confirmation Modal */}
      <Dialog open={Boolean(revokeModalRow)} onOpenChange={(o) => !o && setRevokeModalRow(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-extrabold text-rose-900">
              Revoke Free Lifetime Access?
            </DialogTitle>
            <DialogDescription>
              <strong>{revokeModalRow?.householdName}</strong> will return to their underlying
              trial or paid subscription status. You can grant it again anytime.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRevokeModalRow(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busyHouseholdId === revokeModalRow?.householdId}
              onClick={() => void handleConfirmRevokeFree()}
            >
              Revoke Free Access
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
