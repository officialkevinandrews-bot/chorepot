import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Flame,
  FlipHorizontal2,
  Gift,
  Heart,
  Layers,
  Minus,
  Move,
  Palette,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { type ChildAvatarDef } from "./avatars";
import { BuddyCharacter, type EquippedWearables, type WearableColorMap } from "./buddy-character";
import {
  BUDDY_SNACKS,
  buildBuddySpeech,
  clampPercent,
  clampScale,
  computeBondRank,
  computeLiveBuddyStats,
  getActiveHabitatLayout,
  getBuddyDisplayName,
  getDailyChestProgress,
  getHabitatById,
  getPropById,
  getPropDefaultWidthPct,
  getSnackById,
  getTimeOfDay,
  getWearableById,
  localDateKey,
  resolveStageVisitor,
  type BuddyState,
  type BuddyTrickId,
  type BuddyWearableDef,
  type PlacedBuddyProp,
} from "./buddy";
import { useRecoloredImageUrl, type ItemColorOverrides } from "./buddy-recolor";
import { playBuddySound } from "./buddy-sounds";
import type { Chore, Member } from "./model";

function StagePlacedProp({
  placed,
  decorateMode,
  selected,
  stageRef,
  onSelect,
  onMoveCommit,
}: {
  placed: PlacedBuddyProp;
  decorateMode: boolean;
  selected: boolean;
  stageRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (uid: string) => void;
  onMoveCommit: (uid: string, x: number, y: number) => void;
}) {
  const def = getPropById(placed.propId);
  const src = useRecoloredImageUrl(def?.imageUrl, placed.propId, placed.colors);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    stageW: number;
    stageH: number;
    moved: boolean;
  } | null>(null);

  if (!def || !src) return null;

  const baseW = getPropDefaultWidthPct(def);
  const widthPct = Math.max(8, Math.min(62, baseW * placed.scale));
  const curX = dragPos ? dragPos.x : placed.x;
  const curY = dragPos ? dragPos.y : placed.y;

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!decorateMode) return;
    e.stopPropagation();
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    onSelect(placed.uid);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: placed.x,
      originY: placed.y,
      stageW: rect.width,
      stageH: rect.height,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dxPct = ((e.clientX - st.startClientX) / st.stageW) * 100;
    const dyPct = ((e.clientY - st.startClientY) / st.stageH) * 100;
    if (Math.abs(dxPct) > 0.35 || Math.abs(dyPct) > 0.35) {
      st.moved = true;
    }
    const nx = clampPercent(st.originX + dxPct, 10, 90);
    const ny = clampPercent(st.originY + dyPct, 16, 92);
    setDragPos({ x: nx, y: ny });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalPos = dragPos;
    dragStateRef.current = null;
    setDragPos(null);
    if (st.moved && finalPos) {
      onMoveCommit(placed.uid, finalPos.x, finalPos.y);
    }
  }

  return (
    <div
      className={`buddy-placed-prop ${placed.layer === "front" ? "is-front" : "is-back"} ${decorateMode ? "is-editable" : ""} ${selected ? "is-selected" : ""} ${dragPos ? "is-dragging" : ""}`}
      style={{
        left: `${curX}%`,
        top: `${curY}%`,
        width: `${widthPct}%`,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role={decorateMode ? "button" : undefined}
      tabIndex={decorateMode ? 0 : undefined}
      aria-label={decorateMode ? `Move or edit ${def.name}` : undefined}
      title={decorateMode ? `Drag to move ${def.name}` : def.name}
    >
      <img
        src={src}
        alt={def.name}
        draggable={false}
        style={placed.flipX ? { transform: "scaleX(-1)" } : undefined}
      />
    </div>
  );
}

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
  allBuddies,
  childChores,
  allChores,
  siblings,
  compact = false,
  studioMode = false,
  activeEffect,
  speechOverride,
  previewWearable,
  previewWearableColors,
  onOpenPreviewColorPicker,
  onBuyPreviewWearable,
  onClearPreviewWearable,
  decorateMode = false,
  onToggleDecorateMode,
  selectedPropUid,
  onSelectProp,
  onUpdatePlacedProp,
  onRemovePlacedProp,
  onOpenPropColorPicker,
  onPet,
  onToggleSound,
  onSaveNickname,
  onDismissCelebration,
}: {
  childName: string;
  avatarDef: ChildAvatarDef;
  buddy: BuddyState;
  allBuddies?: Record<string, BuddyState> | undefined;
  childChores: Chore[];
  allChores: Chore[];
  siblings: Member[];
  compact?: boolean;
  studioMode?: boolean;
  activeEffect?: StageAnimEffect | null;
  speechOverride?: string | null;
  previewWearable?: BuddyWearableDef | null | undefined;
  previewWearableColors?: ItemColorOverrides | undefined;
  onOpenPreviewColorPicker?: (() => void) | undefined;
  onBuyPreviewWearable?: ((item: BuddyWearableDef) => void) | undefined;
  onClearPreviewWearable?: (() => void) | undefined;
  decorateMode?: boolean | undefined;
  onToggleDecorateMode?: (() => void) | undefined;
  selectedPropUid?: string | null | undefined;
  onSelectProp?: ((uid: string | null) => void) | undefined;
  onUpdatePlacedProp?:
    | ((
        uid: string,
        patch: Partial<Pick<PlacedBuddyProp, "x" | "y" | "scale" | "flipX" | "layer" | "colors">>,
      ) => void)
    | undefined;
  onRemovePlacedProp?: ((uid: string) => void) | undefined;
  onOpenPropColorPicker?: ((uid: string) => void) | undefined;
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
  const stageRef = useRef<HTMLDivElement | null>(null);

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

  const placedProps = getActiveHabitatLayout(buddy);
  const backPlacedProps = placedProps.filter((p) => p.layer !== "front");
  const frontPlacedProps = placedProps.filter((p) => p.layer === "front");
  const selectedPlaced = selectedPropUid
    ? (placedProps.find((p) => p.uid === selectedPropUid) ?? null)
    : null;
  const selectedPlacedDef = selectedPlaced ? getPropById(selectedPlaced.propId) : undefined;

  const visitor = resolveStageVisitor({ buddy, siblings, allChores });
  const visitorSibling = visitor?.isSibling
    ? siblings.find((s) => s.name === visitor.label)
    : undefined;
  const visitorBuddy = visitorSibling ? allBuddies?.[visitorSibling.id] : undefined;
  const visitorWearables = visitorBuddy?.equippedWearables;
  const visitorWearableColors = visitorBuddy?.wearableColors;

  const effectiveWearables: EquippedWearables = {
    ...(buddy.equippedWearables ?? {}),
    ...(previewWearable ? { [previewWearable.slot]: previewWearable.id } : {}),
  };

  const effectiveWearableColors: WearableColorMap = {
    ...(buddy.wearableColors ?? {}),
    ...(previewWearable && previewWearableColors
      ? { [previewWearable.id]: previewWearableColors }
      : {}),
  };

  const defaultSpeech = buildBuddySpeech({ childName, avatarDef, buddy, childChores });
  const speechText = previewWearable
    ? `Ooh! How do I look in the ${previewWearable.name}? ✨`
    : decorateMode
      ? "Drag any room item anywhere you like — tap it to resize, flip, or recolour! 🎨"
      : speechOverride || defaultSpeech;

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
      ref={stageRef}
      className={`buddy-stage ${compact ? "is-compact" : studioMode ? "is-studio" : "is-full"} ${decorateMode ? "is-decorate-mode" : ""} tod-${tod} ${habitat.isDarkScene ? "is-dark-scene" : ""}`}
      aria-label={`${displayName}'s ${habitat.name} habitat`}
      onPointerDown={() => {
        if (decorateMode && selectedPropUid && onSelectProp) {
          onSelectProp(null);
        }
      }}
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
              <Flame size={12} /> {buddy.streakDays}d
            </span>
          )}
        </div>
        <div className="buddy-hud-right">
          {studioMode && onToggleDecorateMode && (
            <button
              type="button"
              className={`buddy-hud-pill buddy-hud-decorate-btn ${decorateMode ? "active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleDecorateMode();
              }}
              aria-pressed={decorateMode}
              title={
                decorateMode
                  ? "Done decorating room"
                  : "Drag, resize, flip & recolour props in this habitat"
              }
            >
              <Move size={11} />
              <span className="buddy-hud-decorate-label">{decorateMode ? "Done" : "Decorate"}</span>
            </button>
          )}
          <span className="buddy-hud-pill buddy-hud-stars" title="Care Stars (spend in Buddy Shop)">
            <Star size={12} fill="currentColor" /> {buddy.stars}
          </span>
          <button
            type="button"
            className="buddy-hud-icon-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSound();
            }}
            aria-label={buddy.soundEnabled ? "Mute buddy sounds" : "Enable buddy sounds"}
            title={buddy.soundEnabled ? "Sounds on" : "Sounds muted"}
          >
            {buddy.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>

      {/* 4. Contextual Speech Bubble (hidden when editing a selected prop so stage stays clean) */}
      {!selectedPlaced && (
        <div className="buddy-speech-wrap">
          <div className="buddy-speech-bubble">
            <span>{speechText}</span>
          </div>
        </div>
      )}

      {/* 5. Back-layer Freeform Habitat Props (behind Buddy!) */}
      {backPlacedProps.map((placed) => (
        <StagePlacedProp
          key={placed.uid}
          placed={placed}
          decorateMode={decorateMode}
          selected={selectedPropUid === placed.uid}
          stageRef={stageRef}
          onSelect={(uid) => onSelectProp?.(uid)}
          onMoveCommit={(uid, x, y) => onUpdatePlacedProp?.(uid, { x, y })}
        />
      ))}

      {/* 6. Playdate / Sibling Visitor (with sibling's own wearables & custom RGB colours!) */}
      {visitor && (
        <div className="buddy-visitor" title={visitor.caption}>
          <span className="buddy-visitor-tag">
            {visitor.isSibling ? "👋 " : "✨ "}
            {visitor.label}
          </span>
          <div className="buddy-visitor-char">
            <BuddyCharacter
              avatarKey={visitor.avatarDef.key}
              alt={visitor.avatarDef.name}
              wearables={visitorWearables}
              wearableColors={visitorWearableColors}
            />
          </div>
        </div>
      )}

      {/* 7. Equipped Sparkle Aura */}
      {auraItems.length > 0 && (
        <div className={`buddy-aura aura-${buddy.equippedAuraId}`} aria-hidden="true">
          {auraItems.map((sym, idx) => (
            <span key={idx} className={`buddy-aura-p p-${idx + 1}`}>
              {sym}
            </span>
          ))}
        </div>
      )}

      {/* 8. Main Full-Body Interactive Character + Calibrated Multi-Zone Recolourable Wearables */}
      <div className={`buddy-actor-slot ${decorateMode ? "is-decorate-pass" : ""}`}>
        <div className="buddy-ground-shadow" aria-hidden="true" />
        <button
          type="button"
          className={`buddy-actor-btn ${animClass}`}
          onClick={handleCharacterTap}
          aria-label={`Pet ${displayName}`}
          title={`Tap to pet ${displayName}!`}
        >
          <BuddyCharacter
            avatarKey={avatarDef.key}
            alt={displayName}
            wearables={effectiveWearables}
            wearableColors={effectiveWearableColors}
            className="buddy-actor-char"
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

      {/* 9. Front-layer Freeform Habitat Props (in front of Buddy!) */}
      {frontPlacedProps.map((placed) => (
        <StagePlacedProp
          key={placed.uid}
          placed={placed}
          decorateMode={decorateMode}
          selected={selectedPropUid === placed.uid}
          stageRef={stageRef}
          onSelect={(uid) => onSelectProp?.(uid)}
          onMoveCommit={(uid, x, y) => onUpdatePlacedProp?.(uid, { x, y })}
        />
      ))}

      {/* 10. Floating Selected Prop Controls Dock in Decorate Mode */}
      {decorateMode && selectedPlaced && selectedPlacedDef && onUpdatePlacedProp && (
        <div
          className="buddy-prop-dock"
          role="toolbar"
          aria-label={`Edit ${selectedPlacedDef.name}`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="buddy-prop-dock-name">{selectedPlacedDef.name}</span>
          <div className="buddy-prop-dock-btns">
            <button
              type="button"
              className="buddy-dock-btn"
              title="Smaller"
              aria-label="Shrink item"
              onClick={() =>
                onUpdatePlacedProp(selectedPlaced.uid, {
                  scale: clampScale(selectedPlaced.scale - 0.15),
                })
              }
            >
              <Minus size={12} />
            </button>
            <button
              type="button"
              className="buddy-dock-btn"
              title="Bigger"
              aria-label="Enlarge item"
              onClick={() =>
                onUpdatePlacedProp(selectedPlaced.uid, {
                  scale: clampScale(selectedPlaced.scale + 0.15),
                })
              }
            >
              <Plus size={12} />
            </button>
            <button
              type="button"
              className={`buddy-dock-btn ${selectedPlaced.flipX ? "active" : ""}`}
              title="Flip left/right"
              aria-label="Flip item horizontally"
              onClick={() =>
                onUpdatePlacedProp(selectedPlaced.uid, { flipX: !selectedPlaced.flipX })
              }
            >
              <FlipHorizontal2 size={12} />
            </button>
            <button
              type="button"
              className={`buddy-dock-btn ${selectedPlaced.layer === "front" ? "active" : ""}`}
              title={
                selectedPlaced.layer === "front"
                  ? "Currently in front of Buddy — tap to send behind"
                  : "Currently behind Buddy — tap to bring in front"
              }
              aria-label="Toggle behind or in front of buddy"
              onClick={() =>
                onUpdatePlacedProp(selectedPlaced.uid, {
                  layer: selectedPlaced.layer === "front" ? "back" : "front",
                })
              }
            >
              <Layers size={12} />
              <span>{selectedPlaced.layer === "front" ? "Front" : "Back"}</span>
            </button>
            {onOpenPropColorPicker && (
              <button
                type="button"
                className="buddy-dock-btn is-accent"
                title="Customise RGB colours"
                aria-label="Recolour item"
                onClick={() => onOpenPropColorPicker(selectedPlaced.uid)}
              >
                <Palette size={12} />
                <span>Colour</span>
              </button>
            )}
            {onRemovePlacedProp && (
              <button
                type="button"
                className="buddy-dock-btn is-danger"
                title="Put away back into inventory"
                aria-label="Put away item"
                onClick={() => onRemovePlacedProp(selectedPlaced.uid)}
              >
                <Trash2 size={12} />
              </button>
            )}
            {onSelectProp && (
              <button
                type="button"
                className="buddy-dock-btn"
                title="Done editing item"
                aria-label="Close item controls"
                onClick={() => onSelectProp(null)}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 10. Overlaid Mini-Vitals Pill for compact mobile/landscape Buddy Studio */}
      {studioMode && (
        <div className="buddy-stage-overlay-vitals" aria-label="Buddy care meters">
          <span title="Happy">💖 {live.mood}%</span>
          <span title="Energy">⚡ {live.energy}%</span>
          <span title="Sparkle">✨ {live.sparkle}%</span>
        </div>
      )}

      {/* 11. Bottom Nameplate */}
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

      {/* 12. Live Try-On Preview Banner for locked wearables (with live RGB Colour button!) */}
      {previewWearable && onClearPreviewWearable && (
        <div
          className="buddy-tryon-banner"
          role="status"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="truncate text-xs font-bold">
            👀 Trying on: <strong>{previewWearable.name}</strong>
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenPreviewColorPicker && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={onOpenPreviewColorPicker}
                title="Try custom RGB colours live!"
              >
                <Palette size={12} /> Colour
              </Button>
            )}
            {onBuyPreviewWearable && (
              <Button
                type="button"
                size="sm"
                className="h-7 px-2.5 text-xs"
                disabled={buddy.stars < previewWearable.price}
                onClick={() => onBuyPreviewWearable(previewWearable)}
              >
                {buddy.stars >= previewWearable.price
                  ? `Buy · ${previewWearable.price}⭐`
                  : `Need ${previewWearable.price}⭐`}
              </Button>
            )}
            <button
              type="button"
              className="buddy-hud-icon-btn"
              onClick={onClearPreviewWearable}
              aria-label="Stop trying on"
              title="Stop preview"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* 13. Pending Celebration Toast Banner (Parent approval / Bonus treat / Sibling cheer!) */}
      {!previewWearable && buddy.pendingCelebration && onDismissCelebration && (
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
  allBuddies,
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
  allBuddies?: Record<string, BuddyState> | undefined;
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

  const ownedSnackIds = Object.entries(buddy.snackInventory)
    .filter(([, count]) => count > 0)
    .map(([id]) => id);
  const quickSnackId = ownedSnackIds.includes(avatarDef.favoriteSnackId)
    ? avatarDef.favoriteSnackId
    : ownedSnackIds[0];
  const quickSnack = quickSnackId ? getSnackById(quickSnackId) : undefined;
  const totalSnacks = Object.values(buddy.snackInventory).reduce((s, n) => s + n, 0);

  const wornList = Object.values(buddy.equippedWearables ?? {})
    .map((id) => getWearableById(id))
    .filter((w): w is BuddyWearableDef => Boolean(w));

  return (
    <section className="buddy-overview-card" aria-label="Your ChorePot Buddy">
      <BuddyStage
        childName={childName}
        avatarDef={avatarDef}
        buddy={buddy}
        allBuddies={allBuddies}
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

          {wornList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-1 text-[11px] font-semibold text-muted-foreground">
              <span>Wearing:</span>
              {wornList.map((w) => (
                <span key={w.id} className="buddy-parent-pill">
                  <img src={w.imageUrl} alt="" className="h-3.5 w-3.5 object-contain" />
                  {w.name}
                </span>
              ))}
            </div>
          )}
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
            <Sparkles size={14} /> Open Buddy Studio <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </section>
  );
}
