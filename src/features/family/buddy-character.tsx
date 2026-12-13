import { getAvatarAnchors } from "./avatar-anchors";
import { avatarImageUrl } from "./avatars";
import { getWearableById, type BuddyWearableSlot } from "./buddy";
import { useRecoloredImageUrl, type ItemColorOverrides } from "./buddy-recolor";

export type EquippedWearables = Partial<Record<BuddyWearableSlot, string>>;
export type WearableColorMap = Record<string, ItemColorOverrides>;

/**
 * Universal calibrated character renderer used EVERYWHERE an illustrated child avatar appears:
 * Buddy Stage, Overview Hero, Sibling/Playdate Visitors, and Portrait AvatarBadges across the app!
 * Always renders inside a strict 1:1 coordinate frame (guaranteed via CSS container queries
 * `min(100cqw, 100cqh)`) and applies each item's custom multi-zone RGB colours seamlessly
 * across both front and back split wrap layers.
 */
export function BuddyCharacter({
  avatarKey,
  alt,
  wearables,
  wearableColors,
  hideHandheld = false,
  className = "",
  onImageError,
}: {
  avatarKey: string;
  alt: string;
  wearables?: EquippedWearables | undefined;
  wearableColors?: WearableColorMap | undefined;
  /** Portrait circular badges crop tightly to the face, so handheld props can optionally be omitted */
  hideHandheld?: boolean;
  className?: string;
  onImageError?: () => void;
}) {
  const anchors = getAvatarAnchors(avatarKey);
  const hat = getWearableById(wearables?.hat);
  const glasses = getWearableById(wearables?.glasses);
  const neck = getWearableById(wearables?.neck);
  // Support dedicated "back" slot AND backward-compatible legacy cape placed in "neck"
  const back = getWearableById(wearables?.back) ?? (neck?.layer === "back" ? neck : undefined);
  const frontNeck = neck && neck.layer !== "back" ? neck : undefined;
  const hand = hideHandheld ? undefined : getWearableById(wearables?.hand);

  const hatRot = (anchors.hat.rot ?? 0) + (hat?.extraRot ?? 0);
  const handRot = (anchors.hand.rot ?? 0) + (hand?.extraRot ?? 0);

  // Recolour every active layer (paired front + back wrap layers stay 100% synchronized!)
  const backSrc = useRecoloredImageUrl(
    back?.imageUrl,
    back?.id,
    back ? wearableColors?.[back.id] : undefined,
  );
  const backFrontClaspSrc = useRecoloredImageUrl(
    back?.frontImageUrl,
    back?.id,
    back ? wearableColors?.[back.id] : undefined,
  );
  const neckBackSrc = useRecoloredImageUrl(
    frontNeck?.backImageUrl,
    frontNeck?.id,
    frontNeck ? wearableColors?.[frontNeck.id] : undefined,
  );
  const neckFrontSrc = useRecoloredImageUrl(
    frontNeck?.imageUrl,
    frontNeck?.id,
    frontNeck ? wearableColors?.[frontNeck.id] : undefined,
  );
  const glassesSrc = useRecoloredImageUrl(
    glasses?.imageUrl,
    glasses?.id,
    glasses ? wearableColors?.[glasses.id] : undefined,
  );
  const hatSrc = useRecoloredImageUrl(
    hat?.imageUrl,
    hat?.id,
    hat ? wearableColors?.[hat.id] : undefined,
  );
  const handSrc = useRecoloredImageUrl(
    hand?.imageUrl,
    hand?.id,
    hand ? wearableColors?.[hand.id] : undefined,
  );

  return (
    <span className={`cp-buddy-char ${className}`.trim()}>
      {/* 1a. Back slot layer: Superhero Cape / Wings / Backpack behind character shoulders */}
      {back && backSrc && (
        <img
          src={backSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-back"
          style={{
            left: `${anchors.cape.x}%`,
            top: `${anchors.cape.y}%`,
            width: `${anchors.cape.w * (back.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${back.seatY ?? 0}%)`,
          }}
        />
      )}

      {/* 1b. Back wrap layer: Rear collar loop of Scarf or Medal lanyard behind neck */}
      {frontNeck && neckBackSrc && (
        <img
          src={neckBackSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-back"
          style={{
            left: `${anchors.neck.x}%`,
            top: `${anchors.neck.y}%`,
            width: `${anchors.neck.w * (frontNeck.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${frontNeck.seatY ?? -22}%)`,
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

      {/* 3a. Front Cape Collar + Golden Star Clasp (when back item has a front clasp) */}
      {back && backFrontClaspSrc && (
        <img
          src={backFrontClaspSrc}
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

      {/* 3b. Front Neckwear (Bowtie / Scarf front wrap / Medal lanyard) */}
      {frontNeck && neckFrontSrc && (
        <img
          src={neckFrontSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="cp-wear-layer is-neck"
          style={{
            left: `${anchors.neck.x}%`,
            top: `${anchors.neck.y}%`,
            width: `${anchors.neck.w * (frontNeck.scaleMult ?? 1)}%`,
            transform: `translate(-50%, ${frontNeck.seatY ?? -22}%)`,
          }}
        />
      )}

      {/* 4. Eyewear centered precisely across eyes */}
      {glasses && glassesSrc && (
        <img
          src={glassesSrc}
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
      {hat && hatSrc && (
        <img
          src={hatSrc}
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
      {hand && handSrc && (
        <img
          src={handSrc}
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
