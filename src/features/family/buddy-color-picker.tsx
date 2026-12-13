import { useEffect, useState } from "react";
import { Palette, RotateCcw, X } from "lucide-react";
import { getItemColorZones } from "./buddy-color-zones";
import {
  parseHexRgb,
  rgbToHex,
  useRecoloredImageUrl,
  type ItemColorOverrides,
} from "./buddy-recolor";

const QUICK_SWATCHES = [
  { name: "Ruby Red", hex: "#e11d48" },
  { name: "Sunset Coral", hex: "#f97316" },
  { name: "Sunny Gold", hex: "#facc15" },
  { name: "Emerald", hex: "#10b981" },
  { name: "Aqua Mint", hex: "#14b8a6" },
  { name: "Sky Blue", hex: "#38bdf8" },
  { name: "Royal Blue", hex: "#3b82f6" },
  { name: "Violet", hex: "#8b5cf6" },
  { name: "Bubblegum Pink", hex: "#f472b6" },
  { name: "Pastel Cream", hex: "#fef3c7" },
  { name: "Snow White", hex: "#f8fafc" },
  { name: "Midnight", hex: "#334155" },
];

/**
 * Multi-zone RGB Colour Customizer for any wearable or habitat prop.
 * Shows each individual colour already on the item as a tappable zone chip,
 * paired with quick kid-friendly swatches + a full RGB colour wheel & R/G/B sliders!
 */
export function BuddyColorPicker({
  itemId,
  itemName,
  imageUrl,
  colors,
  badgeText,
  onChangeZone,
  onResetAll,
  onClose,
}: {
  itemId: string;
  itemName: string;
  imageUrl: string;
  colors?: ItemColorOverrides | undefined;
  badgeText?: string | undefined;
  onChangeZone: (zoneId: string, hex: string | null) => void;
  onResetAll: () => void;
  onClose: () => void;
}) {
  const zones = getItemColorZones(itemId);
  const [activeZoneId, setActiveZoneId] = useState<string>(() => zones[0]?.id ?? "z0");

  useEffect(() => {
    if (!zones.some((z) => z.id === activeZoneId)) {
      setActiveZoneId(zones[0]?.id ?? "z0");
    }
  }, [itemId, zones, activeZoneId]);

  const activeZone = zones.find((z) => z.id === activeZoneId) ?? zones[0];
  const currentHex = activeZone ? (colors?.[activeZone.id] ?? activeZone.defaultHex) : "#f59e0b";
  const [r, g, b] = parseHexRgb(currentHex) ?? [245, 158, 11];
  const previewSrc = useRecoloredImageUrl(imageUrl, itemId, colors);
  const hasAnyCustom = Boolean(colors && Object.keys(colors).length > 0);
  const isZoneCustom = Boolean(activeZone && colors?.[activeZone.id]);

  if (!activeZone) return null;

  return (
    <div className="buddy-color-panel" role="region" aria-label={`Recolour ${itemName}`}>
      <div className="buddy-color-head">
        <div className="flex min-w-0 items-center gap-2">
          <div className="buddy-color-preview-box">
            <img src={previewSrc ?? imageUrl} alt={itemName} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Palette size={13} className="shrink-0 text-primary" />
              <strong className="truncate text-xs">{itemName}</strong>
              {badgeText && <span className="buddy-color-badge">{badgeText}</span>}
            </div>
            <span className="block text-[10.5px] text-muted-foreground">
              {zones.length > 1
                ? `Tap any of the ${zones.length} colours below to customise individually`
                : "Pick any colour or blend custom RGB values"}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {hasAnyCustom && (
            <button
              type="button"
              className="buddy-color-reset-btn"
              onClick={onResetAll}
              title="Reset all colours to original"
            >
              <RotateCcw size={11} /> Reset
            </button>
          )}
          <button
            type="button"
            className="buddy-color-close-btn"
            onClick={onClose}
            aria-label="Close colour customiser"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Individual colour zone selector pills */}
      <div className="buddy-color-zones" role="tablist" aria-label="Item colour zones">
        {zones.map((zone) => {
          const zHex = colors?.[zone.id] ?? zone.defaultHex;
          const isSelected = zone.id === activeZone.id;
          const isModified = Boolean(colors?.[zone.id]);
          return (
            <button
              key={zone.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`buddy-color-zone-pill ${isSelected ? "active" : ""}`}
              onClick={() => setActiveZoneId(zone.id)}
            >
              <span className="buddy-zone-dot" style={{ backgroundColor: zHex }} />
              <span>{zone.label}</span>
              {isModified && <span className="buddy-zone-edited-dot" aria-label="Customised" />}
            </button>
          );
        })}
      </div>

      {/* Quick kid-friendly swatches + native colour wheel */}
      <div className="buddy-color-swatches">
        <label className="buddy-rgb-wheel-btn" title="Open full colour wheel">
          <input
            type="color"
            value={currentHex}
            aria-label={`Colour wheel for ${activeZone.label}`}
            onChange={(e) => onChangeZone(activeZone.id, e.target.value)}
          />
          <span className="buddy-rgb-wheel-ring" style={{ backgroundColor: currentHex }} />
        </label>
        {QUICK_SWATCHES.map((sw) => {
          const isMatch = currentHex.toLowerCase() === sw.hex.toLowerCase();
          return (
            <button
              key={sw.hex}
              type="button"
              className={`buddy-color-swatch ${isMatch ? "active" : ""}`}
              style={{ backgroundColor: sw.hex }}
              title={sw.name}
              aria-label={`Set ${activeZone.label} to ${sw.name}`}
              onClick={() => onChangeZone(activeZone.id, sw.hex)}
            />
          );
        })}
        {isZoneCustom && (
          <button
            type="button"
            className="buddy-zone-undo-btn"
            title={`Restore original ${activeZone.label}`}
            onClick={() => onChangeZone(activeZone.id, null)}
          >
            Original
          </button>
        )}
      </div>

      {/* Full R / G / B sliders (0-255) for exact RGB control */}
      <div className="buddy-rgb-sliders">
        <label className="buddy-rgb-row">
          <span className="buddy-rgb-ch ch-r">R</span>
          <input
            type="range"
            min={0}
            max={255}
            value={r}
            aria-label={`Red channel for ${activeZone.label}`}
            onChange={(e) => onChangeZone(activeZone.id, rgbToHex(Number(e.target.value), g, b))}
          />
          <span className="buddy-rgb-val">{r}</span>
        </label>
        <label className="buddy-rgb-row">
          <span className="buddy-rgb-ch ch-g">G</span>
          <input
            type="range"
            min={0}
            max={255}
            value={g}
            aria-label={`Green channel for ${activeZone.label}`}
            onChange={(e) => onChangeZone(activeZone.id, rgbToHex(r, Number(e.target.value), b))}
          />
          <span className="buddy-rgb-val">{g}</span>
        </label>
        <label className="buddy-rgb-row">
          <span className="buddy-rgb-ch ch-b">B</span>
          <input
            type="range"
            min={0}
            max={255}
            value={b}
            aria-label={`Blue channel for ${activeZone.label}`}
            onChange={(e) => onChangeZone(activeZone.id, rgbToHex(r, g, Number(e.target.value)))}
          />
          <span className="buddy-rgb-val">{b}</span>
        </label>
      </div>
    </div>
  );
}
