import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AVATAR_ANCHORS } from "../features/family/avatar-anchors";
import {
  CHILD_AVATARS,
  avatarValueForKey,
  extractAvatarKey,
  getChildAvatarByKey,
  resolveBuddyAvatarForChild,
} from "../features/family/avatars";
import {
  BALANCED_WEEK_BONUS_STARS,
  BUDDY_HABITATS,
  BUDDY_PROPS,
  BUDDY_SNACKS,
  BUDDY_TOYS,
  BUDDY_WEARABLES,
  DAILY_CHEST_STARS,
  PARENT_BONUS_TREAT_STARS,
  PAYDAY_PARTY_STARS,
  applyBuyItem,
  applyBuddyEvents,
  applyClaimDailyChest,
  applyClaimPaydayParty,
  applyDailyCheckIn,
  applyFeedSnack,
  applyPetBuddy,
  applyUseToy,
  buildBuddySpeech,
  careStarsForChore,
  computeBondRank,
  computeLiveBuddyStats,
  createDefaultBuddyState,
  getDailyChestProgress,
  type BuddyEvent,
} from "../features/family/buddy";
import { resolveEffectiveChildAvatar } from "../features/family/family-client";
import { currentWeekKey, today, type Chore } from "../features/family/model";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");

describe("ChorePot 50 Child Avatars & Buddy Assets", () => {
  it("registers all 50 unique child avatars with valid on-disk WebP files and metadata", () => {
    expect(CHILD_AVATARS).toHaveLength(50);
    const keys = new Set(CHILD_AVATARS.map((a) => a.key));
    expect(keys.size).toBe(50);

    const habitatIds = new Set(BUDDY_HABITATS.map((h) => h.id));
    const snackIds = new Set(BUDDY_SNACKS.map((s) => s.id));

    for (const av of CHILD_AVATARS) {
      expect(habitatIds.has(av.defaultHabitatId)).toBe(true);
      expect(snackIds.has(av.favoriteSnackId)).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, "avatars", `${av.key}.webp`);
      expect(fs.existsSync(diskPath), `Missing avatar asset: ${diskPath}`).toBe(true);
      expect(extractAvatarKey(avatarValueForKey(av.key))).toBe(av.key);
    }
  });

  it("has all generated habitats, props, snacks, toys, and chest sprites on disk", () => {
    for (const h of BUDDY_HABITATS) {
      const p = path.join(PUBLIC_DIR, h.imageUrl.replace(/^\/+/, ""));
      expect(fs.existsSync(p), `Missing habitat: ${p}`).toBe(true);
    }
    for (const item of [...BUDDY_PROPS, ...BUDDY_SNACKS, ...BUDDY_TOYS]) {
      const p = path.join(PUBLIC_DIR, item.imageUrl.replace(/^\/+/, ""));
      expect(fs.existsSync(p), `Missing item: ${p}`).toBe(true);
    }
    expect(fs.existsSync(path.join(PUBLIC_DIR, "buddy", "items", "chest-closed.webp"))).toBe(true);
    expect(fs.existsSync(path.join(PUBLIC_DIR, "buddy", "items", "chest-open.webp"))).toBe(true);
  });

  it("has all 20 anime wearables (plus 3D wrap back/front layers) on disk, zero free starters, and 50/50 calibrated anchors", () => {
    expect(BUDDY_WEARABLES).toHaveLength(20);
    for (const w of BUDDY_WEARABLES) {
      expect(w.price).toBeGreaterThan(0);
      const p = path.join(PUBLIC_DIR, w.imageUrl.replace(/^\/+/, ""));
      expect(fs.existsSync(p), `Missing wearable asset: ${p}`).toBe(true);
      if (w.backImageUrl) {
        const bp = path.join(PUBLIC_DIR, w.backImageUrl.replace(/^\/+/, ""));
        expect(fs.existsSync(bp), `Missing back-wrap wearable asset: ${bp}`).toBe(true);
      }
      if (w.frontImageUrl) {
        const fp = path.join(PUBLIC_DIR, w.frontImageUrl.replace(/^\/+/, ""));
        expect(fs.existsSync(fp), `Missing front-clasp wearable asset: ${fp}`).toBe(true);
      }
    }

    const scarf = BUDDY_WEARABLES.find((w) => w.id === "neck-striped-scarf");
    const medal = BUDDY_WEARABLES.find((w) => w.id === "neck-gold-medal");
    const cape = BUDDY_WEARABLES.find((w) => w.id === "neck-hero-cape");
    expect(scarf?.backImageUrl).toBe("/buddy/wearables/neck-striped-scarf-back.webp");
    expect(medal?.backImageUrl).toBe("/buddy/wearables/neck-gold-medal-back.webp");
    expect(cape?.frontImageUrl).toBe("/buddy/wearables/neck-hero-cape-front.webp");

    const bunny = getChildAvatarByKey("bella-bunny")!;
    const fresh = createDefaultBuddyState(bunny);
    expect(fresh.unlockedWearableIds ?? []).toEqual([]);
    expect(fresh.equippedWearables ?? {}).toEqual({});

    for (const av of CHILD_AVATARS) {
      const a = AVATAR_ANCHORS[av.key];
      expect(a, `Missing calibrated anchor for ${av.key}`).toBeDefined();
      expect(a!.hat.w).toBeGreaterThan(10);
      expect(a!.eyes.w).toBeGreaterThan(20);
      expect(a!.neck.w).toBeGreaterThan(10);
      expect(a!.cape.w).toBeGreaterThan(30);
      expect(a!.hand.w).toBeGreaterThan(10);
    }
  });

  it("maps legacy emoji avatars cleanly to a full-body buddy character", () => {
    expect(resolveBuddyAvatarForChild("🦊").key).toBe("freddie-fox");
    expect(resolveBuddyAvatarForChild("🦄").key).toBe("una-unicorn");
    expect(resolveBuddyAvatarForChild("avatar:drusilla-dragon").key).toBe("drusilla-dragon");
  });
});

describe("ChorePot Buddy Tamagotchi Engine", () => {
  const bunny = getChildAvatarByKey("bella-bunny")!;

  it("decays gently over 48+ hours and never drops below the cosy floor", () => {
    const start = new Date("2026-12-10T10:00:00Z");
    const state = createDefaultBuddyState(bunny, start.toISOString());
    const threeDaysLater = new Date("2026-12-13T10:00:00Z");

    const live = computeLiveBuddyStats(state, threeDaysLater);
    expect(live.mood).toBe(28);
    expect(live.energy).toBe(28);
    expect(live.sparkle).toBe(28);
    expect(live.vitalityState).toBe("sleepy");
  });

  it("awards Care Stars scaled by chore priority including £0 daily habits", () => {
    expect(careStarsForChore({ priority: 1, value: 0, title: "Brush teeth" })).toBe(10);
    expect(careStarsForChore({ priority: 2, value: 0, title: "Set dinner table" })).toBe(20);
    expect(careStarsForChore({ priority: 3, value: 150, title: "Maths homework" })).toBe(35);
    expect(careStarsForChore({ priority: 4, value: 300, title: "Hoover living room" })).toBe(50);
  });

  it("applies chore approval, parent bonus treats, Balanced Buddy bonus, and prevents double-counting", () => {
    const now = "2026-12-13T12:00:00Z";
    const week = currentWeekKey(new Date(now));
    const base = createDefaultBuddyState(bunny, now);

    const events: BuddyEvent[] = [
      {
        id: "ev-1",
        kind: "chore_approved",
        childId: "child-1",
        choreId: "c1",
        choreTitle: "Make bed",
        category: "self_care",
        priority: 1,
        stars: 10,
        bonusStars: PARENT_BONUS_TREAT_STARS,
        bonusNote: "Super neat corners!",
        snackId: bunny.favoriteSnackId,
        weekKey: week,
        createdAt: "2026-12-13T12:01:00Z",
      },
      {
        id: "ev-2",
        kind: "chore_approved",
        childId: "child-1",
        choreId: "c2",
        choreTitle: "Set table",
        category: "house_care",
        priority: 2,
        stars: 20,
        weekKey: week,
        createdAt: "2026-12-13T12:02:00Z",
      },
      {
        id: "ev-3",
        kind: "chore_approved",
        childId: "child-1",
        choreId: "c3",
        choreTitle: "Water plants",
        category: "eco_pets_outdoors",
        priority: 2,
        stars: 20,
        weekKey: week,
        createdAt: "2026-12-13T12:03:00Z",
      },
    ];

    const updated = applyBuddyEvents(base, events, "child-1");
    const expectedStars =
      base.stars + 10 + PARENT_BONUS_TREAT_STARS + 20 + 20 + BALANCED_WEEK_BONUS_STARS;
    expect(updated.stars).toBe(expectedStars);
    expect(updated.snackInventory[bunny.favoriteSnackId]).toBe(3); // 2 starter + 1 parent bonus
    expect(updated.categoryWinsThisWeek?.bonusClaimed).toBe(true);
    expect(updated.pendingCelebration).toBeDefined();

    // Idempotency: applying the exact same events again does not double-count
    const again = applyBuddyEvents(updated, events, "child-1");
    expect(again.stars).toBe(updated.stars);
  });

  it("handles daily check-in, streaks, and forgiving 1-day weekly Streak Shield", () => {
    const day1 = new Date("2026-12-07T09:00:00");
    const day2 = new Date("2026-12-08T09:00:00");
    const day4 = new Date("2026-12-10T09:00:00"); // skipped day 3!

    const state = createDefaultBuddyState(bunny, day1.toISOString());
    const r1 = applyDailyCheckIn(state, day1);
    expect(r1.alreadyCheckedIn).toBe(false);
    expect(r1.next.streakDays).toBe(1);

    // Same day again is ignored
    const r1Dup = applyDailyCheckIn(r1.next, day1);
    expect(r1Dup.alreadyCheckedIn).toBe(true);

    const r2 = applyDailyCheckIn(r1.next, day2);
    expect(r2.next.streakDays).toBe(2);

    // 2-day gap saves the streak via Streak Shield!
    const r4 = applyDailyCheckIn(r2.next, day4);
    expect(r4.usedStreakShield).toBe(true);
    expect(r4.next.streakDays).toBe(3);
  });

  it("supports petting, favourite snack feeding, toys, Daily Chore Chest, Payday Party, and Star Shop", () => {
    const now = new Date();
    let state = createDefaultBuddyState(bunny, now.toISOString());
    state.stars = 150;
    state.mood = 50;
    state.energy = 50;
    state.sparkle = 50;

    state = applyPetBuddy(state, now);
    expect(state.mood).toBeGreaterThan(50);

    const fed = applyFeedSnack(state, bunny.favoriteSnackId, bunny, now);
    expect(fed.isFavorite).toBe(true);
    expect(fed.next.energy).toBeGreaterThan(state.energy);
    expect(fed.next.xp).toBe(state.xp + 12);
    state = fed.next;

    state = applyUseToy(state, "toy-sparkle-brush", now);
    expect(state.sparkle).toBeGreaterThan(50);

    // Daily Chore Chest unlocks once today's chores hit target
    const d = today();
    const chores: Chore[] = [
      {
        id: "ch1",
        title: "Make bed",
        childId: "c1",
        day: d,
        days: [d],
        value: 0,
        emoji: "🛏️",
        status: "approved",
      },
      {
        id: "ch2",
        title: "Brush teeth",
        childId: "c1",
        day: d,
        days: [d],
        value: 0,
        emoji: "🪥",
        status: "pending",
      },
    ];
    const progress = getDailyChestProgress(chores, state, now);
    expect(progress.readyToClaim).toBe(true);
    const chestRes = applyClaimDailyChest(state, chores, bunny, now);
    expect(chestRes.stars).toBe(DAILY_CHEST_STARS);
    state = chestRes.next;

    // Payday party awards stars & ribbon once per week
    const partyRes = applyClaimPaydayParty(state, now);
    expect(partyRes.stars).toBe(PAYDAY_PARTY_STARS);
    expect(partyRes.next.weeklyRibbons).toContain(partyRes.weekKey);
    state = partyRes.next;

    // Star shop purchase + equip habitat, prop, aura, playdate friend
    const starsBefore = state.stars;
    state = applyBuyItem(state, "habitat", "treehouse-loft", now);
    expect(state.equippedHabitatId).toBe("treehouse-loft");
    expect(state.stars).toBe(starsBefore - 60);

    state = applyBuyItem(state, "prop", "rug-rainbow", now);
    expect(state.equippedProps.floor).toBe("rug-rainbow");
    // Toggling owned prop removes it cleanly
    state = applyBuyItem(state, "prop", "rug-rainbow", now);
    expect(state.equippedProps.floor).toBeUndefined();

    state = applyBuyItem(state, "friend", "freddie-fox", now);
    expect(state.activeVisitorKey).toBe("freddie-fox");

    // Earnable wearables: buy, equip, take off, re-equip
    state.stars = 100;
    state = applyBuyItem(state, "wearable", "hat-star-crown", now);
    expect(state.unlockedWearableIds).toContain("hat-star-crown");
    expect(state.equippedWearables?.hat).toBe("hat-star-crown");
    expect(state.stars).toBe(35);
    // Toggling an owned wearable takes it off cleanly without re-charging
    state = applyBuyItem(state, "wearable", "hat-star-crown", now);
    expect(state.equippedWearables?.hat).toBeUndefined();
    expect(state.stars).toBe(35);

    const rank = computeBondRank(state.xp);
    expect(rank.level).toBeGreaterThanOrEqual(2);
  });

  it("generates contextual chore-aware buddy speech", () => {
    const now = new Date();
    const d = today();
    const state = createDefaultBuddyState(bunny, now.toISOString());
    state.lastCheckInDate = "2026-12-13";
    const chores: Chore[] = [
      {
        id: "m1",
        title: "Tidy your desk",
        childId: "c1",
        day: d,
        days: [d],
        priority: 2,
        value: 50,
        emoji: "📚",
        status: "todo",
      },
    ];
    const line = buildBuddySpeech({
      childName: "Lily",
      avatarDef: bunny,
      buddy: state,
      childChores: chores,
      now: new Date("2026-12-13T14:00:00"),
    });
    expect(line).toContain("Tidy your desk");
    expect(line).toContain("+20⭐");
  });

  it("persists child avatar switches across Kid Mode, real child accounts, and multi-device updates without reverting", () => {
    // 1. Parent switches a real child account's avatar in Kid Mode while profiles.avatar is still legacy "🌱"
    const fromParentKidMode = resolveEffectiveChildAvatar(
      "real-child-1",
      "🌱",
      {
        "real-child-1": {
          avatar: "avatar:drusilla-dragon",
          updatedAt: "2026-12-13T15:35:00Z",
        },
      },
      undefined,
      undefined,
      undefined,
    );
    expect(fromParentKidMode).toBe("avatar:drusilla-dragon");

    // 2. Child later switches their own avatar on their own device — newer child override wins
    const childSwitchedLater = resolveEffectiveChildAvatar(
      "real-child-1",
      "🌱",
      {
        "real-child-1": {
          avatar: "avatar:drusilla-dragon",
          updatedAt: "2026-12-13T15:35:00Z",
        },
      },
      {
        avatar: "avatar:barry-blue-shark",
        updatedAt: "2026-12-13T15:36:00Z",
      },
      undefined,
      undefined,
    );
    expect(childSwitchedLater).toBe("avatar:barry-blue-shark");

    // 3. Petting on another device (newer buddyState.updatedAt) does NOT revert an explicit avatar switch
    const olderBuddy = createDefaultBuddyState(bunny, "2026-12-13T15:37:00Z");
    olderBuddy.avatarKey = "bella-bunny";
    const stillShark = resolveEffectiveChildAvatar(
      "real-child-1",
      "👧🏼",
      {},
      {
        avatar: "avatar:barry-blue-shark",
        updatedAt: "2026-12-13T15:36:00Z",
      },
      olderBuddy,
      undefined,
    );
    expect(stillShark).toBe("avatar:barry-blue-shark");
  });
});
