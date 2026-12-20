import { useState, useEffect, useMemo, useRef, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  Wallet,
  Users,
  Settings,
  Bell,
  ChevronRight,
  Plus,
  ArrowUpRight,
  Check,
  Clock,
  Camera,
  X,
  LogOut,
  Copy,
  Sprout,
  Heart,
  Target,
  CheckCheck,
  Menu,
  Pencil,
  Trash2,
  RotateCcw,
  Share2,
  MessageCircle,
  Mail,
  Trophy,
  Minus,
  Lock,
  Unlock,
  Gift,
  AlertTriangle,
  Tablet,
  Smartphone,
  Sparkles,
  Search,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { executeFamilyAction, resolveProofUrl, uploadOrEncodePhotoProof } from "./family-client";
import {
  ParentAccountDeletionSection,
  ParentBillingPanel,
  SubscriptionStatusBanner,
} from "./billing-panel";
import { enablePush, isWebPushConfigured } from "./push";
import {
  CHILD_THEMES,
  CHORE_CATEGORIES,
  CHORE_PRIORITIES,
  STARTER_CHORES,
  calculateChildBudgetSplit,
  getChoreCategoryInfo,
  getChorePriorityInfo,
  resolveChoreCategory,
  resolveChoreIconKey,
  resolveChorePriority,
  choreEmojiValueForKey,
  isRunningInApk,
  resolveSubscriptionEntitlement,
  SUPPORT_EMAIL,
  tryNativeAndroidShare,
  money,
  activeChores,
  balance,
  clearChoreList,
  days,
  fullDays,
  today,
  defaultHouseholdConfig,
  isChoreScheduledOnDay,
  formatChoreSchedule,
  nextPaydayInfo,
  childWeeklySummary,
  childWeeklyBonusInfo,
  currentWeekKey,
  familyWeeklyPotSummary,
  choreRewardMode,
  choreScheduledDaysCount,
  choreWeeklyMax,
  type BudgetSplitMode,
  type WeeklyBonusWeek,
  type ChildThemeColor,
  type ChoreCategory,
  type ChorePriority,
  type Family,
  type Chore,
  type ChoreFrequency,
  type ChoreRewardMode,
  type Goal,
  type Member,
  type StarterChoreTemplate,
} from "./model";
import { AndroidDownloadCard } from "./android-download-card";
import { ChorepotBrandMark } from "./brand-logo";
import { isFounderAdminEmail } from "./admin-types";
import {
  DEFAULT_CHILD_AVATAR_KEY,
  DEFAULT_PARENT_AVATAR_KEY,
  avatarValueForKey,
  parentAvatarValueForKey,
  resolveBuddyAvatarForChild,
  type ChildAvatarDef,
} from "./avatars";
import { AvatarBadge, ChildAvatarPicker, ParentAvatarPicker } from "./avatar-ui";
import { WeeklyFamilyRecapCard } from "./weekly-recap-card";
import {
  PARENT_BONUS_TREAT_STARS,
  SIBLING_CHEER_RECEIVER_STARS,
  SIBLING_CHEER_SENDER_STARS,
  applyBuyItem,
  applyClaimDailyChest,
  applyClaimPaydayParty,
  applyClearHabitatLayout,
  applyDailyCheckIn,
  applyFeedSnack,
  applyPerformTrick,
  applyPetBuddy,
  applyPlaceProp,
  applyRemovePlacedProp,
  applySetWearableColor,
  applyUpdatePlacedProp,
  applyUseToy,
  careStarsForChore,
  clampStat,
  computeBondRank,
  computeLiveBuddyStats,
  getDailyChestProgress,
  localDateKey,
  normalizeBuddyState,
  type BuddyCheer,
  type BuddyState,
  type BuddyTrickId,
} from "./buddy";
import { BuddyOverviewHero } from "./buddy-stage";
import { BuddyDenView } from "./buddy-view";
import { ChoreIcon, ChoreIconBox, ChoreIconPicker } from "./chore-icon";
import { ChorePlanWizard } from "./chore-plan-wizard";

const baseNavigation = [
  { name: "Overview", short: "Overview", icon: LayoutDashboard },
  { name: "My Buddy", short: "Buddy", icon: Sparkles, childOnly: true },
  { name: "Chores", short: "Chores", icon: ListChecks },
  { name: "Weekly schedule", short: "Schedule", icon: CalendarDays },
  { name: "Pocket money", short: "Money", icon: Wallet },
  { name: "Our family", short: "Family", icon: Users },
];

const goalEmojis = ["🧱", "🎨", "🎮", "🚲", "🧸", "⚽", "🎧", "📚", "🛹"];
const rewardPresets = [20, 50, 100, 200, 500];

const modalTitles: Record<string, string> = {
  chore: "A new little mission",
  edit_chore: "Edit chore",
  review: "A little check, a big well done",
  reject: "Let’s give it another go",
  complete: "You did it! 🎉",
  invite: "Add or invite family member",
  goal: "What are you dreaming of?",
  edit_goal: "Edit savings goal",
  allocate: "Add to your savings",
  withdraw_goal: "Take out from savings",
  notifications: "Your family’s updates",
  settings: "Your family profile",
  payday: "Choose payday schedule",
  pay: "It’s pocket money time!",
  unlock_pin: "Enter Parent PIN",
  budget_split: "Auto-split weekly pocket money",
  clear_chores: "Remove all chores?",
  confirm_remove_child: "Remove child profile?",
  confirm_achieve_goal: "Mark savings goal achieved?",
};

export function Dashboard({
  family,
  onRefresh,
  initialView,
  initialKidMode,
}: {
  family: Family;
  onRefresh?: () => void;
  initialView?: string | undefined;
  initialKidMode?: string | undefined;
}) {
  // Everything the family has, including cleared chores still waiting for approval.
  const [fullData, setData] = useState<Family>(family);
  // What the screens show: only the chores still on someone's list.
  const data = useMemo<Family>(
    () => ({
      ...fullData,
      state: { ...fullData.state, chores: activeChores(fullData.state.chores) },
    }),
    [fullData],
  );
  const [view, setView] = useState(initialView ?? "Overview");
  const [child, setChild] = useState("all");
  const [kidModeChildId, setKidModeChildId] = useState(initialKidMode ?? "");
  const [pendingModeTarget, setPendingModeTarget] = useState<string>("");
  const [childToRemove, setChildToRemove] = useState<Member | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [modal, setModal] = useState<string | null>(null);
  const [planWizardOpen, setPlanWizardOpen] = useState(false);
  const [clearScope, setClearScope] = useState("all");
  const [selected, setSelected] = useState<Chore | Goal | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [proofUrl, setProofUrl] = useState("");
  const [invite, setInvite] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteTab, setInviteTab] = useState<"direct_child" | "link">("direct_child");
  const [newChildName, setNewChildName] = useState("");
  const [newChildAvatar, setNewChildAvatar] = useState(avatarValueForKey(DEFAULT_CHILD_AVATAR_KEY));
  const [settingsAvatar, setSettingsAvatar] = useState(
    family.members.find((m) => m.id === family.userId)?.avatar ??
      parentAvatarValueForKey(DEFAULT_PARENT_AVATAR_KEY),
  );
  const [reviewBonusNote, setReviewBonusNote] = useState("");
  const [newChildTheme, setNewChildTheme] = useState<ChildThemeColor>("sunset");
  const [newChildEmail, setNewChildEmail] = useState("");
  const [newChildWithCode, setNewChildWithCode] = useState(true);
  const [isApk, setIsApk] = useState(false);
  const [isFounderAdmin, setIsFounderAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState(today());
  const [mobile, setMobile] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  // Chore filter & form state
  const [categoryFilter, setCategoryFilter] = useState<"all" | ChoreCategory>("all");
  const [choreModalTab, setChoreModalTab] = useState<"form" | "library">("form");
  const [libraryCategory, setLibraryCategory] = useState<"all" | ChoreCategory>("all");
  const [librarySearch, setLibrarySearch] = useState("");
  const [choreTitleState, setChoreTitleState] = useState("");
  const [choreDescState, setChoreDescState] = useState("");
  const [choreChildIdState, setChoreChildIdState] = useState("");
  const [choreEmojiState, setChoreEmojiState] = useState("🧹");
  const [choreCategoryState, setChoreCategoryState] = useState<ChoreCategory>("self_care");
  const [chorePriorityState, setChorePriorityState] = useState<ChorePriority>(2);
  const [choreFrequency, setChoreFrequency] = useState<ChoreFrequency>("weekly");
  const [choreDays, setChoreDays] = useState<number[]>([today()]);
  const [choreRewardModeState, setChoreRewardModeState] = useState<ChoreRewardMode>("per_day");
  const [choreValueStr, setChoreValueStr] = useState("1.00");
  const [choreRequirePhoto, setChoreRequirePhoto] = useState(false);

  // Weekly budget auto-splitter state
  const [splitMode, setSplitMode] = useState<BudgetSplitMode>("overwrite_all");
  const [splitBudgetsStr, setSplitBudgetsStr] = useState<Record<string, string>>({});
  const [splitPriorities, setSplitPriorities] = useState<Record<string, ChorePriority>>({});
  const [splitOverwriteConfirmed, setSplitOverwriteConfirmed] = useState(false);
  const [splitManualLocks, setSplitManualLocks] = useState<Record<string, number>>({});
  const [splitManualText, setSplitManualText] = useState<Record<string, string>>({});
  const [splitAllowBonus, setSplitAllowBonus] = useState<Record<string, boolean>>({});

  // Payday & PIN form state
  const [paydayFreq, setPaydayFreq] = useState<"weekly" | "monthly">("weekly");
  const [paydayDay, setPaydayDay] = useState<number>(4);
  const [settingsPin, setSettingsPin] = useState("");
  const [parentGateQuestion, setParentGateQuestion] = useState<{ a: number; b: number }>({
    a: 7,
    b: 6,
  });

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isChildAccount = data.role === "child";
  const inKidMode = !isChildAccount && Boolean(kidModeChildId);
  const isChild = isChildAccount || inKidMode;
  const activeChild = isChildAccount ? data.userId : kidModeChildId;
  const children = data.members.filter((m) => m.role === "child");
  const activeChildMember = children.find((c) => c.id === activeChild);
  const activeChildTheme = isChild ? (activeChildMember?.themeColor ?? "sunset") : undefined;
  const profile =
    data.members.find((m) => m.id === (isChild ? activeChild : data.userId)) ?? data.members[0];
  const pending = fullData.state.chores.filter((c) => c.status === "pending");
  const visiblePendingCount = isChild
    ? pending.filter((c) => c.childId === activeChild).length
    : pending.length;
  const visibleGoals = data.state.goals.filter((g) =>
    isChild ? g.childId === activeChild : child === "all" || g.childId === child,
  );
  const clearPreview = clearChoreList(data.state.chores, clearScope);
  const filtered = data.state.chores.filter((c) =>
    isChild ? c.childId === activeChild : child === "all" || c.childId === child,
  );
  const categoryFiltered = filtered.filter(
    (c) => categoryFilter === "all" || resolveChoreCategory(c) === categoryFilter,
  );
  const todays = filtered.filter((c) => isChoreScheduledOnDay(c, day));
  const todaysByCategory = categoryFiltered.filter((c) => isChoreScheduledOnDay(c, day));
  const total = children.reduce((sum, m) => sum + balance(data.state, m.id), 0);
  const completed = (isChild ? filtered : data.state.chores).filter(
    (c) => c.status === "approved",
  ).length;
  const totalChoresCount = (isChild ? filtered : data.state.chores).length;
  const hasApprovedRecurring = data.state.chores.some(
    (c) => c.status === "approved" && c.frequency !== "once",
  );
  const unpricedChoresCount = data.state.chores.filter((c) => c.value === 0).length;
  const hasExistingPricedChores = data.state.chores.some(
    (c) => c.value > 0 && c.status !== "pending",
  );
  const paydayInfo = nextPaydayInfo(data.config);
  const celebrationsEnabled = data.preferences?.celebrations !== false;
  const overviewChildIds = isChild
    ? [activeChild]
    : child === "all"
      ? children.map((c) => c.id)
      : [child];
  const weeklyPot = familyWeeklyPotSummary(fullData.state, overviewChildIds);
  const overviewBonusItems = overviewChildIds
    .map((id) => {
      const m = children.find((c) => c.id === id);
      const info = childWeeklyBonusInfo(data.state, data.config, id);
      return m && info.hasBonus ? { child: m, ...info } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  const totalOverviewBonus = overviewBonusItems.reduce((sum, item) => sum + item.bonusAmount, 0);
  const activeBonusInfo = isChild
    ? childWeeklyBonusInfo(data.state, data.config, activeChild)
    : null;
  const visibleNotifications = (() => {
    const activeMember = children.find((c) => c.id === activeChild);
    const ensureBonusNotice = (list: typeof data.state.notifications) => {
      if (
        !activeBonusInfo?.hasBonus ||
        list.some((n) => n.childId === activeChild && n.title.toLowerCase().includes("bonus"))
      ) {
        return list;
      }
      return [
        ...list,
        {
          id: `bonus-notice-${activeChild}`,
          title: "🌟 Bonus pocket money unlocked!",
          message: `${activeMember?.name ?? "You"} can earn +${money(activeBonusInfo.bonusAmount)} extra pocket money above the ${money(activeBonusInfo.baseBudget)} weekly budget this week!`,
          childId: activeChild,
          date: new Date().toISOString(),
          targetRole: "child" as const,
        },
      ];
    };
    if (!inKidMode) {
      return isChild ? ensureBonusNotice(data.state.notifications) : data.state.notifications;
    }
    const kidNotices = data.state.notifications.filter(
      (n) => n.targetRole === "child" && n.childId === activeChild,
    );
    return ensureBonusNotice(kidNotices);
  })();
  const isMultiDayForm =
    choreFrequency === "daily" || (choreFrequency === "weekly" && choreDays.length > 1);
  const formScheduledDaysCount =
    choreFrequency === "daily" ? 7 : choreFrequency === "once" ? 1 : Math.max(1, choreDays.length);
  const formRewardPreviewPence = Math.max(0, Math.round((Number(choreValueStr) || 0) * 100));

  const dataRef = useRef(fullData);
  dataRef.current = fullData;
  const buddyWriteInFlightRef = useRef(0);

  useEffect(() => {
    if (buddyWriteInFlightRef.current === 0) {
      setData(family);
    }
  }, [family]);

  useEffect(() => {
    setIsApk(isRunningInApk());
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const billing = params.get("billing");
      if (billing === "success") {
        toast.success("Welcome to Chorepot! Your family subscription is now active.");
        onRefresh?.();
        params.delete("billing");
        const clean = params.toString();
        window.history.replaceState(
          {},
          "",
          `${window.location.pathname}${clean ? `?${clean}` : ""}`,
        );
      } else if (billing === "cancelled") {
        toast.message("Checkout cancelled — your family data is untouched.");
        params.delete("billing");
        const clean = params.toString();
        window.history.replaceState(
          {},
          "",
          `${window.location.pathname}${clean ? `?${clean}` : ""}`,
        );
      }
    }
  }, [onRefresh]);

  useEffect(() => {
    let active = true;
    if (data.role === "child") {
      setIsFounderAdmin(false);
      return;
    }
    void supabase.auth.getUser().then(({ data: userData }) => {
      if (active) {
        setIsFounderAdmin(isFounderAdminEmail(userData.user?.email));
      }
    });
    return () => {
      active = false;
    };
  }, [data.role, data.userId]);

  useEffect(() => {
    if (typeof window === "undefined" || data.role === "child") return;
    const saved = localStorage.getItem("chorepot-kid-mode") ?? "";
    if (saved && data.members.some((m) => m.id === saved && m.role === "child")) {
      setKidModeChildId(saved);
    } else if (saved) {
      localStorage.removeItem("chorepot-kid-mode");
      setKidModeChildId("");
    }
  }, [data.role, data.members]);

  useEffect(() => {
    let active = true;
    if (selected && "proof" in selected && selected.proof) {
      void resolveProofUrl(selected.proof).then((url) => {
        if (active) setProofUrl(url);
      });
    } else {
      setProofUrl("");
    }
    return () => {
      active = false;
    };
  }, [selected]);

  function triggerCelebration() {
    if (!celebrationsEnabled) return;
    setCelebrate(true);
    setTimeout(() => setCelebrate(false), 2200);
  }

  function handleModeChange(nextId: string) {
    // Whenever Kid Mode is already active, ANY switch (back to Parent view OR to a sibling's view)
    // must pass through the Parent PIN / Grown-up check so children can't tamper with sibling Buddies or goals.
    if (inKidMode && nextId !== kidModeChildId) {
      setPendingModeTarget(nextId);
      setPinInput("");
      if (!data.config?.parentPin) {
        setParentGateQuestion({
          a: 6 + Math.floor(Math.random() * 4),
          b: 4 + Math.floor(Math.random() * 6),
        });
      }
      setModal("unlock_pin");
      return;
    }
    if (nextId === "") {
      setPendingModeTarget("");
      setPinInput("");
      if (!data.config?.parentPin) {
        setParentGateQuestion({
          a: 6 + Math.floor(Math.random() * 4),
          b: 4 + Math.floor(Math.random() * 6),
        });
      }
      setModal("unlock_pin");
    } else {
      setKidModeChildId(nextId);
      if (typeof window !== "undefined") {
        localStorage.setItem("chorepot-kid-mode", nextId);
      }
      setView("Overview");
    }
  }

  const activeBuddyAvatarDef = activeChildMember
    ? resolveBuddyAvatarForChild(activeChildMember.avatar, activeChildMember.id)
    : null;
  const activeBuddyState: BuddyState | null =
    activeChildMember && activeBuddyAvatarDef
      ? normalizeBuddyState(data.buddies?.[activeChildMember.id], activeBuddyAvatarDef)
      : null;
  const activeChildChores = activeChild
    ? data.state.chores.filter((c) => c.childId === activeChild)
    : [];
  const activeSiblings = activeChild ? children.filter((c) => c.id !== activeChild) : [];
  const activeBuddyHasAlert = Boolean(
    activeBuddyState &&
    (activeBuddyState.pendingCelebration ||
      activeBuddyState.lastCheckInDate !== localDateKey() ||
      getDailyChestProgress(activeChildChores, activeBuddyState).readyToClaim),
  );

  const visibleNavigation = baseNavigation.filter((n) => !n.childOnly || isChild);
  const isBuddyStudio = view === "My Buddy" && isChild && Boolean(activeChild);
  const wearablesFor = (memberId?: string) =>
    memberId ? data.buddies?.[memberId]?.equippedWearables : undefined;
  const wearableColorsFor = (memberId?: string) =>
    memberId ? data.buddies?.[memberId]?.wearableColors : undefined;
  const debouncedBuddySaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (debouncedBuddySaveTimerRef.current) {
        window.clearTimeout(debouncedBuddySaveTimerRef.current);
      }
    };
  }, []);

  const subscriptionEntitlement = resolveSubscriptionEntitlement(
    data.subscription,
    children.length,
  );

  function guardReadOnlyWrite(): boolean {
    if (!subscriptionEntitlement.isReadOnly) return false;
    toast.error(
      subscriptionEntitlement.hadPaidSubscription
        ? "Your Chorepot subscription has ended. Renew in Parent Settings to make changes—all balances and Buddies are safely saved."
        : "Your 14-day free trial has ended. Subscribe in Parent Settings to make changes—all balances and Buddies are safely saved.",
    );
    if (!isChild && !inKidMode) {
      open("settings");
    }
    return true;
  }

  function saveBuddyStateDebounced(childId: string, nextBuddy: BuddyState) {
    if (guardReadOnlyWrite()) return;
    const baseData = dataRef.current;
    setData({
      ...baseData,
      buddies: {
        ...(baseData.buddies ?? {}),
        [childId]: nextBuddy,
      },
    });
    if (debouncedBuddySaveTimerRef.current) {
      window.clearTimeout(debouncedBuddySaveTimerRef.current);
    }
    debouncedBuddySaveTimerRef.current = window.setTimeout(() => {
      debouncedBuddySaveTimerRef.current = null;
      const latest = dataRef.current.buddies?.[childId] ?? nextBuddy;
      void saveBuddyState(childId, latest);
    }, 450);
  }

  async function saveBuddyState(childId: string, nextBuddy: BuddyState, successToast?: string) {
    if (guardReadOnlyWrite()) return;
    const baseData = dataRef.current;
    const optimistic: Family = {
      ...baseData,
      buddies: {
        ...(baseData.buddies ?? {}),
        [childId]: nextBuddy,
      },
    };
    setData(optimistic);
    if (successToast) toast.success(successToast);
    buddyWriteInFlightRef.current += 1;
    try {
      await queryClient.cancelQueries({ queryKey: ["family"] });
      const updated = await executeFamilyAction(baseData, "buddy_update", {
        childId,
        buddyState: nextBuddy,
      });
      if (buddyWriteInFlightRef.current === 1) {
        setData(updated);
        queryClient.setQueryData(["family"], updated);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save buddy progress");
    } finally {
      buddyWriteInFlightRef.current = Math.max(0, buddyWriteInFlightRef.current - 1);
    }
  }

  async function handleSwitchBuddyAvatar(
    childId: string,
    avatarValue: string,
    nextDef: ChildAvatarDef,
  ) {
    if (!activeBuddyState || guardReadOnlyWrite()) return;
    const baseData = dataRef.current;
    const oldDef = activeBuddyAvatarDef;
    const isUsingDefaultName =
      !activeBuddyState.nickname?.trim() ||
      (oldDef && activeBuddyState.nickname.trim() === oldDef.name);
    const nextBuddy: BuddyState = {
      ...activeBuddyState,
      avatarKey: nextDef.key,
      ...(isUsingDefaultName ? { nickname: nextDef.name } : {}),
      updatedAt: new Date().toISOString(),
    };
    const optimistic: Family = {
      ...baseData,
      members: baseData.members.map((m) => (m.id === childId ? { ...m, avatar: avatarValue } : m)),
      buddies: { ...(baseData.buddies ?? {}), [childId]: nextBuddy },
    };
    setData(optimistic);
    toast.success(`Switched buddy to ${nextDef.name}!`);
    buddyWriteInFlightRef.current += 1;
    try {
      await queryClient.cancelQueries({ queryKey: ["family"] });
      const updated = await executeFamilyAction(baseData, "buddy_switch_avatar", {
        childId,
        avatar: avatarValue,
        buddyState: nextBuddy,
      });
      if (buddyWriteInFlightRef.current === 1) {
        setData(updated);
        queryClient.setQueryData(["family"], updated);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not switch buddy");
    } finally {
      buddyWriteInFlightRef.current = Math.max(0, buddyWriteInFlightRef.current - 1);
    }
  }

  async function handleSendSiblingCheer(toChildId: string, message: string) {
    if (!activeChild || !activeBuddyState || !activeChildMember || guardReadOnlyWrite()) return;
    const todayStr = localDateKey();
    if (activeBuddyState.lastCheerSentDateByTarget[toChildId] === todayStr) {
      toast.info("Already sent a high-five cheer today!");
      return;
    }
    const targetMember = data.members.find((m) => m.id === toChildId);
    setBusy(true);
    try {
      const updated = await executeFamilyAction(dataRef.current, "buddy_send_cheer", {
        fromChildId: activeChild,
        toChildId,
        message,
      });
      setData(updated);
      queryClient.setQueryData(["family"], updated);
      toast.success(
        `High-five sent to ${targetMember?.name ?? "sibling"}! (+${SIBLING_CHEER_SENDER_STARS}⭐ kindness bonus)`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send cheer");
    } finally {
      setBusy(false);
    }
  }

  async function act(action: string, payload: Record<string, unknown>): Promise<boolean> {
    if (
      !["profile", "clear_notifications"].includes(action) &&
      guardReadOnlyWrite()
    ) {
      return false;
    }
    setBusy(true);
    const approvedChore =
      action === "approve"
        ? fullData.state.chores.find((item) => item.id === payload["id"])
        : undefined;
    const approvedIntermediateAllDays =
      approvedChore !== undefined &&
      choreScheduledDaysCount(approvedChore) > 1 &&
      choreRewardMode(approvedChore) === "all_days" &&
      (approvedChore.completedDays?.length ?? 0) + 1 < choreScheduledDaysCount(approvedChore);
    try {
      const updatedFamily = await executeFamilyAction(dataRef.current, action, payload);
      setData(updatedFamily);
      queryClient.setQueryData(["family"], updatedFamily);

      const successMsg =
        action === "approve"
          ? approvedIntermediateAllDays
            ? "Day confirmed! +Care Stars added for your buddy."
            : payload["bonusTreat"]
              ? `Approved + Bonus Buddy Treat (+${PARENT_BONUS_TREAT_STARS}⭐ & snack sent)! 🌟`
              : "Approved! Pocket money & Care Stars added."
          : action === "apply_budget_split"
            ? "Budget saved!"
            : action === "apply_chore_plan"
              ? "Chore plan added!"
              : action === "complete"
                ? "Amazing work! Sent for approval."
                : action === "pay"
                  ? "Payday recorded."
                  : action === "reject"
                    ? "Sent back with your note."
                    : action === "remove_all_chores"
                      ? "Chores removed."
                      : action === "delete_chore"
                        ? "Chore deleted."
                        : action === "reset_chore"
                          ? "Chores reset to To do."
                          : action === "delete_goal"
                            ? "Savings goal removed."
                            : action === "remove_managed_child"
                              ? "Child profile removed."
                              : action === "clear_notifications"
                                ? "Notifications cleared."
                                : "All saved!";
      toast.success(successMsg);

      if (["complete", "allocate", "achieve_goal"].includes(action)) {
        triggerCelebration();
      }
      setModal(null);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function open(kind: string, item?: Chore | Goal) {
    setSelected(item ?? null);
    setProof(null);
    setInvite("");
    setInviteEmail("");

    if (kind === "invite") {
      setInviteTab("direct_child");
      setNewChildName("");
      setNewChildAvatar(avatarValueForKey(DEFAULT_CHILD_AVATAR_KEY));
      setNewChildTheme("sunset");
      setNewChildEmail("");
      setNewChildWithCode(true);
    } else if (kind === "review") {
      setReviewBonusNote("");
    } else if (kind === "chore") {
      setChoreModalTab("form");
      setLibraryCategory("all");
      setLibrarySearch("");
      setChoreTitleState("");
      setChoreDescState("");
      setChoreChildIdState(children[0]?.id ?? "");
      setChoreEmojiState(choreEmojiValueForKey("full-bedroom-tidy"));
      setChoreCategoryState(categoryFilter === "all" ? "self_care" : categoryFilter);
      setChorePriorityState(2);
      setChoreFrequency("weekly");
      setChoreDays([today()]);
      setChoreRewardModeState("per_day");
      setChoreValueStr("1.00");
      setChoreRequirePhoto(false);
    } else if (kind === "edit_chore" && item && "value" in item) {
      setChoreModalTab("form");
      setChoreTitleState(item.title);
      setChoreDescState(item.description ?? "");
      setChoreChildIdState(item.childId);
      const matchedIconKey = resolveChoreIconKey(item);
      setChoreEmojiState(matchedIconKey ? choreEmojiValueForKey(matchedIconKey) : item.emoji);
      setChoreCategoryState(resolveChoreCategory(item));
      setChorePriorityState(resolveChorePriority(item));
      setChoreFrequency(item.frequency ?? "weekly");
      setChoreDays(item.days && item.days.length > 0 ? item.days : [item.day ?? today()]);
      setChoreRewardModeState(item.rewardMode === "all_days" ? "all_days" : "per_day");
      setChoreValueStr((item.value / 100).toFixed(2));
      setChoreRequirePhoto(Boolean(item.requirePhoto));
    } else if (kind === "budget_split") {
      const thisWeek = currentWeekKey();
      const nextBudgets: Record<string, string> = {};
      const nextAllowBonus: Record<string, boolean> = {};
      for (const c of children) {
        const savedBudget = data.config?.weeklyBudgets?.[c.id];
        const currentMax = childWeeklySummary(data.state, c.id).weeklyMax;
        const initialPence =
          typeof savedBudget === "number" && savedBudget > 0
            ? savedBudget
            : currentMax > 0
              ? currentMax
              : 500;
        nextBudgets[c.id] = (initialPence / 100).toFixed(2);
        const existingBonus = data.config?.weeklyBonusWeeks?.[c.id];
        nextAllowBonus[c.id] = Boolean(
          existingBonus && existingBonus.weekKey === thisWeek && existingBonus.bonusAmount > 0,
        );
      }
      const nextPrios: Record<string, ChorePriority> = {};
      const nextLocks: Record<string, number> = {};
      const nextManualText: Record<string, string> = {};
      for (const c of data.state.chores) {
        nextPrios[c.id] = resolveChorePriority(c);
        if (c.priceLocked && c.status !== "pending") {
          const wMax = choreWeeklyMax(c);
          nextLocks[c.id] = wMax;
          nextManualText[c.id] = (wMax / 100).toFixed(2);
        }
      }
      const anyPriced = data.state.chores.some((c) => c.value > 0 && c.status !== "pending");
      const anyUnpriced = data.state.chores.some((c) => c.value === 0 && c.status !== "pending");
      setSplitBudgetsStr(nextBudgets);
      setSplitPriorities(nextPrios);
      setSplitManualLocks(nextLocks);
      setSplitManualText(nextManualText);
      setSplitAllowBonus(nextAllowBonus);
      setSplitMode(anyPriced && anyUnpriced ? "unpriced_only" : "overwrite_all");
      setSplitOverwriteConfirmed(!anyPriced);
    } else if (kind === "payday" || kind === "settings") {
      setSettingsAvatar(profile?.avatar ?? "👩🏻");
      const cfg = data.config ?? defaultHouseholdConfig;
      setPaydayFreq(cfg.paydayFrequency);
      setPaydayDay(cfg.paydayDay);
      setSettingsPin(cfg.parentPin ?? "");
    }

    setModal(kind);
  }

  function applyChoreTemplate(tpl: StarterChoreTemplate) {
    setChoreTitleState(tpl.title);
    setChoreDescState(tpl.description);
    setChoreEmojiState(choreEmojiValueForKey(tpl.key));
    setChoreCategoryState(tpl.choreCategory);
    setChorePriorityState(resolveChorePriority(tpl));
    setChoreFrequency(tpl.frequency);
    setChoreDays(tpl.days.length > 0 ? tpl.days : [tpl.day]);
    setChoreRewardModeState(tpl.rewardMode ?? "per_day");
    setChoreValueStr((tpl.value / 100).toFixed(2));
    setChoreRequirePhoto(tpl.requirePhoto);
    setChoreModalTab("form");
  }

  function toggleChoreDay(dayIndex: number) {
    setChoreDays((prev) => {
      if (prev.includes(dayIndex)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== dayIndex);
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const value = (key: string) => String(f.get(key) ?? "");

    if (modal === "unlock_pin") {
      const expected = data.config?.parentPin
        ? data.config.parentPin
        : String(parentGateQuestion.a * parentGateQuestion.b);
      if (pinInput.trim() === expected) {
        const target = pendingModeTarget;
        setKidModeChildId(target);
        if (typeof window !== "undefined") {
          if (target) {
            localStorage.setItem("chorepot-kid-mode", target);
          } else {
            localStorage.removeItem("chorepot-kid-mode");
          }
        }
        setModal(null);
        setView("Overview");
        const targetChild = target ? children.find((c) => c.id === target) : null;
        toast.success(
          targetChild ? `Switched to ${targetChild.name}’s Kid Mode` : "Back in Parent view",
        );
      } else {
        toast.error(data.config?.parentPin ? "Incorrect Parent PIN" : "Not quite — try again");
      }
      return;
    }

    if (modal === "chore" || modal === "edit_chore") {
      const selectedDays =
        choreFrequency === "daily"
          ? [0, 1, 2, 3, 4, 5, 6]
          : choreFrequency === "once"
            ? [Number(value("singleDay") || choreDays[0] || today())]
            : choreDays.length > 0
              ? choreDays
              : [today()];
      const pence = Math.round(Number(choreValueStr) * 100);
      if (Number.isNaN(pence) || pence < 0 || pence > 100000) {
        toast.error("Please enter a reward between £0.00 and £1000.00");
        return;
      }

      const resolvedRewardMode: ChoreRewardMode =
        choreFrequency === "daily" || (choreFrequency === "weekly" && selectedDays.length > 1)
          ? choreRewardModeState
          : "per_day";

      if (modal === "chore") {
        await act("create_chore", {
          title: choreTitleState,
          description: choreDescState,
          childId: choreChildIdState || children[0]?.id || "",
          value: pence,
          day: selectedDays[0] ?? 0,
          days: selectedDays,
          frequency: choreFrequency,
          choreCategory: choreCategoryState,
          priority: chorePriorityState,
          rewardMode: resolvedRewardMode,
          emoji: choreEmojiState,
          requirePhoto: choreRequirePhoto,
        });
      } else if (selected && "value" in selected) {
        await act("edit_chore", {
          id: selected.id,
          title: selected.status === "pending" ? selected.title : choreTitleState,
          description: choreDescState,
          childId:
            selected.status === "pending"
              ? selected.childId
              : choreChildIdState || children[0]?.id || selected.childId,
          value: selected.status === "pending" ? selected.value : pence,
          day: selectedDays[0] ?? 0,
          days: selectedDays,
          frequency: choreFrequency,
          choreCategory: choreCategoryState,
          priority: chorePriorityState,
          rewardMode: resolvedRewardMode,
          emoji: choreEmojiState,
          requirePhoto: choreRequirePhoto,
        });
      }
    } else if (modal === "budget_split") {
      if (splitMode === "overwrite_all" && hasExistingPricedChores && !splitOverwriteConfirmed) {
        toast.error("Please confirm you want to overwrite unlocked chore rewards first.");
        return;
      }
      const thisWeek = currentWeekKey();
      const weeklyBudgets: Record<string, number> = {};
      const weeklyBonusWeeks: Record<string, WeeklyBonusWeek> = {};
      const bonusNotices: Array<{ title: string; message: string; childId: string }> = [];
      const updates: Array<{
        id: string;
        value: number;
        priority: ChorePriority;
        priceLocked?: boolean;
      }> = [];
      for (const c of children) {
        const budgetPence = Math.max(0, Math.round((Number(splitBudgetsStr[c.id]) || 0) * 100));
        weeklyBudgets[c.id] = budgetPence;
        const result = calculateChildBudgetSplit(
          data.state.chores,
          c.id,
          budgetPence,
          splitMode,
          splitPriorities,
          splitManualLocks,
        );
        const overBudgetPence = Math.max(0, result.allocatedWeeklyTotalPence - budgetPence);
        if (overBudgetPence > 0 && !splitAllowBonus[c.id]) {
          toast.error(
            `${c.name}’s locked chores are ${money(overBudgetPence)} over budget. Tick bonus pocket money, raise their budget, or unlock a chore.`,
          );
          return;
        }
        if (overBudgetPence > 0 && splitAllowBonus[c.id]) {
          weeklyBonusWeeks[c.id] = {
            weekKey: thisWeek,
            baseBudget: budgetPence,
            bonusAmount: overBudgetPence,
          };
          const prevBonus = data.config?.weeklyBonusWeeks?.[c.id];
          if (
            !prevBonus ||
            prevBonus.weekKey !== thisWeek ||
            prevBonus.bonusAmount !== overBudgetPence
          ) {
            bonusNotices.push({
              childId: c.id,
              title: "🌟 Bonus pocket money unlocked!",
              message: `${c.name} can earn +${money(overBudgetPence)} bonus pocket money above their ${money(budgetPence)} weekly budget (${money(result.allocatedWeeklyTotalPence)} max this week)!`,
            });
          }
        } else {
          weeklyBonusWeeks[c.id] = {
            weekKey: thisWeek,
            baseBudget: budgetPence,
            bonusAmount: 0,
          };
        }

        for (const alloc of result.allocations) {
          if (alloc.lockType === "pending") {
            if (splitPriorities[alloc.choreId] !== undefined) {
              updates.push({
                id: alloc.choreId,
                value: alloc.oldValue,
                priority: alloc.priority,
              });
            }
          } else {
            updates.push({
              id: alloc.choreId,
              value: alloc.newValue,
              priority: alloc.priority,
              priceLocked: alloc.lockType === "manual",
            });
          }
        }
      }
      await act("apply_budget_split", {
        weeklyBudgets,
        weeklyBonusWeeks,
        bonusNotices,
        updates,
      });
    } else if (modal === "reject" && selected) {
      await act("reject", { id: selected.id, note: value("note") });
    } else if (modal === "goal") {
      const goalChild = isChild ? activeChild : value("childId") || activeChild;
      await act("goal", {
        childId: goalChild,
        title: value("title"),
        emoji: value("emoji"),
        target: Math.round(Number(value("target")) * 100),
      });
    } else if (modal === "edit_goal" && selected && "target" in selected) {
      await act("edit_goal", {
        id: selected.id,
        title: value("title"),
        emoji: value("emoji"),
        target: Math.round(Number(value("target")) * 100),
        saved: Math.round(Number(value("saved")) * 100),
      });
    } else if (modal === "allocate" && selected) {
      await act("allocate", {
        id: selected.id,
        amount: Math.round(Number(value("amount")) * 100),
      });
    } else if (modal === "withdraw_goal" && selected) {
      await act("withdraw_goal", {
        id: selected.id,
        amount: Math.round(Number(value("amount")) * 100),
      });
    } else if (modal === "complete" && selected && "value" in selected) {
      if (guardReadOnlyWrite()) return;
      if (selected.requirePhoto && !proof) {
        toast.error("Please attach a photo proof for this chore.");
        return;
      }
      setBusy(true);
      let path = "";
      try {
        if (proof) {
          path = await uploadOrEncodePhotoProof(data.userId, proof);
        }
      } catch (err) {
        setBusy(false);
        toast.error(err instanceof Error ? err.message : "Photo upload failed");
        return;
      }
      await act("complete", { id: selected.id, proof: path });
    } else if (modal === "invite") {
      if (guardReadOnlyWrite()) return;
      setBusy(true);
      try {
        if (inviteTab === "direct_child") {
          const email = newChildEmail.trim();
          let code = "";
          if (newChildWithCode) {
            const { data: generated, error } = await supabase.rpc("family_invite", {
              invite_role: "child",
              invite_email: email,
            });
            if (error) throw new Error(error.message);
            code = generated ?? "";
          }
          const updated = await executeFamilyAction(dataRef.current, "add_managed_child", {
            name: newChildName,
            avatar: newChildAvatar,
            themeColor: newChildTheme,
            email,
            inviteCode: code,
          });
          setData(updated);
          queryClient.setQueryData(["family"], updated);
          toast.success(`${newChildName.trim()} added to your family!`);
          if (code) {
            setInviteEmail(email);
            setInvite(code);
          } else {
            setModal(null);
          }
        } else {
          const email = value("email").trim();
          const role = value("role");
          const inviteName = value("inviteName").trim();
          setInviteEmail(email);
          const { data: code, error } = await supabase.rpc("family_invite", {
            invite_role: role,
            invite_email: email,
          });
          if (error) throw new Error(error.message);
          if (code) {
            const updated = await executeFamilyAction(dataRef.current, "save_pending_invite", {
              name: inviteName || (role === "co_parent" ? "Co-parent" : "Child"),
              email,
              role,
              code,
            });
            setData(updated);
            queryClient.setQueryData(["family"], updated);
            setInvite(code);
          }
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not save invite");
      } finally {
        setBusy(false);
      }
    } else if (modal === "payday") {
      await act("update_config", {
        paydayFrequency: paydayFreq,
        paydayDay: paydayDay,
      });
    } else if (modal === "settings") {
      if (settingsPin && !/^\d{4}$/.test(settingsPin)) {
        toast.error("Parent PIN must be 4 digits (or leave it blank)");
        return;
      }
      const celebrationsChecked = f.get("celebrations") === "on";
      setBusy(true);
      try {
        let latestFamily = await executeFamilyAction(dataRef.current, "update_profile", {
          name: value("name"),
          avatar: settingsAvatar,
          celebrations: celebrationsChecked,
        });
        if (!isChild && !subscriptionEntitlement.isReadOnly) {
          latestFamily = await executeFamilyAction(latestFamily, "update_config", {
            paydayFrequency: paydayFreq,
            paydayDay: paydayDay,
            parentPin: settingsPin,
          });
        }
        setData(latestFamily);
        queryClient.setQueryData(["family"], latestFamily);
        toast.success("Profile updated");
        setModal(null);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not update profile");
      } finally {
        setBusy(false);
      }
    } else if (modal === "confirm_remove_child" && childToRemove) {
      const ok = await act("remove_managed_child", { id: childToRemove.id });
      if (ok) setChildToRemove(null);
    } else if (modal === "confirm_achieve_goal" && selected && "target" in selected) {
      await act("achieve_goal", { id: selected.id });
    }
  }

  const member = (id: string) => data.members.find((m) => m.id === id);

  async function logout() {
    await queryClient.cancelQueries();
    queryClient.clear();
    if (typeof window !== "undefined") {
      localStorage.removeItem("chorepot-kid-mode");
    }
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  function shareInvite(code: string, channel: "whatsapp" | "native" | "email", email = "") {
    const origin =
      typeof window === "undefined" ? "https://chorepot.co.uk" : window.location.origin;
    const link = `${origin}/auth?code=${code}`;
    const message = `Join our family on Chorepot! Tap this link to sign up: ${link} (or enter invite code: ${code})`;

    if (channel === "whatsapp") {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(message)}`,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }

    if (channel === "email") {
      const subject = encodeURIComponent(`Join ${data.name} on Chorepot`);
      const body = encodeURIComponent(
        `Hi!\n\nYou've been invited to join ${data.name} on Chorepot.\n\nClick this link to create your account:\n${link}\n\nOr enter the 6-character invite code: ${code}`,
      );
      window.location.href = `mailto:${encodeURIComponent(email)}?subject=${subject}&body=${body}`;
      return;
    }

    if (tryNativeAndroidShare(`Join ${data.name} on Chorepot`, message, link)) {
      return;
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator
        .share({
          title: `Join ${data.name} on Chorepot`,
          text: `Use invite code ${code} to join our family on Chorepot:`,
          url: link,
        })
        .catch(() => undefined);
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard
        .writeText(message)
        .then(() => toast.success("Invite message copied to share!"));
    }
  }

  function choreRow(c: Chore) {
    const m = member(c.childId);
    const totalDays = choreScheduledDaysCount(c);
    const mode = choreRewardMode(c);
    const doneDays = (c.completedDays ?? []).length;
    const catInfo = getChoreCategoryInfo(resolveChoreCategory(c));
    const prioInfo = getChorePriorityInfo(resolveChorePriority(c));
    return (
      <div className="chore-row" key={c.id}>
        <ChoreIconBox chore={c} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{c.title}</div>
          {c.description && (
            <div className="mt-0.5 text-xs text-muted-foreground">{c.description}</div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className={`chore-cat-pill cat-${catInfo.id}`}>
              {catInfo.emoji} {catInfo.shortLabel}
            </span>
            <span className="chore-priority-pill" title={`${prioInfo.stars} ${prioInfo.label}`}>
              {prioInfo.stars}
            </span>
            {!isChild && (
              <span className="inline-flex items-center gap-1">
                <AvatarBadge
                  avatar={m?.avatar}
                  name={m?.name}
                  wearables={wearablesFor(m?.id)}
                  wearableColors={wearableColorsFor(m?.id)}
                  size="xs"
                />{" "}
                {m?.name}
              </span>
            )}
            <span
              className="buddy-star-reward-pill"
              title="Care Stars earned for your buddy when approved"
            >
              +{careStarsForChore(c)}⭐
            </span>
            <span>{formatChoreSchedule(c)}</span>
            {totalDays > 1 && c.value > 0 && (
              <span className="chore-mode-pill">
                {mode === "all_days"
                  ? `🎯 All ${totalDays} days for ${money(c.value)} (${doneDays}/${totalDays} done)`
                  : `🪙 ${money(c.value)}/day · ${money(choreWeeklyMax(c))}/wk max${doneDays > 0 ? ` (${doneDays}/${totalDays} done)` : ""}`}
              </span>
            )}
            {c.requirePhoto && (
              <span className="inline-flex items-center gap-1 text-primary">
                <Camera size={11} /> Photo required
              </span>
            )}
            {c.note && <span className="text-destructive">Note: {c.note}</span>}
          </div>
        </div>
        <span className={`money-tag ${c.value === 0 ? "unpriced" : ""}`}>
          {c.value === 0 ? "✨ Auto-split" : money(c.value)}
        </span>
        <div className="chore-row-actions">
          {c.status === "approved" ? (
            <>
              <span className="status approved">
                <Check size={13} /> Approved
              </span>
              {!isChild && c.frequency !== "once" && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  title="Reset chore to To do"
                  onClick={() => act("reset_chore", { id: c.id })}
                >
                  <RotateCcw size={13} /> Reset
                </Button>
              )}
            </>
          ) : c.status === "pending" ? (
            isChild ? (
              <span className="status pending">
                <Clock size={13} /> Pending
              </span>
            ) : (
              <div className="inline-review-actions">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => open("review", c)}
                  title="Review chore"
                >
                  <Camera size={13} /> Review
                </Button>
                <Button size="sm" disabled={busy} onClick={() => act("approve", { id: c.id })}>
                  <Check size={13} /> Approve
                </Button>
              </div>
            )
          ) : isChild ? (
            <Button variant="outline" size="sm" onClick={() => open("complete", c)}>
              <Check />
              {c.status === "rejected" ? "Try again" : "Done"}
            </Button>
          ) : (
            <span className="status todo">{c.status === "rejected" ? "Sent back" : "To do"}</span>
          )}
          {!isChild && (
            <div className="chore-manage-icons">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit ${c.title}`}
                onClick={() => open("edit_chore", c)}
              >
                <Pencil size={14} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${c.title}`}
                disabled={busy}
                onClick={() => act("delete_chore", { id: c.id })}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const familyInviteOrigin =
    typeof window === "undefined" ? "https://chorepot.co.uk" : window.location.origin;

  return (
    <div
      className={`app-shell ${isApk ? "is-apk" : ""} ${isBuddyStudio ? "is-buddy-studio" : ""}`.trim()}
      {...(activeChildTheme ? { "data-child-theme": activeChildTheme } : {})}
    >
      {celebrate && (
        <div className="celebration" aria-hidden="true">
          {["⭐", "🎉", "✨", "🌟", "💚", "🎊"].map((x, i) => (
            <span key={i}>{x}</span>
          ))}
        </div>
      )}

      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Link to={isApk ? "/dashboard" : "/"} className="brand">
          <ChorepotBrandMark />
          chorepot<span className="brand-dot">.</span>
        </Link>
        <div className="household">
          <span className="family-icon">🏡</span>
          <div>
            <strong>{data.name.replace("The ", "").replace(" family", "")}</strong>
            <small>Our happy little team</small>
          </div>
        </div>
        <div className="nav-label">FAMILY SPACE</div>
        <nav>
          {visibleNavigation.map((n) => (
            <Button
              key={n.name}
              variant="ghost"
              className={`nav-button ${view === n.name ? "active" : ""}`}
              onClick={() => {
                setView(n.name);
                setMobile(false);
              }}
            >
              <n.icon size={18} />
              {n.name}
              {n.name === "Chores" && visiblePendingCount > 0 && (
                <span className="nav-count">{visiblePendingCount}</span>
              )}
              {n.name === "My Buddy" && activeBuddyHasAlert && (
                <span className="nav-buddy-dot" aria-label="Buddy update" />
              )}
            </Button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="together">
            <span>🌱</span>
            <strong>
              Little chores.
              <br />
              Big life lessons.
            </strong>
            <p>Growing good habits, together.</p>
          </div>
          {!inKidMode && !isChild && isFounderAdmin && (
            <Button variant="ghost" className="nav-button" asChild>
              <Link to="/admin" onClick={() => setMobile(false)}>
                <BarChart3 />
                Founder Analytics
              </Link>
            </Button>
          )}
          {!inKidMode && (
            <Button variant="ghost" className="nav-button" onClick={() => open("settings")}>
              <Settings />
              Settings
            </Button>
          )}
          <div className="sidebar-profile">
            <AvatarBadge
              avatar={profile?.avatar}
              name={profile?.name}
              wearables={wearablesFor(profile?.id)}
              wearableColors={wearableColorsFor(profile?.id)}
              size="md"
              className="avatar"
            />
            <div>
              <strong>{profile?.name}</strong>
              <small>
                {inKidMode ? "Kid Mode active" : isChild ? "Super helper" : "Parent account"}
              </small>
            </div>
            {!inKidMode && (
              <Button variant="ghost" size="icon" aria-label="Sign out" onClick={logout}>
                <LogOut />
              </Button>
            )}
          </div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <Button
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Menu"
              onClick={() => setMobile(!mobile)}
            >
              <Menu />
            </Button>
            <span className="breadcrumb">
              Family space <ChevronRight size={13} /> <strong>{view}</strong>
            </span>
          </div>
          <div className="flex items-center gap-3">
            {data.role !== "child" ? (
              <select
                className="mode-select"
                aria-label="Switch view"
                value={kidModeChildId}
                onChange={(e) => handleModeChange(e.target.value)}
              >
                <option value="">Parent view</option>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}’s view (Kid Mode)
                  </option>
                ))}
              </select>
            ) : (
              <span className="parent-chip">Child view</span>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="bell-button"
              aria-label="Notifications"
              onClick={() => open("notifications")}
            >
              <Bell />
              {(visibleNotifications.length > 0 || (!isChild && pending.length > 0)) && <span />}
            </Button>
            {!inKidMode && !isChild && isFounderAdmin && (
              <Button
                variant="ghost"
                size="icon"
                className="topbar-settings-button"
                aria-label="Founder Analytics"
                title="Founder Analytics"
                asChild
              >
                <Link to="/admin">
                  <BarChart3 size={18} />
                </Link>
              </Button>
            )}
            {!inKidMode && (
              <Button
                variant="ghost"
                size="icon"
                className="topbar-settings-button"
                aria-label="Settings & subscription"
                title="Settings & subscription"
                onClick={() => open("settings")}
              >
                <Settings size={18} />
              </Button>
            )}
            {!inKidMode ? (
              <button
                type="button"
                className="top-avatar-btn"
                aria-label="Open profile & settings"
                onClick={() => open("settings")}
              >
                <AvatarBadge
                  avatar={profile?.avatar}
                  name={profile?.name}
                  wearables={wearablesFor(profile?.id)}
                  wearableColors={wearableColorsFor(profile?.id)}
                  size="sm"
                  className="top-avatar"
                />
              </button>
            ) : (
              <AvatarBadge
                avatar={profile?.avatar}
                name={profile?.name}
                wearables={wearablesFor(profile?.id)}
                wearableColors={wearableColorsFor(profile?.id)}
                size="sm"
                className="top-avatar"
              />
            )}
          </div>
        </header>

        <main className={`dashboard ${isBuddyStudio ? "is-buddy-studio-main" : ""}`.trim()}>
          {!isChild && !inKidMode && !isBuddyStudio && (
            <SubscriptionStatusBanner
              subscription={data.subscription}
              childCount={children.length}
              onOpenBilling={() => open("settings")}
            />
          )}

          {inKidMode && (
            <div className={`kid-mode-banner ${isBuddyStudio ? "is-compact-studio" : ""}`.trim()}>
              <span>
                <Tablet size={14} /> Kid Mode: Viewing as <strong>{profile?.name}</strong>
              </span>
              <button
                type="button"
                className="font-bold underline"
                onClick={() => handleModeChange("")}
              >
                {data.config?.parentPin ? (
                  <span className="inline-flex items-center gap-1">
                    <Lock size={12} /> Exit Kid Mode
                  </span>
                ) : (
                  "Return to Parent view"
                )}
              </button>
            </div>
          )}

          {isChild && activeChild && !isBuddyStudio && (
            <div className="theme-swatch-bar">
              <span>🎨 My colour theme</span>
              <div className="theme-swatch-list">
                {CHILD_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={busy}
                    className={`theme-swatch-pill ${activeChildTheme === t.id ? "active" : ""}`}
                    onClick={() =>
                      act("set_child_theme", {
                        childId: activeChild,
                        themeColor: t.id,
                      })
                    }
                  >
                    <span className="theme-swatch-dot" style={{ backgroundColor: t.swatch }} />
                    {t.label.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isBuddyStudio && (
            <div className="page-heading">
              <div>
                <div className="eyebrow">A LITTLE TEAMWORK GOES A LONG WAY</div>
                <h1>
                  {view === "Overview"
                    ? `Hey ${profile?.name ?? "there"}! ${isChild ? "🌟" : "👋"}`
                    : view}
                </h1>
                <p>
                  {view === "Overview"
                    ? isChild
                      ? "Little steps today. Big dreams tomorrow."
                      : "Here’s how your family is getting on today."
                    : "Your family’s little wins, all in one place."}
                </p>
              </div>
              {!isChild && (
                <Button onClick={() => open("chore")} className="add-chore">
                  <Plus /> Add a chore
                </Button>
              )}
            </div>
          )}

          {view === "My Buddy" &&
            isChild &&
            activeChild &&
            activeChildMember &&
            activeBuddyAvatarDef &&
            activeBuddyState && (
              <BuddyDenView
                childMember={activeChildMember}
                avatarDef={activeBuddyAvatarDef}
                buddy={activeBuddyState}
                allBuddies={data.buddies}
                childChores={activeChildChores}
                allChores={data.state.chores}
                siblings={activeSiblings}
                paydayDay={data.config?.paydayDay ?? defaultHouseholdConfig.paydayDay}
                busy={busy}
                onPet={() => {
                  void saveBuddyState(activeChild, applyPetBuddy(activeBuddyState));
                }}
                onCheckIn={() => {
                  const res = applyDailyCheckIn(activeBuddyState);
                  if (!res.alreadyCheckedIn) {
                    void saveBuddyState(
                      activeChild,
                      res.next,
                      res.usedStreakShield
                        ? `Streak Shield saved your streak! +${res.awardedStars}⭐`
                        : `Daily check-in! +${res.awardedStars}⭐ (${res.next.streakDays}-day streak!)`,
                    );
                  }
                }}
                onFeedSnack={(snackId) => {
                  try {
                    const res = applyFeedSnack(activeBuddyState, snackId, activeBuddyAvatarDef);
                    void saveBuddyState(
                      activeChild,
                      res.next,
                      res.isFavorite ? "Favourite snack! Bonus hearts & XP! 💖" : undefined,
                    );
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not feed snack");
                  }
                }}
                onUseToy={(toyId) => {
                  try {
                    void saveBuddyState(activeChild, applyUseToy(activeBuddyState, toyId));
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not play with toy");
                  }
                }}
                onPerformTrick={(trickId: BuddyTrickId) => {
                  try {
                    void saveBuddyState(activeChild, applyPerformTrick(activeBuddyState, trickId));
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not perform trick");
                  }
                }}
                onClaimChest={() => {
                  try {
                    const res = applyClaimDailyChest(
                      activeBuddyState,
                      activeChildChores,
                      activeBuddyAvatarDef,
                    );
                    triggerCelebration();
                    void saveBuddyState(
                      activeChild,
                      res.next,
                      `Chore Chest opened! +${res.stars}⭐ & a favourite snack! 🎉`,
                    );
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not open chest");
                  }
                }}
                onClaimPaydayParty={() => {
                  try {
                    const res = applyClaimPaydayParty(activeBuddyState);
                    triggerCelebration();
                    void saveBuddyState(
                      activeChild,
                      res.next,
                      `Payday Party! +${res.stars}⭐ & a Weekly Ribbon! 🎀`,
                    );
                  } catch (e) {
                    toast.error(
                      e instanceof Error ? e.message : "Could not celebrate Payday Party",
                    );
                  }
                }}
                onBuyOrEquip={(category, itemId, initialColors) => {
                  try {
                    const next = applyBuyItem(
                      activeBuddyState,
                      category,
                      itemId,
                      new Date(),
                      initialColors,
                    );
                    void saveBuddyState(activeChild, next);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Not enough Care Stars yet!");
                  }
                }}
                onPlaceProp={(propId) => {
                  try {
                    const res = applyPlaceProp(activeBuddyState, propId);
                    void saveBuddyState(activeChild, res.next);
                    return res.placed.uid;
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not place room item");
                    return undefined;
                  }
                }}
                onUpdatePlacedProp={(uid, patch) => {
                  const next = applyUpdatePlacedProp(activeBuddyState, uid, patch);
                  if (patch.colors !== undefined) {
                    saveBuddyStateDebounced(activeChild, next);
                  } else {
                    void saveBuddyState(activeChild, next);
                  }
                }}
                onRemovePlacedProp={(uid) => {
                  void saveBuddyState(activeChild, applyRemovePlacedProp(activeBuddyState, uid));
                }}
                onClearHabitatLayout={() => {
                  void saveBuddyState(
                    activeChild,
                    applyClearHabitatLayout(activeBuddyState),
                    "Cleared room items back to inventory",
                  );
                }}
                onSetWearableColor={(wearableId, zoneId, hex) => {
                  const next = applySetWearableColor(activeBuddyState, wearableId, zoneId, hex);
                  saveBuddyStateDebounced(activeChild, next);
                }}
                onSaveNickname={(nickname) => {
                  void saveBuddyState(
                    activeChild,
                    { ...activeBuddyState, nickname, updatedAt: new Date().toISOString() },
                    nickname ? `Buddy named “${nickname}”!` : "Reset buddy name",
                  );
                }}
                onSwitchAvatar={(val, def) => {
                  void handleSwitchBuddyAvatar(activeChild, val, def);
                }}
                onToggleSound={() => {
                  void saveBuddyState(activeChild, {
                    ...activeBuddyState,
                    soundEnabled: !activeBuddyState.soundEnabled,
                    updatedAt: new Date().toISOString(),
                  });
                }}
                onDismissCelebration={() => {
                  const { pendingCelebration: _cleared, ...rest } = activeBuddyState;
                  triggerCelebration();
                  void saveBuddyState(activeChild, {
                    ...rest,
                    updatedAt: new Date().toISOString(),
                  });
                }}
                onSendSiblingCheer={(toChildId, msg) => {
                  void handleSendSiblingCheer(toChildId, msg);
                }}
                onJumpToChore={(c) => {
                  open("complete", c);
                }}
              />
            )}

          {view === "Overview" && (
            <>
              {isChild &&
                activeChild &&
                activeChildMember &&
                activeBuddyAvatarDef &&
                activeBuddyState && (
                  <BuddyOverviewHero
                    childName={activeChildMember.name}
                    avatarDef={activeBuddyAvatarDef}
                    buddy={activeBuddyState}
                    allBuddies={data.buddies}
                    childChores={activeChildChores}
                    allChores={data.state.chores}
                    siblings={activeSiblings}
                    busy={busy}
                    onPet={() => {
                      void saveBuddyState(activeChild, applyPetBuddy(activeBuddyState));
                    }}
                    onCheckIn={() => {
                      const res = applyDailyCheckIn(activeBuddyState);
                      if (!res.alreadyCheckedIn) {
                        void saveBuddyState(
                          activeChild,
                          res.next,
                          `Daily check-in! +${res.awardedStars}⭐ (${res.next.streakDays}-day streak!)`,
                        );
                      }
                    }}
                    onQuickFeed={(snackId) => {
                      try {
                        const res = applyFeedSnack(activeBuddyState, snackId, activeBuddyAvatarDef);
                        void saveBuddyState(
                          activeChild,
                          res.next,
                          res.isFavorite ? "Favourite snack! Bonus hearts! 💖" : undefined,
                        );
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Could not feed snack");
                      }
                    }}
                    onClaimChest={() => {
                      try {
                        const res = applyClaimDailyChest(
                          activeBuddyState,
                          activeChildChores,
                          activeBuddyAvatarDef,
                        );
                        triggerCelebration();
                        void saveBuddyState(
                          activeChild,
                          res.next,
                          `Chore Chest opened! +${res.stars}⭐ & a favourite snack! 🎉`,
                        );
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Could not open chest");
                      }
                    }}
                    onToggleSound={() => {
                      void saveBuddyState(activeChild, {
                        ...activeBuddyState,
                        soundEnabled: !activeBuddyState.soundEnabled,
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    onDismissCelebration={() => {
                      const { pendingCelebration: _cleared, ...rest } = activeBuddyState;
                      triggerCelebration();
                      void saveBuddyState(activeChild, {
                        ...rest,
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    onOpenBuddyDen={() => setView("My Buddy")}
                  />
                )}

              <section className="weekly-pot-card" aria-label="This week’s earnings pot">
                <div className="weekly-pot-top">
                  <div>
                    <span className="eyebrow">THIS WEEK’S EARNINGS POT</span>
                    <h2>
                      {money(weeklyPot.earnedThisWeek)} earned of {money(weeklyPot.weeklyMax)} max
                    </h2>
                    <p>
                      {weeklyPot.weeklyMax > 0
                        ? weeklyPot.earnedPercent >= 100
                          ? "Amazing teamwork — every penny of this week’s chore pot has been earned!"
                          : `${money(weeklyPot.remainingToEarn)} still up for grabs this week`
                        : "Add weekly or daily chores to build this week’s pocket money pot."}
                    </p>
                  </div>
                  <div className="weekly-pot-pct">
                    <strong>{weeklyPot.earnedPercent}%</strong>
                    <span>{weeklyPot.earnedPercent >= 100 ? "🎉 Full Pot!" : "earned so far"}</span>
                  </div>
                </div>
                <div
                  className="weekly-pot-bar"
                  role="progressbar"
                  aria-valuenow={weeklyPot.earnedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Weekly earnings progress"
                >
                  <div
                    className="weekly-pot-fill-earned"
                    style={{ width: `${weeklyPot.earnedPercent}%` }}
                  />
                  {weeklyPot.pendingPercent > 0 && (
                    <div
                      className="weekly-pot-fill-pending"
                      style={{ width: `${weeklyPot.pendingPercent}%` }}
                    />
                  )}
                </div>
                <div className="weekly-pot-legend">
                  <span className="weekly-pot-pill">
                    <span className="weekly-pot-dot earned" />
                    Earned so far: <strong>{money(weeklyPot.earnedThisWeek)}</strong> (
                    {weeklyPot.earnedPercent}%)
                  </span>
                  <span className="weekly-pot-pill">
                    <span className="weekly-pot-dot pending" />
                    Waiting for approval: <strong>{money(weeklyPot.pendingAmount)}</strong> (
                    {weeklyPot.pendingPercent}%)
                  </span>
                  <span className="weekly-pot-pill">
                    <span className="weekly-pot-dot remaining" />
                    Still up for grabs: <strong>{money(weeklyPot.remainingToEarn)}</strong>
                  </span>
                  {!isChild && children.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="ml-auto"
                      onClick={() => open("budget_split")}
                    >
                      <Sparkles size={14} />{" "}
                      {unpricedChoresCount > 0
                        ? `Auto-split budget (${unpricedChoresCount} unpriced)`
                        : "Auto-split weekly budget"}
                    </Button>
                  )}
                </div>
                {totalOverviewBonus > 0 && (
                  <div className="bonus-pot-banner">
                    <Gift size={16} className="shrink-0" />
                    <span>
                      {isChild ? (
                        <>
                          <strong>Bonus pocket money unlocked!</strong> You can earn +
                          {money(totalOverviewBonus)} extra above your{" "}
                          {money(overviewBonusItems[0]?.baseBudget ?? 0)} weekly budget this week.
                        </>
                      ) : overviewBonusItems.length === 1 ? (
                        <>
                          <strong>Bonus week active:</strong> {overviewBonusItems[0]?.child.name}{" "}
                          can earn +{money(overviewBonusItems[0]?.bonusAmount ?? 0)} extra above
                          their {money(overviewBonusItems[0]?.baseBudget ?? 0)} weekly budget.
                        </>
                      ) : (
                        <>
                          <strong>Bonus week active:</strong> +{money(totalOverviewBonus)} extra
                          across{" "}
                          {overviewBonusItems
                            .map((b) => `${b.child.name} (+${money(b.bonusAmount)})`)
                            .join(", ")}
                          .
                        </>
                      )}
                    </span>
                  </div>
                )}
              </section>

              <section className="stats-grid">
                <div className="stat">
                  <span className="stat-icon mint">
                    <CheckCheck />
                  </span>
                  <span className="stat-label">Chores completed</span>
                  <div className="stat-number">
                    {completed}
                    <small>/ {totalChoresCount}</small>
                  </div>
                  <span className="stat-foot">
                    <span className="text-primary">Lovely progress</span> this week
                  </span>
                </div>
                <div className="stat">
                  <span className="stat-icon amber">
                    <Clock />
                  </span>
                  <span className="stat-label">Waiting for approval</span>
                  <div className="stat-number">
                    {isChild
                      ? filtered.filter((c) => c.status === "pending").length
                      : pending.length}
                    <small>chores</small>
                  </div>
                  <span className="stat-foot">
                    {pending.length ? "A little check goes a long way" : "All caught up!"}
                  </span>
                </div>
                <div className="stat">
                  <span className="stat-icon lavender">
                    <Wallet />
                  </span>
                  <span className="stat-label">
                    {isChild ? "My pocket money" : "Family pocket money"}
                  </span>
                  <div className="stat-number">
                    {money(isChild ? balance(data.state, activeChild) : total)}
                  </div>
                  <span className="stat-foot">Earned with a little elbow grease</span>
                </div>
                <div className="stat">
                  <span className="stat-icon peach">
                    <CalendarDays />
                  </span>
                  <span className="stat-label">Next payday</span>
                  <div className="stat-number">
                    {paydayInfo.isToday ? "Today!" : paydayInfo.label}
                    <small>💸</small>
                  </div>
                  <span className="stat-foot">{paydayInfo.scheduleText}</span>
                </div>
              </section>

              <div className="overview-grid">
                <div className="left-column">
                  {!isChild && (
                    <section className="approval-section">
                      <div className="section-heading">
                        <h2>
                          <span className="heading-icon amber">
                            <Clock size={17} />
                          </span>
                          Ready for your thumbs up{" "}
                          <span className="count-badge">{pending.length}</span>
                        </h2>
                        <span className="tiny-label">A little encouragement matters</span>
                      </div>
                      {pending.length === 0 ? (
                        <div className="empty-state">
                          <CheckCheck /> All caught up. Great teamwork!
                        </div>
                      ) : (
                        pending.map((c) => {
                          const catInfo = getChoreCategoryInfo(resolveChoreCategory(c));
                          return (
                            <div className="approval-card" key={c.id}>
                              <div className="approval-main">
                                <ChoreIconBox chore={c} />
                                <div className="flex-1">
                                  <strong>{c.title}</strong>
                                  <div className="approval-detail">
                                    <span className={`chore-cat-pill cat-${catInfo.id}`}>
                                      {catInfo.emoji} {catInfo.shortLabel}
                                    </span>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <AvatarBadge
                                        avatar={member(c.childId)?.avatar}
                                        name={member(c.childId)?.name}
                                        wearables={wearablesFor(c.childId)}
                                        wearableColors={wearableColorsFor(c.childId)}
                                        size="xs"
                                      />
                                      {member(c.childId)?.name}
                                    </span>
                                    <span>·</span> Ready for review{" "}
                                    {c.proof && <Camera size={13} />}
                                    {choreScheduledDaysCount(c) > 1 &&
                                      choreRewardMode(c) === "all_days" && (
                                        <span>
                                          · Day {(c.completedDays?.length ?? 0) + 1} of{" "}
                                          {choreScheduledDaysCount(c)}
                                        </span>
                                      )}
                                  </div>
                                </div>
                                <span className="money-tag">{money(c.value)}</span>
                              </div>
                              <div className="approval-actions">
                                <Button variant="ghost" size="sm" onClick={() => open("review", c)}>
                                  <Camera /> {c.proof ? "View photo proof" : "Review chore"}
                                </Button>
                                <div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => open("reject", c)}
                                  >
                                    <X />
                                    Not quite
                                  </Button>
                                  <Button
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => act("approve", { id: c.id })}
                                  >
                                    <Check />
                                    Approve
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </section>
                  )}

                  <section className="today-section">
                    <div className="section-heading">
                      <h2>
                        {isChild ? "Your missions today" : "Today’s chores"}{" "}
                        <span className="sun">☀️</span>
                      </h2>
                      <span className="tiny-label">
                        {new Date().toLocaleDateString("en-GB", {
                          weekday: "long",
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    </div>
                    {!isChild && (
                      <div className="filter-tabs">
                        <Button
                          variant="ghost"
                          className={child === "all" ? "selected" : ""}
                          onClick={() => setChild("all")}
                        >
                          Everyone
                        </Button>
                        {children.map((m) => (
                          <Button
                            variant="ghost"
                            key={m.id}
                            className={child === m.id ? "selected" : ""}
                            onClick={() => setChild(m.id)}
                          >
                            <AvatarBadge
                              avatar={m.avatar}
                              name={m.name}
                              wearables={wearablesFor(m.id)}
                              wearableColors={wearableColorsFor(m.id)}
                              size="xs"
                            />{" "}
                            {m.name}
                          </Button>
                        ))}
                      </div>
                    )}
                    <div className="chore-list">
                      {todays.length ? (
                        todays.map(choreRow)
                      ) : (
                        <div className="empty-state">
                          No chores scheduled today. Enjoy a little family time!
                        </div>
                      )}
                    </div>
                    <Button variant="link" className="all-chores" onClick={() => setView("Chores")}>
                      See all chores <ChevronRight />
                    </Button>
                  </section>
                </div>

                <div className="right-column">
                  <section className="children-section">
                    <div className="section-heading">
                      <h2>{isChild ? "Your pocket money" : "Little helpers, big wins"}</h2>
                      <Heart size={17} className="text-primary" />
                    </div>
                    {children
                      .filter((c) => !isChild || c.id === activeChild)
                      .map((m) => {
                        const childPot = childWeeklySummary(fullData.state, m.id);
                        const childBonus = childWeeklyBonusInfo(data.state, data.config, m.id);
                        const bDef = resolveBuddyAvatarForChild(m.avatar, m.id);
                        const bState = normalizeBuddyState(data.buddies?.[m.id], bDef);
                        const bRank = computeBondRank(bState.xp);
                        const bLive = computeLiveBuddyStats(bState);
                        return (
                          <div
                            className={`child-card child-theme-${m.themeColor ?? "sunset"}`}
                            key={m.id}
                          >
                            <div className="child-top">
                              <AvatarBadge
                                avatar={m.avatar}
                                name={m.name}
                                wearables={wearablesFor(m.id)}
                                wearableColors={wearableColorsFor(m.id)}
                                size="lg"
                                className="child-avatar"
                              />
                              <div className="flex-1">
                                <strong>{m.name}</strong>
                                <p>
                                  {
                                    data.state.chores.filter(
                                      (c) => c.childId === m.id && c.status === "approved",
                                    ).length
                                  }{" "}
                                  chores completed this week
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                                  <span className="buddy-parent-pill">
                                    {bRank.badge} Lv {bRank.level} · ⭐ {bState.stars}
                                  </span>
                                  {bState.streakDays > 0 && (
                                    <span className="buddy-parent-pill">
                                      🔥 {bState.streakDays}d
                                    </span>
                                  )}
                                  <span className="buddy-parent-pill">
                                    {bLive.vitalityState === "sleepy" ? "😴 Sleepy" : "💖 Happy"}
                                  </span>
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`View ${m.name}'s pocket money`}
                                onClick={() => {
                                  setChild(m.id);
                                  setView("Pocket money");
                                }}
                              >
                                <ArrowUpRight />
                              </Button>
                            </div>
                            <div className="child-balance">
                              <span>Pocket money balance</span>
                              <strong>{money(balance(data.state, m.id))}</strong>
                            </div>
                            <div className="child-weekly-pot">
                              <div className="goal-caption">
                                <span>🪙 This week’s pot</span>
                                <span>
                                  {money(childPot.earnedThisWeek)} / {money(childPot.weeklyMax)} (
                                  {childPot.earnedPercent}%)
                                </span>
                              </div>
                              <div className="weekly-pot-bar mini">
                                <div
                                  className="weekly-pot-fill-earned"
                                  style={{ width: `${childPot.earnedPercent}%` }}
                                />
                                {childPot.pendingPercent > 0 && (
                                  <div
                                    className="weekly-pot-fill-pending"
                                    style={{ width: `${childPot.pendingPercent}%` }}
                                  />
                                )}
                              </div>
                              {childBonus.hasBonus && (
                                <div className="bonus-child-badge">
                                  <Gift size={12} />
                                  <span>
                                    Includes +{money(childBonus.bonusAmount)} bonus above{" "}
                                    {money(childBonus.baseBudget)} budget
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="child-goal">
                              {data.state.goals
                                .filter((g) => g.childId === m.id)
                                .slice(0, 1)
                                .map((g) => (
                                  <div key={g.id}>
                                    <div className="goal-caption">
                                      <span>
                                        {g.emoji} Saving for {g.title}
                                      </span>
                                      <span>{Math.round((g.saved / g.target) * 100)}%</span>
                                    </div>
                                    <progress max={g.target} value={g.saved} />
                                    <div className="goal-amount">
                                      {money(g.saved)} of {money(g.target)}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    {children.length === 0 && !isChild && (
                      <div className="empty-state">
                        Add your first child in Our family to start tracking pocket money.
                      </div>
                    )}
                  </section>

                  <section className="piggy-banner">
                    <img
                      src="/piggy-bank.webp"
                      alt="Pink piggy bank with gold coins and a growing sprout"
                    />
                    <div>
                      <span className="piggy-eyebrow">SMALL SAVINGS, BIG DREAMS</span>
                      <h3>
                        A little today.
                        <br />A lot tomorrow.
                      </h3>
                      <p>Watch their good habits grow.</p>
                      <Button variant="link" onClick={() => setView("Pocket money")}>
                        Explore savings goals <ArrowUpRight />
                      </Button>
                    </div>
                  </section>

                  {!isChild && !inKidMode && children.length > 0 && (
                    <WeeklyFamilyRecapCard
                      family={fullData}
                      paydayLabel={paydayInfo.scheduleText}
                      onOpenPayday={() => setView("Pocket money")}
                    />
                  )}
                </div>
              </div>
            </>
          )}

          {(view === "Chores" || view === "Weekly schedule") && (
            <section className="full-section">
              <div className="section-heading">
                <h2>{view === "Chores" ? "The family chore board" : "A week of little wins"}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {!isChild && children.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => setPlanWizardOpen(true)}
                    >
                      <Sparkles size={14} /> Plan a week of chores
                    </Button>
                  )}
                  {!isChild && children.length > 0 && data.state.chores.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => open("budget_split")}
                    >
                      <Sparkles size={14} /> Auto-split budget
                    </Button>
                  )}
                  {!isChild && filtered.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        setClearScope(child);
                        open("clear_chores");
                      }}
                    >
                      <Trash2 size={14} />{" "}
                      {child === "all"
                        ? "Remove all chores"
                        : `Remove ${member(child)?.name ?? "their"}’s chores`}
                    </Button>
                  )}
                  {!isChild && hasApprovedRecurring && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => act("reset_chore", { all: true })}
                    >
                      <RotateCcw size={14} /> Reset completed weekly chores
                    </Button>
                  )}
                  {!isChild && (
                    <select
                      aria-label="Filter child"
                      value={child}
                      onChange={(e) => setChild(e.target.value)}
                    >
                      <option value="all">Everyone</option>
                      {children.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
              <div className="cat-filter-bar mb-4" aria-label="Filter by chore type">
                <button
                  type="button"
                  className={`cat-filter-chip ${categoryFilter === "all" ? "active" : ""}`}
                  onClick={() => setCategoryFilter("all")}
                >
                  All types ({filtered.length})
                </button>
                {CHORE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`cat-filter-chip cat-${cat.id} ${
                      categoryFilter === cat.id ? "active" : ""
                    }`}
                    onClick={() => setCategoryFilter(cat.id)}
                  >
                    {cat.emoji} {cat.shortLabel} (
                    {filtered.filter((c) => resolveChoreCategory(c) === cat.id).length})
                  </button>
                ))}
              </div>
              {view === "Weekly schedule" && (
                <div className="week-tabs">
                  {days.map((d, i) => (
                    <Button
                      variant={day === i ? "default" : "ghost"}
                      key={d}
                      onClick={() => setDay(i)}
                    >
                      {d}
                      <small>
                        {categoryFiltered.filter((c) => isChoreScheduledOnDay(c, i)).length}
                      </small>
                    </Button>
                  ))}
                </div>
              )}
              {(view === "Chores" ? categoryFiltered : todaysByCategory).map(choreRow)}
              {(view === "Chores" ? categoryFiltered : todaysByCategory).length === 0 && (
                <div className="empty-state">
                  Your chore board is ready for its first little mission.
                </div>
              )}
            </section>
          )}

          {view === "Pocket money" && (
            <>
              <div className="payday-bar">
                <div>
                  <strong>{paydayInfo.scheduleText}</strong>
                  <span>
                    Savings goals track what’s set aside independently and stay safe after payday.
                  </span>
                </div>
                {!isChild && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter child pocket money"
                      className="inline-select"
                      value={child}
                      onChange={(e) => setChild(e.target.value)}
                    >
                      <option value="all">Everyone</option>
                      {children.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <Button variant="outline" size="sm" onClick={() => open("budget_split")}>
                      <Sparkles size={14} /> Auto-split budget
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => open("payday")}>
                      <CalendarDays size={14} /> Change payday
                    </Button>
                  </div>
                )}
              </div>

              <section className="money-grid">
                {children
                  .filter((m) =>
                    isChild ? m.id === activeChild : child === "all" || child === m.id,
                  )
                  .map((m) => {
                    const summary = childWeeklySummary(fullData.state, m.id);
                    return (
                      <div
                        className={`pay-card child-theme-${m.themeColor ?? "sunset"}`}
                        key={m.id}
                      >
                        <div className="flex items-center gap-3">
                          <AvatarBadge
                            avatar={m.avatar}
                            name={m.name}
                            wearables={wearablesFor(m.id)}
                            wearableColors={wearableColorsFor(m.id)}
                            size="lg"
                            className="child-avatar"
                          />
                          <div>
                            <h2>{m.name}’s payday summary</h2>
                            <p className="m-0 text-xs text-muted-foreground">
                              {paydayInfo.scheduleText}
                            </p>
                          </div>
                        </div>

                        <div className="summary-breakdown">
                          <div className="summary-cell">
                            <span>Earned this week</span>
                            <strong>{money(summary.earnedThisWeek)}</strong>
                          </div>
                          <div className="summary-cell">
                            <span>Awaiting approval</span>
                            <strong>
                              {money(summary.pendingAmount)} ({summary.pendingCount})
                            </strong>
                          </div>
                          <div className="summary-cell">
                            <span>Paid out this week</span>
                            <strong>{money(summary.paidThisWeek)}</strong>
                          </div>
                          <div className="summary-cell highlight">
                            <span>Unpaid balance due</span>
                            <strong>{money(summary.unpaidBalance)}</strong>
                          </div>
                        </div>

                        {!isChild && (
                          <Button
                            disabled={busy || summary.unpaidBalance <= 0}
                            onClick={() => {
                              setChild(m.id);
                              open("pay");
                            }}
                          >
                            <Check />
                            Mark as paid ({money(summary.unpaidBalance)})
                          </Button>
                        )}
                      </div>
                    );
                  })}
              </section>

              <section className="full-section">
                <div className="section-heading">
                  <h2>
                    <Target /> Savings goals
                  </h2>
                  {(isChild || children.length > 0) && (
                    <Button variant="outline" onClick={() => open("goal")}>
                      <Plus />
                      New goal
                    </Button>
                  )}
                </div>
                <div className="goals-grid">
                  {visibleGoals.map((g) => {
                      const pct = Math.min(
                        100,
                        Math.round((g.saved / Math.max(1, g.target)) * 100),
                      );
                      const reached = g.achieved || g.saved >= g.target;
                      return (
                        <div className={`goal-card ${reached ? "goal-reached" : ""}`} key={g.id}>
                          <div className="flex items-start justify-between gap-2">
                            <span className="goal-emoji">{g.emoji}</span>
                            <div className="flex items-center gap-1">
                              {reached && (
                                <span className="goal-badge">
                                  <Trophy size={12} /> Goal Reached!
                                </span>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${g.title}`}
                                onClick={() => open("edit_goal", g)}
                              >
                                <Pencil size={14} />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${g.title}`}
                                disabled={busy}
                                onClick={() => act("delete_goal", { id: g.id })}
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </div>
                          <h3>{g.title}</h3>
                          <p>
                            {member(g.childId)?.name}’s savings tracker · {pct}%
                          </p>
                          <progress max={g.target} value={g.saved} />
                          <div className="goal-caption">
                            <strong>{money(g.saved)}</strong>
                            <span>of {money(g.target)}</span>
                          </div>
                          <div className="goal-actions">
                            {!reached && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => open("allocate", g)}
                              >
                                <Plus size={13} /> Add savings
                              </Button>
                            )}
                            {g.saved > 0 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => open("withdraw_goal", g)}
                              >
                                <Minus size={13} /> Take out
                              </Button>
                            )}
                            {!reached && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => {
                                  if (g.saved < g.target) {
                                    open("confirm_achieve_goal", g);
                                  } else {
                                    void act("achieve_goal", { id: g.id });
                                  }
                                }}
                              >
                                <Trophy size={13} /> Mark achieved
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
                {visibleGoals.length === 0 && (
                  <div className="empty-state">Every big dream starts with a little goal.</div>
                )}
              </section>

              <section className="full-section">
                <h2>Activity & earnings</h2>
                <div className="ledger">
                  {[...data.state.ledger]
                    .reverse()
                    .filter((e) =>
                      isChild ? e.childId === activeChild : child === "all" || e.childId === child,
                    )
                    .map((e) => (
                      <div key={e.id}>
                        <span className="heading-icon mint">
                          {e.type === "payment" ? <Wallet size={16} /> : <Check size={16} />}
                        </span>
                        <div className="flex-1">
                          <strong>{e.title}</strong>
                          <small>
                            {member(e.childId)?.name} ·{" "}
                            {new Date(e.date).toLocaleDateString("en-GB")}
                          </small>
                        </div>
                        <strong className={e.amount > 0 ? "text-primary" : ""}>
                          {e.amount > 0 ? "+" : ""}
                          {money(e.amount)}
                        </strong>
                      </div>
                    ))}
                </div>
              </section>
            </>
          )}

          {view === "Our family" && (
            <section className="full-section">
              <div className="section-heading">
                <h2>{data.name}</h2>
                {!isChild && (
                  <Button onClick={() => open("invite")}>
                    <Plus />
                    Add or invite member
                  </Button>
                )}
              </div>
              <div className="family-grid">
                {data.members.map((m) => (
                  <div
                    className={`member-card ${m.role === "child" ? `child-theme-${m.themeColor ?? "sunset"}` : ""}`}
                    key={m.id}
                  >
                    <div className="flex items-start justify-between">
                      <AvatarBadge
                        avatar={m.avatar}
                        name={m.name}
                        wearables={wearablesFor(m.id)}
                        wearableColors={wearableColorsFor(m.id)}
                        size="lg"
                        className="child-avatar"
                      />
                      {!isChild && m.isManaged && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${m.name}`}
                          disabled={busy}
                          onClick={() => {
                            setChildToRemove(m);
                            open("confirm_remove_child");
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </div>
                    <h3>{m.name}</h3>
                    <p>
                      {m.role === "child"
                        ? m.isManaged
                          ? "Little helper · Kid Mode"
                          : "Little helper · Own device"
                        : m.role === "co_parent"
                          ? "Co-parent"
                          : "Primary parent"}
                    </p>
                    {!isChild && m.role === "child" && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {CHILD_THEMES.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            disabled={busy}
                            title={`Set ${m.name}'s colour to ${t.label}`}
                            aria-label={`Set ${m.name}'s colour to ${t.label}`}
                            className={`theme-swatch-dot cursor-pointer border-2 ${
                              (m.themeColor ?? "sunset") === t.id
                                ? "border-foreground scale-110"
                                : "border-white/80"
                            }`}
                            style={{ backgroundColor: t.swatch, width: 18, height: 18 }}
                            onClick={() =>
                              act("set_child_theme", {
                                childId: m.id,
                                themeColor: t.id,
                              })
                            }
                          />
                        ))}
                      </div>
                    )}
                    {!isChild && m.isManaged && m.inviteCode && (
                      <div className="mt-2 flex items-center gap-2 text-xs">
                        <span className="code-pill">{m.inviteCode}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => shareInvite(m.inviteCode!, "whatsapp", m.email ?? "")}
                        >
                          <MessageCircle size={13} /> Share
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {!isChild && (data.config?.pendingInvites?.length ?? 0) > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3">Pending invites</h3>
                  <div className="added-list">
                    {(data.config?.pendingInvites ?? []).map((inv) => (
                      <div className="added-chip" key={inv.id}>
                        <div className="min-w-0 flex-1">
                          <strong>
                            {inv.name} ({inv.role === "co_parent" ? "Co-parent" : "Child"})
                          </strong>
                          <small>
                            {inv.email || "Share link or code"} · Code: <strong>{inv.code}</strong>
                          </small>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => shareInvite(inv.code, "whatsapp", inv.email ?? "")}
                        >
                          <MessageCircle size={13} /> WhatsApp
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => shareInvite(inv.code, "email", inv.email ?? "")}
                        >
                          <Mail size={13} /> Email
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!isChild && (
                <div className="family-code">
                  <QRCodeSVG value={`${familyInviteOrigin}/auth?code=${data.code}`} size={100} />
                  <div className="flex-1">
                    <h3>Everyone belongs here</h3>
                    <p>Your family’s quick child invite code</p>
                    <div className="flex items-center gap-2">
                      <strong>{data.code}</strong>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Copy family code"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(data.code)
                            .then(() => toast.success("Family code copied"))
                        }
                      >
                        <Copy />
                      </Button>
                    </div>
                    <div className="share-buttons mt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => shareInvite(data.code, "whatsapp")}
                      >
                        <MessageCircle size={14} /> WhatsApp
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => shareInvite(data.code, "native")}
                      >
                        <Share2 size={14} /> Share
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => shareInvite(data.code, "email")}
                      >
                        <Mail size={14} /> Email
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {!isChild && (
                <AndroidDownloadCard showQr title="Install Chorepot on Android phones & tablets" />
              )}
            </section>
          )}

          {!isBuddyStudio && (
            <footer className="dashboard-footer">
              <span>
                <Sprout size={14} /> Made for little wins and happy families.
              </span>
              <span>
                All amounts in GBP (£) <span className="footer-dot">·</span> A little better,
                together.
              </span>
            </footer>
          )}
        </main>
      </div>

      {!isChild && (
        <ChorePlanWizard
          open={planWizardOpen}
          onOpenChange={setPlanWizardOpen}
          childMembers={children}
          chores={data.state.chores}
          savedBudgets={data.config?.weeklyBudgets}
          busy={busy}
          onApply={(plan) => act("apply_chore_plan", plan)}
        />
      )}

      <Dialog
        open={modal !== null}
        onOpenChange={(v) => {
          if (!v) setModal(null);
        }}
      >
        <DialogContent
          className={
            modal === "budget_split" || modal === "invite" || (modal === "settings" && isChild)
              ? "family-dialog family-dialog-wide"
              : "family-dialog"
          }
        >
          <DialogHeader>
            <DialogTitle>
              {modal === "unlock_pin" && !data.config?.parentPin
                ? "Grown-up check"
                : (modalTitles[modal ?? ""] ?? "")}
            </DialogTitle>
            <DialogDescription>
              {modal === "invite"
                ? "Add a child directly for Kid Mode, or create an invite link for their own device."
                : modal === "complete"
                  ? "Your parent will give it a thumbs up before you earn your pocket money."
                    : modal === "unlock_pin"
                      ? data.config?.parentPin
                        ? pendingModeTarget
                          ? "Enter your 4-digit Parent PIN to switch profiles."
                          : "Enter your 4-digit Parent PIN to return to Parent view."
                        : "Quick grown-up check before switching out of Kid Mode."
                      : modal === "clear_chores"
                        ? "This can’t be undone, so check before you confirm."
                        : modal === "confirm_remove_child"
                          ? "Removing a child profile permanently erases their chores, pocket-money history, and Buddy items."
                          : modal === "confirm_achieve_goal"
                            ? "This goal still has some left to save — mark it reached now?"
                            : modal === "budget_split"
                              ? "Set a weekly pocket money budget per child and Chorepot will split it to the exact penny by priority and weekly frequency."
                              : "Little steps, happy families."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="dialog-form">
            {modal === "unlock_pin" && (
              <>
                {data.config?.parentPin ? (
                  <label>
                    4-digit Parent PIN
                    <Input
                      inputMode="numeric"
                      type="password"
                      maxLength={4}
                      required
                      autoFocus
                      placeholder="••••"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    />
                  </label>
                ) : (
                  <label>
                    What is {parentGateQuestion.a} × {parentGateQuestion.b}?
                    <Input
                      inputMode="numeric"
                      maxLength={3}
                      required
                      autoFocus
                      placeholder="Type the answer"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    />
                  </label>
                )}
                <Button>
                  <Lock size={14} /> Unlock Parent view
                </Button>
              </>
            )}

            {(modal === "chore" || modal === "edit_chore") && (
              <>
                {modal === "chore" && (
                  <div className="mode-toggle-grid" role="tablist" aria-label="Chore creation mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={choreModalTab === "form"}
                      className={`mode-card ${choreModalTab === "form" ? "active" : ""}`}
                      onClick={() => setChoreModalTab("form")}
                    >
                      <Pencil size={16} />
                      <div>
                        <strong>Custom chore</strong>
                        <span>Create from scratch or tweak details</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={choreModalTab === "library"}
                      className={`mode-card ${choreModalTab === "library" ? "active" : ""}`}
                      onClick={() => setChoreModalTab("library")}
                    >
                      <Sparkles size={16} />
                      <div>
                        <strong>Browse chore ideas ({STARTER_CHORES.length})</strong>
                        <span>Flats, houses, pets & life skills</span>
                      </div>
                    </button>
                  </div>
                )}

                {modal === "chore" && choreModalTab === "library" ? (
                  <>
                    <div className="relative">
                      <Search
                        size={15}
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        className="pl-9"
                        placeholder="Search chore ideas (e.g. flat, recycling, reading, bed...)"
                        value={librarySearch}
                        onChange={(e) => setLibrarySearch(e.target.value)}
                      />
                    </div>
                    <div className="cat-filter-bar">
                      <button
                        type="button"
                        className={`cat-filter-chip ${libraryCategory === "all" ? "active" : ""}`}
                        onClick={() => setLibraryCategory("all")}
                      >
                        All ({STARTER_CHORES.length})
                      </button>
                      {CHORE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          className={`cat-filter-chip cat-${cat.id} ${
                            libraryCategory === cat.id ? "active" : ""
                          }`}
                          onClick={() => setLibraryCategory(cat.id)}
                        >
                          {cat.emoji} {cat.shortLabel}
                        </button>
                      ))}
                    </div>
                    <div className="idea-library-list">
                      {STARTER_CHORES.filter((tpl) => {
                        if (libraryCategory !== "all" && tpl.choreCategory !== libraryCategory) {
                          return false;
                        }
                        const q = librarySearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          tpl.title.toLowerCase().includes(q) ||
                          tpl.description.toLowerCase().includes(q) ||
                          tpl.category.toLowerCase().includes(q)
                        );
                      }).map((tpl) => {
                        const catInfo = getChoreCategoryInfo(tpl.choreCategory);
                        const tplDaysCount =
                          tpl.frequency === "daily"
                            ? 7
                            : tpl.frequency === "once"
                              ? 1
                              : tpl.days.length;
                        const tplSchedule =
                          tpl.frequency === "daily"
                            ? "Every day"
                            : tpl.frequency === "once"
                              ? "One-off bonus"
                              : tplDaysCount > 1
                                ? `${tpl.days.map((d) => days[d]).join(", ")}`
                                : `Weekly · ${days[tpl.day] ?? "Mon"}`;
                        return (
                          <div className="idea-card" key={tpl.key}>
                            <div className="flex items-start gap-2.5">
                              <ChoreIcon chore={tpl} className="idea-chore-icon" />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <strong className="text-sm">{tpl.title}</strong>
                                  <span className={`chore-cat-pill cat-${catInfo.id}`}>
                                    {catInfo.emoji} {catInfo.shortLabel}
                                  </span>
                                  <span className="chore-priority-pill">
                                    {getChorePriorityInfo(resolveChorePriority(tpl)).stars}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {tpl.description}
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                                  <span>{tplSchedule}</span>
                                  <span>·</span>
                                  <span className="text-primary">
                                    {tplDaysCount > 1 && tpl.rewardMode === "all_days"
                                      ? `${money(tpl.value)} (all ${tplDaysCount} days)`
                                      : tplDaysCount > 1
                                        ? `${money(tpl.value)}/day`
                                        : money(tpl.value)}
                                  </span>
                                </div>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => applyChoreTemplate(tpl)}
                              >
                                Use idea
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    {modal === "edit_chore" &&
                      selected &&
                      "status" in selected &&
                      selected.status === "pending" && (
                        <p className="text-xs text-muted-foreground">
                          Title, assignee, and reward can’t be changed while waiting for approval.
                        </p>
                      )}
                    <div>
                      <span className="field-label">Chore type</span>
                      <div className="cat-picker-grid">
                        {CHORE_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            className={`cat-pick-btn cat-${cat.id} ${
                              choreCategoryState === cat.id ? "active" : ""
                            }`}
                            onClick={() => setChoreCategoryState(cat.id)}
                          >
                            <span>{cat.emoji}</span>
                            <strong>{cat.shortLabel}</strong>
                          </button>
                        ))}
                      </div>
                    </div>
                    <label>
                      Chore name
                      <Input
                        name="title"
                        value={choreTitleState}
                        onChange={(e) => setChoreTitleState(e.target.value)}
                        disabled={
                          modal === "edit_chore" &&
                          selected !== null &&
                          "status" in selected &&
                          selected.status === "pending"
                        }
                        placeholder="e.g. Tidy your bedroom"
                        required
                        maxLength={100}
                      />
                    </label>
                    <label>
                      Notes / instructions (optional)
                      <Input
                        name="description"
                        value={choreDescState}
                        onChange={(e) => setChoreDescState(e.target.value)}
                        placeholder="e.g. Put books back on the shelf"
                        maxLength={200}
                      />
                    </label>
                    <label>
                      Little helper
                      <select
                        name="childId"
                        value={choreChildIdState}
                        onChange={(e) => setChoreChildIdState(e.target.value)}
                        disabled={
                          modal === "edit_chore" &&
                          selected !== null &&
                          "status" in selected &&
                          selected.status === "pending"
                        }
                        required
                      >
                        {children.map((m) => (
                          <option value={m.id} key={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <ChoreIconPicker
                      value={choreEmojiState}
                      onChange={setChoreEmojiState}
                      defaultCategory={choreCategoryState}
                    />

                    <label>
                      Schedule frequency
                      <select
                        value={choreFrequency}
                        onChange={(e) => setChoreFrequency(e.target.value as ChoreFrequency)}
                      >
                        <option value="weekly">Weekly on selected day(s)</option>
                        <option value="daily">Every day (Mon–Sun)</option>
                        <option value="once">One-off / Bonus chore</option>
                      </select>
                    </label>

                    {choreFrequency === "weekly" && (
                      <div>
                        <span className="field-label">Days of the week</span>
                        <div className="day-picker">
                          {days.map((d, idx) => (
                            <button
                              key={d}
                              type="button"
                              className={`day-chip ${choreDays.includes(idx) ? "active" : ""}`}
                              onClick={() => toggleChoreDay(idx)}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {choreFrequency === "once" && (
                      <label>
                        Day for this bonus chore
                        <select
                          name="singleDay"
                          value={choreDays[0] ?? today()}
                          onChange={(e) => setChoreDays([Number(e.target.value)])}
                        >
                          {fullDays.map((d, idx) => (
                            <option key={d} value={idx}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <div>
                      <span className="field-label">
                        Priority / importance (for auto-splitting budget)
                      </span>
                      <div className="cat-picker-grid">
                        {CHORE_PRIORITIES.map((p) => (
                          <button
                            key={p.level}
                            type="button"
                            className={`cat-pick-btn prio-btn ${
                              chorePriorityState === p.level ? "active" : ""
                            }`}
                            onClick={() => setChorePriorityState(p.level)}
                          >
                            <span>{p.stars}</span>
                            <div>
                              <strong>{p.shortLabel}</strong>
                              <small className="block text-[11px] text-muted-foreground">
                                {p.description}
                              </small>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label>
                        Reward (£ — leave £0.00 to auto-split later)
                        <Input
                          name="value"
                          type="number"
                          min="0"
                          max="1000"
                          step="0.01"
                          value={choreValueStr}
                          disabled={
                            modal === "edit_chore" &&
                            selected !== null &&
                            "status" in selected &&
                            selected.status === "pending"
                          }
                          onChange={(e) => setChoreValueStr(e.target.value)}
                          required
                        />
                      </label>
                      <div className="preset-row mt-2">
                        <button
                          type="button"
                          className={`preset-chip ${Number(choreValueStr) === 0 ? "active-zero" : ""}`}
                          disabled={
                            modal === "edit_chore" &&
                            selected !== null &&
                            "status" in selected &&
                            selected.status === "pending"
                          }
                          onClick={() => setChoreValueStr("0.00")}
                        >
                          ✨ £0 (Auto-split later)
                        </button>
                        {rewardPresets.map((p) => (
                          <button
                            key={p}
                            type="button"
                            className="preset-chip"
                            disabled={
                              modal === "edit_chore" &&
                              selected !== null &&
                              "status" in selected &&
                              selected.status === "pending"
                            }
                            onClick={() => setChoreValueStr((p / 100).toFixed(2))}
                          >
                            {money(p)}
                          </button>
                        ))}
                      </div>
                    </div>

                    {isMultiDayForm && (
                      <div>
                        <span className="field-label">How is this reward paid?</span>
                        <div className="mode-toggle-grid">
                          <button
                            type="button"
                            disabled={
                              modal === "edit_chore" &&
                              selected !== null &&
                              "status" in selected &&
                              selected.status === "pending"
                            }
                            className={`mode-card ${choreRewardModeState === "per_day" ? "active" : ""}`}
                            onClick={() => setChoreRewardModeState("per_day")}
                          >
                            <div>
                              <strong>Paid each day it’s done</strong>
                              <span>
                                {money(formRewardPreviewPence)} per day ·{" "}
                                {money(formRewardPreviewPence * formScheduledDaysCount)}/week max
                              </span>
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={
                              modal === "edit_chore" &&
                              selected !== null &&
                              "status" in selected &&
                              selected.status === "pending"
                            }
                            className={`mode-card ${choreRewardModeState === "all_days" ? "active" : ""}`}
                            onClick={() => setChoreRewardModeState("all_days")}
                          >
                            <div>
                              <strong>Single payment when all days are done</strong>
                              <span>
                                Complete all {formScheduledDaysCount} days to earn{" "}
                                {money(formRewardPreviewPence)} total
                              </span>
                            </div>
                          </button>
                        </div>
                      </div>
                    )}

                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={choreRequirePhoto}
                        onChange={(e) => setChoreRequirePhoto(e.target.checked)}
                      />
                      Require photo proof when marking done
                    </label>

                    {!children.length && (
                      <p className="text-destructive text-sm">
                        Add a child in Our family before creating chores.
                      </p>
                    )}
                    <Button disabled={busy || !children.length}>
                      {modal === "edit_chore" ? (
                        <>
                          <Check /> Save changes
                        </>
                      ) : (
                        <>
                          <Plus /> Create chore
                        </>
                      )}
                    </Button>
                  </>
                )}
              </>
            )}

            {modal === "budget_split" && (
              <>
                {hasExistingPricedChores && (
                  <div className="overwrite-notice-box">
                    <strong>Some chores already have monetary values</strong>
                    <p>Choose whether to overwrite them or only price your £0.00 chores:</p>
                    <div className="mode-toggle-grid">
                      <button
                        type="button"
                        className={`mode-card ${splitMode === "overwrite_all" ? "active" : ""}`}
                        onClick={() => {
                          setSplitMode("overwrite_all");
                          setSplitOverwriteConfirmed(false);
                        }}
                      >
                        <div>
                          <strong>Overwrite all chores</strong>
                          <span>
                            Recalculate every unlocked chore from each child’s weekly budget
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className={`mode-card ${splitMode === "unpriced_only" ? "active" : ""}`}
                        onClick={() => setSplitMode("unpriced_only")}
                      >
                        <div>
                          <strong>Only price £0.00 chores</strong>
                          <span>
                            Keep existing prices locked & split remainder ({unpricedChoresCount}{" "}
                            unpriced)
                          </span>
                        </div>
                      </button>
                    </div>
                    {splitMode === "overwrite_all" && (
                      <label className="checkbox-label mt-3">
                        <input
                          type="checkbox"
                          checked={splitOverwriteConfirmed}
                          onChange={(e) => setSplitOverwriteConfirmed(e.target.checked)}
                        />
                        <span>
                          Yes, overwrite unlocked chore prices with this split (pinned locks stay
                          kept)
                        </span>
                      </label>
                    )}
                  </div>
                )}

                {children.map((c) => {
                  const childChores = data.state.chores.filter((ch) => ch.childId === c.id);
                  const budgetPence = Math.max(
                    0,
                    Math.round((Number(splitBudgetsStr[c.id]) || 0) * 100),
                  );
                  const splitRes = calculateChildBudgetSplit(
                    data.state.chores,
                    c.id,
                    budgetPence,
                    splitMode,
                    splitPriorities,
                    splitManualLocks,
                  );
                  const childManualIds = childChores
                    .filter((ch) => ch.id in splitManualLocks)
                    .map((ch) => ch.id);
                  const overBudgetPence = Math.max(
                    0,
                    splitRes.allocatedWeeklyTotalPence - budgetPence,
                  );
                  return (
                    <div
                      className={`budget-split-child child-theme-${c.themeColor ?? "sunset"}`}
                      key={c.id}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <AvatarBadge
                            avatar={c.avatar}
                            name={c.name}
                            wearables={wearablesFor(c.id)}
                            wearableColors={wearableColorsFor(c.id)}
                            size="md"
                          />
                          <div>
                            <strong className="text-base">{c.name}’s weekly budget</strong>
                            <small className="block text-xs text-muted-foreground">
                              {childChores.length} chores · Allocated:{" "}
                              <strong>{money(splitRes.allocatedWeeklyTotalPence)}</strong> of{" "}
                              <strong>{money(budgetPence)}</strong>
                              {overBudgetPence > 0 ? ` (+${money(overBudgetPence)} over)` : ""}
                            </small>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">£</span>
                          <Input
                            type="number"
                            min="0"
                            max="500"
                            step="0.01"
                            className="w-28"
                            aria-label={`${c.name} weekly budget`}
                            value={splitBudgetsStr[c.id] ?? "5.00"}
                            onChange={(e) =>
                              setSplitBudgetsStr((prev) => ({
                                ...prev,
                                [c.id]: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div className="preset-row mt-2">
                        {[300, 500, 750, 1000].map((p) => (
                          <button
                            key={p}
                            type="button"
                            className="preset-chip"
                            onClick={() =>
                              setSplitBudgetsStr((prev) => ({
                                ...prev,
                                [c.id]: (p / 100).toFixed(2),
                              }))
                            }
                          >
                            {money(p)}/wk
                          </button>
                        ))}
                        {childManualIds.length > 0 && (
                          <button
                            type="button"
                            className="preset-chip unlock-all-chip ml-auto"
                            onClick={() => {
                              setSplitManualLocks((prev) => {
                                const next = { ...prev };
                                for (const id of childManualIds) delete next[id];
                                return next;
                              });
                              setSplitManualText((prev) => {
                                const next = { ...prev };
                                for (const id of childManualIds) delete next[id];
                                return next;
                              });
                            }}
                          >
                            <Unlock size={12} /> Unlock all ({childManualIds.length})
                          </button>
                        )}
                      </div>

                      {overBudgetPence > 0 && (
                        <div className="over-budget-warning mt-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                            <div className="min-w-0 flex-1">
                              <strong className="block text-xs font-extrabold">
                                Locked chores total {money(splitRes.allocatedWeeklyTotalPence)} —{" "}
                                {money(overBudgetPence)} over {c.name}’s {money(budgetPence)} budget
                              </strong>
                              <label className="checkbox-label mt-2">
                                <input
                                  type="checkbox"
                                  checked={Boolean(splitAllowBonus[c.id])}
                                  onChange={(e) =>
                                    setSplitAllowBonus((prev) => ({
                                      ...prev,
                                      [c.id]: e.target.checked,
                                    }))
                                  }
                                />
                                <span>
                                  Let {c.name} earn {money(overBudgetPence)} extra as bonus pocket
                                  money this week (shown on Overview & notifies {c.name})
                                </span>
                              </label>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="preset-chip"
                                  onClick={() => {
                                    setSplitBudgetsStr((prev) => ({
                                      ...prev,
                                      [c.id]: (splitRes.allocatedWeeklyTotalPence / 100).toFixed(2),
                                    }));
                                    setSplitAllowBonus((prev) => ({ ...prev, [c.id]: false }));
                                  }}
                                >
                                  Raise budget to {money(splitRes.allocatedWeeklyTotalPence)}
                                </button>
                                {childManualIds.length > 0 && (
                                  <button
                                    type="button"
                                    className="preset-chip"
                                    onClick={() => {
                                      setSplitManualLocks((prev) => {
                                        const next = { ...prev };
                                        for (const id of childManualIds) delete next[id];
                                        return next;
                                      });
                                      setSplitManualText((prev) => {
                                        const next = { ...prev };
                                        for (const id of childManualIds) delete next[id];
                                        return next;
                                      });
                                    }}
                                  >
                                    Unlock all chores
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="mt-3 space-y-2">
                        {splitRes.allocations.map((alloc) => {
                          const ch = childChores.find((item) => item.id === alloc.choreId);
                          if (!ch) return null;
                          const prio = splitPriorities[ch.id] ?? alloc.priority;
                          const isPendingRow = alloc.lockType === "pending";
                          const isManualLock = alloc.lockType === "manual";
                          const weeklyInputVal =
                            ch.id in splitManualText
                              ? splitManualText[ch.id]
                              : (alloc.newWeeklyMax / 100).toFixed(2);
                          return (
                            <div className="budget-split-row" key={ch.id}>
                              <div className="min-w-[140px] flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <ChoreIcon chore={ch} className="split-chore-icon" />
                                  <strong className="text-xs">{ch.title}</strong>
                                  {alloc.lockType === "pending" && (
                                    <span className="chore-priority-pill">
                                      <Lock size={10} /> Pending
                                    </span>
                                  )}
                                  {alloc.lockType === "manual" && (
                                    <span className="chore-priority-pill pinned">
                                      <Lock size={10} /> Pinned
                                    </span>
                                  )}
                                  {alloc.lockType === "existing_price" && (
                                    <span className="chore-priority-pill">
                                      <Lock size={10} /> Kept ({money(alloc.oldValue)})
                                    </span>
                                  )}
                                </div>
                                <small className="block text-[11px] text-muted-foreground">
                                  {alloc.daysCount > 1 && alloc.rewardMode === "per_day"
                                    ? `${alloc.daysCount} days/wk · paid each day${
                                        prio === 1
                                          ? " · capped weekly share"
                                          : prio === 4
                                            ? " · uncapped daily pay"
                                            : ""
                                      }`
                                    : alloc.daysCount > 1
                                      ? `${alloc.daysCount} days/wk · single weekly payout`
                                      : formatChoreSchedule(ch)}
                                </small>
                              </div>

                              <div className="budget-split-controls">
                                <div
                                  className="prio-star-group"
                                  role="group"
                                  aria-label={`Priority for ${ch.title}`}
                                >
                                  {([1, 2, 3, 4] as ChorePriority[]).map((lvl) => (
                                    <button
                                      key={lvl}
                                      type="button"
                                      disabled={alloc.locked}
                                      title={getChorePriorityInfo(lvl).label}
                                      className={`prio-star-btn ${prio >= lvl ? "filled" : ""}`}
                                      onClick={() =>
                                        setSplitPriorities((prev) => ({
                                          ...prev,
                                          [ch.id]: lvl,
                                        }))
                                      }
                                    >
                                      ★
                                    </button>
                                  ))}
                                </div>

                                <button
                                  type="button"
                                  disabled={isPendingRow}
                                  className={`lock-toggle-btn ${isManualLock ? "locked" : ""}`}
                                  aria-label={
                                    isPendingRow
                                      ? `${ch.title} pending approval`
                                      : isManualLock
                                        ? `Unlock ${ch.title}`
                                        : `Lock ${ch.title}`
                                  }
                                  title={
                                    isPendingRow
                                      ? "Pending chores cannot be changed until reviewed"
                                      : isManualLock
                                        ? "Pinned at this weekly amount — click to unlock and auto-split"
                                        : "Click to lock this value so other chores rebalance around it"
                                  }
                                  onClick={() => {
                                    if (isManualLock) {
                                      setSplitManualLocks((prev) => {
                                        const next = { ...prev };
                                        delete next[ch.id];
                                        return next;
                                      });
                                      setSplitManualText((prev) => {
                                        const next = { ...prev };
                                        delete next[ch.id];
                                        return next;
                                      });
                                    } else {
                                      setSplitManualLocks((prev) => ({
                                        ...prev,
                                        [ch.id]: alloc.newWeeklyMax,
                                      }));
                                      setSplitManualText((prev) => ({
                                        ...prev,
                                        [ch.id]: (alloc.newWeeklyMax / 100).toFixed(2),
                                      }));
                                    }
                                  }}
                                >
                                  {isManualLock || isPendingRow ? (
                                    <Lock size={14} />
                                  ) : (
                                    <Unlock size={14} />
                                  )}
                                </button>

                                <div className="budget-split-price-col">
                                  <div className="budget-split-input-wrap">
                                    <span className="budget-split-currency">£</span>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      disabled={isPendingRow}
                                      aria-label={`Weekly reward for ${ch.title}`}
                                      className="budget-split-price-input"
                                      value={weeklyInputVal}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        if (raw !== "" && !/^\d*(\.\d*)?$/.test(raw)) return;
                                        setSplitManualText((prev) => ({ ...prev, [ch.id]: raw }));
                                        const parsed = Number(raw);
                                        if (
                                          raw.trim() !== "" &&
                                          Number.isFinite(parsed) &&
                                          parsed >= 0
                                        ) {
                                          const weeklyPence = Math.round(parsed * 100);
                                          setSplitManualLocks((prev) => ({
                                            ...prev,
                                            [ch.id]: weeklyPence,
                                          }));
                                        }
                                      }}
                                      onBlur={() => {
                                        const raw = splitManualText[ch.id];
                                        if (raw === undefined) return;
                                        const parsed = Number(raw);
                                        if (
                                          raw.trim() === "" ||
                                          !Number.isFinite(parsed) ||
                                          parsed < 0
                                        ) {
                                          setSplitManualText((prev) => {
                                            const next = { ...prev };
                                            delete next[ch.id];
                                            return next;
                                          });
                                          return;
                                        }
                                        const weeklyPence = Math.round(parsed * 100);
                                        const isPerDay =
                                          alloc.daysCount > 1 && alloc.rewardMode === "per_day";
                                        const snappedDaily = isPerDay
                                          ? Math.max(0, Math.round(weeklyPence / alloc.daysCount))
                                          : weeklyPence;
                                        const effectiveWeekly = isPerDay
                                          ? snappedDaily * alloc.daysCount
                                          : snappedDaily;
                                        setSplitManualLocks((prev) => ({
                                          ...prev,
                                          [ch.id]: effectiveWeekly,
                                        }));
                                        setSplitManualText((prev) => ({
                                          ...prev,
                                          [ch.id]: (effectiveWeekly / 100).toFixed(2),
                                        }));
                                      }}
                                    />
                                    <span className="budget-split-wk-suffix">/wk</span>
                                  </div>
                                  <small className="mt-0.5 block text-[10px] font-semibold text-muted-foreground">
                                    {alloc.daysCount > 1 && alloc.rewardMode === "per_day"
                                      ? `${money(alloc.newValue)}/day × ${alloc.daysCount}`
                                      : alloc.daysCount > 1
                                        ? `${money(alloc.newValue)}/wk total`
                                        : `${money(alloc.newValue)}/chore`}
                                  </small>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        {childChores.length === 0 && (
                          <p className="text-xs text-muted-foreground">
                            No chores assigned to {c.name} yet.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}

                <Button
                  disabled={
                    busy ||
                    children.length === 0 ||
                    (hasExistingPricedChores &&
                      splitMode === "overwrite_all" &&
                      !splitOverwriteConfirmed)
                  }
                >
                  <Sparkles size={15} /> Save budget
                </Button>
              </>
            )}

            {modal === "review" && selected && "value" in selected && (
              <>
                <div className="review-title">
                  <ChoreIcon chore={selected} className="review-chore-icon" />
                  <span>{selected.title}</span>
                  <strong>{money(selected.value)}</strong>
                </div>
                {proofUrl ? (
                  <img className="proof-photo" src={proofUrl} alt="Chore completion proof" />
                ) : (
                  <p className="empty-state">
                    No photo attached. Check in with {member(selected.childId)?.name}.
                  </p>
                )}
                <div className="buddy-review-bonus-box">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span>
                      ⭐ Buddy reward on approval: +{careStarsForChore(selected)} Care Stars
                    </span>
                    <span className="text-amber-700">
                      Bonus Treat adds +{PARENT_BONUS_TREAT_STARS}⭐ & fav snack!
                    </span>
                  </div>
                  <Input
                    value={reviewBonusNote}
                    onChange={(e) => setReviewBonusNote(e.target.value)}
                    placeholder="Optional cheer message for their buddy (e.g. Super sparkly job!)"
                    maxLength={120}
                    className="mt-2"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => setModal("reject")}>
                    Not quite
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => act("approve", { id: selected.id })}
                  >
                    <Check />
                    Approve chore
                  </Button>
                  <Button
                    type="button"
                    disabled={busy}
                    className="buddy-btn-chest"
                    onClick={() =>
                      act("approve", {
                        id: selected.id,
                        bonusTreat: true,
                        bonusNote: reviewBonusNote,
                      })
                    }
                  >
                    <Sparkles size={15} />
                    Approve + Bonus Treat (+{PARENT_BONUS_TREAT_STARS}⭐)
                  </Button>
                </div>
              </>
            )}

            {modal === "reject" && (
              <>
                <label>
                  A helpful note
                  <textarea
                    name="note"
                    placeholder="What needs a little more work?"
                    required
                    maxLength={300}
                  />
                </label>
                <Button disabled={busy}>Send back with note</Button>
              </>
            )}

            {modal === "complete" && selected && "value" in selected && (
              <>
                <p className="font-semibold">{selected.title}</p>
                {selected.description && (
                  <p className="text-xs text-muted-foreground">{selected.description}</p>
                )}
                {selected.note && (
                  <p className="text-xs text-destructive">Parent note: {selected.note}</p>
                )}
                {selected.requirePhoto && (
                  <p className="text-xs font-semibold text-primary">
                    📸 Photo proof is required for this chore.
                  </p>
                )}
                <label className="photo-upload">
                  <Camera />
                  <span>
                    {proof
                      ? proof.name
                      : selected.requirePhoto
                        ? "Take or choose a photo (required)"
                        : "Add a photo (optional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f && f.size > 15 * 1024 * 1024) {
                        toast.error("Please choose a photo smaller than 15 MB");
                      } else {
                        setProof(f ?? null);
                      }
                    }}
                  />
                </label>
                <Button disabled={busy}>
                  <Check />
                  Send for approval
                </Button>
              </>
            )}

            {modal === "goal" && (
              <>
                {!isChild && children.length > 0 && (
                  <label>
                    For child
                    <select name="childId" defaultValue={children[0]?.id}>
                      {children.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  My dream
                  <Input name="title" required placeholder="e.g. New LEGO set" />
                </label>
                <div className="form-pair">
                  <label>
                    Target (£)
                    <Input name="target" type="number" min="0.01" step="0.01" required />
                  </label>
                  <label>
                    Goal icon
                    <select name="emoji">
                      {goalEmojis.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <Button disabled={busy}>
                  <Target />
                  Create my goal
                </Button>
              </>
            )}

            {modal === "edit_goal" && selected && "target" in selected && (
              <>
                <label>
                  Goal name
                  <Input name="title" defaultValue={selected.title} required />
                </label>
                <div className="form-pair">
                  <label>
                    Target (£)
                    <Input
                      name="target"
                      type="number"
                      min="0.01"
                      step="0.01"
                      defaultValue={(selected.target / 100).toFixed(2)}
                      required
                    />
                  </label>
                  <label>
                    Saved so far (£)
                    <Input
                      name="saved"
                      type="number"
                      min="0"
                      step="0.01"
                      defaultValue={(selected.saved / 100).toFixed(2)}
                      required
                    />
                  </label>
                </div>
                <label>
                  Goal icon
                  <select name="emoji" defaultValue={selected.emoji}>
                    {goalEmojis.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <Button disabled={busy}>
                  <Check /> Save goal
                </Button>
              </>
            )}

            {modal === "allocate" && selected && "target" in selected && (
              <>
                <p className="text-xs text-muted-foreground">
                  {money(Math.max(0, selected.target - selected.saved))} left to reach{" "}
                  <strong>{selected.title}</strong>.
                </p>
                <label>
                  Amount to set aside (£)
                  <Input
                    name="amount"
                    type="number"
                    min="0.01"
                    max={((selected.target - selected.saved) / 100).toFixed(2)}
                    step="0.01"
                    required
                  />
                </label>
                <Button disabled={busy}>Add to my savings</Button>
              </>
            )}

            {modal === "withdraw_goal" && selected && "saved" in selected && (
              <>
                <p className="text-xs text-muted-foreground">
                  Currently saved: <strong>{money(selected.saved)}</strong>
                </p>
                <label>
                  Amount to take out (£)
                  <Input
                    name="amount"
                    type="number"
                    min="0.01"
                    max={(selected.saved / 100).toFixed(2)}
                    step="0.01"
                    required
                  />
                </label>
                <Button disabled={busy}>Update savings</Button>
              </>
            )}

            {modal === "pay" && (
              <>
                <p>
                  Confirm you’ve handed over or transferred{" "}
                  <strong>{money(balance(data.state, child))}</strong> to {member(child)?.name}.
                </p>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => act("pay", { childId: child })}
                >
                  <Check />
                  Yes, mark as paid
                </Button>
              </>
            )}

            {modal === "clear_chores" && (
              <>
                {children.length > 1 && (
                  <label>
                    Whose chores?
                    <select value={clearScope} onChange={(e) => setClearScope(e.target.value)}>
                      <option value="all">Everyone</option>
                      {children.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {clearPreview.clearedCount === 0 ? (
                  <p>There are no chores to remove here.</p>
                ) : (
                  <>
                    <p>
                      This removes{" "}
                      <strong>
                        {clearPreview.clearedCount === 1
                          ? "1 chore"
                          : `all ${clearPreview.clearedCount} chores`}
                      </strong>{" "}
                      {clearScope === "all"
                        ? "from the whole family’s schedule"
                        : `from ${member(clearScope)?.name ?? "this child"}’s schedule`}
                      , so you can start again from an empty week. Pocket money already earned,
                      savings goals and the activity history are not touched.
                    </p>
                    {clearPreview.awaitingApprovalCount > 0 && (
                      <p className="text-sm text-muted-foreground">
                        {clearPreview.awaitingApprovalCount === 1
                          ? "1 finished chore is"
                          : `${clearPreview.awaitingApprovalCount} finished chores are`}{" "}
                        waiting for your approval.{" "}
                        {clearPreview.awaitingApprovalCount === 1 ? "It stays" : "They stay"} in
                        your approvals so the pocket money can still be paid.
                      </p>
                    )}
                  </>
                )}
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busy || clearPreview.clearedCount === 0}
                  onClick={() => act("remove_all_chores", { childId: clearScope })}
                >
                  <Trash2 />
                  {clearPreview.clearedCount === 1
                    ? "Yes, remove 1 chore"
                    : `Yes, remove ${clearPreview.clearedCount} chores`}
                </Button>
              </>
            )}

            {modal === "payday" && (
              <>
                <label>
                  Payday frequency
                  <select
                    value={paydayFreq}
                    onChange={(e) => {
                      const next = e.target.value === "monthly" ? "monthly" : "weekly";
                      setPaydayFreq(next);
                      setPaydayDay(next === "monthly" ? 1 : 4);
                    }}
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </label>
                {paydayFreq === "weekly" ? (
                  <label>
                    Payday day of week
                    <select
                      value={paydayDay}
                      onChange={(e) => setPaydayDay(Number(e.target.value))}
                    >
                      {fullDays.map((d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    Day of month (1–28)
                    <Input
                      type="number"
                      min={1}
                      max={28}
                      value={paydayDay}
                      onChange={(e) =>
                        setPaydayDay(Math.max(1, Math.min(28, Number(e.target.value) || 1)))
                      }
                    />
                  </label>
                )}
                <Button disabled={busy}>
                  <Check /> Save payday schedule
                </Button>
              </>
            )}

            {modal === "invite" && (
              <>
                <div className="mode-toggle-grid">
                  <button
                    type="button"
                    className={`mode-card ${inviteTab === "direct_child" ? "active" : ""}`}
                    onClick={() => {
                      setInviteTab("direct_child");
                      setInvite("");
                    }}
                  >
                    <Tablet size={16} />
                    <div>
                      <strong>Add child (no email)</strong>
                      <span>Ready for chores & Kid Mode right away</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`mode-card ${inviteTab === "link" ? "active" : ""}`}
                    onClick={() => {
                      setInviteTab("link");
                      setInvite("");
                    }}
                  >
                    <Smartphone size={16} />
                    <div>
                      <strong>Invite link / code</strong>
                      <span>For co-parent or child’s own device</span>
                    </div>
                  </button>
                </div>

                {inviteTab === "direct_child" ? (
                  <>
                    <label>
                      Child’s name
                      <Input
                        required
                        placeholder="e.g. Lily"
                        value={newChildName}
                        onChange={(e) => setNewChildName(e.target.value)}
                      />
                    </label>
                    <div>
                      <span className="field-label">Choose their ChorePot Buddy (50 animals!)</span>
                      <ChildAvatarPicker
                        value={newChildAvatar}
                        compact
                        onChange={(val) => setNewChildAvatar(val)}
                      />
                    </div>
                    <div>
                      <span className="field-label">Favourite colour theme</span>
                      <div className="theme-swatch-list">
                        {CHILD_THEMES.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className={`theme-swatch-pill ${newChildTheme === t.id ? "active" : ""}`}
                            onClick={() => setNewChildTheme(t.id)}
                          >
                            <span
                              className="theme-swatch-dot"
                              style={{ backgroundColor: t.swatch }}
                            />
                            {t.label.split(" ")[0]}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label>
                      Child’s email address (optional)
                      <Input
                        type="email"
                        placeholder="Leave blank if no email address"
                        value={newChildEmail}
                        onChange={(e) => setNewChildEmail(e.target.value)}
                      />
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={newChildWithCode}
                        onChange={(e) => setNewChildWithCode(e.target.checked)}
                      />
                      Also create a 6-character invite code for later
                    </label>
                    <Button type="submit" disabled={busy}>
                      <Plus /> Add child
                    </Button>
                  </>
                ) : (
                  <>
                    <label>
                      Invite as
                      <select name="role">
                        <option value="child">Child</option>
                        <option value="co_parent">Co-parent</option>
                      </select>
                    </label>
                    <label>
                      Their name (optional)
                      <Input name="inviteName" placeholder="e.g. James" />
                    </label>
                    <label>
                      Email address (optional)
                      <Input name="email" type="email" placeholder="family@example.com" />
                    </label>
                    <Button type="submit" disabled={busy}>
                      Create invite link
                    </Button>
                  </>
                )}

                {invite && (
                  <div className="invite-result">
                    <QRCodeSVG size={130} value={`${familyInviteOrigin}/auth?code=${invite}`} />
                    <strong>{invite}</strong>
                    <div className="share-buttons">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => shareInvite(invite, "whatsapp", inviteEmail)}
                      >
                        <MessageCircle size={14} /> WhatsApp
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => shareInvite(invite, "native", inviteEmail)}
                      >
                        <Share2 size={14} /> Share
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => shareInvite(invite, "email", inviteEmail)}
                      >
                        <Mail size={14} /> Email
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(`${familyInviteOrigin}/auth?code=${invite}`)
                            .then(() => toast.success("Invite link copied"))
                        }
                      >
                        <Copy size={14} /> Copy link
                      </Button>
                    </div>
                    <small>Send this link to your family member. Valid for 7 days.</small>
                  </div>
                )}
                {!isApk && <AndroidDownloadCard variant="compact" />}
              </>
            )}

            {modal === "notifications" && (
              <>
                {visibleNotifications.length ? (
                  [...visibleNotifications].reverse().map((n) => (
                    <div className="notification-row" key={n.id}>
                      <Bell size={16} />
                      <div>
                        <strong>{n.title}</strong>
                        <p>{n.message}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="empty-state">
                    {!isChild && pending.length
                      ? `${pending.length} chores are ready for your thumbs up.`
                      : "All quiet in your family space."}
                  </div>
                )}
                {!inKidMode && visibleNotifications.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => act("clear_notifications", {})}
                  >
                    <CheckCheck size={15} /> Clear notifications
                  </Button>
                )}
                {!isChild && !inKidMode && !isApk && isWebPushConfigured() && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      try {
                        const token = await enablePush();
                        const { error } = await supabase
                          .from("push_devices")
                          .upsert({ user_id: data.userId, token });
                        if (error) throw error;
                        toast.success("Lock-screen alerts enabled");
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Alerts unavailable");
                      }
                    }}
                  >
                    <Bell />
                    Enable lock-screen alerts
                  </Button>
                )}
              </>
            )}

            {modal === "confirm_remove_child" && childToRemove && (
              <div className="space-y-3">
                <p className="text-sm text-foreground">
                  Are you sure you want to remove <strong>{childToRemove.name}</strong> from your
                  family? Their chores, pocket-money tally, and Buddy progress will be removed.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="destructive" disabled={busy}>
                    <Trash2 size={14} /> {busy ? "Removing…" : `Remove ${childToRemove.name}`}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setChildToRemove(null);
                      setModal(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {modal === "confirm_achieve_goal" && selected && "target" in selected && (
              <div className="space-y-3">
                <p className="text-sm text-foreground">
                  <strong>
                    {selected.emoji} {selected.title}
                  </strong>{" "}
                  currently has <strong>{money(selected.saved)}</strong> saved of{" "}
                  <strong>{money(selected.target)}</strong> (
                  {money(Math.max(0, selected.target - selected.saved))} remaining). Mark it as
                  achieved anyway?
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={busy}>
                    <Trophy size={14} /> Yes, mark achieved!
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setModal(null)}>
                    Keep saving
                  </Button>
                </div>
              </div>
            )}

            {modal === "settings" && (
              <>
                <label>
                  Your name
                  <Input name="name" defaultValue={profile?.name} required />
                </label>
                {isChild ? (
                  <div>
                    <span className="field-label">Choose your ChorePot Buddy (50 animals!)</span>
                    <ChildAvatarPicker
                      value={settingsAvatar}
                      compact
                      onChange={(val) => setSettingsAvatar(val)}
                    />
                  </div>
                ) : (
                  <div>
                    <span className="field-label">Choose your grown-up avatar</span>
                    <ParentAvatarPicker
                      value={settingsAvatar}
                      onChange={(val) => setSettingsAvatar(val)}
                    />
                  </div>
                )}
                <label className="checkbox-label">
                  <input name="celebrations" type="checkbox" defaultChecked={celebrationsEnabled} />
                  Celebrate little wins
                </label>
                {!isChild && (
                  <>
                    <label>
                      Payday frequency
                      <select
                        value={paydayFreq}
                        onChange={(e) => {
                          const next = e.target.value === "monthly" ? "monthly" : "weekly";
                          setPaydayFreq(next);
                          setPaydayDay(next === "monthly" ? 1 : 4);
                        }}
                      >
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    </label>
                    {paydayFreq === "weekly" ? (
                      <label>
                        Payday day
                        <select
                          value={paydayDay}
                          onChange={(e) => setPaydayDay(Number(e.target.value))}
                        >
                          {fullDays.map((d, i) => (
                            <option key={d} value={i}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <label>
                        Payday day of month (1–28)
                        <Input
                          type="number"
                          min={1}
                          max={28}
                          value={paydayDay}
                          onChange={(e) =>
                            setPaydayDay(Math.max(1, Math.min(28, Number(e.target.value) || 1)))
                          }
                        />
                      </label>
                    )}
                    <label>
                      <span className="flex items-center gap-1.5">
                        <Lock size={13} /> Optional 4-digit Parent PIN (for Kid Mode)
                      </span>
                      <Input
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="Leave blank for no PIN"
                        value={settingsPin}
                        onChange={(e) =>
                          setSettingsPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                      />
                    </label>
                  </>
                )}
                <Button disabled={busy}>Save profile</Button>
              </>
            )}
          </form>

          {modal === "settings" && (
            <div className="mt-4 space-y-4">
              {!isChild && (
                <>
                  <ParentBillingPanel
                    householdId={data.id}
                    subscription={data.subscription}
                    childCount={children.length}
                    onSubscriptionChanged={() => {
                      onRefresh?.();
                      void queryClient.invalidateQueries({ queryKey: ["family"] });
                    }}
                  />
                  <p className="text-sm text-muted-foreground">
                    Need a hand? Email{" "}
                    <a
                      className="font-semibold text-primary underline"
                      href={`mailto:${SUPPORT_EMAIL}`}
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </p>
                  <ParentAccountDeletionSection householdId={data.id} />
                </>
              )}
              {!isApk && (
                <>
                  <AndroidDownloadCard variant="compact" />
                  <p className="text-sm text-muted-foreground">
                    On your phone or tablet, you can also add Chorepot to your home screen from your
                    browser’s menu.
                  </p>
                </>
              )}
              {!inKidMode && (
                <div className="border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => void logout()}
                  >
                    <LogOut size={15} /> Sign out
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <nav className="apk-bottom-dock" aria-label="App navigation">
        {visibleNavigation.map((n) => (
          <button
            key={n.name}
            type="button"
            className={`apk-dock-btn ${view === n.name ? "active" : ""}`}
            onClick={() => {
              setView(n.name);
              setMobile(false);
            }}
          >
            <n.icon size={20} />
            <span>{n.short}</span>
            {n.name === "Chores" && visiblePendingCount > 0 && (
              <span className="apk-dock-badge">{visiblePendingCount}</span>
            )}
            {n.name === "My Buddy" && activeBuddyHasAlert && (
              <span className="apk-dock-badge">★</span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}
