import { useEffect, useRef, useState } from "react";
import {
  Award,
  Check,
  Flame,
  Gift,
  Heart,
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

type BuddySubTab = "care" | "shop" | "buddies";
type ShopCategory = "habitats" | "decor" | "snacks" | "toys" | "auras" | "tricks";

export function BuddyDenView({
  childMember,
  avatarDef,
  buddy,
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
    category: "habitat" | "prop" | "snack" | "toy" | "aura" | "trick" | "friend",
    itemId: string,
  ) => void;
  onSaveNickname: (nickname: string) => void;
  onSwitchAvatar: (avatarValue: string, nextAvatarDef: ChildAvatarDef) => void;
  onToggleSound: () => void;
  onDismissCelebration: () => void;
  onSendSiblingCheer: (toChildId: string, message: string) => void;
  onJumpToChore: (chore: Chore) => void;
}) {
  const [subTab, setSubTab] = useState<BuddySubTab>("care");
  const [shopCat, setShopCat] = useState<ShopCategory>("habitats");
  const [decorSlot, setDecorSlot] = useState<"all" | BuddyPropSlot>("all");
  const [friendSearch, setFriendSearch] = useState("");
  const [cheerMsgIdx, setCheerMsgIdx] = useState(0);
  const [effect, setEffect] = useState<StageAnimEffect | null>(null);
  const [speechOverride, setSpeechOverride] = useState<string | null>(null);
  const fxTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fxTimer.current) window.clearTimeout(fxTimer.current);
    };
  }, []);

  function triggerFx(fx: StageAnimEffect, speech?: string, durationMs = 2600) {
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

  const filteredPlaydatePool = CHILD_AVATARS.filter((a) => {
    if (a.key === avatarDef.key) return false;
    const q = friendSearch.trim().toLowerCase();
    if (!q) return true;
    return a.name.toLowerCase().includes(q) || a.species.toLowerCase().includes(q);
  });

  return (
    <div className="buddy-den-wrap">
      {/* Full-size Interactive Stage */}
      <BuddyStage
        childName={childMember.name}
        avatarDef={avatarDef}
        buddy={buddy}
        childChores={childChores}
        allChores={allChores}
        siblings={siblings}
        activeEffect={effect}
        speechOverride={speechOverride}
        onPet={() => {
          triggerFx({ id: Date.now(), kind: "pet" }, `Hehe! ${displayName} loves gentle pats! 💖`);
          onPet();
        }}
        onToggleSound={onToggleSound}
        onSaveNickname={onSaveNickname}
        onDismissCelebration={onDismissCelebration}
      />

      {/* Cozy Vitality Meters + Bond Level */}
      <section className="buddy-vitals-card" aria-label="Buddy mood and bond level">
        <div className="buddy-vitals-grid">
          <div className="buddy-meter-box">
            <div className="buddy-meter-head">
              <span>💖 Happy</span>
              <strong>{live.mood}%</strong>
            </div>
            <div className="buddy-meter-track">
              <div className="buddy-meter-fill is-mood" style={{ width: `${live.mood}%` }} />
            </div>
            <small>Pet, play & tick off chores</small>
          </div>

          <div className="buddy-meter-box">
            <div className="buddy-meter-head">
              <span>⚡ Energy</span>
              <strong>{live.energy}%</strong>
            </div>
            <div className="buddy-meter-track">
              <div className="buddy-meter-fill is-energy" style={{ width: `${live.energy}%` }} />
            </div>
            <small>Feed snacks & Eco/Outdoor chores</small>
          </div>

          <div className="buddy-meter-box">
            <div className="buddy-meter-head">
              <span>✨ Sparkle</span>
              <strong>{live.sparkle}%</strong>
            </div>
            <div className="buddy-meter-track">
              <div className="buddy-meter-fill is-sparkle" style={{ width: `${live.sparkle}%` }} />
            </div>
            <small>Brush, bubbles & Self/House Care</small>
          </div>

          <div className="buddy-meter-box is-bond">
            <div className="buddy-meter-head">
              <span>
                {rank.badge} Lv {rank.level} · {rank.title}
              </span>
              <strong>{rank.nextXp ? `${buddy.xp}/${rank.nextXp} XP` : "MAX"}</strong>
            </div>
            <div className="buddy-meter-track">
              <div
                className="buddy-meter-fill is-bond"
                style={{ width: `${rank.progressPercent}%` }}
              />
            </div>
            <small>
              <Flame size={11} className="inline" /> {buddy.streakDays}-day streak
              {buddy.streakShieldUsedWeek === weekKey
                ? " · Shield used this week"
                : " · Shield ready"}
            </small>
          </div>
        </div>

        {/* Interactive Care Dock */}
        <div className="buddy-care-dock">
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
                `Good to see you, ${childMember.name}! +${DAILY_CHECK_IN_STARS}⭐ Care Stars!`,
              );
              onCheckIn();
            }}
          >
            <Sun size={15} />{" "}
            {checkedInToday ? "Checked in ✓" : `Say Hi (+${DAILY_CHECK_IN_STARS}⭐)`}
          </Button>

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
            <Heart size={15} /> Pet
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
                    ? `Squeaky clean & sparkly with the ${toy.name}! ✨`
                    : `Woohoo! Playing with the ${toy.name}! 🎉`,
                );
                onUseToy(toy.id);
              }}
            >
              <img src={toy.imageUrl} alt="" className="h-4 w-4 object-contain" />
              {toy.name.split(" ").slice(-2).join(" ")}
            </Button>
          ))}
        </div>

        {/* Snack Tray & Tricks Strip */}
        <div className="buddy-quick-trays">
          <div className="buddy-tray">
            <div className="buddy-tray-label">
              <span>🧁 Feed a Snack</span>
              <button
                type="button"
                className="buddy-tray-link"
                onClick={() => {
                  setSubTab("shop");
                  setShopCat("snacks");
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
                            ? `YUM!! ${snack.name} is ${displayName}'s FAVOURITE! Bonus hearts! 💖`
                            : `Crunch, munch! ${snack.name} gave me loads of energy!`,
                        );
                        onFeedSnack(snack.id);
                      }}
                    >
                      <img src={snack.imageUrl} alt="" className="h-6 w-6 object-contain" />
                      <span>{snack.name}</span>
                      <span className="buddy-chip-count">×{count}</span>
                      {isFav && <span className="buddy-fav-tag">♥ Fav</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="m-0 text-xs text-muted-foreground">
                Snack jar is empty! Earn Care Stars from chores or open today’s Chore Chest to grab
                treats.
              </p>
            )}
          </div>

          <div className="buddy-tray">
            <div className="buddy-tray-label">
              <span>🎭 Buddy Tricks</span>
              <button
                type="button"
                className="buddy-tray-link"
                onClick={() => {
                  setSubTab("shop");
                  setShopCat("tricks");
                }}
              >
                Unlock tricks
              </button>
            </div>
            <div className="buddy-chip-row">
              {unlockedTricks.map((trick) => (
                <button
                  key={trick.id}
                  type="button"
                  disabled={busy}
                  className="buddy-trick-chip"
                  onClick={() => {
                    playBuddySound("trick", buddy.soundEnabled);
                    triggerFx({ id: Date.now(), kind: "trick", trickId: trick.id }, trick.speech);
                    onPerformTrick(trick.id);
                  }}
                >
                  <span>{trick.emoji}</span> {trick.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Daily Chore Chest + Payday Party */}
      <div className="buddy-rewards-row">
        <section className={`buddy-chest-card ${chest.readyToClaim ? "is-ready" : ""}`}>
          <img
            src={
              chest.claimedToday ? "/buddy/items/chest-open.webp" : "/buddy/items/chest-closed.webp"
            }
            alt="Daily Chore Chest"
            className="buddy-chest-img"
          />
          <div className="min-w-0 flex-1">
            <span className="eyebrow">DAILY CHORE CHEST</span>
            <h3>
              {chest.claimedToday
                ? "Opened today! 🎉"
                : chest.readyToClaim
                  ? "Ready to crack open!"
                  : `${chest.doneTodayCount} / ${chest.targetCount} chores done today`}
            </h3>
            <p className="m-0 text-xs text-muted-foreground">
              {chest.claimedToday
                ? "Come back tomorrow for a brand-new treasure chest!"
                : `Complete ${chest.targetCount} chore${chest.targetCount === 1 ? "" : "s"} today to win +${DAILY_CHEST_STARS}⭐ Care Stars & a favourite snack!`}
            </p>
          </div>
          {chest.readyToClaim ? (
            <Button
              type="button"
              disabled={busy}
              className="buddy-btn-chest"
              onClick={() => {
                playBuddySound("chest", buddy.soundEnabled);
                triggerFx(
                  { id: Date.now(), kind: "chest" },
                  `HOORAY! +${DAILY_CHEST_STARS}⭐ Care Stars & a favourite treat!`,
                );
                onClaimChest();
              }}
            >
              <Gift size={15} /> Crack Open!
            </Button>
          ) : (
            <span className="buddy-chest-status">
              {chest.claimedToday ? "✓ Claimed" : `${chest.doneTodayCount}/${chest.targetCount}`}
            </span>
          )}
        </section>

        {canCelebratePayday ? (
          <section className="buddy-payday-card">
            <div className="buddy-payday-icon">
              <PartyPopper size={28} />
            </div>
            <div className="min-w-0 flex-1">
              <span className="eyebrow">WEEKLY PAYDAY PARTY</span>
              <h3>Celebrate your week!</h3>
              <p className="m-0 text-xs text-muted-foreground">
                You completed {approvedThisWeekCount} chore{approvedThisWeekCount === 1 ? "" : "s"}{" "}
                this week — claim +{PAYDAY_PARTY_STARS}⭐ & your Weekly Ribbon!
              </p>
            </div>
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                playBuddySound("chest", buddy.soundEnabled);
                triggerFx(
                  { id: Date.now(), kind: "chest" },
                  `Payday Party!! +${PAYDAY_PARTY_STARS}⭐ & a shiny Weekly Ribbon! 🎀`,
                );
                onClaimPaydayParty();
              }}
            >
              <PartyPopper size={15} /> Party! (+{PAYDAY_PARTY_STARS}⭐)
            </Button>
          </section>
        ) : (
          <section className="buddy-balanced-card">
            <div className="min-w-0 flex-1">
              <span className="eyebrow">WEEKLY BALANCED BUDDY BONUS</span>
              <h3>
                {balancedClaimed
                  ? `Unlocked! (+${BALANCED_WEEK_BONUS_STARS}⭐)`
                  : `${weekCats.length} / 3 chore categories this week`}
              </h3>
              <div className="buddy-cat-dots">
                {CHORE_CATEGORIES.map((cat) => {
                  const hit = weekCats.includes(cat.id);
                  return (
                    <span
                      key={cat.id}
                      className={`buddy-cat-pill ${hit ? "is-hit" : ""}`}
                      title={cat.label}
                    >
                      {cat.emoji} {cat.shortLabel} {hit ? "✓" : ""}
                    </span>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Sub-navigation tabs inside My Buddy */}
      <div className="buddy-subtabs" role="tablist" aria-label="Buddy Den sections">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "care"}
          className={`buddy-subtab ${subTab === "care" ? "active" : ""}`}
          onClick={() => setSubTab("care")}
        >
          <Sparkles size={15} /> Missions & Cheers
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "shop"}
          className={`buddy-subtab ${subTab === "shop" ? "active" : ""}`}
          onClick={() => setSubTab("shop")}
        >
          <ShoppingBag size={15} /> Den & Star Shop
          <span className="buddy-subtab-badge">⭐ {buddy.stars}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "buddies"}
          className={`buddy-subtab ${subTab === "buddies" ? "active" : ""}`}
          onClick={() => setSubTab("buddies")}
        >
          <Users size={15} /> All 50 Buddies & Playdates
        </button>
      </div>

      {/* TAB 1: Missions & Sibling Cheers */}
      {subTab === "care" && (
        <div className="buddy-panel-grid">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Today’s Star Missions</h2>
                <p>Every chore — even £0 daily habits — earns Care Stars for {displayName}!</p>
              </div>
            </div>
            <div className="space-y-2.5">
              {remainingTodayChores.length > 0 ? (
                remainingTodayChores.map((c) => {
                  const stars = careStarsForChore(c);
                  return (
                    <div key={c.id} className="buddy-mission-row">
                      <div className="flex min-w-0 items-center gap-3">
                        <ChoreIcon chore={c} className="h-9 w-9 shrink-0 rounded-lg" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">{c.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="buddy-star-reward-pill">+{stars}⭐ Care Stars</span>
                            {c.value > 0 ? (
                              <span>+ {money(c.value)} pocket money</span>
                            ) : (
                              <span>Daily habit star booster!</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onJumpToChore(c)}
                      >
                        Tick off
                      </Button>
                    </div>
                  );
                })
              ) : (
                <p className="empty-state">
                  All today’s chores are ticked off or awaiting approval! Enjoy playing with{" "}
                  {displayName} or decorating your den. 🌟
                </p>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Sibling High-Fives & Cheers</h2>
                <p>
                  Send a free daily cheer (+{SIBLING_CHEER_RECEIVER_STARS}⭐ to them, +
                  {SIBLING_CHEER_SENDER_STARS}⭐ kindness bonus to you!)
                </p>
              </div>
            </div>

            {siblings.length > 0 ? (
              <div className="space-y-3">
                <div className="buddy-cheer-picker">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Cheer message:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SIBLING_CHEER_PRESETS.map((msg, idx) => (
                      <button
                        key={msg}
                        type="button"
                        className={`cp-world-pill ${cheerMsgIdx === idx ? "active" : ""}`}
                        onClick={() => setCheerMsgIdx(idx)}
                      >
                        {msg.slice(0, 26)}…
                      </button>
                    ))}
                  </div>
                </div>

                {siblings.map((sib) => {
                  const sentToday = buddy.lastCheerSentDateByTarget[sib.id] === todayStr;
                  const sibDef = resolveBuddyAvatarForChild(sib.avatar, sib.id);
                  return (
                    <div key={sib.id} className="buddy-sibling-row">
                      <div className="flex items-center gap-3">
                        <AvatarBadge avatar={sib.avatar} name={sib.name} size="md" />
                        <div>
                          <strong>{sib.name}</strong>
                          <div className="text-xs text-muted-foreground">Buddy: {sibDef.name}</div>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy || sentToday}
                        variant={sentToday ? "secondary" : "default"}
                        onClick={() => {
                          playBuddySound("cheer", buddy.soundEnabled);
                          triggerFx(
                            { id: Date.now(), kind: "checkin" },
                            `High-five sent to ${sib.name}! +${SIBLING_CHEER_SENDER_STARS}⭐ kindness bonus!`,
                          );
                          onSendSiblingCheer(
                            sib.id,
                            SIBLING_CHEER_PRESETS[cheerMsgIdx] ?? SIBLING_CHEER_PRESETS[0]!,
                          );
                        }}
                      >
                        {sentToday ? "Cheered today ✓" : "High-Five 🙌"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty-state">
                When you have brothers or sisters in Chorepot, their buddies can visit your den and
                trade daily high-five cheers! You can also invite Playdate Friends from all 50
                animals in the “All 50 Buddies” tab.
              </p>
            )}

            {buddy.recentCheers.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-border pt-3">
                <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Recent Cheers Received
                </div>
                {buddy.recentCheers.slice(0, 4).map((ch) => (
                  <div key={ch.id} className="buddy-cheer-item">
                    <AvatarBadge avatar={ch.fromAvatar} name={ch.fromName} size="xs" />
                    <div className="min-w-0 flex-1 text-xs">
                      <strong>{ch.fromName}</strong>: “{ch.message}”{" "}
                      <span className="font-semibold text-amber-600">(+{ch.stars}⭐)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Den & Star Shop */}
      {subTab === "shop" && (
        <section className="panel">
          <div className="buddy-shop-header">
            <div>
              <h2>Den Customiser & Star Shop</h2>
              <p>
                Spend Care Stars earned from chores — your real pocket money (£) stays untouched!
              </p>
            </div>
            <div className="buddy-shop-balance">
              <Star size={16} fill="currentColor" />
              <strong>{buddy.stars}</strong>
              <span>Care Stars</span>
            </div>
          </div>

          <div
            className="cp-avatar-world-tabs mb-4"
            role="tablist"
            aria-label="Star Shop categories"
          >
            {(
              [
                ["habitats", "🏞️ Habitats"],
                ["decor", "🛋️ Den Decor"],
                ["snacks", "🧁 Snacks"],
                ["toys", "🎈 Toys & Wash"],
                ["auras", "✨ Sparkle Auras"],
                ["tricks", "🎭 Tricks"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={shopCat === id}
                className={`cp-world-pill ${shopCat === id ? "active" : ""}`}
                onClick={() => setShopCat(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {shopCat === "habitats" && (
            <div className="buddy-shop-grid is-wide">
              {BUDDY_HABITATS.map((hab) => {
                const owned = buddy.unlockedHabitatIds.includes(hab.id);
                const equipped = buddy.equippedHabitatId === hab.id;
                const canAfford = buddy.stars >= hab.price;
                return (
                  <div key={hab.id} className={`buddy-shop-card ${equipped ? "is-equipped" : ""}`}>
                    <div className="buddy-shop-hab-thumb">
                      <img src={hab.imageUrl} alt={hab.name} loading="lazy" />
                      {equipped && <span className="buddy-equipped-pill">Active</span>}
                    </div>
                    <div className="buddy-shop-card-body">
                      <strong>
                        {hab.badgeEmoji} {hab.name}
                      </strong>
                      <p>{hab.description}</p>
                      <Button
                        type="button"
                        size="sm"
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
                        {equipped
                          ? "In Den ✓"
                          : owned
                            ? "Visit Habitat"
                            : `Unlock · ${hab.price}⭐`}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {shopCat === "decor" && (
            <>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "All spots"],
                    ["floor", "Floor Rugs"],
                    ["left", "Left Spot"],
                    ["right", "Right Spot"],
                    ["wall", "Wall & Sky"],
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
              <div className="buddy-shop-grid">
                {BUDDY_PROPS.filter((p) => decorSlot === "all" || p.slot === decorSlot).map(
                  (prop) => {
                    const owned = buddy.unlockedPropIds.includes(prop.id);
                    const equipped = buddy.equippedProps[prop.slot] === prop.id;
                    const canAfford = buddy.stars >= prop.price;
                    return (
                      <div
                        key={prop.id}
                        className={`buddy-shop-card ${equipped ? "is-equipped" : ""}`}
                      >
                        <div className="buddy-shop-item-thumb">
                          <img src={prop.imageUrl} alt={prop.name} loading="lazy" />
                          <span className="buddy-slot-pill">{prop.slot}</span>
                        </div>
                        <div className="buddy-shop-card-body">
                          <strong>{prop.name}</strong>
                          <p>{prop.description}</p>
                          <Button
                            type="button"
                            size="sm"
                            variant={equipped ? "secondary" : owned ? "outline" : "default"}
                            disabled={busy || (!owned && !canAfford)}
                            onClick={() => {
                              playBuddySound(owned ? "pet" : "unlock", buddy.soundEnabled);
                              onBuyOrEquip("prop", prop.id);
                            }}
                          >
                            {equipped
                              ? "Placed ✓ (Remove)"
                              : owned
                                ? "Place in Den"
                                : `Buy · ${prop.price}⭐`}
                          </Button>
                        </div>
                      </div>
                    );
                  },
                )}
              </div>
            </>
          )}

          {shopCat === "snacks" && (
            <div className="buddy-shop-grid">
              {BUDDY_SNACKS.map((snack) => {
                const count = buddy.snackInventory[snack.id] ?? 0;
                const isFav = snack.id === avatarDef.favoriteSnackId;
                const canAfford = buddy.stars >= snack.price;
                return (
                  <div key={snack.id} className={`buddy-shop-card ${isFav ? "is-equipped" : ""}`}>
                    <div className="buddy-shop-item-thumb">
                      <img src={snack.imageUrl} alt={snack.name} loading="lazy" />
                      {isFav && <span className="buddy-equipped-pill">♥ Buddy Fav</span>}
                    </div>
                    <div className="buddy-shop-card-body">
                      <strong>{snack.name}</strong>
                      <p>
                        +{snack.energyBoost} Energy · +{snack.moodBoost} Happy
                        {count > 0 ? ` · Owned: ×${count}` : ""}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy || !canAfford}
                        onClick={() => {
                          playBuddySound("unlock", buddy.soundEnabled);
                          onBuyOrEquip("snack", snack.id);
                        }}
                      >
                        Buy 1 · {snack.price}⭐
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {shopCat === "toys" && (
            <div className="buddy-shop-grid">
              {BUDDY_TOYS.map((toy) => {
                const owned = buddy.unlockedToyIds.includes(toy.id);
                const canAfford = buddy.stars >= toy.price;
                return (
                  <div key={toy.id} className={`buddy-shop-card ${owned ? "is-equipped" : ""}`}>
                    <div className="buddy-shop-item-thumb">
                      <img src={toy.imageUrl} alt={toy.name} loading="lazy" />
                    </div>
                    <div className="buddy-shop-card-body">
                      <strong>{toy.name}</strong>
                      <p>{toy.description}</p>
                      <Button
                        type="button"
                        size="sm"
                        variant={owned ? "secondary" : "default"}
                        disabled={busy || owned || !canAfford}
                        onClick={() => {
                          playBuddySound("unlock", buddy.soundEnabled);
                          onBuyOrEquip("toy", toy.id);
                        }}
                      >
                        {owned ? "Unlocked ✓" : `Unlock · ${toy.price}⭐`}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {shopCat === "auras" && (
            <div className="buddy-shop-grid">
              {BUDDY_AURAS.map((aura) => {
                const owned = buddy.unlockedAuraIds.includes(aura.id);
                const equipped = buddy.equippedAuraId === aura.id;
                const canAfford = buddy.stars >= aura.price;
                return (
                  <div key={aura.id} className={`buddy-shop-card ${equipped ? "is-equipped" : ""}`}>
                    <div className="buddy-shop-emoji-thumb">{aura.emoji}</div>
                    <div className="buddy-shop-card-body">
                      <strong>{aura.name}</strong>
                      <p>{aura.description}</p>
                      <Button
                        type="button"
                        size="sm"
                        variant={equipped ? "secondary" : owned ? "outline" : "default"}
                        disabled={busy || equipped || (!owned && !canAfford)}
                        onClick={() => {
                          playBuddySound(owned ? "pet" : "unlock", buddy.soundEnabled);
                          onBuyOrEquip("aura", aura.id);
                        }}
                      >
                        {equipped ? "Active ✓" : owned ? "Wear Aura" : `Unlock · ${aura.price}⭐`}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {shopCat === "tricks" && (
            <div className="buddy-shop-grid">
              {BUDDY_TRICKS.map((trick) => {
                const owned = buddy.unlockedTrickIds.includes(trick.id);
                const canAfford = buddy.stars >= trick.price;
                return (
                  <div key={trick.id} className={`buddy-shop-card ${owned ? "is-equipped" : ""}`}>
                    <div className="buddy-shop-emoji-thumb">{trick.emoji}</div>
                    <div className="buddy-shop-card-body">
                      <strong>{trick.name}</strong>
                      <p>{trick.description}</p>
                      <Button
                        type="button"
                        size="sm"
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
                        {owned ? "Perform Trick!" : `Learn · ${trick.price}⭐`}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: All 50 Buddies, Playdate Friends & Trophy Shelf */}
      {subTab === "buddies" && (
        <div className="space-y-4">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Choose Your Main Buddy (All 50 Free!)</h2>
                <p>
                  Switch your character anytime across all 50 illustrated buddies — you keep all
                  your Care Stars, Bond Level, habitats, and den items!
                </p>
              </div>
            </div>
            <ChildAvatarPicker
              value={avatarValueForKey(avatarDef.key)}
              actionLabel="Your active buddy"
              onChange={(val, def) => {
                playBuddySound("checkin", buddy.soundEnabled);
                triggerFx(
                  { id: Date.now(), kind: "checkin" },
                  `Hi ${childMember.name}! I'm ${def.name}!`,
                );
                onSwitchAvatar(val, def);
              }}
            />
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Playdate Friends ({buddy.playdateFriendKeys.length} invited)</h2>
                <p>
                  Invite extra buddies ({PLAYDATE_FRIEND_PRICE}⭐ each) to hang out beside{" "}
                  {displayName} inside your habitat!
                </p>
              </div>
              <input
                type="search"
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
                placeholder="Search playdate friends..."
                className="buddy-friend-search"
              />
            </div>

            {buddy.playdateFriendKeys.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Invited friends:
                </span>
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
                      <img src={avatarImageUrl(key)} alt="" className="h-6 w-6 object-contain" />
                      <span>{def.name}</span>
                      {active ? (
                        <Check size={12} />
                      ) : (
                        <span className="text-[11px] opacity-70">Invite in</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="buddy-playdate-grid">
              {filteredPlaydatePool.slice(0, 18).map((friend) => {
                const owned = buddy.playdateFriendKeys.includes(friend.key);
                const visiting = buddy.activeVisitorKey === friend.key;
                const canAfford = buddy.stars >= PLAYDATE_FRIEND_PRICE;
                return (
                  <div
                    key={friend.key}
                    className={`buddy-playdate-tile ${visiting ? "is-visiting" : ""}`}
                  >
                    <img
                      src={avatarImageUrl(friend.key)}
                      alt={friend.name}
                      loading="lazy"
                      className="h-16 w-16 object-contain"
                    />
                    <span className="truncate text-xs font-bold">{friend.name}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant={visiting ? "secondary" : owned ? "outline" : "default"}
                      disabled={busy || (!owned && !canAfford)}
                      onClick={() => {
                        playBuddySound(owned ? "cheer" : "unlock", buddy.soundEnabled);
                        onBuyOrEquip("friend", friend.key);
                      }}
                    >
                      {visiting ? "Visiting ✓" : owned ? "Visit Den" : `${PLAYDATE_FRIEND_PRICE}⭐`}
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>
                  <Award size={18} className="mr-1 inline" /> Trophies, Streaks & Ribbons
                </h2>
                <p>Keep coming back each day to grow your friendship with {displayName}!</p>
              </div>
            </div>
            <div className="buddy-trophy-grid">
              <div className="buddy-trophy-stat">
                <span>{rank.badge}</span>
                <strong>Level {rank.level}</strong>
                <small>{rank.title}</small>
              </div>
              <div className="buddy-trophy-stat">
                <span>⭐</span>
                <strong>{buddy.totalStarsEarned}</strong>
                <small>Lifetime Care Stars</small>
              </div>
              <div className="buddy-trophy-stat">
                <span>🔥</span>
                <strong>{buddy.streakDays} days</strong>
                <small>Current Check-In Streak</small>
              </div>
              <div className="buddy-trophy-stat">
                <span>🎀</span>
                <strong>{buddy.weeklyRibbons.length}</strong>
                <small>Payday Ribbons</small>
              </div>
              <div className="buddy-trophy-stat">
                <span>
                  <Shield size={20} className="inline text-emerald-600" />
                </span>
                <strong>{buddy.streakShieldUsedWeek === weekKey ? "Used" : "Ready"}</strong>
                <small>Weekly Streak Shield</small>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
