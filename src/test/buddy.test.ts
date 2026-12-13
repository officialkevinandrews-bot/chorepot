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
  applyClearHabitatLayout,
  applyDailyCheckIn,
  applyFeedSnack,
  applyPetBuddy,
  applyPlaceProp,
  applyRemovePlacedProp,
  applySetWearableColor,
  applyUpdatePlacedProp,
  applyUseToy,
  buildBuddySpeech,
  careStarsForChore,
  computeBondRank,
  computeLiveBuddyStats,
  createDefaultBuddyState,
  getActiveHabitatLayout,
  getDailyChestProgress,
  getOwnedPropCount,
  getPlacedPropCount,
  normalizeBuddyState,
  type BuddyEvent,
  type BuddyState,
} from "../features/family/buddy";
import { getItemColorZones } from "../features/family/buddy-color-zones";
import { recolorRgbaBuffer } from "../features/family/buddy-recolor";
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

  it("has all generated habitats, 40 props, snacks, toys, and chest sprites on disk", () => {
    expect(BUDDY_PROPS).toHaveLength(40);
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

  it("has all 60 anime wearables (plus 3D wrap back/front layers) on disk, zero free starters, and 50/50 calibrated anchors", () => {
    expect(BUDDY_WEARABLES).toHaveLength(60);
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
    const wizardCloak = BUDDY_WEARABLES.find((w) => w.id === "back-star-cape");
    expect(scarf?.backImageUrl).toBe("/buddy/wearables/neck-striped-scarf-back.webp");
    expect(medal?.backImageUrl).toBe("/buddy/wearables/neck-gold-medal-back.webp");
    expect(cape?.frontImageUrl).toBe("/buddy/wearables/neck-hero-cape-front.webp");
    expect(wizardCloak?.frontImageUrl).toBe("/buddy/wearables/back-star-cape-front.webp");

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

    // Purchase-per-copy habitat props: buying copy #1 and copy #2 charges stars each time & places both
    state.stars = 100;
    state = applyBuyItem(state, "prop", "rug-rainbow", now);
    expect(getOwnedPropCount(state, "rug-rainbow")).toBe(1);
    expect(getPlacedPropCount(state, "rug-rainbow")).toBe(1);
    expect(state.stars).toBe(75);
    // Cannot place a 2nd copy before purchasing one!
    expect(() => applyPlaceProp(state, "rug-rainbow", undefined, now)).toThrow(/buy another copy/i);
    // Buying a 2nd copy increments owned inventory to 2 and places copy #2
    state = applyBuyItem(state, "prop", "rug-rainbow", now);
    expect(getOwnedPropCount(state, "rug-rainbow")).toBe(2);
    expect(getPlacedPropCount(state, "rug-rainbow")).toBe(2);
    expect(state.stars).toBe(50);

    // Removing 1 placed copy frees it back into inventory so it can be placed again without re-buying
    const placedUid = getActiveHabitatLayout(state)[0]!.uid;
    state = applyRemovePlacedProp(state, placedUid, now);
    expect(getPlacedPropCount(state, "rug-rainbow")).toBe(1);
    const placedAgain = applyPlaceProp(state, "rug-rainbow", { x: 32, y: 76 }, now);
    state = placedAgain.next;
    expect(getPlacedPropCount(state, "rug-rainbow")).toBe(2);
    expect(placedAgain.placed.x).toBe(32);

    // Per-habitat independent layouts: switching habitats keeps each room's decorated layout separate!
    state = applyBuyItem(state, "habitat", "cosy-bedroom", now);
    expect(getActiveHabitatLayout(state, "cosy-bedroom")).toHaveLength(0);
    expect(getActiveHabitatLayout(state, "treehouse-loft")).toHaveLength(2);
    state = applyPlaceProp(state, "rug-rainbow", { x: 65, y: 80 }, now).next;
    expect(getActiveHabitatLayout(state, "cosy-bedroom")).toHaveLength(1);
    expect(getActiveHabitatLayout(state, "treehouse-loft")).toHaveLength(2);

    state = applyBuyItem(state, "friend", "freddie-fox", now);
    expect(state.activeVisitorKey).toBe("freddie-fox");

    // Earnable wearables: buy with custom Try-On RGB colours, equip, take off, re-equip
    state.stars = 100;
    state = applyBuyItem(state, "wearable", "hat-star-crown", now, { z0: "#38bdf8" });
    expect(state.unlockedWearableIds).toContain("hat-star-crown");
    expect(state.equippedWearables?.hat).toBe("hat-star-crown");
    expect(state.wearableColors?.["hat-star-crown"]?.["z0"]).toBe("#38bdf8");
    expect(state.stars).toBe(35);
    // Toggling an owned wearable takes it off cleanly without re-charging
    state = applyBuyItem(state, "wearable", "hat-star-crown", now);
    expect(state.equippedWearables?.hat).toBeUndefined();
    expect(state.stars).toBe(35);

    const rank = computeBondRank(state.xp);
    expect(rank.level).toBeGreaterThanOrEqual(2);
  });

  it("extracts multi-zone colour maps, recolours zones preserving dark outlines, and migrates legacy dens/capes", () => {
    for (const w of BUDDY_WEARABLES) {
      expect(getItemColorZones(w.id).length, `Missing colour zones for ${w.id}`).toBeGreaterThan(0);
    }
    for (const p of BUDDY_PROPS) {
      expect(getItemColorZones(p.id).length, `Missing colour zones for ${p.id}`).toBeGreaterThan(0);
    }

    // Recolouring a bright crimson cape pixel shifts it to blue while leaving dark-brown ink outline untouched!
    const capeZones = getItemColorZones("neck-hero-cape");
    const buf = new Uint8ClampedArray([
      195,
      50,
      50,
      255, // crimson cape pixel
      48,
      30,
      22,
      255, // dark-brown anime outline pixel
    ]);
    recolorRgbaBuffer(buf, capeZones, { z0: "#2563eb" });
    expect(buf[2]).toBeGreaterThan(buf[0]!); // crimson turned blue!
    expect(buf[4]).toBe(48); // dark-brown outline preserved!
    expect(buf[5]).toBe(30);
    expect(buf[6]).toBe(22);

    // Legacy migration: cape in "neck" moves to "back" and legacy equippedProps become freeform placed items
    const migrated = normalizeBuddyState(
      {
        equippedHabitatId: "sunny-meadow",
        equippedWearables: { neck: "neck-hero-cape" },
        equippedProps: { floor: "rug-rainbow", left: "prop-mushroom-lamp" },
        unlockedPropIds: ["rug-rainbow", "prop-mushroom-lamp"],
      },
      bunny,
    );
    expect(migrated.equippedWearables?.back).toBe("neck-hero-cape");
    expect(migrated.equippedWearables?.neck).toBeUndefined();
    expect(getOwnedPropCount(migrated, "rug-rainbow")).toBe(1);
    expect(getActiveHabitatLayout(migrated, "sunny-meadow")).toHaveLength(2);

    // Updating & clearing placed props + setting/resetting wearable colours
    const firstUid = getActiveHabitatLayout(migrated, "sunny-meadow")[0]!.uid;
    const moved = applyUpdatePlacedProp(migrated, firstUid, {
      x: 42,
      y: 66,
      scale: 1.3,
      flipX: true,
      layer: "front",
      colors: { z0: "#ec4899" },
    });
    const updatedItem = getActiveHabitatLayout(moved, "sunny-meadow")[0]!;
    expect(updatedItem.x).toBe(42);
    expect(updatedItem.scale).toBe(1.3);
    expect(updatedItem.flipX).toBe(true);
    expect(updatedItem.layer).toBe("front");
    expect(updatedItem.colors?.["z0"]).toBe("#ec4899");

    const cleared = applyClearHabitatLayout(moved);
    expect(getActiveHabitatLayout(cleared, "sunny-meadow")).toHaveLength(0);

    const colored = applySetWearableColor(cleared, "hat-baseball-cap", "z0", "#10b981");
    expect(colored.wearableColors?.["hat-baseball-cap"]?.["z0"]).toBe("#10b981");
    const reset = applySetWearableColor(colored, "hat-baseball-cap", null, null);
    expect(reset.wearableColors?.["hat-baseball-cap"]).toBeUndefined();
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
