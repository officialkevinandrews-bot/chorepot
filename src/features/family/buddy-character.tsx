import { getAvatarAnchors } from "./avatar-anchors";
import { avatarImageUrl } from "./avatars";
import { getWearableById, type BuddyWearableSlot } from "./buddy";

export type EquippedWearables = Partial<Record<BuddyWearableSlot, string>>;

/**
 * Universal calibrated character renderer used EVERYWHERE an illustrated child avatar appears:
 * Buddy Stage, Overview Hero, Sibling/Playdate Visitors, and Portrait AvatarBadges across the app!
 * Always renders inside a strict 1:1 coordinate frame (guaranteed via CSS container queries
 * `min(100cqw, 100cqh)`) so every hat, eyewear, scarf/medal wrap, cape, and handheld stays
 * pixel-aligned and animates in 1:1 lockstep with the character at any size or aspect ratio.
 */
export function BuddyCharacter({
  avatarKey,
  alt,
  wearables,
  hideHandheld = false,
  className = "",
  onImageError,
}: {
  avatarKey: string;
  alt: string;
  wearables?: EquippedWearables | undefined;
  /** Portrait circular badges crop tightly to the face, so handheld props can optionally be omitted */
  hideHandheld?: boolean;
  className?: string;
  onImageError?: () => void;
}) {
  const anchors = getAvatarAnchors(avatarKey);
  const hat = getWearableById(wearables?.hat);
  const glasses = getWearableById(wearables?.glasses);
  const neck = getWearableById(wearables?.neck);
  const hand = hideHandheld ? undefined : getWearableById(wearables?.hand);

  const isBackCape = neck?.layer === "back";
  const hatRot = (anchors.hat.rot ?? 0) + (hat?.extraRot ?? 0);
  const handRot = (anchors.hand.rot ?? 0) + (hand?.extraRot ?? 0);

  return (
    <span className={`cp-buddy-char ${className}`.trim()}>
      {/* 1a. Back layer: Superhero Cape draping behind character shoulders */}
      {neck && isBackCape && (
        <img
          src={neck.imageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-back"
          style={{
            left: `${anchors.cape.x}%`,
            top: `${anchors.cape.y}%`,
            width: `${anchors.cape.w * (neck.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${neck.seatY ?? 0}%)`,
          }}
        />
      )}

      {/* 1b. Back wrap layer: Rear collar loop of Scarf or Medal ribbon behind neck */}
      {neck && !isBackCape && neck.backImageUrl && (
        <img
          src={neck.backImageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-back"
          style={{
            left: `${anchors.neck.x}%`,
            top: `${anchors.neck.y}%`,
            width: `${anchors.neck.w * (neck.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${neck.seatY ?? -22}%)`,
          }}
        />
      )}

      {/* 2. Base 1:1 Character Illustration */}
      <img
        src={avatarImageUrl(avatarKey)}
        alt={alt}
        draggable={false}
        className="cp-buddy-base-img"
        onError={onImageError}
      />

      {/* 3a. Front Cape Collar + Golden Star Clasp */}
      {neck && isBackCape && neck.frontImageUrl && (
        <img
          src={neck.frontImageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-neck"
          style={{
            left: `${anchors.neck.x}%`,
            top: `${anchors.neck.y}%`,
            width: `${anchors.neck.w * 1.04}%`,
            transform: "translate(-50%, -22%)",
          }}
        />
      )}

      {/* 3b. Front Neckwear (Bowtie / Scarf front wrap / Medal V-ribbon) */}
      {neck && !isBackCape && (
        <img
          src={neck.imageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-neck"
          style={{
            left: `${anchors.neck.x}%`,
            top: `${anchors.neck.y}%`,
            width: `${anchors.neck.w * (neck.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${neck.seatY ?? -22}%)`,
          }}
        />
      )}

      {/* 4. Eyewear centered precisely across eyes */}
      {glasses && (
        <img
          src={glasses.imageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-glasses"
          style={{
            left: `${anchors.eyes.x}%`,
            top: `${anchors.eyes.y}%`,
            width: `${anchors.eyes.w * (glasses.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${glasses.seatY ?? -50}%)`,
          }}
        />
      )}

      {/* 5. Headwear seated snugly between ears / horns */}
      {hat && (
        <img
          src={hat.imageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-hat"
          style={{
            left: `${anchors.hat.x}%`,
            top: `${anchors.hat.y}%`,
            width: `${anchors.hat.w * (hat.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${hat.seatY ?? -84}%)${hatRot ? ` rotate(${hatRot}deg)` : ""}`,
          }}
        />
      )}

      {/* 6. Handheld Prop held neatly at right paw/side */}
      {hand && (
        <img
          src={hand.imageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-hand"
          style={{
            left: `${anchors.hand.x}%`,
            top: `${anchors.hand.y}%`,
            width: `${anchors.hand.w * (hand.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${hand.seatY ?? -65}%)${handRot ? ` rotate(${handRot}deg)` : ""}`,
          }}
        />
      )}
    </span>
  );
}
