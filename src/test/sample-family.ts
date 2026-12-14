// Test-only sample household and local action reducer. Never import from app code.
import {
  balance,
  choreRewardMode,
  choreScheduledDaysCount,
  currentWeekKey,
  defaultHouseholdConfig,
  isChoreCategory,
  isChorePriority,
  money,
  nextDayToComplete,
  resolveChoreCategory,
  resolveChorePriority,
  today,
  type Chore,
  type ChoreFrequency,
  type ChoreRewardMode,
  type Family,
  type FamilyState,
} from "../features/family/model";

const stamp = new Date().toISOString();
const prevWeekStamp = new Date(Date.now() - 10 * 86400000).toISOString();

export const sampleFamily: Family = {
  id: "sample-household",
  name: "The Thompson family",
  code: "FAM246",
  userId: "parent",
  role: "primary_parent",
  config: { ...defaultHouseholdConfig },
  preferences: { celebrations: true },
  members: [
    { id: "parent", name: "Sarah", avatar: "👩🏻", role: "primary_parent" },
    { id: "coparent", name: "James", avatar: "👨🏻", role: "co_parent" },
    {
      id: "oliver",
      name: "Oliver",
      avatar: "avatar:barry-blue-shark",
      role: "child",
      themeColor: "ocean",
    },
    {
      id: "amelia",
      name: "Amelia",
      avatar: "avatar:drusilla-dragon",
      role: "child",
      themeColor: "berry",
    },
  ],
  buddies: {
    oliver: {
      nickname: "Barry Blue Shark",
      stars: 85,
      totalStarsEarned: 165,
      xp: 210,
      mood: 90,
      energy: 84,
      sparkle: 88,
      lastCareAt: stamp,
      streakDays: 4,
      weeklyRibbons: [],
      equippedHabitatId: "coral-reef",
      unlockedHabitatIds: [
        "sunny-meadow",
        "coral-reef",
        "savannah-grove",
        "sky-garden",
        "cosy-bedroom",
      ],
      equippedProps: { floor: "rug-starry", right: "prop-treasure-chest" },
      unlockedPropIds: ["rug-starry", "prop-treasure-chest"],
      equippedWearables: { glasses: "glasses-star-shades" },
      unlockedWearableIds: ["glasses-star-shades"],
      equippedAuraId: "bubbles",
      unlockedAuraIds: ["none", "bubbles"],
      unlockedTrickIds: ["hop", "spin"],
      snackInventory: { "snack-fish-biscuit": 3, "snack-star-cookie": 1 },
      unlockedToyIds: ["toy-bouncy-ball", "toy-sparkle-brush"],
      playdateFriendKeys: ["dexter-dolphin"],
      soundEnabled: true,
      recentCheers: [],
      lastCheerSentDateByTarget: {},
      processedEventIds: [],
      updatedAt: stamp,
    },
    amelia: {
      nickname: "Drusilla Dragon",
      stars: 110,
      totalStarsEarned: 220,
      xp: 310,
      mood: 94,
      energy: 86,
      sparkle: 92,
      lastCareAt: stamp,
      streakDays: 6,
      weeklyRibbons: [],
      equippedHabitatId: "space-observatory",
      unlockedHabitatIds: [
        "sunny-meadow",
        "coral-reef",
        "savannah-grove",
        "sky-garden",
        "cosy-bedroom",
        "space-observatory",
      ],
      equippedProps: {
        floor: "rug-rainbow",
        left: "prop-mushroom-lamp",
        right: "prop-plush-bed",
        wall: "wall-fairy-bunting",
      },
      unlockedPropIds: [
        "rug-rainbow",
        "prop-mushroom-lamp",
        "prop-plush-bed",
        "wall-fairy-bunting",
      ],
      equippedWearables: { hat: "hat-star-crown", back: "neck-hero-cape" },
      unlockedWearableIds: ["hat-star-crown", "neck-hero-cape"],
      equippedAuraId: "sparkles",
      unlockedAuraIds: ["none", "sparkles"],
      unlockedTrickIds: ["hop", "dance"],
      snackInventory: { "snack-star-cookie": 3, "snack-berry-cupcake": 2 },
      unlockedToyIds: ["toy-bouncy-ball", "toy-sparkle-brush", "toy-bubble-wand"],
      playdateFriendKeys: ["una-unicorn"],
      activeVisitorKey: "una-unicorn",
      soundEnabled: true,
      recentCheers: [],
      lastCheerSentDateByTarget: {},
      processedEventIds: [],
      updatedAt: stamp,
    },
  },
  state: {
    chores: [
      {
        id: "1",
        title: "Tidy your bedroom",
        childId: "oliver",
        day: today(),
        days: [today()],
        frequency: "weekly",
        choreCategory: "self_care",
        value: 150,
        emoji: "🛏️",
        status: "pending",
        weekKey: currentWeekKey(),
      },
      {
        id: "2",
        title: "Finish English homework",
        childId: "amelia",
        day: today(),
        days: [today()],
        frequency: "weekly",
        choreCategory: "learning_family",
        requirePhoto: true,
        description: "Snap a photo of your finished worksheet!",
        value: 200,
        emoji: "📚",
        status: "pending",
        weekKey: currentWeekKey(),
      },
      {
        id: "3",
        title: "Feed Luna",
        childId: "oliver",
        day: today(),
        frequency: "daily",
        choreCategory: "eco_pets_outdoors",
        value: 50,
        emoji: "🐈",
        status: "todo",
        weekKey: currentWeekKey(),
      },
      {
        id: "4",
        title: "Set the dinner table",
        childId: "amelia",
        day: today(),
        days: [today()],
        frequency: "weekly",
        choreCategory: "house_care",
        value: 100,
        emoji: "🍽️",
        status: "todo",
        weekKey: currentWeekKey(),
      },
      {
        id: "5",
        title: "Put the recycling out",
        childId: "oliver",
        day: today(),
        days: [today()],
        frequency: "weekly",
        choreCategory: "eco_pets_outdoors",
        value: 100,
        emoji: "♻️",
        status: "approved",
        weekKey: currentWeekKey(),
      },
      {
        id: "6",
        title: "Water the plants",
        childId: "amelia",
        day: 5,
        days: [5],
        frequency: "weekly",
        choreCategory: "eco_pets_outdoors",
        value: 50,
        emoji: "🪴",
        status: "todo",
        weekKey: currentWeekKey(),
      },
      {
        id: "7",
        title: "Help wash the car",
        childId: "oliver",
        day: 6,
        days: [6],
        frequency: "once",
        choreCategory: "eco_pets_outdoors",
        value: 250,
        emoji: "🚙",
        status: "todo",
        weekKey: currentWeekKey(),
      },
    ],
    goals: [
      {
        id: "g1",
        childId: "oliver",
        title: "New LEGO set",
        emoji: "🧱",
        target: 3500,
        saved: 1800,
      },
      {
        id: "g2",
        childId: "amelia",
        title: "Art supplies",
        emoji: "🎨",
        target: 2000,
        saved: 1250,
      },
    ],
    ledger: [
      {
        id: "e1",
        childId: "oliver",
        title: "This week’s chores",
        amount: 100,
        type: "earning",
        date: stamp,
      },
      {
        id: "e2",
        childId: "amelia",
        title: "This week’s chores",
        amount: 150,
        type: "earning",
        date: stamp,
      },
      {
        id: "e3",
        childId: "oliver",
        title: "Previous savings",
        amount: 2150,
        type: "earning",
        date: prevWeekStamp,
      },
      {
        id: "e4",
        childId: "amelia",
        title: "Previous savings",
        amount: 1750,
        type: "earning",
        date: prevWeekStamp,
      },
    ],
    notifications: [],
  },
};

export function applySampleAction(
  state: FamilyState,
  action: string,
  payload: Record<string, unknown>,
): FamilyState {
  const s = structuredClone(state);
  const chore = s.chores.find((c) => c.id === payload["id"]);

  if (action === "create_chore") {
    const rawDays = Array.isArray(payload["days"])
      ? (payload["days"] as number[]).map(Number)
      : [Number(payload["day"] ?? 0)];
    const frequency = (payload["frequency"] as ChoreFrequency | undefined) ?? "weekly";
    const rewardMode: ChoreRewardMode =
      payload["rewardMode"] === "all_days" ? "all_days" : "per_day";
    const choreCategory = isChoreCategory(payload["choreCategory"])
      ? payload["choreCategory"]
      : resolveChoreCategory({ title: String(payload["title"] ?? "") });
    const value = Number(payload["value"] ?? 0);
    const priority = isChorePriority(payload["priority"])
      ? payload["priority"]
      : resolveChorePriority({
          title: String(payload["title"] ?? ""),
          frequency,
          value,
        });
    const newChore: Chore = {
      id: crypto.randomUUID(),
      title: String(payload["title"] ?? ""),
      childId: String(payload["childId"] ?? ""),
      day: rawDays[0] ?? Number(payload["day"] ?? 0),
      days: rawDays,
      frequency,
      choreCategory,
      priority,
      rewardMode,
      completedDays: [],
      value,
      emoji: String(payload["emoji"] ?? "🧹"),
      status: "todo",
      weekKey: currentWeekKey(),
      requirePhoto: Boolean(payload["requirePhoto"]),
    };
    if (typeof payload["description"] === "string" && payload["description"].trim()) {
      newChore.description = payload["description"].trim();
    }
    s.chores.push(newChore);
  } else if (action === "edit_chore" && chore) {
    if (typeof payload["title"] === "string") chore.title = payload["title"];
    if (typeof payload["childId"] === "string") chore.childId = payload["childId"];
    if (typeof payload["value"] === "number") chore.value = payload["value"];
    if (typeof payload["emoji"] === "string") chore.emoji = payload["emoji"];
    if (typeof payload["frequency"] === "string") {
      chore.frequency = payload["frequency"] as ChoreFrequency;
    }
    if (isChoreCategory(payload["choreCategory"])) {
      chore.choreCategory = payload["choreCategory"];
    }
    if (isChorePriority(payload["priority"])) {
      chore.priority = payload["priority"];
    }
    if (Array.isArray(payload["days"])) {
      const nextDays = (payload["days"] as number[]).map(Number);
      chore.days = nextDays;
      chore.day = nextDays[0] ?? chore.day;
    } else if (typeof payload["day"] === "number") {
      chore.day = payload["day"];
    }
    if (payload["rewardMode"] === "all_days" || payload["rewardMode"] === "per_day") {
      chore.rewardMode = payload["rewardMode"];
    }
    if (typeof payload["description"] === "string") {
      if (payload["description"].trim()) chore.description = payload["description"].trim();
      else delete chore.description;
    }
    if (typeof payload["requirePhoto"] === "boolean") {
      chore.requirePhoto = payload["requirePhoto"];
    }
  } else if (action === "delete_chore") {
    s.chores = s.chores.filter((c) => c.id !== payload["id"]);
  } else if (action === "reset_chore") {
    if (payload["id"] && chore) {
      chore.status = "todo";
      chore.weekKey = currentWeekKey();
      chore.completedDays = [];
      delete chore.proof;
      delete chore.note;
      delete chore.submittedAt;
    } else {
      for (const c of s.chores) {
        if (c.status === "approved" && c.frequency !== "once") {
          c.status = "todo";
          c.weekKey = currentWeekKey();
          c.completedDays = [];
          delete c.proof;
          delete c.note;
          delete c.submittedAt;
        }
      }
    }
  } else if (chore && action === "complete") {
    chore.status = "pending";
    if (typeof payload["proof"] === "string" && payload["proof"]) {
      chore.proof = payload["proof"];
    }
    chore.submittedAt = new Date().toISOString();
    s.notifications.push({
      id: crypto.randomUUID(),
      title: chore.title,
      message: "Ready for parent approval",
      childId: chore.childId,
      date: new Date().toISOString(),
      targetRole: "parent",
    });
  } else if (chore && action === "approve" && chore.status === "pending") {
    const totalDays = choreScheduledDaysCount(chore);
    const mode = choreRewardMode(chore);
    const dayDone = nextDayToComplete(chore);
    const nextCompletedDays = Array.from(new Set([...(chore.completedDays ?? []), dayDone])).sort(
      (a, b) => a - b,
    );
    chore.completedDays = nextCompletedDays;

    if (totalDays > 1 && mode === "all_days" && nextCompletedDays.length < totalDays) {
      chore.status = "todo";
      delete chore.proof;
      delete chore.note;
      delete chore.submittedAt;
      s.notifications.push({
        id: crypto.randomUUID(),
        title: chore.title,
        message: `Day confirmed (${nextCompletedDays.length}/${totalDays}) — complete all ${totalDays} days to earn ${money(chore.value)}!`,
        childId: chore.childId,
        date: new Date().toISOString(),
        targetRole: "child",
      });
    } else {
      chore.status = "approved";
      s.ledger.push({
        id: crypto.randomUUID(),
        childId: chore.childId,
        title: chore.title,
        amount: chore.value,
        type: "earning",
        date: new Date().toISOString(),
      });
      s.notifications.push({
        id: crypto.randomUUID(),
        title: chore.title,
        message: "Approved — pocket money earned!",
        childId: chore.childId,
        date: new Date().toISOString(),
        targetRole: "child",
      });
    }
  } else if (chore && action === "reject") {
    chore.status = "rejected";
    chore.note = String(payload["note"] ?? "");
    s.notifications.push({
      id: crypto.randomUUID(),
      title: chore.title,
      message: `Needs another try: ${chore.note}`,
      childId: chore.childId,
      date: new Date().toISOString(),
      targetRole: "child",
    });
  } else if (action === "pay") {
    const id = String(payload["childId"] ?? "");
    const current = balance(s, id);
    const requested =
      typeof payload["amount"] === "number" && payload["amount"] > 0
        ? Math.min(current, payload["amount"])
        : current;
    if (requested > 0) {
      s.ledger.push({
        id: crypto.randomUUID(),
        childId: id,
        title: "Pocket money paid",
        amount: -requested,
        type: "payment",
        date: new Date().toISOString(),
      });
    }
  } else if (action === "goal") {
    s.goals.push({
      id: crypto.randomUUID(),
      childId: String(payload["childId"] ?? ""),
      title: String(payload["title"] ?? ""),
      emoji: String(payload["emoji"] ?? "🎯"),
      target: Number(payload["target"] ?? 0),
      saved: 0,
    });
  } else if (action === "edit_goal") {
    const g = s.goals.find((item) => item.id === payload["id"]);
    if (g) {
      if (typeof payload["title"] === "string") g.title = payload["title"];
      if (typeof payload["emoji"] === "string") g.emoji = payload["emoji"];
      if (typeof payload["target"] === "number" && payload["target"] > 0) {
        g.target = payload["target"];
      }
      if (typeof payload["saved"] === "number" && payload["saved"] >= 0) {
        g.saved = Math.min(g.target, payload["saved"]);
      }
      g.achieved = g.saved >= g.target;
      if (g.achieved && !g.achievedAt) g.achievedAt = new Date().toISOString();
    }
  } else if (action === "delete_goal") {
    s.goals = s.goals.filter((g) => g.id !== payload["id"]);
  } else if (action === "allocate") {
    const g = s.goals.find((item) => item.id === payload["id"]);
    if (!g) throw new Error("Goal not found");
    const amount = Number(payload["amount"] ?? 0);
    const remaining = g.target - g.saved;
    if (amount <= 0 || remaining <= 0 || amount > remaining) {
      throw new Error("Amount exceeds goal target");
    }
    g.saved = Math.min(g.target, g.saved + amount);
    if (g.saved >= g.target) {
      g.achieved = true;
      g.achievedAt = new Date().toISOString();
    }
  } else if (action === "withdraw_goal") {
    const g = s.goals.find((item) => item.id === payload["id"]);
    if (!g) throw new Error("Goal not found");
    const amount = Number(payload["amount"] ?? 0);
    if (amount <= 0) throw new Error("Enter an amount above £0.00");
    g.saved = Math.max(0, g.saved - amount);
    if (g.saved < g.target) {
      g.achieved = false;
      delete g.achievedAt;
    }
  } else if (action === "achieve_goal") {
    const g = s.goals.find((item) => item.id === payload["id"]);
    if (g) {
      g.saved = g.target;
      g.achieved = true;
      g.achievedAt = new Date().toISOString();
    }
  } else if (action === "apply_budget_split") {
    const updates = Array.isArray(payload["updates"])
      ? (payload["updates"] as Array<Record<string, unknown>>)
      : [];
    for (const item of updates) {
      const target = s.chores.find((c) => c.id === item["id"]);
      if (!target) continue;
      if (typeof item["value"] === "number" && item["value"] >= 0) {
        target.value = Math.round(item["value"]);
      }
      if (isChorePriority(item["priority"])) {
        target.priority = item["priority"];
      }
      if (typeof item["priceLocked"] === "boolean") {
        target.priceLocked = item["priceLocked"];
      }
    }
    const bonusNotifications = Array.isArray(payload["bonusNotices"])
      ? (payload["bonusNotices"] as Array<Record<string, unknown>>)
      : [];
    for (const n of bonusNotifications) {
      s.notifications.push({
        id: crypto.randomUUID(),
        title: String(n["title"] ?? "🌟 Bonus pocket money unlocked!"),
        message: String(n["message"] ?? ""),
        childId: String(n["childId"] ?? ""),
        date: new Date().toISOString(),
        targetRole: "child",
      });
    }
  } else if (action === "clear_notifications") {
    s.notifications = [];
  }

  return s;
}
