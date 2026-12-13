import { useEffect, useRef, useState } from "react";
import {
  Flame,
  Gift,
  Heart,
  Pencil,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
  ArrowRight,
  Check,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { avatarImageUrl, type ChildAvatarDef } from "./avatars";
import {
  BUDDY_SNACKS,
  buildBuddySpeech,
  computeBondRank,
  computeLiveBuddyStats,
  getBuddyDisplayName,
  getDailyChestProgress,
  getHabitatById,
  getPropById,
  getSnackById,
  getTimeOfDay,
  localDateKey,
  resolveStageVisitor,
  type BuddyState,
  type BuddyTrickId,
} from "./buddy";
import { playBuddySound } from "./buddy-sounds";
import type { Chore, Member } from "./model";

export type StageAnimEffect =
  | { id: number; kind: "pet" }
  | { id: number; kind: "feed"; snackImageUrl: string; isFavorite: boolean }
  | { id: number; kind: "wash"; toyImageUrl?: string }
  | { id: number; kind: "play"; toyImageUrl?: string }
  | { id: number; kind: "checkin" }
  | { id: number; kind: "chest" }
  | { id: number; kind: "trick"; trickId: BuddyTrickId };

export function BuddyStage({
  childName,
  avatarDef,
  buddy,
  childChores,
  allChores,
  siblings,
  compact = false,
  activeEffect,
  speechOverride,
  onPet,
  onToggleSound,
  onSaveNickname,
  onDismissCelebration,
}: {
  childName: string;
  avatarDef: ChildAvatarDef;
  buddy: BuddyState;
  childChores: Chore[];
  allChores: Chore[];
  siblings: Member[];
  compact?: boolean;
  activeEffect?: StageAnimEffect | null;
  speechOverride?: string | null;
  onPet: () => void;
  onToggleSound: () => void;
  onSaveNickname?: (nickname: string) => void;
  onDismissCelebration?: () => void;
}) {
  const [editingNick, setEditingNick] = useState(false);
  const [nickDraft, setNickDraft] = useState(buddy.nickname ?? avatarDef.name);
  const [localTapCount, setLocalTapCount] = useState(0);
  const [localPetBurst, setLocalPetBurst] = useState(false);
  const burstTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setNickDraft(buddy.nickname ?? avatarDef.name);
  }, [buddy.nickname, avatarDef.name]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  const live = computeLiveBuddyStats(buddy);
  const rank = computeBondRank(buddy.xp);
  const habitat = getHabitatById(buddy.equippedHabitatId);
  const tod = getTimeOfDay();
  const displayName = getBuddyDisplayName(buddy, avatarDef);

  const floorProp = getPropById(buddy.equippedProps.floor);
  const leftProp = getPropById(buddy.equippedProps.left);
  const rightProp = getPropById(buddy.equippedProps.right);
  const wallProp = getPropById(buddy.equippedProps.wall);

  const visitor = resolveStageVisitor({ buddy, siblings, allChores });
  const defaultSpeech = buildBuddySpeech({ childName, avatarDef, buddy, childChores });
  const speechText = speechOverride || defaultSpeech;

  const animClass = (() => {
    if (localPetBurst) return "anim-pet";
    if (!activeEffect) {
      if (live.vitalityState === "sleepy") return "anim-sleepy";
      if (live.vitalityState === "ecstatic") return "anim-ecstatic";
      return "anim-idle";
    }
    switch (activeEffect.kind) {
      case "pet":
        return "anim-pet";
      case "feed":
        return "anim-feed";
      case "wash":
        return "anim-wash";
      case "play":
        return "anim-play";
      case "checkin":
      case "chest":
        return "anim-celebrate";
      case "trick":
        return `anim-trick-${activeEffect.trickId}`;
    }
  })();

  function handleCharacterTap() {
    setLocalTapCount((c) => c + 1);
    setLocalPetBurst(true);
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setLocalPetBurst(false), 750);
    playBuddySound("pet", buddy.soundEnabled);
    onPet();
  }

  function submitNickname() {
    const cleaned = nickDraft.trim().slice(0, 26);
    setEditingNick(false);
    if (onSaveNickname) {
      onSaveNickname(cleaned);
    }
  }

  const auraSymbols: Record<string, string[]> = {
    hearts: ["💖", "💕", "💗", "💓", "✨"],
    sparkles: ["✨", "⭐", "🌟", "✦", "✨"],
    bubbles: ["🫧", "○", "🫧", "✨", "🫧"],
    fireflies: ["✦", "🌟", "✨", "✦", "🌟"],
    rainbow: ["🌈", "✨", "⭐", "💖", "🌟"],
    music: ["🎵", "🎶", "✨", "🎵", "🎶"],
  };
  const auraItems =
    buddy.equippedAuraId !== "none" ? (auraSymbols[buddy.equippedAuraId] ?? []) : [];

  return (
    <div
      className={`buddy-stage ${compact ? "is-compact" : "is-full"} tod-${tod} ${habitat.isDarkScene ? "is-dark-scene" : ""}`}
      aria-label={`${displayName}'s ${habitat.name} habitat`}
    >
      {/* 1. Habitat backdrop */}
      <img src={habitat.imageUrl} alt={habitat.name} className="buddy-stage-bg" draggable={false} />

      {/* 2. Subtle time-of-day atmospheric tint & night stars */}
      <div className="buddy-stage-tod" aria-hidden="true" />
      {tod === "night" && !habitat.isDarkScene && (
        <div className="buddy-stage-night-stars" aria-hidden="true">
          <span>✦</span>
          <span>★</span>
          <span>✦</span>
          <span>★</span>
          <span>✦</span>
        </div>
      )}

      {/* 3. Top HUD bar */}
      <div className="buddy-stage-hud">
        <div className="buddy-hud-left">
          <span className="buddy-hud-pill buddy-hud-rank" title={`Bond XP: ${buddy.xp}`}>
            <span>{rank.badge}</span>
            <span>
              Lv {rank.level} · {rank.title}
            </span>
          </span>
          {buddy.streakDays > 0 && (
            <span className="buddy-hud-pill buddy-hud-streak" title="Daily check-in streak">
              <Flame size={13} /> {buddy.streakDays}d
            </span>
          )}
        </div>
        <div className="buddy-hud-right">
          <span className="buddy-hud-pill buddy-hud-stars" title="Care Stars (spend in Buddy Shop)">
            <Star size={13} fill="currentColor" /> {buddy.stars}
          </span>
          <button
            type="button"
            className="buddy-hud-icon-btn"
            onClick={onToggleSound}
            aria-label={buddy.soundEnabled ? "Mute buddy sounds" : "Enable buddy sounds"}
            title={buddy.soundEnabled ? "Sounds on" : "Sounds muted"}
          >
            {buddy.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>

      {/* 4. Wall / Sky Decor */}
      {wallProp && (
        <img
          src={wallProp.imageUrl}
          alt={wallProp.name}
          className="buddy-prop-wall"
          draggable={false}
        />
      )}

      {/* 5. Contextual Speech Bubble */}
      <div className="buddy-speech-wrap">
        <div className="buddy-speech-bubble">
          <span>{speechText}</span>
        </div>
      </div>

      {/* 6. Playdate / Sibling Visitor */}
      {visitor && (
        <div className="buddy-visitor" title={visitor.caption}>
          <span className="buddy-visitor-tag">
            {visitor.isSibling ? "👋 " : "✨ "}
            {visitor.label}
          </span>
          <img
            src={avatarImageUrl(visitor.avatarDef.key)}
            alt={visitor.avatarDef.name}
            className="buddy-visitor-img"
            draggable={false}
          />
        </div>
      )}

      {/* 7. Floor Rug + Left/Right Den Props */}
      {floorProp && (
        <img
          src={floorProp.imageUrl}
          alt={floorProp.name}
          className="buddy-prop-floor"
          draggable={false}
        />
      )}
      {leftProp && (
        <img
          src={leftProp.imageUrl}
          alt={leftProp.name}
          className="buddy-prop-left"
          draggable={false}
        />
      )}
      {rightProp && (
        <img
          src={rightProp.imageUrl}
          alt={rightProp.name}
          className="buddy-prop-right"
          draggable={false}
        />
      )}

      {/* 8. Equipped Sparkle Aura */}
      {auraItems.length > 0 && (
        <div className={`buddy-aura aura-${buddy.equippedAuraId}`} aria-hidden="true">
          {auraItems.map((sym, idx) => (
            <span key={idx} className={`buddy-aura-p p-${idx + 1}`}>
              {sym}
            </span>
          ))}
        </div>
      )}

      {/* 9. Main Full-Body Interactive Character */}
      <div className="buddy-actor-slot">
        <div className="buddy-ground-shadow" aria-hidden="true" />
        <button
          type="button"
          className={`buddy-actor-btn ${animClass}`}
          onClick={handleCharacterTap}
          aria-label={`Pet ${displayName}`}
          title={`Tap to pet ${displayName}!`}
        >
          <img
            src={avatarImageUrl(avatarDef.key)}
            alt={displayName}
            className="buddy-actor-img"
            draggable={false}
          />
        </button>

        {/* Sleepy Zzz bubbles when drowsy */}
        {live.vitalityState === "sleepy" && !activeEffect && !localPetBurst && (
          <div className="buddy-zzz" aria-hidden="true">
            <span>z</span>
            <span>Z</span>
            <span>z</span>
          </div>
        )}

        {/* Tap / Pet / Action Particle Bursts */}
        {(localPetBurst || activeEffect?.kind === "pet") && (
          <div
            key={`pet-${localTapCount}-${activeEffect?.id ?? 0}`}
            className="buddy-fx-burst"
            aria-hidden="true"
          >
            <span className="fx-p fx-1">💖</span>
            <span className="fx-p fx-2">💕</span>
            <span className="fx-p fx-3">✨</span>
            <span className="fx-p fx-4">💗</span>
          </div>
        )}

        {activeEffect?.kind === "feed" && (
          <div key={`feed-${activeEffect.id}`} className="buddy-fx-snack" aria-hidden="true">
            <img src={activeEffect.snackImageUrl} alt="" className="buddy-flying-item" />
            <span className="fx-p fx-1">{activeEffect.isFavorite ? "💖" : "😋"}</span>
            <span className="fx-p fx-2">✨</span>
            <span className="fx-p fx-3">{activeEffect.isFavorite ? "🌟" : "⭐"}</span>
          </div>
        )}

        {activeEffect?.kind === "wash" && (
          <div key={`wash-${activeEffect.id}`} className="buddy-fx-burst" aria-hidden="true">
            <span className="fx-p fx-1">🫧</span>
            <span className="fx-p fx-2">✨</span>
            <span className="fx-p fx-3">🫧</span>
            <span className="fx-p fx-4">💎</span>
          </div>
        )}

        {activeEffect?.kind === "play" && (
          <div key={`play-${activeEffect.id}`} className="buddy-fx-snack" aria-hidden="true">
            {activeEffect.toyImageUrl && (
              <img src={activeEffect.toyImageUrl} alt="" className="buddy-flying-item is-toy" />
            )}
            <span className="fx-p fx-1">🎉</span>
            <span className="fx-p fx-2">⭐</span>
            <span className="fx-p fx-3">🎵</span>
          </div>
        )}

        {(activeEffect?.kind === "chest" ||
          activeEffect?.kind === "checkin" ||
          activeEffect?.kind === "trick") && (
          <div key={`fx-${activeEffect.id}`} className="buddy-fx-burst" aria-hidden="true">
            <span className="fx-p fx-1">🌟</span>
            <span className="fx-p fx-2">🎉</span>
            <span className="fx-p fx-3">✨</span>
            <span className="fx-p fx-4">⭐</span>
          </div>
        )}
      </div>

      {/* 10. Bottom Nameplate */}
      <div className="buddy-stage-nameplate">
        {editingNick ? (
          <form
            className="buddy-nick-form"
            onSubmit={(e) => {
              e.preventDefault();
              submitNickname();
            }}
          >
            <input
              type="text"
              value={nickDraft}
              onChange={(e) => setNickDraft(e.target.value)}
              maxLength={26}
              placeholder={avatarDef.name}
              autoFocus
              aria-label="Buddy nickname"
            />
            <button type="submit" className="buddy-nick-btn" aria-label="Save nickname">
              <Check size={13} />
            </button>
            <button
              type="button"
              className="buddy-nick-btn"
              onClick={() => setEditingNick(false)}
              aria-label="Cancel nickname edit"
            >
              <X size={13} />
            </button>
          </form>
        ) : (
          <div className="buddy-nameplate-pill">
            <strong>{displayName}</strong>
            {buddy.nickname?.trim() && buddy.nickname.trim() !== avatarDef.name && (
              <span className="buddy-nameplate-species">({avatarDef.species})</span>
            )}
            {!compact && onSaveNickname && (
              <button
                type="button"
                className="buddy-nick-edit"
                onClick={() => setEditingNick(true)}
                aria-label="Rename buddy"
                title="Give your buddy a custom nickname"
              >
                <Pencil size={11} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 11. Pending Celebration Toast Banner (Parent approval / Bonus treat / Sibling cheer!) */}
      {buddy.pendingCelebration && onDismissCelebration && (
        <div className="buddy-celebration-banner" role="status">
          <div className="min-w-0 flex-1">
            <div className="buddy-celebration-title">🎉 {buddy.pendingCelebration.title}</div>
            <div className="buddy-celebration-sub">{buddy.pendingCelebration.subtitle}</div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              playBuddySound("chest", buddy.soundEnabled);
              onDismissCelebration();
            }}
          >
            Yay! +{buddy.pendingCelebration.stars}⭐
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Compact live Buddy Hero Card displayed right at the top of the child's Overview screen.
 */
export function BuddyOverviewHero({
  childName,
  avatarDef,
  buddy,
  childChores,
  allChores,
  siblings,
  busy,
  onPet,
  onCheckIn,
  onQuickFeed,
  onClaimChest,
  onToggleSound,
  onDismissCelebration,
  onOpenBuddyDen,
}: {
  childName: string;
  avatarDef: ChildAvatarDef;
  buddy: BuddyState;
  childChores: Chore[];
  allChores: Chore[];
  siblings: Member[];
  busy: boolean;
  onPet: () => void;
  onCheckIn: () => void;
  onQuickFeed: (snackId: string) => void;
  onClaimChest: () => void;
  onToggleSound: () => void;
  onDismissCelebration: () => void;
  onOpenBuddyDen: () => void;
}) {
  const [effect, setEffect] = useState<StageAnimEffect | null>(null);
  const [speechOverride, setSpeechOverride] = useState<string | null>(null);
  const fxTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fxTimer.current) window.clearTimeout(fxTimer.current);
    };
  }, []);

  function triggerFx(fx: StageAnimEffect, speech?: string) {
    setEffect(fx);
    if (speech) setSpeechOverride(speech);
    if (fxTimer.current) window.clearTimeout(fxTimer.current);
    fxTimer.current = window.setTimeout(() => {
      setEffect(null);
      setSpeechOverride(null);
    }, 2400);
  }

  const live = computeLiveBuddyStats(buddy);
  const checkedInToday = buddy.lastCheckInDate === localDateKey();
  const chest = getDailyChestProgress(childChores, buddy);
  const displayName = getBuddyDisplayName(buddy, avatarDef);

  // Pick best available snack for quick feed (favourite first!)
  const ownedSnackIds = Object.entries(buddy.snackInventory)
    .filter(([, count]) => count > 0)
    .map(([id]) => id);
  const quickSnackId = ownedSnackIds.includes(avatarDef.favoriteSnackId)
    ? avatarDef.favoriteSnackId
    : ownedSnackIds[0];
  const quickSnack = quickSnackId ? getSnackById(quickSnackId) : undefined;
  const totalSnacks = Object.values(buddy.snackInventory).reduce((s, n) => s + n, 0);

  return (
    <section className="buddy-overview-card" aria-label="Your ChorePot Buddy">
      <BuddyStage
        childName={childName}
        avatarDef={avatarDef}
        buddy={buddy}
        childChores={childChores}
        allChores={allChores}
        siblings={siblings}
        compact
        activeEffect={effect}
        speechOverride={speechOverride}
        onPet={() => {
          triggerFx({ id: Date.now(), kind: "pet" }, `Hehe! ${displayName} loves pats!`);
          onPet();
        }}
        onToggleSound={onToggleSound}
        onDismissCelebration={onDismissCelebration}
      />

      <div className="buddy-overview-panel">
        <div className="buddy-overview-meters">
          <div className="buddy-mini-meter">
            <div className="buddy-mini-meter-head">
              <span>💖 Happy</span>
              <strong>{live.mood}%</strong>
            </div>
            <div className="buddy-meter-track">
              <div className="buddy-meter-fill is-mood" style={{ width: `${live.mood}%` }} />
            </div>
          </div>

          <div className="buddy-mini-meter">
            <div className="buddy-mini-meter-head">
              <span>⚡ Energy</span>
              <strong>{live.energy}%</strong>
            </div>
            <div className="buddy-meter-track">
              <div className="buddy-meter-fill is-energy" style={{ width: `${live.energy}%` }} />
            </div>
          </div>

          <div className="buddy-mini-meter">
            <div className="buddy-mini-meter-head">
              <span>✨ Sparkle</span>
              <strong>{live.sparkle}%</strong>
            </div>
            <div className="buddy-meter-track">
              <div className="buddy-meter-fill is-sparkle" style={{ width: `${live.sparkle}%` }} />
            </div>
          </div>
        </div>

        <div className="buddy-overview-actions">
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
                  "Yay! Daily check-in complete! +5⭐",
                );
                onCheckIn();
              }}
            >
              <Sun size={14} /> Say Hi (+5⭐)
            </Button>
          )}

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
                  "Chore Chest unlocked! +20⭐ & a treat!",
                );
                onClaimChest();
              }}
            >
              <Gift size={14} /> Open Chore Chest!
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              playBuddySound("pet", buddy.soundEnabled);
              triggerFx({ id: Date.now(), kind: "pet" }, `Aww, thank you ${childName}! 💖`);
              onPet();
            }}
          >
            <Heart size={14} /> Pet
          </Button>

          {quickSnack ? (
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
                    : `Nom nom! Delicious ${quickSnack.name}!`,
                );
                onQuickFeed(quickSnack.id);
              }}
            >
              <img src={quickSnack.imageUrl} alt="" className="h-4 w-4 object-contain" />
              Feed ({totalSnacks})
            </Button>
          ) : (
            <Button type="button" size="sm" variant="outline" onClick={onOpenBuddyDen}>
              <img src={BUDDY_SNACKS[0]!.imageUrl} alt="" className="h-4 w-4 object-contain" />
              Get snacks
            </Button>
          )}

          <Button type="button" size="sm" className="ml-auto" onClick={onOpenBuddyDen}>
            <Sparkles size={14} /> My Buddy Den <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </section>
  );
}
