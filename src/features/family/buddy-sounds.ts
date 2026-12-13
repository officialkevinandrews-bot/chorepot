/**
 * Lightweight, playful Web Audio API sound effects for ChorePot Buddies.
 * Zero external audio assets; fails silently in SSR, jsdom tests, or muted state.
 */

export type BuddySoundKind =
  | "pet"
  | "feed"
  | "favorite_feed"
  | "wash"
  | "play"
  | "trick"
  | "checkin"
  | "unlock"
  | "chest"
  | "cheer";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  options?: {
    type?: OscillatorType;
    gain?: number;
    endFreq?: number;
  },
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options?.type ?? "sine";
  osc.frequency.setValueAtTime(freq, now);
  if (options?.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(options.endFreq, now + durationSec);
  }

  const peak = options?.gain ?? 0.11;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playBuddySound(kind: BuddySoundKind, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (kind) {
      case "pet":
        // Warm cheerful two-note marimba chirp
        playTone(ctx, 523.25, 0, 0.14, { type: "triangle", gain: 0.11 });
        playTone(ctx, 659.25, 0.08, 0.18, { type: "triangle", gain: 0.12 });
        break;

      case "feed":
        // Playful munch pop + happy rise
        playTone(ctx, 320, 0, 0.07, { type: "triangle", gain: 0.1, endFreq: 210 });
        playTone(ctx, 360, 0.09, 0.07, { type: "triangle", gain: 0.1, endFreq: 240 });
        playTone(ctx, 587.33, 0.19, 0.16, { type: "sine", gain: 0.1 });
        playTone(ctx, 783.99, 0.28, 0.22, { type: "sine", gain: 0.1 });
        break;

      case "favorite_feed":
        // Extra sparkly favourite snack jingle!
        playTone(ctx, 340, 0, 0.07, { type: "triangle", gain: 0.1, endFreq: 220 });
        playTone(ctx, 523.25, 0.1, 0.13, { type: "triangle", gain: 0.11 });
        playTone(ctx, 659.25, 0.19, 0.13, { type: "triangle", gain: 0.11 });
        playTone(ctx, 783.99, 0.28, 0.15, { type: "triangle", gain: 0.11 });
        playTone(ctx, 1046.5, 0.38, 0.28, { type: "sine", gain: 0.12 });
        break;

      case "wash":
        // Rising iridescent bubble pops
        playTone(ctx, 420, 0, 0.09, { type: "sine", gain: 0.09, endFreq: 720 });
        playTone(ctx, 540, 0.09, 0.09, { type: "sine", gain: 0.09, endFreq: 880 });
        playTone(ctx, 680, 0.18, 0.12, { type: "sine", gain: 0.1, endFreq: 1120 });
        break;

      case "play":
        // Bouncy boing + sparkle
        playTone(ctx, 290, 0, 0.14, { type: "sine", gain: 0.12, endFreq: 660 });
        playTone(ctx, 440, 0.15, 0.12, { type: "triangle", gain: 0.1, endFreq: 784 });
        break;

      case "trick":
        // Bright playful flourish
        playTone(ctx, 523.25, 0, 0.1, { type: "triangle", gain: 0.1 });
        playTone(ctx, 659.25, 0.07, 0.1, { type: "triangle", gain: 0.1 });
        playTone(ctx, 783.99, 0.14, 0.12, { type: "triangle", gain: 0.11 });
        playTone(ctx, 1046.5, 0.22, 0.24, { type: "sine", gain: 0.11 });
        break;

      case "checkin":
        // Sunny morning hello chime
        playTone(ctx, 440, 0, 0.14, { type: "triangle", gain: 0.1 });
        playTone(ctx, 554.37, 0.1, 0.14, { type: "triangle", gain: 0.11 });
        playTone(ctx, 659.25, 0.2, 0.22, { type: "sine", gain: 0.12 });
        break;

      case "unlock":
        // Cozy Star Shop purchase sparkle
        playTone(ctx, 587.33, 0, 0.11, { type: "triangle", gain: 0.11 });
        playTone(ctx, 783.99, 0.09, 0.11, { type: "triangle", gain: 0.11 });
        playTone(ctx, 987.77, 0.18, 0.12, { type: "triangle", gain: 0.11 });
        playTone(ctx, 1174.66, 0.28, 0.28, { type: "sine", gain: 0.12 });
        break;

      case "chest":
        // Joyful Chore Chest fanfare!
        playTone(ctx, 523.25, 0, 0.1, { type: "triangle", gain: 0.11 });
        playTone(ctx, 587.33, 0.09, 0.1, { type: "triangle", gain: 0.11 });
        playTone(ctx, 659.25, 0.18, 0.1, { type: "triangle", gain: 0.11 });
        playTone(ctx, 783.99, 0.27, 0.14, { type: "triangle", gain: 0.12 });
        playTone(ctx, 1046.5, 0.4, 0.36, { type: "sine", gain: 0.13 });
        break;

      case "cheer":
        // Friendly high-five double chime
        playTone(ctx, 659.25, 0, 0.1, { type: "sine", gain: 0.11 });
        playTone(ctx, 880, 0.09, 0.2, { type: "triangle", gain: 0.12 });
        break;
    }
  } catch {
    // Ignore audio context errors on restricted devices
  }
}
