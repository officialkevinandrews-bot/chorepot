import { useEffect, useRef, useState } from "react";
import {
  Check,
  Crown,
  Eye,
  Flame,
  Gift,
  Heart,
  Home,
  PartyPopper,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CHILD_AVATARS,
  avatarImageUrl,
  avatarValueForKey,
  resolveBuddyAvatarForChild,
  type ChildAvatarDef,
} from "./avatars";
import { AvatarBadge, ChildAvatarPicker } from "./avatar-ui";
import {
  BALANCED_WEEK_BONUS_STARS,
  BUDDY_AURAS,
  BUDDY_HABITATS,
  BUDDY_PROPS,
  BUDDY_SNACKS,
  BUDDY_TOYS,
  BUDDY_TRICKS,
  BUDDY_WEARABLES,
  DAILY_CHECK_IN_STARS,
  DAILY_CHEST_STARS,
  PAYDAY_PARTY_STARS,
  PLAYDATE_FRIEND_PRICE,
  SIBLING_CHEER_RECEIVER_STARS,
  SIBLING_CHEER_SENDER_STARS,
  careStarsForChore,
  computeBondRank,
  computeLiveBuddyStats,
  getBuddyDisplayName,
  getDailyChestProgress,
  localDateKey,
  type BuddyPropSlot,
  type BuddyState,
  type BuddyTrickId,
  type BuddyWearableDef,
  type BuddyWearableSlot,
} from "./buddy";
import { playBuddySound } from "./buddy-sounds";
import { BuddyStage, type StageAnimEffect } from "./buddy-stage";
import { ChoreIcon } from "./chore-icon";
import {
  CHORE_CATEGORIES,
  currentWeekKey,
  isChoreScheduledOnDay,
  money,
  today,
  type Chore,
  type Member,
} from "./model";

const SIBLING_CHEER_PRESETS = [
  "High five! You're smashing your chores today! 🙌",
  "Go team! Sending you extra Care Star luck! ⭐",
  "Our buddies are cheering for you! 🎉",
  "You've totally got this! 💪",
];

type StudioTab = "care" | "wear" | "den" | "shop" | "buddies";
type DenSection = "habitats" | "decor" | "auras";
type ShopSection = "snacks" | "toys" | "tricks" | "friends";

/**
 * Viewport-locked, zero-page-scroll Buddy Studio:
 * - PC & Tablet Landscape: Side-by-side Split Screen (Live Stage + Quick Care on Left; independently scrollable tabbed panel on Right)
 * - Phone Portrait & Narrow Tablet Portrait: Pinned Live Stage at Top (~42%) + independently scrollable tabbed Bottom Drawer (~58%)
 * - Phone Landscape: Automatically switches to Compact Side-by-Side Split so rotated phones keep both Buddy & picker in full view!
 */
export function BuddyDenView({
  childMember,
  avatarDef,
  buddy,
  allBuddies,
  childChores,
  allChores,
  siblings,
  paydayDay,
  busy,
  onPet,
  onCheckIn,
  onFeedSnack,
  onUseToy,
  onPerformTrick,
  onClaimChest,
  onClaimPaydayParty,
  onBuyOrEquip,
  onSaveNickname,
  onSwitchAvatar,
  onToggleSound,
  onDismissCelebration,
  onSendSiblingCheer,
  onJumpToChore,
}: {
  childMember: Member;
  avatarDef: ChildAvatarDef;
  buddy: BuddyState;
  allBuddies?: Record<string, BuddyState> | undefined;
  childChores: Chore[];
  allChores: Chore[];
  siblings: Member[];
  paydayDay: number;
  busy: boolean;
  onPet: () => void;
  onCheckIn: () => void;
  onFeedSnack: (snackId: string) => void;
  onUseToy: (toyId: string) => void;
  onPerformTrick: (trickId: BuddyTrickId) => void;
  onClaimChest: () => void;
  onClaimPaydayParty: () => void;
  onBuyOrEquip: (
    category: "habitat" | "prop" | "wearable" | "snack" | "toy" | "aura" | "trick" | "friend",
    itemId: string,
  ) => void;
  onSaveNickname: (nickname: string) => void;
  onSwitchAvatar: (avatarValue: string, nextAvatarDef: ChildAvatarDef) => void;
  onToggleSound: () => void;
  onDismissCelebration: () => void;
  onSendSiblingCheer: (toChildId: string, message: string) => void;
  onJumpToChore: (chore: Chore) => void;
}) {
  const [studioTab, setStudioTab] = useState<StudioTab>("care");
  const [wearSlot, setWearSlot] = useState<"all" | BuddyWearableSlot>("all");
  const [denSection, setDenSection] = useState<DenSection>("habitats");
  const [decorSlot, setDecorSlot] = useState<"all" | BuddyPropSlot>("all");
  const [shopSection, setShopSection] = useState<ShopSection>("snacks");
  const [friendSearch, setFriendSearch] = useState("");
  const [cheerMsgIdx, setCheerMsgIdx] = useState(0);
  const [previewWearable, setPreviewWearable] = useState<BuddyWearableDef | null>(null);
  const [effect, setEffect] = useState<StageAnimEffect | null>(null);
  const [speechOverride, setSpeechOverride] = useState<string | null>(null);
  const fxTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fxTimer.current) window.clearTimeout(fxTimer.current);
    };
  }, []);

  // Clear preview automatically if the child unlocks that wearable
  useEffect(() => {
    if (previewWearable && (buddy.unlockedWearableIds ?? []).includes(previewWearable.id)) {
      setPreviewWearable(null);
    }
  }, [buddy.unlockedWearableIds, previewWearable]);

  function triggerFx(fx: StageAnimEffect, speech?: string, durationMs = 2400) {
    setEffect(fx);
    if (speech) setSpeechOverride(speech);
    if (fxTimer.current) window.clearTimeout(fxTimer.current);
    fxTimer.current = window.setTimeout(() => {
      setEffect(null);
      setSpeechOverride(null);
    }, durationMs);
  }

  const live = computeLiveBuddyStats(buddy);
  const rank = computeBondRank(buddy.xp);
  const displayName = getBuddyDisplayName(buddy, avatarDef);
  const todayStr = localDateKey();
  const weekKey = currentWeekKey();
  const checkedInToday = buddy.lastCheckInDate === todayStr;
  const chest = getDailyChestProgress(childChores, buddy);
  const dayIdx = today();

  const remainingTodayChores = childChores.filter(
    (c) => isChoreScheduledOnDay(c, dayIdx) && (c.status === "todo" || c.status === "rejected"),
  );
  const approvedThisWeekCount = childChores.filter((c) => c.status === "approved").length;
  const isPaydayWindow = dayIdx === paydayDay || dayIdx === (paydayDay + 1) % 7;
  const canCelebratePayday =
    isPaydayWindow && approvedThisWeekCount > 0 && buddy.lastPaydayPartyWeek !== weekKey;

  const weekCats =
    buddy.categoryWinsThisWeek?.weekKey === weekKey ? buddy.categoryWinsThisWeek.categories : [];
  const balancedClaimed =
    buddy.categoryWinsThisWeek?.weekKey === weekKey &&
    Boolean(buddy.categoryWinsThisWeek.bonusClaimed);

  const ownedSnacks = BUDDY_SNACKS.filter((s) => (buddy.snackInventory[s.id] ?? 0) > 0);
  const unlockedToys = BUDDY_TOYS.filter((t) => buddy.unlockedToyIds.includes(t.id));
  const unlockedTricks = BUDDY_TRICKS.filter((t) => buddy.unlockedTrickIds.includes(t.id));
  const unlockedWearables = buddy.unlockedWearableIds ?? [];
  const equippedWearables = buddy.equippedWearables ?? {};
  const equippedWearCount = Object.values(equippedWearables).filter(Boolean).length;

  const filteredPlaydatePool = CHILD_AVATARS.filter((a) => {
    if (a.key === avatarDef.key) return false;
    const q = friendSearch.trim().toLowerCase();
    if (!q) return true;
    return a.name.toLowerCase().includes(q) || a.species.toLowerCase().includes(q);
  });

  const quickSnack =
    ownedSnacks.find((s) => s.id === avatarDef.favoriteSnackId) ?? ownedSnacks[0] ?? null;

  function handleBuyOrEquipWearable(item: BuddyWearableDef) {
    const owned = unlockedWearables.includes(item.id);
    if (!owned && buddy.stars < item.price) return;
    setPreviewWearable(null);
    playBuddySound(owned ? "pet" : "unlock", buddy.soundEnabled);
    if (!owned) {
      triggerFx({ id: Date.now(), kind: "checkin" }, `Woohoo! Unlocked & wearing ${item.name}! ✨`);
    }
    onBuyOrEquip("wearable", item.id);
  }

  return (
    <div className="buddy-studio" aria-label="ChorePot Buddy Studio">
      {/* LEFT / TOP PANE: ALWAYS-VISIBLE LIVE BUDDY STAGE + DESKTOP QUICK BAR */}
      <div className="buddy-studio-stage-pane">
        <BuddyStage
          childName={childMember.name}
          avatarDef={avatarDef}
          buddy={buddy}
          allBuddies={allBuddies}
          childChores={childChores}
          allChores={allChores}
          siblings={siblings}
          studioMode
          activeEffect={effect}
          speechOverride={speechOverride}
          previewWearable={previewWearable}
          onBuyPreviewWearable={handleBuyOrEquipWearable}
          onClearPreviewWearable={() => setPreviewWearable(null)}
          onPet={() => {
            triggerFx({ id: Date.now(), kind: "pet" }, `Hehe! ${displayName} loves pats! 💖`);
            onPet();
          }}
          onToggleSound={onToggleSound}
          onSaveNickname={onSaveNickname}
          onDismissCelebration={onDismissCelebration}
        />

        {/* Compact Vitals + Instant Care Bar pinned directly beneath Stage on wide/desktop viewports */}
        <div className="buddy-studio-quickstrip">
          <div className="buddy-quickstrip-meters">
            <div className="buddy-qs-meter">
              <span>💖 {live.mood}%</span>
              <div className="buddy-meter-track is-slim">
                <div className="buddy-meter-fill is-mood" style={{ width: `${live.mood}%` }} />
              </div>
            </div>
            <div className="buddy-qs-meter">
              <span>⚡ {live.energy}%</span>
              <div className="buddy-meter-track is-slim">
                <div className="buddy-meter-fill is-energy" style={{ width: `${live.energy}%` }} />
              </div>
            </div>
            <div className="buddy-qs-meter">
              <span>✨ {live.sparkle}%</span>
              <div className="buddy-meter-track is-slim">
                <div
                  className="buddy-meter-fill is-sparkle"
                  style={{ width: `${live.sparkle}%` }}
                />
              </div>
            </div>
            <div className="buddy-qs-meter">
              <span>
                {rank.badge} Lv {rank.level}
              </span>
              <div className="buddy-meter-track is-slim">
                <div
                  className="buddy-meter-fill is-bond"
                  style={{ width: `${rank.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="buddy-quickstrip-actions">
            {!checkedInToday && (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                className="buddy-btn-checkin"
                onClick={() => {
                  playBuddySound("checkin", buddy.soundEnabled);
                  triggerFx(
                    { id: Date.now(), kind: "checkin" },
                    `Good to see you, ${childMember.name}! +${DAILY_CHECK_IN_STARS}⭐!`,
                  );
                  onCheckIn();
                }}
              >
                <Sun size={14} /> Say Hi (+{DAILY_CHECK_IN_STARS}⭐)
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                playBuddySound("pet", buddy.soundEnabled);
                triggerFx({ id: Date.now(), kind: "pet" }, `Aww, ${displayName} is beaming! 💖`);
                onPet();
              }}
            >
              <Heart size={14} /> Pet
            </Button>

            {quickSnack && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  const isFav = quickSnack.id === avatarDef.favoriteSnackId;
                  playBuddySound(isFav ? "favorite_feed" : "feed", buddy.soundEnabled);
                  triggerFx(
                    {
                      id: Date.now(),
                      kind: "feed",
                      snackImageUrl: quickSnack.imageUrl,
                      isFavorite: isFav,
                    },
                    isFav
                      ? `YUM!! ${quickSnack.name} is my FAVOURITE! 💖`
                      : `Crunch, munch! Delicious ${quickSnack.name}!`,
                  );
                  onFeedSnack(quickSnack.id);
                }}
              >
                <img src={quickSnack.imageUrl} alt="" className="h-4 w-4 object-contain" />
                Feed (×{buddy.snackInventory[quickSnack.id] ?? 0})
              </Button>
            )}

            {unlockedToys.slice(0, 2).map((toy) => (
              <Button
                key={toy.id}
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  playBuddySound(toy.kind === "wash" ? "wash" : "play", buddy.soundEnabled);
                  triggerFx(
                    {
                      id: Date.now(),
                      kind: toy.kind === "wash" ? "wash" : "play",
                      toyImageUrl: toy.imageUrl,
                    },
                    toy.kind === "wash"
                      ? `Squeaky clean & sparkly! ✨`
                      : `Woohoo! Playing with the ${toy.name}! 🎉`,
                  );
                  onUseToy(toy.id);
                }}
              >
                <img src={toy.imageUrl} alt="" className="h-4 w-4 object-contain" />
                {toy.kind === "wash" ? "Wash" : "Play"}
              </Button>
            ))}

            {chest.readyToClaim && (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                className="buddy-btn-chest"
                onClick={() => {
                  playBuddySound("chest", buddy.soundEnabled);
                  triggerFx(
                    { id: Date.now(), kind: "chest" },
                    `HOORAY! +${DAILY_CHEST_STARS}⭐ & a favourite treat!`,
                  );
                  onClaimChest();
                }}
              >
                <Gift size={14} /> Open Chest!
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT / BOTTOM PANE: SELF-CONTAINED TABBED CONTROL DRAWER (ONLY THIS SCROLLS!) */}
      <div className="buddy-studio-drawer-pane">
        <div className="buddy-drawer-tabs" role="tablist" aria-label="Buddy Studio controls">
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === "care"}
            className={`buddy-drawer-tab ${studioTab === "care" ? "active" : ""}`}
            onClick={() => setStudioTab("care")}
          >
            <Sparkles size={15} />
            <span>Care</span>
            {(chest.readyToClaim || !checkedInToday) && <span className="buddy-tab-pip" />}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={studioTab === "wear"}
            className={`buddy-drawer-tab ${studioTab === "wear" ? "active" : ""}`}
            onClick={() => setStudioTab("wear")}
          >
            <Crown size={15} />
            <span>Wear</span>
            {equippedWearCount > 0 && <span className="buddy-tab-count">{equippedWearCount}</span>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={studioTab === "den"}
            className={`buddy-drawer-tab ${studioTab === "den" ? "active" : ""}`}
            onClick={() => setStudioTab("den")}
          >
            <Home size={15} />
            <span>Den</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={studioTab === "shop"}
            className={`buddy-drawer-tab ${studioTab === "shop" ? "active" : ""}`}
            onClick={() => setStudioTab("shop")}
          >
            <ShoppingBag size={15} />
            <span>Shop</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={studioTab === "buddies"}
            className={`buddy-drawer-tab ${studioTab === "buddies" ? "active" : ""}`}
            onClick={() => setStudioTab("buddies")}
          >
            <Users size={15} />
            <span>50 Buddies</span>
          </button>
        </div>

        <div className="buddy-drawer-scroll">
          {/* TAB 1: CARE, SNACKS, TRICKS, CHEST, MISSIONS & SIBLINGS */}
          {studioTab === "care" && (
            <div className="buddy-drawer-stack">
              {/* Compact Action Row (especially handy on mobile portrait/landscape!) */}
              <div className="buddy-drawer-section">
                <div className="buddy-drawer-section-head">
                  <strong>Quick Care & Tricks</strong>
                  <span className="text-xs font-bold text-amber-700">⭐ {buddy.stars} Stars</span>
                </div>
                <div className="buddy-chip-row">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy || checkedInToday}
                    variant={checkedInToday ? "secondary" : "default"}
                    className={!checkedInToday ? "buddy-btn-checkin" : ""}
                    onClick={() => {
                      playBuddySound("checkin", buddy.soundEnabled);
                      triggerFx(
                        { id: Date.now(), kind: "checkin" },
                        `Yay! Daily check-in +${DAILY_CHECK_IN_STARS}⭐!`,
                      );
                      onCheckIn();
                    }}
                  >
                    <Sun size={14} />{" "}
                    {checkedInToday ? "Checked in ✓" : `Say Hi (+${DAILY_CHECK_IN_STARS}⭐)`}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      playBuddySound("pet", buddy.soundEnabled);
                      triggerFx(
                        { id: Date.now(), kind: "pet" },
                        `Hehe! ${displayName} loves pats!`,
                      );
                      onPet();
                    }}
                  >
                    <Heart size={14} /> Pet
                  </Button>

                  {unlockedToys.map((toy) => (
                    <Button
                      key={toy.id}
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        playBuddySound(toy.kind === "wash" ? "wash" : "play", buddy.soundEnabled);
                        triggerFx(
                          {
                            id: Date.now(),
                            kind: toy.kind === "wash" ? "wash" : "play",
                            toyImageUrl: toy.imageUrl,
                          },
                          toy.kind === "wash"
                            ? `Sparkling clean with ${toy.name}! ✨`
                            : `Woohoo! Playing with ${toy.name}! 🎉`,
                        );
                        onUseToy(toy.id);
                      }}
                    >
                      <img src={toy.imageUrl} alt="" className="h-4 w-4 object-contain" />
                      {toy.name.split(" ").slice(-1)[0]}
                    </Button>
                  ))}
                </div>

                {/* Unlocked Tricks */}
                <div className="buddy-chip-row mt-2">
                  {unlockedTricks.map((trick) => (
                    <button
                      key={trick.id}
                      type="button"
                      disabled={busy}
                      className="buddy-trick-chip"
                      onClick={() => {
                        playBuddySound("trick", buddy.soundEnabled);
                        triggerFx(
                          { id: Date.now(), kind: "trick", trickId: trick.id },
                          trick.speech,
                        );
                        onPerformTrick(trick.id);
                      }}
                    >
                      <span>{trick.emoji}</span> {trick.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Owned Snacks */}
              <div className="buddy-drawer-section">
                <div className="buddy-drawer-section-head">
                  <strong>🧁 Feed a Snack</strong>
                  <button
                    type="button"
                    className="buddy-tray-link"
                    onClick={() => {
                      setStudioTab("shop");
                      setShopSection("snacks");
                    }}
                  >
                    + Buy snacks
                  </button>
                </div>
                {ownedSnacks.length > 0 ? (
                  <div className="buddy-chip-row">
                    {ownedSnacks.map((snack) => {
                      const count = buddy.snackInventory[snack.id] ?? 0;
                      const isFav = snack.id === avatarDef.favoriteSnackId;
                      return (
                        <button
                          key={snack.id}
                          type="button"
                          disabled={busy}
                          className={`buddy-snack-chip ${isFav ? "is-fav" : ""}`}
                          onClick={() => {
                            playBuddySound(isFav ? "favorite_feed" : "feed", buddy.soundEnabled);
                            triggerFx(
                              {
                                id: Date.now(),
                                kind: "feed",
                                snackImageUrl: snack.imageUrl,
                                isFavorite: isFav,
                              },
                              isFav
                                ? `YUM!! ${snack.name} is ${displayName}'s FAVOURITE! 💖`
                                : `Nom nom! Delicious ${snack.name}!`,
                            );
                            onFeedSnack(snack.id);
                          }}
                        >
                          <img src={snack.imageUrl} alt="" className="h-5 w-5 object-contain" />
                          <span>{snack.name}</span>
                          <span className="buddy-chip-count">×{count}</span>
                          {isFav && <span className="buddy-fav-tag">♥ Fav</span>}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="m-0 text-xs text-muted-foreground">
                    Snack jar empty! Buy treats in the Shop or crack open today’s Chore Chest.
                  </p>
                )}
              </div>

              {/* Daily Chore Chest */}
              <div
                className={`buddy-chest-card is-compact ${chest.readyToClaim ? "is-ready" : ""}`}
              >
                <img
                  src={
                    chest.claimedToday
                      ? "/buddy/items/chest-open.webp"
                      : "/buddy/items/chest-closed.webp"
                  }
                  alt="Daily Chore Chest"
                  className="buddy-chest-img is-sm"
                />
                <div className="min-w-0 flex-1">
                  <span className="eyebrow">DAILY CHORE CHEST</span>
                  <div className="text-sm font-extrabold">
                    {chest.claimedToday
                      ? "Opened today! 🎉"
                      : chest.readyToClaim
                        ? `Ready! (+${DAILY_CHEST_STARS}⭐ + Fav Snack)`
                        : `${chest.doneTodayCount} / ${chest.targetCount} chores today`}
                  </div>
                </div>
                {chest.readyToClaim ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    className="buddy-btn-chest"
                    onClick={() => {
                      playBuddySound("chest", buddy.soundEnabled);
                      triggerFx(
                        { id: Date.now(), kind: "chest" },
                        `HOORAY! +${DAILY_CHEST_STARS}⭐ & a favourite treat!`,
                      );
                      onClaimChest();
                    }}
                  >
                    <Gift size={14} /> Open!
                  </Button>
                ) : (
                  <span className="buddy-chest-status">
                    {chest.claimedToday
                      ? "✓ Claimed"
                      : `${chest.doneTodayCount}/${chest.targetCount}`}
                  </span>
                )}
              </div>

              {/* Weekly Payday Party or Balanced Bonus */}
              {canCelebratePayday ? (
                <div className="buddy-payday-card is-compact">
                  <PartyPopper size={22} className="shrink-0 text-pink-600" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold uppercase text-pink-700">
                      Weekly Payday Party
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {approvedThisWeekCount} chores approved — claim +{PAYDAY_PARTY_STARS}⭐ & a
                      Ribbon!
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      playBuddySound("chest", buddy.soundEnabled);
                      triggerFx(
                        { id: Date.now(), kind: "chest" },
                        `Payday Party!! +${PAYDAY_PARTY_STARS}⭐ & Weekly Ribbon! 🎀`,
                      );
                      onClaimPaydayParty();
                    }}
                  >
                    Party!
                  </Button>
                </div>
              ) : (
                <div className="buddy-drawer-section">
                  <div className="buddy-drawer-section-head">
                    <strong>
                      Balanced Buddy ({weekCats.length}/3 categories
                      {balancedClaimed ? ` · +${BALANCED_WEEK_BONUS_STARS}⭐ ✓` : ""})
                    </strong>
                  </div>
                  <div className="buddy-cat-dots">
                    {CHORE_CATEGORIES.map((cat) => {
                      const hit = weekCats.includes(cat.id);
                      return (
                        <span key={cat.id} className={`buddy-cat-pill ${hit ? "is-hit" : ""}`}>
                          {cat.emoji} {cat.shortLabel} {hit ? "✓" : ""}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Today's Star Missions */}
              <div className="buddy-drawer-section">
                <div className="buddy-drawer-section-head">
                  <strong>⭐ Today’s Star Missions</strong>
                  <span className="text-[11px] text-muted-foreground">
                    £0 habits earn stars too!
                  </span>
                </div>
                <div className="space-y-1.5">
                  {remainingTodayChores.length > 0 ? (
                    remainingTodayChores.map((c) => (
                      <div key={c.id} className="buddy-mission-row is-compact">
                        <div className="flex min-w-0 items-center gap-2">
                          <ChoreIcon chore={c} className="h-7 w-7 shrink-0 rounded-md" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold">{c.title}</div>
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="buddy-star-reward-pill">
                                +{careStarsForChore(c)}⭐
                              </span>
                              {c.value > 0 && <span>{money(c.value)}</span>}
                            </div>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-xs"
                          onClick={() => onJumpToChore(c)}
                        >
                          Done
                        </Button>
                      </div>
                    ))
                  ) : (
                    <p className="m-0 text-xs text-muted-foreground">
                      All today’s missions ticked off! 🌟
                    </p>
                  )}
                </div>
              </div>

              {/* Sibling High-Five Cheers */}
              {siblings.length > 0 && (
                <div className="buddy-drawer-section">
                  <div className="buddy-drawer-section-head">
                    <strong>🙌 Sibling High-Fives</strong>
                    <span className="text-[11px] text-muted-foreground">
                      +{SIBLING_CHEER_RECEIVER_STARS}⭐ them · +{SIBLING_CHEER_SENDER_STARS}⭐ you
                    </span>
                  </div>
                  <div className="mb-2 flex flex-wrap gap-1">
                    {SIBLING_CHEER_PRESETS.map((msg, idx) => (
                      <button
                        key={msg}
                        type="button"
                        className={`cp-world-pill ${cheerMsgIdx === idx ? "active" : ""}`}
                        onClick={() => setCheerMsgIdx(idx)}
                      >
                        {msg.slice(0, 22)}…
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {siblings.map((sib) => {
                      const sentToday = buddy.lastCheerSentDateByTarget[sib.id] === todayStr;
                      return (
                        <div key={sib.id} className="buddy-sibling-row is-compact">
                          <div className="flex items-center gap-2">
                            <AvatarBadge
                              avatar={sib.avatar}
                              name={sib.name}
                              wearables={allBuddies?.[sib.id]?.equippedWearables}
                              size="sm"
                            />
                            <strong className="text-xs">{sib.name}</strong>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2.5 text-xs"
                            disabled={busy || sentToday}
                            variant={sentToday ? "secondary" : "default"}
                            onClick={() => {
                              playBuddySound("cheer", buddy.soundEnabled);
                              triggerFx(
                                { id: Date.now(), kind: "checkin" },
                                `High-five sent to ${sib.name}! +${SIBLING_CHEER_SENDER_STARS}⭐!`,
                              );
                              onSendSiblingCheer(
                                sib.id,
                                SIBLING_CHEER_PRESETS[cheerMsgIdx] ?? SIBLING_CHEER_PRESETS[0]!,
                              );
                            }}
                          >
                            {sentToday ? "Cheered ✓" : "High-Five 🙌"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: WEARABLES WARDROBE & LIVE TRY-ON */}
          {studioTab === "wear" && (
            <div className="buddy-drawer-stack">
              <div className="buddy-drawer-section-head">
                <div>
                  <strong>👑 Dress Up {displayName}</strong>
                  <div className="text-[11px] text-muted-foreground">
                    Earn Care Stars from chores to unlock — tap “Try On” to preview live!
                  </div>
                </div>
                <span className="buddy-shop-balance is-sm">
                  <Star size={13} fill="currentColor" /> {buddy.stars}
                </span>
              </div>

              <div className="cp-avatar-world-tabs" role="tablist" aria-label="Wearable slots">
                {(
                  [
                    ["all", `All (${BUDDY_WEARABLES.length})`],
                    ["hat", "👑 Hats"],
                    ["glasses", "🕶️ Glasses"],
                    ["neck", "🧣 Neck & Cape"],
                    ["hand", "🪄 Handheld"],
                  ] as const
                ).map(([slotId, label]) => (
                  <button
                    key={slotId}
                    type="button"
                    role="tab"
                    aria-selected={wearSlot === slotId}
                    className={`cp-world-pill ${wearSlot === slotId ? "active" : ""}`}
                    onClick={() => setWearSlot(slotId)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="buddy-studio-grid">
                {BUDDY_WEARABLES.filter((w) => wearSlot === "all" || w.slot === wearSlot).map(
                  (item) => {
                    const owned = unlockedWearables.includes(item.id);
                    const equipped = equippedWearables[item.slot] === item.id;
                    const isPreviewing = previewWearable?.id === item.id;
                    const canAfford = buddy.stars >= item.price;

                    return (
                      <div
                        key={item.id}
                        className={`buddy-studio-card ${equipped ? "is-equipped" : isPreviewing ? "is-previewing" : ""}`}
                      >
                        <div className="buddy-studio-card-thumb">
                          <img src={item.imageUrl} alt={item.name} loading="lazy" />
                          {equipped && <span className="buddy-equipped-pill">On</span>}
                          {!equipped && isPreviewing && (
                            <span className="buddy-preview-pill">Trying</span>
                          )}
                        </div>
                        <div className="buddy-studio-card-body">
                          <strong>{item.name}</strong>
                          {owned ? (
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 w-full text-xs"
                              variant={equipped ? "secondary" : "outline"}
                              disabled={busy}
                              onClick={() => handleBuyOrEquipWearable(item)}
                            >
                              {equipped ? "Take off" : "Wear"}
                            </Button>
                          ) : (
                            <div className="flex gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant={isPreviewing ? "secondary" : "outline"}
                                className="h-7 flex-1 px-1.5 text-[11px]"
                                onClick={() => {
                                  playBuddySound("pet", buddy.soundEnabled);
                                  setPreviewWearable(isPreviewing ? null : item);
                                }}
                                title={`Try on ${item.name}`}
                              >
                                <Eye size={12} /> {isPreviewing ? "Stop" : "Try"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 flex-1 px-1.5 text-[11px]"
                                disabled={busy || !canAfford}
                                onClick={() => handleBuyOrEquipWearable(item)}
                              >
                                {item.price}⭐
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  },
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DEN (HABITATS, ROOM PROPS & SPARKLE AURAS) */}
          {studioTab === "den" && (
            <div className="buddy-drawer-stack">
              <div className="buddy-drawer-section-head">
                <strong>🏡 Customise Your Den</strong>
                <span className="buddy-shop-balance is-sm">
                  <Star size={13} fill="currentColor" /> {buddy.stars}
                </span>
              </div>

              <div className="cp-avatar-world-tabs" role="tablist">
                {(
                  [
                    ["habitats", "🏞️ Habitats"],
                    ["decor", "🛋️ Room Props"],
                    ["auras", "✨ Auras"],
                  ] as const
                ).map(([sec, label]) => (
                  <button
                    key={sec}
                    type="button"
                    role="tab"
                    aria-selected={denSection === sec}
                    className={`cp-world-pill ${denSection === sec ? "active" : ""}`}
                    onClick={() => setDenSection(sec)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {denSection === "habitats" && (
                <div className="buddy-studio-grid is-wide">
                  {BUDDY_HABITATS.map((hab) => {
                    const owned = buddy.unlockedHabitatIds.includes(hab.id);
                    const equipped = buddy.equippedHabitatId === hab.id;
                    const canAfford = buddy.stars >= hab.price;
                    return (
                      <div
                        key={hab.id}
                        className={`buddy-studio-card ${equipped ? "is-equipped" : ""}`}
                      >
                        <div className="buddy-shop-hab-thumb">
                          <img src={hab.imageUrl} alt={hab.name} loading="lazy" />
                          {equipped && <span className="buddy-equipped-pill">Active</span>}
                        </div>
                        <div className="buddy-studio-card-body">
                          <strong>
                            {hab.badgeEmoji} {hab.name}
                          </strong>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 w-full text-xs"
                            variant={equipped ? "secondary" : owned ? "outline" : "default"}
                            disabled={busy || equipped || (!owned && !canAfford)}
                            onClick={() => {
                              playBuddySound(owned ? "pet" : "unlock", buddy.soundEnabled);
                              if (!owned) {
                                triggerFx(
                                  { id: Date.now(), kind: "checkin" },
                                  `Welcome to ${hab.name}! ✨`,
                                );
                              }
                              onBuyOrEquip("habitat", hab.id);
                            }}
                          >
                            {equipped ? "In Den ✓" : owned ? "Visit" : `Unlock · ${hab.price}⭐`}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {denSection === "decor" && (
                <>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ["all", "All spots"],
                        ["floor", "Floor"],
                        ["left", "Left"],
                        ["right", "Right"],
                        ["wall", "Wall/Sky"],
                      ] as const
                    ).map(([slotId, label]) => (
                      <button
                        key={slotId}
                        type="button"
                        className={`cp-world-pill ${decorSlot === slotId ? "active" : ""}`}
                        onClick={() => setDecorSlot(slotId)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="buddy-studio-grid">
                    {BUDDY_PROPS.filter((p) => decorSlot === "all" || p.slot === decorSlot).map(
                      (prop) => {
                        const owned = buddy.unlockedPropIds.includes(prop.id);
                        const equipped = buddy.equippedProps[prop.slot] === prop.id;
                        const canAfford = buddy.stars >= prop.price;
                        return (
                          <div
                            key={prop.id}
                            className={`buddy-studio-card ${equipped ? "is-equipped" : ""}`}
                          >
                            <div className="buddy-studio-card-thumb">
                              <img src={prop.imageUrl} alt={prop.name} loading="lazy" />
                              <span className="buddy-slot-pill">{prop.slot}</span>
                            </div>
                            <div className="buddy-studio-card-body">
                              <strong>{prop.name}</strong>
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 w-full text-xs"
                                variant={equipped ? "secondary" : owned ? "outline" : "default"}
                                disabled={busy || (!owned && !canAfford)}
                                onClick={() => {
                                  playBuddySound(owned ? "pet" : "unlock", buddy.soundEnabled);
                                  onBuyOrEquip("prop", prop.id);
                                }}
                              >
                                {equipped ? "Remove" : owned ? "Place" : `${prop.price}⭐`}
                              </Button>
                            </div>
                          </div>
                        );
                      },
                    )}
                  </div>
                </>
              )}

              {denSection === "auras" && (
                <div className="buddy-studio-grid">
                  {BUDDY_AURAS.map((aura) => {
                    const owned = buddy.unlockedAuraIds.includes(aura.id);
                    const equipped = buddy.equippedAuraId === aura.id;
                    const canAfford = buddy.stars >= aura.price;
                    return (
                      <div
                        key={aura.id}
                        className={`buddy-studio-card ${equipped ? "is-equipped" : ""}`}
                      >
                        <div className="buddy-studio-emoji-thumb">{aura.emoji}</div>
                        <div className="buddy-studio-card-body">
                          <strong>{aura.name}</strong>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 w-full text-xs"
                            variant={equipped ? "secondary" : owned ? "outline" : "default"}
                            disabled={busy || equipped || (!owned && !canAfford)}
                            onClick={() => {
                              playBuddySound(owned ? "pet" : "unlock", buddy.soundEnabled);
                              onBuyOrEquip("aura", aura.id);
                            }}
                          >
                            {equipped ? "Active ✓" : owned ? "Wear" : `${aura.price}⭐`}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: STAR SHOP (SNACKS, TOYS, TRICKS & PLAYDATE FRIENDS) */}
          {studioTab === "shop" && (
            <div className="buddy-drawer-stack">
              <div className="buddy-drawer-section-head">
                <strong>🛍️ Star Shop</strong>
                <span className="buddy-shop-balance is-sm">
                  <Star size={13} fill="currentColor" /> {buddy.stars}
                </span>
              </div>

              <div className="cp-avatar-world-tabs" role="tablist">
                {(
                  [
                    ["snacks", "🧁 Snacks"],
                    ["toys", "🎈 Toys"],
                    ["tricks", "🎭 Tricks"],
                    ["friends", "🐾 Playdates"],
                  ] as const
                ).map(([sec, label]) => (
                  <button
                    key={sec}
                    type="button"
                    role="tab"
                    aria-selected={shopSection === sec}
                    className={`cp-world-pill ${shopSection === sec ? "active" : ""}`}
                    onClick={() => setShopSection(sec)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {shopSection === "snacks" && (
                <div className="buddy-studio-grid">
                  {BUDDY_SNACKS.map((snack) => {
                    const count = buddy.snackInventory[snack.id] ?? 0;
                    const isFav = snack.id === avatarDef.favoriteSnackId;
                    const canAfford = buddy.stars >= snack.price;
                    return (
                      <div
                        key={snack.id}
                        className={`buddy-studio-card ${isFav ? "is-equipped" : ""}`}
                      >
                        <div className="buddy-studio-card-thumb">
                          <img src={snack.imageUrl} alt={snack.name} loading="lazy" />
                          {isFav && <span className="buddy-equipped-pill">♥ Fav</span>}
                        </div>
                        <div className="buddy-studio-card-body">
                          <strong>{snack.name}</strong>
                          <small className="text-[10.5px] text-muted-foreground">
                            +{snack.energyBoost}⚡ +{snack.moodBoost}💖
                            {count > 0 ? ` · ×${count}` : ""}
                          </small>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 w-full text-xs"
                            disabled={busy || !canAfford}
                            onClick={() => {
                              playBuddySound("unlock", buddy.soundEnabled);
                              onBuyOrEquip("snack", snack.id);
                            }}
                          >
                            Buy · {snack.price}⭐
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopSection === "toys" && (
                <div className="buddy-studio-grid">
                  {BUDDY_TOYS.map((toy) => {
                    const owned = buddy.unlockedToyIds.includes(toy.id);
                    const canAfford = buddy.stars >= toy.price;
                    return (
                      <div
                        key={toy.id}
                        className={`buddy-studio-card ${owned ? "is-equipped" : ""}`}
                      >
                        <div className="buddy-studio-card-thumb">
                          <img src={toy.imageUrl} alt={toy.name} loading="lazy" />
                        </div>
                        <div className="buddy-studio-card-body">
                          <strong>{toy.name}</strong>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 w-full text-xs"
                            variant={owned ? "outline" : "default"}
                            disabled={busy || (!owned && !canAfford)}
                            onClick={() => {
                              if (owned) {
                                playBuddySound(
                                  toy.kind === "wash" ? "wash" : "play",
                                  buddy.soundEnabled,
                                );
                                triggerFx(
                                  {
                                    id: Date.now(),
                                    kind: toy.kind === "wash" ? "wash" : "play",
                                    toyImageUrl: toy.imageUrl,
                                  },
                                  `Playing with ${toy.name}! 🎉`,
                                );
                                onUseToy(toy.id);
                              } else {
                                playBuddySound("unlock", buddy.soundEnabled);
                                onBuyOrEquip("toy", toy.id);
                              }
                            }}
                          >
                            {owned ? "Play now!" : `Unlock · ${toy.price}⭐`}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopSection === "tricks" && (
                <div className="buddy-studio-grid">
                  {BUDDY_TRICKS.map((trick) => {
                    const owned = buddy.unlockedTrickIds.includes(trick.id);
                    const canAfford = buddy.stars >= trick.price;
                    return (
                      <div
                        key={trick.id}
                        className={`buddy-studio-card ${owned ? "is-equipped" : ""}`}
                      >
                        <div className="buddy-studio-emoji-thumb">{trick.emoji}</div>
                        <div className="buddy-studio-card-body">
                          <strong>{trick.name}</strong>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 w-full text-xs"
                            variant={owned ? "outline" : "default"}
                            disabled={busy || (!owned && !canAfford)}
                            onClick={() => {
                              if (owned) {
                                playBuddySound("trick", buddy.soundEnabled);
                                triggerFx(
                                  { id: Date.now(), kind: "trick", trickId: trick.id },
                                  trick.speech,
                                );
                                onPerformTrick(trick.id);
                              } else {
                                playBuddySound("unlock", buddy.soundEnabled);
                                onBuyOrEquip("trick", trick.id);
                              }
                            }}
                          >
                            {owned ? "Perform!" : `Learn · ${trick.price}⭐`}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopSection === "friends" && (
                <div className="space-y-2.5">
                  <input
                    type="search"
                    value={friendSearch}
                    onChange={(e) => setFriendSearch(e.target.value)}
                    placeholder="Search 50 playdate friends..."
                    className="buddy-friend-search w-full"
                  />
                  {buddy.playdateFriendKeys.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {buddy.playdateFriendKeys.map((key) => {
                        const def = CHILD_AVATARS.find((a) => a.key === key);
                        if (!def) return null;
                        const active = buddy.activeVisitorKey === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            className={`buddy-friend-pill ${active ? "active" : ""}`}
                            onClick={() => onBuyOrEquip("friend", key)}
                          >
                            <img
                              src={avatarImageUrl(key)}
                              alt=""
                              className="h-5 w-5 object-contain"
                            />
                            <span>{def.name}</span>
                            {active && <Check size={11} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="buddy-studio-grid">
                    {filteredPlaydatePool.slice(0, 16).map((friend) => {
                      const owned = buddy.playdateFriendKeys.includes(friend.key);
                      const visiting = buddy.activeVisitorKey === friend.key;
                      const canAfford = buddy.stars >= PLAYDATE_FRIEND_PRICE;
                      return (
                        <div
                          key={friend.key}
                          className={`buddy-studio-card ${visiting ? "is-equipped" : ""}`}
                        >
                          <div className="buddy-studio-card-thumb">
                            <img
                              src={avatarImageUrl(friend.key)}
                              alt={friend.name}
                              loading="lazy"
                            />
                          </div>
                          <div className="buddy-studio-card-body">
                            <strong>{friend.name}</strong>
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 w-full text-xs"
                              variant={visiting ? "secondary" : owned ? "outline" : "default"}
                              disabled={busy || (!owned && !canAfford)}
                              onClick={() => {
                                playBuddySound(owned ? "cheer" : "unlock", buddy.soundEnabled);
                                onBuyOrEquip("friend", friend.key);
                              }}
                            >
                              {visiting
                                ? "Visiting ✓"
                                : owned
                                  ? "Invite in"
                                  : `${PLAYDATE_FRIEND_PRICE}⭐`}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: ALL 50 BUDDIES (FREE SWITCHING) & TROPHIES */}
          {studioTab === "buddies" && (
            <div className="buddy-drawer-stack">
              <div className="buddy-drawer-section-head">
                <div>
                  <strong>🐾 Switch Your Main Buddy (All 50 Free!)</strong>
                  <div className="text-[11px] text-muted-foreground">
                    Your unlocked hats, glasses, stars & den stay with you!
                  </div>
                </div>
              </div>

              <ChildAvatarPicker
                value={avatarValueForKey(avatarDef.key)}
                compact
                actionLabel="Active buddy"
                onChange={(val, def) => {
                  playBuddySound("checkin", buddy.soundEnabled);
                  triggerFx(
                    { id: Date.now(), kind: "checkin" },
                    `Hi ${childMember.name}! I'm ${def.name}!`,
                  );
                  onSwitchAvatar(val, def);
                }}
              />

              <div className="buddy-trophy-grid is-compact">
                <div className="buddy-trophy-stat">
                  <span>{rank.badge}</span>
                  <strong>Lv {rank.level}</strong>
                  <small>{rank.title}</small>
                </div>
                <div className="buddy-trophy-stat">
                  <span>⭐</span>
                  <strong>{buddy.totalStarsEarned}</strong>
                  <small>Total Stars</small>
                </div>
                <div className="buddy-trophy-stat">
                  <span>
                    <Flame size={18} className="inline text-orange-500" />
                  </span>
                  <strong>{buddy.streakDays}d</strong>
                  <small>Streak</small>
                </div>
                <div className="buddy-trophy-stat">
                  <span>
                    <Shield size={18} className="inline text-emerald-600" />
                  </span>
                  <strong>{buddy.streakShieldUsedWeek === weekKey ? "Used" : "Ready"}</strong>
                  <small>Shield</small>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
