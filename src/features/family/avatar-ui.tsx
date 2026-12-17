import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  AVATAR_WORLDS,
  CHILD_AVATARS,
  PARENT_AVATARS,
  avatarImageUrl,
  avatarValueForKey,
  extractAvatarKey,
  extractParentAvatarKey,
  parentAvatarImageUrl,
  parentAvatarValueForKey,
  resolveChildAvatarDef,
  resolveParentAvatarDef,
  type AvatarWorldId,
  type ChildAvatarDef,
  type ParentAvatarDef,
} from "./avatars";
import { BuddyCharacter, type EquippedWearables, type WearableColorMap } from "./buddy-character";

/**
 * Renders either one of the 50 illustrated animal avatars (complete with any equipped
 * wearables — hats, glasses, bowties, scarves, capes — scaled proportionally inside the
 * face-framed portrait OR full-body frame!) OR a legacy emoji avatar.
 */
export function AvatarBadge({
  avatar,
  name,
  wearables,
  wearableColors,
  size = "md",
  fullBody = false,
  className = "",
}: {
  avatar?: string | null | undefined;
  name?: string | undefined;
  wearables?: EquippedWearables | undefined;
  wearableColors?: WearableColorMap | undefined;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  fullBody?: boolean;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const def = resolveChildAvatarDef(avatar);
  const parentDef = def ? null : resolveParentAvatarDef(avatar);

  useEffect(() => {
    setImgFailed(false);
  }, [avatar]);

  if (parentDef && !imgFailed) {
    return (
      <span
        className={`cp-avatar-badge cp-avatar-${size} is-parent-portrait ${className}`.trim()}
        title={name ?? parentDef.label}
      >
        <img
          src={parentAvatarImageUrl(parentDef.key)}
          alt={name ?? parentDef.label}
          className="cp-parent-avatar-img"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  if (def && !imgFailed) {
    const focusY = def.faceFocusY ?? 18;
    const hasHat = Boolean(wearables?.hat);
    const hasWearables = Boolean(
      wearables &&
      (wearables.hat || wearables.glasses || wearables.neck || wearables.back || wearables.hand),
    );
    return (
      <span
        className={`cp-avatar-badge cp-avatar-${size} ${fullBody ? "is-full-body" : "is-portrait"} ${hasWearables ? "has-wearables" : ""} ${hasHat ? "has-hat" : ""} ${className}`.trim()}
        title={name ?? def.name}
      >
        <span
          className="cp-avatar-stage-zoom"
          style={
            fullBody
              ? undefined
              : {
                  transformOrigin: `50% ${hasHat ? Math.max(4, focusY - 12) : focusY}%`,
                }
          }
        >
          <BuddyCharacter
            avatarKey={def.key}
            alt={name ? `${name} (${def.name})` : def.name}
            wearables={wearables}
            wearableColors={wearableColors}
            hideHandheld={!fullBody}
            onImageError={() => setImgFailed(true)}
          />
        </span>
      </span>
    );
  }

  return (
    <span
      className={`cp-avatar-badge cp-avatar-${size} is-emoji ${className}`.trim()}
      aria-hidden={name ? undefined : true}
      title={name}
    >
      {def ? def.fallbackEmoji : parentDef ? parentDef.fallbackEmoji : avatar || "🌱"}
    </span>
  );
}

/**
 * Illustrated grown-up parent/carer avatar picker (12 warm anime portraits matching Chorepot's style).
 */
export function ParentAvatarPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (nextValue: string, def: ParentAvatarDef) => void;
}) {
  const selectedKey = extractParentAvatarKey(value);
  return (
    <div className="cp-parent-avatar-grid" role="listbox" aria-label="Choose a parent avatar">
      {PARENT_AVATARS.map((item) => {
        const isSelected = selectedKey === item.key;
        return (
          <button
            key={item.key}
            type="button"
            role="option"
            aria-selected={isSelected}
            aria-label={item.label}
            title={item.label}
            className={`cp-parent-avatar-btn ${isSelected ? "active" : ""}`}
            onClick={() => onChange(parentAvatarValueForKey(item.key), item)}
          >
            <img
              src={parentAvatarImageUrl(item.key)}
              alt={item.label}
              loading="lazy"
              className="cp-parent-avatar-img"
            />
          </button>
        );
      })}
    </div>
  );
}

/**
 * Rich, searchable 50-character child avatar picker grouped by habitat world.
 */
export function ChildAvatarPicker({
  value,
  onChange,
  compact = false,
  actionLabel,
}: {
  value: string;
  onChange: (nextValue: string, def: ChildAvatarDef) => void;
  compact?: boolean;
  actionLabel?: string;
}) {
  const selectedKey = extractAvatarKey(value);
  const selectedDef = CHILD_AVATARS.find((a) => a.key === selectedKey);
  const [world, setWorld] = useState<"all" | AvatarWorldId>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHILD_AVATARS.filter((item) => {
      if (!q && world !== "all" && item.world !== world) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.species.toLowerCase().includes(q) ||
        item.world.toLowerCase().includes(q)
      );
    });
  }, [world, query]);

  return (
    <div className={`cp-avatar-picker ${compact ? "is-compact" : ""}`}>
      {selectedDef && (
        <div className="cp-avatar-picker-selected">
          <div className="cp-avatar-picker-preview">
            <img
              src={avatarImageUrl(selectedDef.key)}
              alt={selectedDef.name}
              className="cp-avatar-picker-preview-img"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {actionLabel ?? "Selected buddy"}
            </div>
            <div className="truncate font-bold text-foreground">{selectedDef.name}</div>
            <div className="text-xs text-muted-foreground">“{selectedDef.greeting}”</div>
          </div>
        </div>
      )}

      <div className="cp-avatar-picker-controls">
        <div className="cp-avatar-search">
          <Search size={14} className="cp-avatar-search-icon" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search all 50 buddies (e.g. Bunny, Dragon, Shark)..."
            aria-label="Search child buddies"
          />
        </div>

        <div className="cp-avatar-world-tabs" role="tablist" aria-label="Filter buddies by world">
          <button
            type="button"
            role="tab"
            aria-selected={world === "all"}
            className={`cp-world-pill ${world === "all" ? "active" : ""}`}
            onClick={() => setWorld("all")}
          >
            All ({CHILD_AVATARS.length})
          </button>
          {AVATAR_WORLDS.map((w) => (
            <button
              key={w.id}
              type="button"
              role="tab"
              aria-selected={world === w.id}
              className={`cp-world-pill ${world === w.id ? "active" : ""}`}
              onClick={() => setWorld(w.id)}
            >
              <span>{w.emoji}</span> {w.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="cp-avatar-grid" role="listbox" aria-label="Choose a child buddy avatar">
        {filtered.map((item) => {
          const isSelected = selectedKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={`cp-avatar-tile ${isSelected ? "active" : ""}`}
              onClick={() => onChange(avatarValueForKey(item.key), item)}
              title={`${item.name} — ${item.greeting}`}
            >
              <img
                src={avatarImageUrl(item.key)}
                alt={item.name}
                loading="lazy"
                className="cp-avatar-tile-img"
              />
              <span className="cp-avatar-tile-name">{item.name}</span>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full py-6 text-center text-xs text-muted-foreground">
            No buddies match “{query}”. Try another animal name!
          </div>
        )}
      </div>
    </div>
  );
}
