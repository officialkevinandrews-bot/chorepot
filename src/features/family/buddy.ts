import {
  CHILD_AVATARS,
  getChildAvatarByKey,
  resolveBuddyAvatarForChild,
  type ChildAvatarDef,
} from "./avatars";
import {
  currentWeekKey,
  isChoreScheduledOnDay,
  resolveChoreCategory,
  resolveChorePriority,
  today,
  type Chore,
  type ChoreCategory,
  type ChorePriority,
  type Member,
} from "./model";

export type BuddyPropSlot = "floor" | "left" | "right" | "wall";

export type BuddyPropCategory = "furniture" | "play" | "nature" | "lights";

export type BuddyWearableSlot = "hat" | "glasses" | "neck" | "back" | "hand";

export type PlacedBuddyProp = {
  /** Unique placement instance ID */
  uid: string;
  /** References BuddyPropDef.id */
  propId: string;
  /** Horizontal center as % of stage width (6..94) */
  x: number;
  /** Vertical center as % of stage height (8..94) */
  y: number;
  /** Relative size multiplier (0.55..1.85, default 1) */
  scale: number;
  /** Optional horizontal mirror flip */
  flipX?: boolean;
  /** Layer relative to Buddy character */
  layer: "back" | "front";
  /** Optional per-instance custom RGB overrides by colour zone ID */
  colors?: Record<string, string>;
};

export const MAX_PROPS_PER_HABITAT = 40;

export type BuddyWearableDef = {
  id: string;
  name: string;
  slot: BuddyWearableSlot;
  price: number;
  imageUrl: string;
  /** Optional rear wrap layer rendered BEHIND the character (e.g. back of scarf/medal loop) */
  backImageUrl?: string;
  /** Optional front clasp/collar layer rendered IN FRONT at neck (e.g. Superhero Cape star clasp) */
  frontImageUrl?: string;
  description: string;
  /** Whether main image renders behind the character sprite (e.g. Superhero Cape) */
  layer?: "front" | "back";
  /** Fine-tuned width multiplier relative to avatar's calibrated slot width */
  scaleMult?: number;
  /** CSS translateY percentage from anchor point (e.g. -85 sits snugly above head point) */
  seatY?: number;
  /** Extra rotation in degrees */
  extraRot?: number;
};

export const BUDDY_WEARABLES: BuddyWearableDef[] = [
  // Headwear (16) — ALL earned with Care Stars, optically anchored at measured brow rim!
  {
    id: "hat-party-hat",
    name: "Polka-Dot Party Hat",
    slot: "hat",
    price: 25,
    imageUrl: "/buddy/wearables/hat-party-hat.webp",
    description: "Festive pastel cone hat with a fluffy sunny pom-pom",
    scaleMult: 0.96,
    seatY: -92,
  },
  {
    id: "hat-flower-crown",
    name: "Blossom Flower Crown",
    slot: "hat",
    price: 30,
    imageUrl: "/buddy/wearables/hat-flower-crown.webp",
    description: "Pastel daisy and pink blossom wreath sitting neatly on the brow",
    scaleMult: 1.24,
    seatY: -64,
  },
  {
    id: "hat-baseball-cap",
    name: "Star Baseball Cap",
    slot: "hat",
    price: 35,
    imageUrl: "/buddy/wearables/hat-baseball-cap.webp",
    description: "Sporty red-and-cream cap with a golden star badge",
    scaleMult: 1.18,
    seatY: -84,
  },
  {
    id: "hat-rainbow-beanie",
    name: "Rainbow Knit Beanie",
    slot: "hat",
    price: 35,
    imageUrl: "/buddy/wearables/hat-rainbow-beanie.webp",
    description: "Cosy pastel rainbow knit hat topped with a soft pom-pom",
    scaleMult: 1.14,
    seatY: -86,
  },
  {
    id: "hat-chef-hat",
    name: "Little Chef Toque",
    slot: "hat",
    price: 40,
    imageUrl: "/buddy/wearables/hat-chef-hat.webp",
    description: "Puffy white chef hat for kitchen helper superstars",
    scaleMult: 1.18,
    seatY: -88,
  },
  {
    id: "hat-safari-explorer",
    name: "Explorer Safari Hat",
    slot: "hat",
    price: 45,
    imageUrl: "/buddy/wearables/hat-safari-explorer.webp",
    description: "Adventure hat with an emerald band for outdoor missions",
    scaleMult: 1.38,
    seatY: -92,
  },
  {
    id: "hat-wizard-star",
    name: "Starry Wizard Hat",
    slot: "hat",
    price: 55,
    imageUrl: "/buddy/wearables/hat-wizard-star.webp",
    description: "Magical purple witch & wizard hat twinkling with gold stars",
    scaleMult: 1.42,
    seatY: -88,
  },
  {
    id: "hat-star-crown",
    name: "Golden Royal Crown",
    slot: "hat",
    price: 65,
    imageUrl: "/buddy/wearables/hat-star-crown.webp",
    description: "Shiny jewelled gold star crown fit for a Chore Champion",
    scaleMult: 1.12,
    seatY: -88,
  },
  {
    id: "hat-pirate-captain",
    name: "Pirate Captain Hat",
    slot: "hat",
    price: 45,
    imageUrl: "/buddy/wearables/hat-pirate-captain.webp",
    description: "Jaunty navy-and-gold pirate hat with a golden star crest",
    scaleMult: 1.38,
    seatY: -84,
  },
  {
    id: "hat-princess-tiara",
    name: "Sparkle Princess Tiara",
    slot: "hat",
    price: 55,
    imageUrl: "/buddy/wearables/hat-princess-tiara.webp",
    description: "Gleaming silver crystal tiara topped with a rose heart gem",
    scaleMult: 1.14,
    seatY: -76,
  },
  {
    id: "hat-artist-beret",
    name: "Artist Painter Beret",
    slot: "hat",
    price: 35,
    imageUrl: "/buddy/wearables/hat-artist-beret.webp",
    description: "Plump berry-red wool beret pinned with a tiny gold star",
    scaleMult: 1.24,
    seatY: -84,
  },
  {
    id: "hat-cowboy-star",
    name: "Golden Star Cowboy Hat",
    slot: "hat",
    price: 50,
    imageUrl: "/buddy/wearables/hat-cowboy-star.webp",
    description: "Suede western hat with turquoise band and sheriff star",
    scaleMult: 1.4,
    seatY: -90,
  },
  {
    id: "hat-sailor-cap",
    name: "Captain Sailor Hat",
    slot: "hat",
    price: 40,
    imageUrl: "/buddy/wearables/hat-sailor-cap.webp",
    description: "Crisp white sailor cap with navy band and golden anchor",
    scaleMult: 1.22,
    seatY: -90,
  },
  {
    id: "hat-strawberry-bucket",
    name: "Berry Bucket Hat",
    slot: "hat",
    price: 40,
    imageUrl: "/buddy/wearables/hat-strawberry-bucket.webp",
    description: "Sweet pastel pink bucket hat covered in tiny strawberries",
    scaleMult: 1.24,
    seatY: -88,
  },
  {
    id: "hat-sleepy-nightcap",
    name: "Starry Cloud Nightcap",
    slot: "hat",
    price: 45,
    imageUrl: "/buddy/wearables/hat-sleepy-nightcap.webp",
    description: "Cosy moon-and-stars bedtime cap with fluffy cream pom-pom",
    scaleMult: 1.28,
    seatY: -85,
  },
  {
    id: "hat-halo-cloud",
    name: "Golden Star Halo",
    slot: "hat",
    price: 70,
    imageUrl: "/buddy/wearables/hat-halo-cloud.webp",
    description: "Luminous floating golden halo with twin twinkling sparkles",
    scaleMult: 1.0,
    seatY: -128,
  },

  // Eyewear (10) — optically calibrated to exact lens centers & inter-pupillary spans
  {
    id: "glasses-round-clever",
    name: "Clever Round Glasses",
    slot: "glasses",
    price: 30,
    imageUrl: "/buddy/wearables/glasses-round-clever.webp",
    description: "Glossy gold-rimmed scholar glasses with clear anime lenses",
    scaleMult: 1.0,
    seatY: -50,
  },
  {
    id: "glasses-heart-pink",
    name: "Pink Heart Shades",
    slot: "glasses",
    price: 35,
    imageUrl: "/buddy/wearables/glasses-heart-pink.webp",
    description: "Sparkly kawaii rose heart-shaped sunglasses",
    scaleMult: 0.99,
    seatY: -47,
  },
  {
    id: "glasses-star-shades",
    name: "Cool Star Shades",
    slot: "glasses",
    price: 40,
    imageUrl: "/buddy/wearables/glasses-star-shades.webp",
    description: "Golden star-shaped aqua sunglasses for superstar helpers",
    scaleMult: 1.03,
    seatY: -54,
  },
  {
    id: "glasses-aviator-goggles",
    name: "Explorer Goggles",
    slot: "glasses",
    price: 45,
    imageUrl: "/buddy/wearables/glasses-aviator-goggles.webp",
    description: "Brass-and-sky-blue aviator goggles ready for adventure",
    scaleMult: 1.06,
    seatY: -52,
  },
  {
    id: "glasses-pixel-cool",
    name: "Retro Pixel Shades",
    slot: "glasses",
    price: 40,
    imageUrl: "/buddy/wearables/glasses-pixel-cool.webp",
    description: "Chunky 8-bit cyan gamer shades for boss-level chore days",
    scaleMult: 1.04,
    seatY: -48,
  },
  {
    id: "glasses-cat-eye",
    name: "Glam Cat-Eye Shades",
    slot: "glasses",
    price: 40,
    imageUrl: "/buddy/wearables/glasses-cat-eye.webp",
    description: "Pastel lavender winged sunglasses with sparkly pink gems",
    scaleMult: 1.04,
    seatY: -46,
  },
  {
    id: "glasses-cyber-visor",
    name: "Cosmic Space Visor",
    slot: "glasses",
    price: 55,
    imageUrl: "/buddy/wearables/glasses-cyber-visor.webp",
    description: "Sleek futuristic silver-and-aqua wraparound star visor",
    scaleMult: 1.08,
    seatY: -49,
  },
  {
    id: "glasses-daisy-frames",
    name: "Sunny Daisy Glasses",
    slot: "glasses",
    price: 35,
    imageUrl: "/buddy/wearables/glasses-daisy-frames.webp",
    description: "Cheerful white-and-yellow daisy petal round glasses",
    scaleMult: 1.02,
    seatY: -49,
  },
  {
    id: "glasses-monocle-gold",
    name: "Fancy Golden Monocle",
    slot: "glasses",
    price: 50,
    imageUrl: "/buddy/wearables/glasses-monocle-gold.webp",
    description: "Gleaming golden monocle with delicate dangling side chain",
    scaleMult: 1.16,
    seatY: -40,
  },
  {
    id: "glasses-snorkel-mask",
    name: "Lagoon Swim Goggles",
    slot: "glasses",
    price: 45,
    imageUrl: "/buddy/wearables/glasses-snorkel-mask.webp",
    description: "Coral-and-aqua reef diving goggles with clear sky lenses",
    scaleMult: 1.07,
    seatY: -49,
  },

  // Neckwear (10) — open-top front contours & true front+back wrap layering!
  {
    id: "neck-polka-bowtie",
    name: "Polka-Dot Bowtie",
    slot: "neck",
    price: 25,
    imageUrl: "/buddy/wearables/neck-polka-bowtie.webp",
    description: "Plump coral-pink bowtie with cheerful cream polka dots",
    layer: "front",
    scaleMult: 1.0,
    seatY: -22,
  },
  {
    id: "neck-striped-scarf",
    name: "Rainbow Cosy Scarf",
    slot: "neck",
    price: 35,
    imageUrl: "/buddy/wearables/neck-striped-scarf.webp",
    backImageUrl: "/buddy/wearables/neck-striped-scarf-back.webp",
    description: "Snuggly pastel rainbow knitted scarf wrapped neatly around the neck",
    layer: "front",
    scaleMult: 1.32,
    seatY: -24,
  },
  {
    id: "neck-gold-medal",
    name: "Chore Hero Medal",
    slot: "neck",
    price: 45,
    imageUrl: "/buddy/wearables/neck-gold-medal.webp",
    backImageUrl: "/buddy/wearables/neck-gold-medal-back.webp",
    description: "Shiny golden star medal on a contoured blue-and-gold champion lanyard",
    layer: "front",
    scaleMult: 1.06,
    seatY: -10,
  },
  {
    id: "neck-adventure-bandana",
    name: "Explorer Bandana",
    slot: "neck",
    price: 30,
    imageUrl: "/buddy/wearables/neck-adventure-bandana.webp",
    description: "Jaunty crimson-and-cream scout bandana patterned with gold stars",
    layer: "front",
    scaleMult: 1.24,
    seatY: -14,
  },
  {
    id: "neck-tie-striped",
    name: "Smart Striped Necktie",
    slot: "neck",
    price: 35,
    imageUrl: "/buddy/wearables/neck-tie-striped.webp",
    description: "Crisp preppy navy-and-gold striped tie with neat white collar",
    layer: "front",
    scaleMult: 0.92,
    seatY: -8,
  },
  {
    id: "neck-pearl-star",
    name: "Starlight Pearl Necklace",
    slot: "neck",
    price: 45,
    imageUrl: "/buddy/wearables/neck-pearl-star.webp",
    description: "Iridescent pastel pearls finished with a glowing gold star charm",
    layer: "front",
    scaleMult: 1.08,
    seatY: -14,
  },
  {
    id: "neck-flower-lei",
    name: "Tropical Blossom Lei",
    slot: "neck",
    price: 40,
    imageUrl: "/buddy/wearables/neck-flower-lei.webp",
    description: "Fluffy holiday floral garland of hibiscus and plumeria blossoms",
    layer: "front",
    scaleMult: 1.28,
    seatY: -18,
  },
  {
    id: "neck-bell-collar",
    name: "Lucky Bell Collar",
    slot: "neck",
    price: 35,
    imageUrl: "/buddy/wearables/neck-bell-collar.webp",
    description: "Plush teal ribbon collar adorned with a shiny golden jingle bell",
    layer: "front",
    scaleMult: 1.1,
    seatY: -16,
  },
  {
    id: "neck-fluffy-boa",
    name: "Fluffy Cloud Boa",
    slot: "neck",
    price: 50,
    imageUrl: "/buddy/wearables/neck-fluffy-boa.webp",
    description: "Soft pastel-pink and lavender feathery starlight boa",
    layer: "front",
    scaleMult: 1.32,
    seatY: -16,
  },
  {
    id: "neck-royal-cravat",
    name: "Royal Ribbon Cravat",
    slot: "neck",
    price: 50,
    imageUrl: "/buddy/wearables/neck-royal-cravat.webp",
    description: "Regal royal-purple ruffled cravat pinned with a sparkling ruby gem",
    layer: "front",
    scaleMult: 0.98,
    seatY: -12,
  },

  // Back & Wings (10) — rendered cleanly behind shoulders (plus front clasps for capes!)
  {
    id: "neck-hero-cape",
    name: "Red Superhero Cape",
    slot: "back",
    price: 55,
    imageUrl: "/buddy/wearables/neck-hero-cape.webp",
    frontImageUrl: "/buddy/wearables/neck-hero-cape-front.webp",
    description: "Flowing crimson superhero cape fastened with a golden star clasp",
    layer: "back",
    scaleMult: 1.14,
    seatY: 0,
  },
  {
    id: "back-fairy-wings",
    name: "Iridescent Fairy Wings",
    slot: "back",
    price: 65,
    imageUrl: "/buddy/wearables/back-fairy-wings.webp",
    description: "Sparkling pastel aqua, pink, and lavender translucent fairy wings",
    layer: "back",
    scaleMult: 1.56,
    seatY: -22,
  },
  {
    id: "back-angel-wings",
    name: "Fluffy Angel Wings",
    slot: "back",
    price: 65,
    imageUrl: "/buddy/wearables/back-angel-wings.webp",
    description: "Soft pearlescent white-and-gold feathered guardian wings",
    layer: "back",
    scaleMult: 1.54,
    seatY: -22,
  },
  {
    id: "back-dragon-wings",
    name: "Crystal Dragon Wings",
    slot: "back",
    price: 65,
    imageUrl: "/buddy/wearables/back-dragon-wings.webp",
    description: "Emerald-and-turquoise scalloped fantasy chibi dragon wings",
    layer: "back",
    scaleMult: 1.56,
    seatY: -18,
  },
  {
    id: "back-butterfly-wings",
    name: "Monarch Butterfly Wings",
    slot: "back",
    price: 60,
    imageUrl: "/buddy/wearables/back-butterfly-wings.webp",
    description: "Vibrant sunny-orange, gold, and midnight-blue butterfly wings",
    layer: "back",
    scaleMult: 1.56,
    seatY: -26,
  },
  {
    id: "back-explorer-pack",
    name: "Adventure Backpack",
    slot: "back",
    price: 50,
    imageUrl: "/buddy/wearables/back-explorer-pack.webp",
    description: "Forest-green camper backpack topped with a rolled sunny bedroll",
    layer: "back",
    scaleMult: 1.12,
    seatY: -24,
  },
  {
    id: "back-rocket-jetpack",
    name: "Cosmic Rocket Jetpack",
    slot: "back",
    price: 75,
    imageUrl: "/buddy/wearables/back-rocket-jetpack.webp",
    description: "Retro silver-and-coral twin star-thruster jetpack with glowing flames",
    layer: "back",
    scaleMult: 1.32,
    seatY: -18,
  },
  {
    id: "back-giant-bow",
    name: "Giant Pastel Bow",
    slot: "back",
    price: 50,
    imageUrl: "/buddy/wearables/back-giant-bow.webp",
    description: "Oversized silky anime bubblegum-pink ribbon bow with fluttering tails",
    layer: "back",
    scaleMult: 1.44,
    seatY: -20,
  },
  {
    id: "back-star-cape",
    name: "Starry Wizard Cloak",
    slot: "back",
    price: 70,
    imageUrl: "/buddy/wearables/back-star-cape.webp",
    frontImageUrl: "/buddy/wearables/back-star-cape-front.webp",
    description: "Midnight-indigo velvet cloak twinkling with gold moons and crescent clasp",
    layer: "back",
    scaleMult: 1.32,
    seatY: -6,
  },
  {
    id: "back-shell-pack",
    name: "Cosy Turtle Shell Pack",
    slot: "back",
    price: 55,
    imageUrl: "/buddy/wearables/back-shell-pack.webp",
    description: "Adorable emerald-and-gold quilted turtle-shell adventure pack",
    layer: "back",
    scaleMult: 1.1,
    seatY: -20,
  },

  // Handheld Props (14)
  {
    id: "hand-mini-football",
    name: "Mini Football",
    slot: "hand",
    price: 30,
    imageUrl: "/buddy/wearables/hand-mini-football.webp",
    description: "Glossy classic football ready for a quick kickabout",
    scaleMult: 0.8,
    seatY: -45,
  },
  {
    id: "hand-balloon-bunch",
    name: "Pastel Balloons",
    slot: "hand",
    price: 35,
    imageUrl: "/buddy/wearables/hand-balloon-bunch.webp",
    description: "Bunch of glossy heart, star, and aqua celebration balloons",
    scaleMult: 1.18,
    seatY: -92,
  },
  {
    id: "hand-magic-wand",
    name: "Starry Magic Wand",
    slot: "hand",
    price: 45,
    imageUrl: "/buddy/wearables/hand-magic-wand.webp",
    description: "Magical winged crystal star wand with pastel ribbon bow",
    scaleMult: 1.05,
    seatY: -65,
    extraRot: 10,
  },
  {
    id: "hand-gold-trophy",
    name: "Golden Star Trophy",
    slot: "hand",
    price: 60,
    imageUrl: "/buddy/wearables/hand-gold-trophy.webp",
    description: "Gleaming golden champion cup for top family helpers",
    scaleMult: 1.0,
    seatY: -60,
  },
  {
    id: "hand-acoustic-ukulele",
    name: "Sunny Ukulele",
    slot: "hand",
    price: 45,
    imageUrl: "/buddy/wearables/hand-acoustic-ukulele.webp",
    description: "Honey-wood chibi ukulele with a cute golden star soundhole",
    scaleMult: 1.06,
    seatY: -56,
  },
  {
    id: "hand-game-controller",
    name: "Retro Gamepad",
    slot: "hand",
    price: 50,
    imageUrl: "/buddy/wearables/hand-game-controller.webp",
    description: "Pastel lavender-and-mint game controller with heart and star buttons",
    scaleMult: 0.96,
    seatY: -48,
  },
  {
    id: "hand-paint-palette",
    name: "Artist Paint Palette",
    slot: "hand",
    price: 40,
    imageUrl: "/buddy/wearables/hand-paint-palette.webp",
    description: "Wooden artist palette dotted with bright rainbow paint and brush",
    scaleMult: 1.04,
    seatY: -52,
  },
  {
    id: "hand-ice-cream-cone",
    name: "Triple-Scoop Ice Cream",
    slot: "hand",
    price: 35,
    imageUrl: "/buddy/wearables/hand-ice-cream-cone.webp",
    description: "Strawberry, mint, and vanilla swirl waffle cone with rainbow sprinkles",
    scaleMult: 0.84,
    seatY: -64,
    extraRot: 8,
  },
  {
    id: "hand-flower-bouquet",
    name: "Wildflower Bouquet",
    slot: "hand",
    price: 40,
    imageUrl: "/buddy/wearables/hand-flower-bouquet.webp",
    description: "Cheerful wrapped bunch of daisies, pink tulips, and lavender",
    scaleMult: 1.02,
    seatY: -62,
    extraRot: 10,
  },
  {
    id: "hand-plush-teddy",
    name: "Mini Plush Teddy",
    slot: "hand",
    price: 45,
    imageUrl: "/buddy/wearables/hand-plush-teddy.webp",
    description: "Tiny huggable caramel chibi teddy bear with a rosy bow",
    scaleMult: 0.94,
    seatY: -54,
  },
  {
    id: "hand-glow-lantern",
    name: "Firefly Star Lantern",
    slot: "hand",
    price: 50,
    imageUrl: "/buddy/wearables/hand-glow-lantern.webp",
    description: "Warm golden-brass adventure lantern glowing with star fireflies",
    scaleMult: 0.88,
    seatY: -36,
  },
  {
    id: "hand-bubble-wand",
    name: "Giant Bubble Wand",
    slot: "hand",
    price: 40,
    imageUrl: "/buddy/wearables/hand-bubble-wand.webp",
    description: "Pastel heart bubble wand trailing glossy iridescent soap bubbles",
    scaleMult: 1.12,
    seatY: -76,
    extraRot: 8,
  },
  {
    id: "hand-magnifying-glass",
    name: "Detective Magnifier",
    slot: "hand",
    price: 40,
    imageUrl: "/buddy/wearables/hand-magnifying-glass.webp",
    description: "Classic golden brass magnifying glass for finding hidden chores",
    scaleMult: 0.96,
    seatY: -60,
    extraRot: 8,
  },
  {
    id: "hand-mini-skateboard",
    name: "Star Cruiser Skateboard",
    slot: "hand",
    price: 55,
    imageUrl: "/buddy/wearables/hand-mini-skateboard.webp",
    description: "Coral-and-teal cruiser skateboard with golden star and yellow wheels",
    scaleMult: 1.04,
    seatY: -56,
  },
];

export function getWearableById(id?: string): BuddyWearableDef | undefined {
  if (!id) return undefined;
  return BUDDY_WEARABLES.find((w) => w.id === id);
}

export type BuddyHabitatDef = {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  badgeEmoji: string;
  accentColor: string;
  isDarkScene?: boolean;
};

export type BuddyPropDef = {
  id: string;
  name: string;
  /** Legacy slot hint used for initial drop position & migrating older saved dens */
  slot: BuddyPropSlot;
  /** Browsable decorator category */
  category?: BuddyPropCategory;
  /** Default rendered width as % of stage width before user resize (default 20) */
  defaultWidthPct?: number;
  price: number;
  imageUrl: string;
  description: string;
};

export function getPropCategory(prop: BuddyPropDef): BuddyPropCategory {
  if (prop.category) return prop.category;
  if (prop.slot === "wall") return "lights";
  if (prop.slot === "floor") return "furniture";
  if (prop.id.includes("beanbag") || prop.id.includes("bed")) return "furniture";
  if (prop.id.includes("shelf") || prop.id.includes("telescope")) return "play";
  return "nature";
}

export function getPropDefaultWidthPct(prop: BuddyPropDef): number {
  if (prop.defaultWidthPct) return prop.defaultWidthPct;
  switch (prop.slot) {
    case "floor":
      return 34;
    case "wall":
      return 25;
    default:
      return 20;
  }
}

export type BuddySnackDef = {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  energyBoost: number;
  moodBoost: number;
  description: string;
};

export type BuddyToyDef = {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  kind: "play" | "wash" | "music";
  moodBoost: number;
  sparkleBoost: number;
  energyDelta: number;
  description: string;
};

export type BuddyAuraId =
  "none" | "hearts" | "sparkles" | "bubbles" | "fireflies" | "rainbow" | "music";

export type BuddyAuraDef = {
  id: BuddyAuraId;
  name: string;
  price: number;
  emoji: string;
  description: string;
};

export type BuddyTrickId = "hop" | "spin" | "dance" | "superhero" | "cosy_nap" | "confetti_pop";

export type BuddyTrickDef = {
  id: BuddyTrickId;
  name: string;
  price: number;
  emoji: string;
  description: string;
  speech: string;
};

export const BUDDY_HABITATS: BuddyHabitatDef[] = [
  {
    id: "sunny-meadow",
    name: "Sunny Meadow",
    description: "Warm woodland clearing with wildflowers and golden sunbeams",
    price: 0,
    imageUrl: "/buddy/habitats/sunny-meadow.webp",
    badgeEmoji: "🌿",
    accentColor: "#65a30d",
  },
  {
    id: "coral-reef",
    name: "Coral Reef Lagoon",
    description: "Shimmering turquoise seabed framed by pastel coral",
    price: 0,
    imageUrl: "/buddy/habitats/coral-reef.webp",
    badgeEmoji: "🌊",
    accentColor: "#0891b2",
  },
  {
    id: "savannah-grove",
    name: "Savannah Grove",
    description: "Sunlit golden clearing with tropical palms and distant waterfall",
    price: 0,
    imageUrl: "/buddy/habitats/savannah-grove.webp",
    badgeEmoji: "🌴",
    accentColor: "#d97706",
  },
  {
    id: "sky-garden",
    name: "Botanical Sky Garden",
    description: "Cosy wooden terrace surrounded by giant daisies and lavender",
    price: 0,
    imageUrl: "/buddy/habitats/sky-garden.webp",
    badgeEmoji: "🌻",
    accentColor: "#0284c7",
  },
  {
    id: "cosy-bedroom",
    name: "Cosy Bedroom Den",
    description: "Warm honey-wood playroom with fairy lights and sunlit window",
    price: 0,
    imageUrl: "/buddy/habitats/cosy-bedroom.webp",
    badgeEmoji: "🏡",
    accentColor: "#ea580c",
  },
  {
    id: "treehouse-loft",
    name: "Magical Treehouse",
    description: "Sunlit wooden treehouse balcony high in the emerald canopy",
    price: 60,
    imageUrl: "/buddy/habitats/treehouse-loft.webp",
    badgeEmoji: "🌳",
    accentColor: "#15803d",
  },
  {
    id: "cloud-castle",
    name: "Rainbow Cloud Castle",
    description: "Fluffy sunlit cloud terrace beneath a pastel rainbow",
    price: 90,
    imageUrl: "/buddy/habitats/cloud-castle.webp",
    badgeEmoji: "🌈",
    accentColor: "#9333ea",
  },
  {
    id: "space-observatory",
    name: "Starlight Observatory",
    description: "Golden dome looking out over a smiling moon and Saturn",
    price: 120,
    imageUrl: "/buddy/habitats/space-observatory.webp",
    badgeEmoji: "🪐",
    accentColor: "#4f46e5",
    isDarkScene: true,
  },
];

export const BUDDY_PROPS: BuddyPropDef[] = [
  // Floor rugs
  {
    id: "rug-rainbow",
    name: "Rainbow Woven Rug",
    slot: "floor",
    price: 25,
    imageUrl: "/buddy/items/rug-rainbow.webp",
    description: "Cheerful pastel woven mat to brighten the floor",
  },
  {
    id: "rug-starry",
    name: "Starry Plush Rug",
    slot: "floor",
    price: 35,
    imageUrl: "/buddy/items/rug-starry.webp",
    description: "Soft periwinkle rug sprinkled with gold stars",
  },
  {
    id: "rug-moss-daisy",
    name: "Daisy Moss Mat",
    slot: "floor",
    price: 30,
    imageUrl: "/buddy/items/rug-moss-daisy.webp",
    description: "Springy meadow moss dotted with tiny white daisies",
  },
  {
    id: "rug-terracotta",
    name: "Cosy Scalloped Rug",
    slot: "floor",
    price: 30,
    imageUrl: "/buddy/items/rug-terracotta.webp",
    description: "Warm peach scalloped rug for cosy paws",
  },

  // Left props
  {
    id: "prop-mushroom-lamp",
    name: "Mushroom Glow Lamp",
    slot: "left",
    price: 35,
    imageUrl: "/buddy/items/prop-mushroom-lamp.webp",
    description: "Polka-dot woodland lamp with a warm golden glow",
  },
  {
    id: "prop-monstera-plant",
    name: "Sunburst Pot Plant",
    slot: "left",
    price: 30,
    imageUrl: "/buddy/items/prop-monstera-plant.webp",
    description: "Lush leafy monstera in a cosy terracotta pot",
  },
  {
    id: "prop-storybook-shelf",
    name: "Storybook Shelf",
    slot: "left",
    price: 45,
    imageUrl: "/buddy/items/prop-storybook-shelf.webp",
    description: "Wooden bookcase packed with colourful adventure tales",
  },
  {
    id: "prop-crystal-terrarium",
    name: "Crystal Terrarium",
    slot: "left",
    price: 55,
    imageUrl: "/buddy/items/prop-crystal-terrarium.webp",
    description: "Glass globe garden with tiny glowing crystals",
  },

  // Right props
  {
    id: "prop-coral-beanbag",
    name: "Snuggly Beanbag",
    slot: "right",
    price: 40,
    imageUrl: "/buddy/items/prop-coral-beanbag.webp",
    description: "Plump coral-orange beanbag for post-chore chilling",
  },
  {
    id: "prop-plush-bed",
    name: "Starry Cushion Bed",
    slot: "right",
    price: 45,
    imageUrl: "/buddy/items/prop-plush-bed.webp",
    description: "Mint-and-cream quilted pet bed with a star pillow",
  },
  {
    id: "prop-treasure-chest",
    name: "Star Treasure Chest",
    slot: "right",
    price: 55,
    imageUrl: "/buddy/items/prop-treasure-chest.webp",
    description: "Golden-trimmed chest for keeping shiny Care Stars",
  },
  {
    id: "prop-star-telescope",
    name: "Explorer Telescope",
    slot: "right",
    price: 60,
    imageUrl: "/buddy/items/prop-star-telescope.webp",
    description: "Brass-and-teal telescope for stargazing nights",
  },

  // Wall / Sky decor
  {
    id: "wall-fairy-bunting",
    name: "Star Fairy Bunting",
    slot: "wall",
    price: 35,
    imageUrl: "/buddy/items/wall-fairy-bunting.webp",
    description: "Twinkling gold stars and pastel party flags",
  },
  {
    id: "wall-rainbow-mobile",
    name: "Cloud Rainbow Mobile",
    slot: "wall",
    price: 40,
    imageUrl: "/buddy/items/wall-rainbow-mobile.webp",
    description: "Smiling cloud wind-chime with dangling golden stars",
  },
  {
    id: "wall-star-plaque",
    name: "Chore Hero Plaque",
    slot: "wall",
    price: 50,
    imageUrl: "/buddy/items/wall-star-plaque.webp",
    description: "Framed golden star award ribbon for super helpers",
  },
  {
    id: "wall-paper-lanterns",
    name: "Pastel Lantern Garland",
    slot: "wall",
    category: "lights",
    price: 45,
    imageUrl: "/buddy/items/wall-paper-lanterns.webp",
    description: "Four glowing pastel paper lanterns on a cosy cord",
  },

  // Expanded Cozy Furniture (+6 -> 12 Furniture total)
  {
    id: "prop-fairy-teepee",
    name: "Fairy Teepee Tent",
    slot: "left",
    category: "furniture",
    defaultWidthPct: 28,
    price: 65,
    imageUrl: "/buddy/items/prop-fairy-teepee.webp",
    description: "Cosy striped canvas play tent draped with star fairy lights",
  },
  {
    id: "prop-knit-hammock",
    name: "Cosy Knit Hammock",
    slot: "wall",
    category: "furniture",
    defaultWidthPct: 24,
    price: 55,
    imageUrl: "/buddy/items/prop-knit-hammock.webp",
    description: "Mint-and-peach hanging hammock chair with a plump striped pillow",
  },
  {
    id: "prop-storybook-armchair",
    name: "Storybook Armchair",
    slot: "left",
    category: "furniture",
    defaultWidthPct: 24,
    price: 55,
    imageUrl: "/buddy/items/prop-storybook-armchair.webp",
    description: "Velvety sage-green quilted reading armchair with sunny pillow",
  },
  {
    id: "prop-canopy-cushion",
    name: "Cloud Floor Cushion",
    slot: "floor",
    category: "furniture",
    defaultWidthPct: 24,
    price: 40,
    imageUrl: "/buddy/items/prop-canopy-cushion.webp",
    description: "Puffy pastel-lavender tufted floor pouf with golden tassels",
  },
  {
    id: "prop-mini-fireplace",
    name: "Cosy Hearth Fireplace",
    slot: "left",
    category: "furniture",
    defaultWidthPct: 26,
    price: 70,
    imageUrl: "/buddy/items/prop-mini-fireplace.webp",
    description: "Warm miniature cottage hearth with crackling fire and storybook shelf",
  },
  {
    id: "prop-wooden-toybox",
    name: "Rainbow Toy Chest",
    slot: "right",
    category: "furniture",
    defaultWidthPct: 22,
    price: 50,
    imageUrl: "/buddy/items/prop-wooden-toybox.webp",
    description: "Honey-wood toy chest painted with stars and bursting with plush toys",
  },

  // Expanded Play & Hobbies (+8 -> 10 Play & Hobbies total)
  {
    id: "prop-art-easel",
    name: "Artist Painting Easel",
    slot: "left",
    category: "play",
    defaultWidthPct: 21,
    price: 50,
    imageUrl: "/buddy/items/prop-art-easel.webp",
    description: "Wooden studio easel with a cheerful rainbow canvas and paint tray",
  },
  {
    id: "prop-mini-arcade",
    name: "Retro Mini Arcade",
    slot: "right",
    category: "play",
    defaultWidthPct: 20,
    price: 75,
    imageUrl: "/buddy/items/prop-mini-arcade.webp",
    description: "Pastel aqua-and-coral tabletop arcade cabinet with glowing pixel star",
  },
  {
    id: "prop-toy-train",
    name: "Wooden Toy Train",
    slot: "floor",
    category: "play",
    defaultWidthPct: 22,
    price: 40,
    imageUrl: "/buddy/items/prop-toy-train.webp",
    description: "Cheerful red, yellow, and teal wooden locomotive with star caboose",
  },
  {
    id: "prop-guitar-stand",
    name: "Pastel Acoustic Guitar",
    slot: "left",
    category: "play",
    defaultWidthPct: 16,
    price: 50,
    imageUrl: "/buddy/items/prop-guitar-stand.webp",
    description: "Honey-and-mint acoustic guitar resting neatly on its wooden stand",
  },
  {
    id: "prop-tea-table",
    name: "Tea Party Table",
    slot: "right",
    category: "play",
    defaultWidthPct: 23,
    price: 55,
    imageUrl: "/buddy/items/prop-tea-table.webp",
    description: "Lace-draped cottage side table with polka-dot teapot and two cups",
  },
  {
    id: "prop-rainbow-blocks",
    name: "Stacking Rainbow Blocks",
    slot: "floor",
    category: "play",
    defaultWidthPct: 19,
    price: 30,
    imageUrl: "/buddy/items/prop-rainbow-blocks.webp",
    description: "Playful pyramid of chunky pastel wooden star-and-heart blocks",
  },
  {
    id: "prop-mini-trampoline",
    name: "Bouncy Mini Trampoline",
    slot: "floor",
    category: "play",
    defaultWidthPct: 26,
    price: 55,
    imageUrl: "/buddy/items/prop-mini-trampoline.webp",
    description: "Coral-and-aqua indoor trampoline printed with a sunny yellow star",
  },
  {
    id: "prop-music-boombox",
    name: "Starry Music Boombox",
    slot: "right",
    category: "play",
    defaultWidthPct: 20,
    price: 45,
    imageUrl: "/buddy/items/prop-music-boombox.webp",
    description: "Retro pastel-pink stereo boombox ready for chore dance parties",
  },

  // Expanded Nature & Magic (+6 -> 10 Nature & Magic total)
  {
    id: "prop-fishbowl",
    name: "Sparkling Fishbowl",
    slot: "right",
    category: "nature",
    defaultWidthPct: 18,
    price: 45,
    imageUrl: "/buddy/items/prop-fishbowl.webp",
    description: "Glossy aquarium bowl with a happy little goldfish and pastel coral",
  },
  {
    id: "prop-cherry-bonsai",
    name: "Cherry Blossom Bonsai",
    slot: "left",
    category: "nature",
    defaultWidthPct: 21,
    price: 55,
    imageUrl: "/buddy/items/prop-cherry-bonsai.webp",
    description: "Miniature storybook bonsai tree bursting with soft sakura blossoms",
  },
  {
    id: "prop-potted-cactus",
    name: "Smiling Potted Cactus",
    slot: "left",
    category: "nature",
    defaultWidthPct: 16,
    price: 30,
    imageUrl: "/buddy/items/prop-potted-cactus.webp",
    description: "Plump smiling chibi cactus topped with a bright pink blossom",
  },
  {
    id: "prop-fairy-pond",
    name: "Glowing Fairy Pond",
    slot: "floor",
    category: "nature",
    defaultWidthPct: 28,
    price: 60,
    imageUrl: "/buddy/items/prop-fairy-pond.webp",
    description: "Shimmering woodland lily pond with pink lotus and mossy pebbles",
  },
  {
    id: "prop-rainbow-arch",
    name: "Pastel Rainbow Arch",
    slot: "wall",
    category: "nature",
    defaultWidthPct: 30,
    price: 60,
    imageUrl: "/buddy/items/prop-rainbow-arch.webp",
    description: "Fluffy double-cloud rainbow arch twinkling with golden stars",
  },
  {
    id: "prop-cloud-pillow",
    name: "Smiling Cloud Pillow",
    slot: "floor",
    category: "nature",
    defaultWidthPct: 21,
    price: 35,
    imageUrl: "/buddy/items/prop-cloud-pillow.webp",
    description: "Sleepy white plush cloud cushion with rosy cheeks and star charm",
  },

  // Expanded Lights & Wall Art (+4 -> 8 Lights & Wall Art total)
  {
    id: "wall-neon-star",
    name: "Glowing Neon Star Sign",
    slot: "wall",
    category: "lights",
    defaultWidthPct: 22,
    price: 55,
    imageUrl: "/buddy/items/wall-neon-star.webp",
    description: "Bright warm-gold and bubblegum-pink neon shooting-star wall light",
  },
  {
    id: "wall-string-lights",
    name: "Cosy Fairy String Lights",
    slot: "wall",
    category: "lights",
    defaultWidthPct: 32,
    price: 40,
    imageUrl: "/buddy/items/wall-string-lights.webp",
    description: "Warm glowing golden fairy light bulbs strung in a cosy garland",
  },
  {
    id: "wall-owl-clock",
    name: "Cute Owl Wall Clock",
    slot: "wall",
    category: "lights",
    defaultWidthPct: 17,
    price: 45,
    imageUrl: "/buddy/items/wall-owl-clock.webp",
    description: "Carved honey-wood smiling owl pendulum clock with mint dial",
  },
  {
    id: "wall-solar-mobile",
    name: "Hanging Solar Mobile",
    slot: "wall",
    category: "lights",
    defaultWidthPct: 22,
    price: 60,
    imageUrl: "/buddy/items/wall-solar-mobile.webp",
    description: "Whimsical space mobile with smiling sun, ringed Saturn, and moon",
  },
];

export const BUDDY_SNACKS: BuddySnackDef[] = [
  {
    id: "snack-berry-cupcake",
    name: "Honey Berry Cupcake",
    price: 8,
    imageUrl: "/buddy/items/snack-berry-cupcake.webp",
    energyBoost: 18,
    moodBoost: 14,
    description: "Sweet frosted cupcake topped with a juicy strawberry",
  },
  {
    id: "snack-carrot-cookie",
    name: "Crunchy Carrot Cookie",
    price: 6,
    imageUrl: "/buddy/items/snack-carrot-cookie.webp",
    energyBoost: 16,
    moodBoost: 10,
    description: "Crisp golden biscuit with leafy green icing",
  },
  {
    id: "snack-fish-biscuit",
    name: "Ocean Fish Biscuit",
    price: 8,
    imageUrl: "/buddy/items/snack-fish-biscuit.webp",
    energyBoost: 18,
    moodBoost: 12,
    description: "Crunchy seaside cracker loved by water buddies & kittens",
  },
  {
    id: "snack-star-cookie",
    name: "Rainbow Star Cookie",
    price: 10,
    imageUrl: "/buddy/items/snack-star-cookie.webp",
    energyBoost: 20,
    moodBoost: 18,
    description: "Smiling sprinkle cookie bursting with starlight",
  },
  {
    id: "snack-mango-smoothie",
    name: "Tropical Smoothie",
    price: 9,
    imageUrl: "/buddy/items/snack-mango-smoothie.webp",
    energyBoost: 22,
    moodBoost: 12,
    description: "Refreshing mango-and-berry smoothie with a striped straw",
  },
  {
    id: "snack-golden-apple",
    name: "Golden Apple",
    price: 6,
    imageUrl: "/buddy/items/snack-golden-apple.webp",
    energyBoost: 16,
    moodBoost: 10,
    description: "Crisp shiny orchard apple packed with energy",
  },
];

export const BUDDY_TOYS: BuddyToyDef[] = [
  {
    id: "toy-bouncy-ball",
    name: "Rainbow Bouncy Ball",
    price: 0,
    imageUrl: "/buddy/items/toy-bouncy-ball.webp",
    kind: "play",
    moodBoost: 14,
    sparkleBoost: 2,
    energyDelta: -2,
    description: "Boing! Toss the pastel beach ball for instant giggles",
  },
  {
    id: "toy-sparkle-brush",
    name: "Sparkly Groom Brush",
    price: 0,
    imageUrl: "/buddy/items/toy-sparkle-brush.webp",
    kind: "wash",
    moodBoost: 8,
    sparkleBoost: 22,
    energyDelta: 0,
    description: "Brush & bubble-wash to make your buddy gleam",
  },
  {
    id: "toy-bubble-wand",
    name: "Magic Bubble Wand",
    price: 30,
    imageUrl: "/buddy/items/toy-bubble-wand.webp",
    kind: "wash",
    moodBoost: 16,
    sparkleBoost: 26,
    energyDelta: 0,
    description: "Iridescent star bubbles for extra sparkle & joy",
  },
  {
    id: "toy-music-box",
    name: "Starry Music Box",
    price: 45,
    imageUrl: "/buddy/items/toy-music-box.webp",
    kind: "music",
    moodBoost: 22,
    sparkleBoost: 8,
    energyDelta: 4,
    description: "Plays a magical tune that makes your buddy dance",
  },
];

export const BUDDY_AURAS: BuddyAuraDef[] = [
  { id: "none", name: "Clear Sky", price: 0, emoji: "🌤️", description: "No floating aura" },
  {
    id: "hearts",
    name: "Floating Hearts",
    price: 25,
    emoji: "💖",
    description: "Warm rosy hearts drifting gently upwards",
  },
  {
    id: "sparkles",
    name: "Golden Sparkles",
    price: 30,
    emoji: "✨",
    description: "Twinkling Care Star glints all around your buddy",
  },
  {
    id: "bubbles",
    name: "Shimmer Bubbles",
    price: 30,
    emoji: "🫧",
    description: "Iridescent soap bubbles floating through the den",
  },
  {
    id: "fireflies",
    name: "Cosy Fireflies",
    price: 40,
    emoji: "🌟",
    description: "Warm glowing woodland fireflies dancing softly",
  },
  {
    id: "rainbow",
    name: "Rainbow Shimmer",
    price: 55,
    emoji: "🌈",
    description: "Pastel prism sparkles floating around your buddy",
  },
  {
    id: "music",
    name: "Melody Notes",
    price: 45,
    emoji: "🎵",
    description: "Playful floating musical notes",
  },
];

export const BUDDY_TRICKS: BuddyTrickDef[] = [
  {
    id: "hop",
    name: "Happy Hop",
    price: 0,
    emoji: "🦘",
    description: "A joyful bouncy leap into the air!",
    speech: "Boing! Look how high I can jump!",
  },
  {
    id: "spin",
    name: "Twirl Spin",
    price: 20,
    emoji: "🌀",
    description: "A playful full-circle victory twirl!",
    speech: "Wheee! Best twirl ever!",
  },
  {
    id: "dance",
    name: "Wiggle Dance",
    price: 30,
    emoji: "💃",
    description: "A groovy side-to-side chore celebration dance!",
    speech: "Doing the ChorePot boogie!",
  },
  {
    id: "superhero",
    name: "Hero Power-Up",
    price: 40,
    emoji: "⚡",
    description: "Golden superhero hover with glowing sparkles!",
    speech: "Super Helper mode activated!",
  },
  {
    id: "cosy_nap",
    name: "Cosy Stretch",
    price: 25,
    emoji: "🌙",
    description: "A cute snuggly yawn and comfy stretch!",
    speech: "Ahhh, so cosy in our den!",
  },
  {
    id: "confetti_pop",
    name: "Party Pop",
    price: 50,
    emoji: "🎉",
    description: "Burst of rainbow confetti & celebratory bounce!",
    speech: "Party time — we make an awesome team!",
  },
];

export const PLAYDATE_FRIEND_PRICE = 35;

export type BuddyCheer = {
  id: string;
  fromMemberId: string;
  fromName: string;
  fromAvatar: string;
  toChildId: string;
  kind: "sibling_high_five" | "parent_bonus_treat";
  message: string;
  stars: number;
  snackId?: string;
  createdAt: string;
};

export type BuddyEvent =
  | {
      id: string;
      kind: "chore_approved";
      childId: string;
      choreId: string;
      choreTitle: string;
      category: ChoreCategory;
      priority: ChorePriority;
      stars: number;
      bonusStars?: number;
      bonusNote?: string;
      snackId?: string;
      weekKey: string;
      createdAt: string;
    }
  | {
      id: string;
      kind: "chore_submitted";
      childId: string;
      choreTitle: string;
      createdAt: string;
    }
  | {
      id: string;
      kind: "cheer";
      cheer: BuddyCheer;
      createdAt: string;
    };

export type BuddyCelebration = {
  id: string;
  title: string;
  subtitle: string;
  stars: number;
  snackId?: string;
  fromParent?: boolean;
  createdAt: string;
};

export type BuddyState = {
  avatarKey?: string;
  nickname?: string;
  stars: number;
  totalStarsEarned: number;
  xp: number;
  mood: number;
  energy: number;
  sparkle: number;
  lastCareAt: string;
  lastCheckInDate?: string;
  streakDays: number;
  streakShieldUsedWeek?: string;
  dailyChestClaimedDate?: string;
  lastPaydayPartyWeek?: string;
  weeklyRibbons: string[];
  equippedHabitatId: string;
  unlockedHabitatIds: string[];
  equippedProps: Partial<Record<BuddyPropSlot, string>>;
  unlockedPropIds: string[];
  /** Owned copy counts per habitat prop (kids buy as many copies as they want to place!) */
  propInventory?: Record<string, number>;
  /** Independent freeform decorated prop layouts saved per habitat ID */
  habitatLayouts?: Record<string, PlacedBuddyProp[]>;
  equippedWearables?: Partial<Record<BuddyWearableSlot, string>>;
  unlockedWearableIds?: string[];
  /** Per-wearable custom RGB zone colours ({ [wearableId]: { [zoneId]: "#rrggbb" } }) */
  wearableColors?: Record<string, Record<string, string>>;
  equippedAuraId: BuddyAuraId;
  unlockedAuraIds: BuddyAuraId[];
  unlockedTrickIds: BuddyTrickId[];
  snackInventory: Record<string, number>;
  unlockedToyIds: string[];
  playdateFriendKeys: string[];
  activeVisitorKey?: string;
  soundEnabled: boolean;
  recentCheers: BuddyCheer[];
  lastCheerSentDateByTarget: Record<string, string>;
  categoryWinsThisWeek?: {
    weekKey: string;
    categories: ChoreCategory[];
    bonusClaimed?: boolean;
  };
  processedEventIds: string[];
  pendingCelebration?: BuddyCelebration;
  updatedAt: string;
};

export type BondRank = {
  level: number;
  title: string;
  badge: string;
  minXp: number;
  nextXp: number | null;
  progressPercent: number;
};

const BOND_RANKS: Array<{ level: number; title: string; badge: string; minXp: number }> = [
  { level: 1, title: "New Pal", badge: "🌱", minXp: 0 },
  { level: 2, title: "Cheerful Chum", badge: "🌼", minXp: 60 },
  { level: 3, title: "Helpful Buddy", badge: "⭐", minXp: 140 },
  { level: 4, title: "Cosy Sidekick", badge: "💛", minXp: 250 },
  { level: 5, title: "Best Buddy", badge: "🧡", minXp: 390 },
  { level: 6, title: "Tidy Explorer", badge: "🧭", minXp: 560 },
  { level: 7, title: "Star Catcher", badge: "🌠", minXp: 760 },
  { level: 8, title: "Super Helper", badge: "🦸", minXp: 1000 },
  { level: 9, title: "Den Master", badge: "🏡", minXp: 1280 },
  { level: 10, title: "Chore Champion", badge: "🏆", minXp: 1600 },
  { level: 12, title: "Golden Guardian", badge: "👑", minXp: 2100 },
  { level: 15, title: "ChorePot Legend", badge: "🌈", minXp: 2800 },
];

export function computeBondRank(xp: number): BondRank {
  const safeXp = Math.max(0, Math.floor(xp));
  let idx = 0;
  for (let i = 0; i < BOND_RANKS.length; i++) {
    if (safeXp >= BOND_RANKS[i]!.minXp) idx = i;
  }
  const current = BOND_RANKS[idx]!;
  const next = BOND_RANKS[idx + 1] ?? null;
  const progressPercent = next
    ? Math.min(
        100,
        Math.max(0, Math.round(((safeXp - current.minXp) / (next.minXp - current.minXp)) * 100)),
      )
    : 100;
  return {
    level: current.level,
    title: current.title,
    badge: current.badge,
    minXp: current.minXp,
    nextXp: next ? next.minXp : null,
    progressPercent,
  };
}

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function daysBetweenDateKeys(earlier: string, later: string): number {
  const a = new Date(`${earlier}T12:00:00Z`).getTime();
  const b = new Date(`${later}T12:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function careStarsForPriority(priority?: ChorePriority): number {
  switch (priority) {
    case 1:
      return 10;
    case 2:
      return 20;
    case 3:
      return 35;
    case 4:
      return 50;
    default:
      return 20;
  }
}

export function careStarsForChore(
  chore: Pick<Chore, "priority" | "value" | "frequency" | "title">,
): number {
  return careStarsForPriority(resolveChorePriority(chore));
}

export const PARENT_BONUS_TREAT_STARS = 15;
export const DAILY_CHECK_IN_STARS = 5;
export const DAILY_CHEST_STARS = 20;
export const PAYDAY_PARTY_STARS = 25;
export const BALANCED_WEEK_BONUS_STARS = 30;
export const SIBLING_CHEER_RECEIVER_STARS = 5;
export const SIBLING_CHEER_SENDER_STARS = 3;

export function createDefaultBuddyState(
  avatarDef: ChildAvatarDef,
  nowIso = new Date().toISOString(),
): BuddyState {
  const freeHabitats = BUDDY_HABITATS.filter((h) => h.price === 0).map((h) => h.id);
  const starterHabitat = freeHabitats.includes(avatarDef.defaultHabitatId)
    ? avatarDef.defaultHabitatId
    : "sunny-meadow";
  return {
    stars: 25, // Warm welcome gift so kids can immediately feed a treat or buy their first item!
    totalStarsEarned: 25,
    xp: 0,
    mood: 84,
    energy: 80,
    sparkle: 82,
    lastCareAt: nowIso,
    streakDays: 0,
    weeklyRibbons: [],
    equippedHabitatId: starterHabitat,
    unlockedHabitatIds: freeHabitats,
    equippedProps: {},
    unlockedPropIds: [],
    propInventory: {},
    habitatLayouts: {},
    equippedWearables: {},
    unlockedWearableIds: [],
    wearableColors: {},
    equippedAuraId: "none",
    unlockedAuraIds: ["none"],
    unlockedTrickIds: ["hop"],
    snackInventory: {
      [avatarDef.favoriteSnackId]: 2,
      "snack-golden-apple": 1,
    },
    unlockedToyIds: ["toy-bouncy-ball", "toy-sparkle-brush"],
    playdateFriendKeys: [],
    soundEnabled: true,
    recentCheers: [],
    lastCheerSentDateByTarget: {},
    processedEventIds: [],
    updatedAt: nowIso,
  };
}

export function clampStat(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Gentle, cozy Tamagotchi vitality decay:
 * - Over 24-48 hours of inactivity, bars dip smoothly down to a gentle floor of 28 (never 0, never dies!)
 * - Returns both the live stats and a cozy mood state ("ecstatic" | "happy" | "cosy" | "sleepy").
 */
export function computeLiveBuddyStats(
  state: BuddyState,
  now = new Date(),
): {
  mood: number;
  energy: number;
  sparkle: number;
  vitalityState: "ecstatic" | "happy" | "cosy" | "sleepy";
  hoursSinceCare: number;
} {
  const lastMs = new Date(state.lastCareAt || state.updatedAt || now.toISOString()).getTime();
  const elapsedHours = Number.isNaN(lastMs)
    ? 0
    : Math.max(0, (now.getTime() - lastMs) / (1000 * 60 * 60));

  // Very gentle cozy drift (~1.1 pts/hr mood, ~1.4 pts/hr energy, ~0.9 pts/hr sparkle), floored at 28
  const FLOOR = 28;
  const decayMood = Math.floor(elapsedHours * 1.1);
  const decayEnergy = Math.floor(elapsedHours * 1.4);
  const decaySparkle = Math.floor(elapsedHours * 0.9);

  const mood = clampStat(Math.max(Math.min(state.mood, FLOOR), state.mood - decayMood));
  const energy = clampStat(Math.max(Math.min(state.energy, FLOOR), state.energy - decayEnergy));
  const sparkle = clampStat(Math.max(Math.min(state.sparkle, FLOOR), state.sparkle - decaySparkle));

  const avg = (mood + energy + sparkle) / 3;
  const hour = now.getHours();
  const isLateNight = hour >= 21 || hour < 6;

  let vitalityState: "ecstatic" | "happy" | "cosy" | "sleepy" = "happy";
  if (avg >= 85) vitalityState = "ecstatic";
  else if (avg >= 60) vitalityState = "happy";
  else if (avg >= 42 && !isLateNight) vitalityState = "cosy";
  else vitalityState = "sleepy";

  if (isLateNight && avg < 75) {
    vitalityState = "sleepy";
  }

  return { mood, energy, sparkle, vitalityState, hoursSinceCare: elapsedHours };
}

export type TimeOfDay = "morning" | "day" | "evening" | "night";

export function getTimeOfDay(now = new Date()): TimeOfDay {
  const h = now.getHours();
  if (h >= 6 && h < 11) return "morning";
  if (h >= 11 && h < 17) return "day";
  if (h >= 17 && h < 20) return "evening";
  return "night";
}

function capRecentIds(ids: string[], limit = 120): string[] {
  return ids.length > limit ? ids.slice(ids.length - limit) : ids;
}

/**
 * Deterministically applies any unapplied household BuddyEvents (parent approvals, bonus treats,
 * sibling cheers) onto a child's BuddyState without double-counting.
 */
export function applyBuddyEvents(
  baseState: BuddyState,
  events: BuddyEvent[],
  childId: string,
): BuddyState {
  const seen = new Set(baseState.processedEventIds ?? []);
  const relevant = events
    .filter((ev) => {
      if (seen.has(ev.id)) return false;
      if (ev.kind === "cheer") return ev.cheer.toChildId === childId;
      return ev.childId === childId;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  if (relevant.length === 0) return baseState;

  const next: BuddyState = {
    ...baseState,
    snackInventory: { ...baseState.snackInventory },
    recentCheers: [...(baseState.recentCheers ?? [])],
    processedEventIds: [...(baseState.processedEventIds ?? [])],
  };

  for (const ev of relevant) {
    seen.add(ev.id);
    next.processedEventIds.push(ev.id);

    if (ev.kind === "chore_submitted") {
      next.mood = clampStat(next.mood + 4);
      next.energy = clampStat(next.energy + 2);
      next.lastCareAt = ev.createdAt;
    } else if (ev.kind === "chore_approved") {
      const totalAward = ev.stars + (ev.bonusStars ?? 0);
      next.stars += totalAward;
      next.totalStarsEarned += totalAward;
      next.xp += Math.round(totalAward * 0.9);
      next.lastCareAt = ev.createdAt;

      // Category synergy!
      if (ev.category === "self_care") {
        next.sparkle = clampStat(next.sparkle + 18);
        next.mood = clampStat(next.mood + 10);
      } else if (ev.category === "house_care") {
        next.sparkle = clampStat(next.sparkle + 14);
        next.mood = clampStat(next.mood + 14);
      } else if (ev.category === "eco_pets_outdoors") {
        next.energy = clampStat(next.energy + 20);
        next.mood = clampStat(next.mood + 10);
      } else {
        next.mood = clampStat(next.mood + 16);
        next.xp += 12;
      }

      if (ev.snackId) {
        next.snackInventory[ev.snackId] = (next.snackInventory[ev.snackId] ?? 0) + 1;
      }

      // Track Balanced Buddy weekly category bonus (3+ unique categories in one week)
      const existingWeek =
        next.categoryWinsThisWeek?.weekKey === ev.weekKey
          ? next.categoryWinsThisWeek
          : { weekKey: ev.weekKey, categories: [], bonusClaimed: false };
      const cats = Array.from(new Set([...existingWeek.categories, ev.category]));
      let bonusClaimed = Boolean(existingWeek.bonusClaimed);
      let balancedMsg = "";
      if (!bonusClaimed && cats.length >= 3) {
        bonusClaimed = true;
        next.stars += BALANCED_WEEK_BONUS_STARS;
        next.totalStarsEarned += BALANCED_WEEK_BONUS_STARS;
        next.xp += 25;
        balancedMsg = ` + ${BALANCED_WEEK_BONUS_STARS}⭐ Balanced Buddy bonus!`;
      }
      next.categoryWinsThisWeek = {
        weekKey: ev.weekKey,
        categories: cats,
        bonusClaimed,
      };

      const subtitle = ev.bonusStars
        ? `${ev.bonusNote ? `“${ev.bonusNote}” · ` : ""}Parent bonus treat +${ev.bonusStars}⭐ & a snack!${balancedMsg}`
        : `Chore approved! +${ev.stars} Care Stars & Bond XP!${balancedMsg}`;

      next.pendingCelebration = {
        id: ev.id,
        title: ev.choreTitle,
        subtitle,
        stars: totalAward + (balancedMsg ? BALANCED_WEEK_BONUS_STARS : 0),
        ...(ev.snackId ? { snackId: ev.snackId } : {}),
        fromParent: Boolean(ev.bonusStars),
        createdAt: ev.createdAt,
      };
    } else if (ev.kind === "cheer") {
      const ch = ev.cheer;
      next.stars += ch.stars;
      next.totalStarsEarned += ch.stars;
      next.mood = clampStat(next.mood + 12);
      next.xp += 8;
      next.lastCareAt = ev.createdAt;
      if (ch.snackId) {
        next.snackInventory[ch.snackId] = (next.snackInventory[ch.snackId] ?? 0) + 1;
      }
      next.recentCheers = [ch, ...next.recentCheers].slice(0, 12);
      next.pendingCelebration = {
        id: ev.id,
        title: `${ch.fromName} sent a cheer!`,
        subtitle: `“${ch.message}” (+${ch.stars}⭐)`,
        stars: ch.stars,
        ...(ch.snackId ? { snackId: ch.snackId } : {}),
        fromParent: ch.kind === "parent_bonus_treat",
        createdAt: ev.createdAt,
      };
    }
  }

  next.processedEventIds = capRecentIds(next.processedEventIds);
  return next;
}

export function normalizeBuddyState(
  raw: Partial<BuddyState> | undefined | null,
  avatarDef: ChildAvatarDef,
  nowIso = new Date().toISOString(),
): BuddyState {
  const def = createDefaultBuddyState(avatarDef, nowIso);
  if (!raw) return def;
  const freeHabitats = BUDDY_HABITATS.filter((h) => h.price === 0).map((h) => h.id);
  const unlockedHabitatIds = Array.from(
    new Set([
      ...freeHabitats,
      ...(Array.isArray(raw.unlockedHabitatIds) ? raw.unlockedHabitatIds : []),
    ]),
  );
  const equippedHabitatId =
    raw.equippedHabitatId && unlockedHabitatIds.includes(raw.equippedHabitatId)
      ? raw.equippedHabitatId
      : def.equippedHabitatId;

  const rawEquippedWearables =
    raw.equippedWearables && typeof raw.equippedWearables === "object"
      ? { ...raw.equippedWearables }
      : {};
  // Migrate legacy Superhero Cape from "neck" slot into the new dedicated "back" slot!
  if (rawEquippedWearables.neck === "neck-hero-cape") {
    if (!rawEquippedWearables.back) {
      rawEquippedWearables.back = "neck-hero-cape";
    }
    delete rawEquippedWearables.neck;
  }

  const unlockedPropIds = Array.isArray(raw.unlockedPropIds) ? raw.unlockedPropIds : [];
  const rawPropInv =
    raw.propInventory && typeof raw.propInventory === "object" ? { ...raw.propInventory } : {};
  // Guarantee every previously unlocked prop has at least 1 owned copy
  const propInventory: Record<string, number> = {};
  for (const [pid, qty] of Object.entries(rawPropInv)) {
    if (typeof qty === "number" && Number.isFinite(qty) && qty > 0) {
      propInventory[pid] = Math.floor(qty);
    }
  }
  for (const pid of unlockedPropIds) {
    propInventory[pid] = Math.max(propInventory[pid] ?? 0, 1);
  }

  const equippedProps =
    raw.equippedProps && typeof raw.equippedProps === "object" ? { ...raw.equippedProps } : {};

  // Build per-habitat freeform layouts; seamlessly migrate legacy 4-slot equippedProps on first load!
  const habitatLayouts: Record<string, PlacedBuddyProp[]> = {};
  if (raw.habitatLayouts && typeof raw.habitatLayouts === "object") {
    for (const [habId, list] of Object.entries(raw.habitatLayouts)) {
      if (!Array.isArray(list)) continue;
      habitatLayouts[habId] = list
        .filter((item): item is PlacedBuddyProp => Boolean(item && typeof item.propId === "string"))
        .slice(0, MAX_PROPS_PER_HABITAT)
        .map((item, idx) => ({
          uid: typeof item.uid === "string" && item.uid ? item.uid : `p-${habId}-${idx}`,
          propId: item.propId,
          x: clampPercent(typeof item.x === "number" ? item.x : 50, 6, 94),
          y: clampPercent(typeof item.y === "number" ? item.y : 72, 8, 94),
          scale: clampScale(typeof item.scale === "number" ? item.scale : 1),
          ...(item.flipX ? { flipX: true } : {}),
          layer: item.layer === "front" ? "front" : "back",
          ...(item.colors && typeof item.colors === "object" ? { colors: { ...item.colors } } : {}),
        }));
    }
  }
  if (!(equippedHabitatId in habitatLayouts)) {
    const migrated: PlacedBuddyProp[] = [];
    const slotCoords: Record<BuddyPropSlot, { x: number; y: number }> = {
      wall: { x: 50, y: 18 },
      floor: { x: 50, y: 84 },
      left: { x: 20, y: 74 },
      right: { x: 80, y: 74 },
    };
    for (const slot of ["wall", "floor", "left", "right"] as const) {
      const pid = equippedProps[slot];
      if (pid && BUDDY_PROPS.some((p) => p.id === pid)) {
        propInventory[pid] = Math.max(propInventory[pid] ?? 0, 1);
        migrated.push({
          uid: `legacy-${slot}-${pid}`,
          propId: pid,
          x: slotCoords[slot].x,
          y: slotCoords[slot].y,
          scale: 1,
          layer: "back",
        });
      }
    }
    if (migrated.length > 0) {
      habitatLayouts[equippedHabitatId] = migrated;
    }
  }

  const wearableColors: Record<string, Record<string, string>> = {};
  if (raw.wearableColors && typeof raw.wearableColors === "object") {
    for (const [wid, zMap] of Object.entries(raw.wearableColors)) {
      if (zMap && typeof zMap === "object") {
        const clean: Record<string, string> = {};
        for (const [zId, hex] of Object.entries(zMap)) {
          if (typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
            clean[zId] = hex.trim().toLowerCase();
          }
        }
        if (Object.keys(clean).length > 0) wearableColors[wid] = clean;
      }
    }
  }

  return {
    ...def,
    ...raw,
    stars:
      typeof raw.stars === "number" && Number.isFinite(raw.stars)
        ? Math.max(0, Math.round(raw.stars))
        : def.stars,
    totalStarsEarned:
      typeof raw.totalStarsEarned === "number" && Number.isFinite(raw.totalStarsEarned)
        ? Math.max(0, Math.round(raw.totalStarsEarned))
        : def.totalStarsEarned,
    xp:
      typeof raw.xp === "number" && Number.isFinite(raw.xp)
        ? Math.max(0, Math.round(raw.xp))
        : def.xp,
    mood: typeof raw.mood === "number" ? clampStat(raw.mood) : def.mood,
    energy: typeof raw.energy === "number" ? clampStat(raw.energy) : def.energy,
    sparkle: typeof raw.sparkle === "number" ? clampStat(raw.sparkle) : def.sparkle,
    streakDays: typeof raw.streakDays === "number" ? Math.max(0, Math.round(raw.streakDays)) : 0,
    weeklyRibbons: Array.isArray(raw.weeklyRibbons) ? raw.weeklyRibbons : [],
    equippedHabitatId,
    unlockedHabitatIds,
    equippedProps,
    unlockedPropIds: Array.from(new Set([...unlockedPropIds, ...Object.keys(propInventory)])),
    propInventory,
    habitatLayouts,
    equippedWearables: rawEquippedWearables,
    unlockedWearableIds: Array.isArray(raw.unlockedWearableIds) ? raw.unlockedWearableIds : [],
    wearableColors,
    equippedAuraId: raw.equippedAuraId ?? "none",
    unlockedAuraIds: Array.from(
      new Set(["none", ...(Array.isArray(raw.unlockedAuraIds) ? raw.unlockedAuraIds : [])]),
    ) as BuddyAuraId[],
    unlockedTrickIds: Array.from(
      new Set(["hop", ...(Array.isArray(raw.unlockedTrickIds) ? raw.unlockedTrickIds : [])]),
    ) as BuddyTrickId[],
    snackInventory:
      raw.snackInventory && typeof raw.snackInventory === "object"
        ? { ...raw.snackInventory }
        : def.snackInventory,
    unlockedToyIds: Array.from(
      new Set([
        "toy-bouncy-ball",
        "toy-sparkle-brush",
        ...(Array.isArray(raw.unlockedToyIds) ? raw.unlockedToyIds : []),
      ]),
    ),
    playdateFriendKeys: Array.isArray(raw.playdateFriendKeys) ? raw.playdateFriendKeys : [],
    soundEnabled: typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : true,
    recentCheers: Array.isArray(raw.recentCheers) ? raw.recentCheers : [],
    lastCheerSentDateByTarget:
      raw.lastCheerSentDateByTarget && typeof raw.lastCheerSentDateByTarget === "object"
        ? { ...raw.lastCheerSentDateByTarget }
        : {},
    processedEventIds: Array.isArray(raw.processedEventIds) ? raw.processedEventIds : [],
    lastCareAt: raw.lastCareAt ?? raw.updatedAt ?? nowIso,
    updatedAt: raw.updatedAt ?? nowIso,
  };
}

/**
 * Pure state-transition helpers for every Buddy interaction.
 */
export function applyDailyCheckIn(
  state: BuddyState,
  now = new Date(),
): {
  next: BuddyState;
  awardedStars: number;
  usedStreakShield: boolean;
  alreadyCheckedIn: boolean;
} {
  const todayStr = localDateKey(now);
  const nowIso = now.toISOString();
  if (state.lastCheckInDate === todayStr) {
    return { next: state, awardedStars: 0, usedStreakShield: false, alreadyCheckedIn: true };
  }

  const live = computeLiveBuddyStats(state, now);
  const weekKey = currentWeekKey(now);
  let nextStreak = 1;
  let usedStreakShield = false;
  let streakShieldUsedWeek = state.streakShieldUsedWeek;

  if (state.lastCheckInDate) {
    const gap = daysBetweenDateKeys(state.lastCheckInDate, todayStr);
    if (gap === 1) {
      nextStreak = state.streakDays + 1;
    } else if (gap === 2 && state.streakShieldUsedWeek !== weekKey && state.streakDays > 0) {
      // Forgiving 1-day Streak Shield per week!
      nextStreak = state.streakDays + 1;
      usedStreakShield = true;
      streakShieldUsedWeek = weekKey;
    }
  }

  const streakBonus = nextStreak >= 7 ? 5 : nextStreak >= 3 ? 2 : 0;
  const awardedStars = DAILY_CHECK_IN_STARS + streakBonus;

  return {
    next: {
      ...state,
      stars: state.stars + awardedStars,
      totalStarsEarned: state.totalStarsEarned + awardedStars,
      xp: state.xp + 10,
      mood: clampStat(live.mood + 14),
      energy: clampStat(live.energy + 10),
      sparkle: clampStat(live.sparkle + 6),
      lastCareAt: nowIso,
      lastCheckInDate: todayStr,
      streakDays: nextStreak,
      ...(streakShieldUsedWeek ? { streakShieldUsedWeek } : {}),
      updatedAt: nowIso,
    },
    awardedStars,
    usedStreakShield,
    alreadyCheckedIn: false,
  };
}

export function applyPetBuddy(state: BuddyState, now = new Date()): BuddyState {
  const live = computeLiveBuddyStats(state, now);
  const nowIso = now.toISOString();
  return {
    ...state,
    mood: clampStat(live.mood + 9),
    energy: live.energy,
    sparkle: clampStat(live.sparkle + 2),
    xp: state.xp + 2,
    lastCareAt: nowIso,
    updatedAt: nowIso,
  };
}

export function applyFeedSnack(
  state: BuddyState,
  snackId: string,
  avatarDef: ChildAvatarDef,
  now = new Date(),
): { next: BuddyState; isFavorite: boolean } {
  const count = state.snackInventory[snackId] ?? 0;
  if (count <= 0) {
    throw new Error("No more of that snack left — grab one in the Star Shop!");
  }
  const snack = BUDDY_SNACKS.find((s) => s.id === snackId);
  if (!snack) throw new Error("Snack not found");

  const live = computeLiveBuddyStats(state, now);
  const nowIso = now.toISOString();
  const isFavorite = avatarDef.favoriteSnackId === snackId;
  const nextInventory = { ...state.snackInventory, [snackId]: count - 1 };
  if (nextInventory[snackId]! <= 0) delete nextInventory[snackId];

  return {
    isFavorite,
    next: {
      ...state,
      snackInventory: nextInventory,
      energy: clampStat(live.energy + snack.energyBoost + (isFavorite ? 8 : 0)),
      mood: clampStat(live.mood + snack.moodBoost + (isFavorite ? 10 : 0)),
      sparkle: live.sparkle,
      xp: state.xp + (isFavorite ? 12 : 7),
      lastCareAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export function applyUseToy(state: BuddyState, toyId: string, now = new Date()): BuddyState {
  if (!state.unlockedToyIds.includes(toyId)) {
    throw new Error("Unlock this toy in the Star Shop first!");
  }
  const toy = BUDDY_TOYS.find((t) => t.id === toyId);
  if (!toy) throw new Error("Toy not found");

  const live = computeLiveBuddyStats(state, now);
  const nowIso = now.toISOString();
  return {
    ...state,
    mood: clampStat(live.mood + toy.moodBoost),
    sparkle: clampStat(live.sparkle + toy.sparkleBoost),
    energy: clampStat(live.energy + toy.energyDelta, 28, 100),
    xp: state.xp + 5,
    lastCareAt: nowIso,
    updatedAt: nowIso,
  };
}

export function applyPerformTrick(
  state: BuddyState,
  trickId: BuddyTrickId,
  now = new Date(),
): BuddyState {
  if (!state.unlockedTrickIds.includes(trickId)) {
    throw new Error("Unlock this trick in the Star Shop first!");
  }
  const live = computeLiveBuddyStats(state, now);
  const nowIso = now.toISOString();
  return {
    ...state,
    mood: clampStat(live.mood + 8),
    energy: live.energy,
    sparkle: clampStat(live.sparkle + 4),
    xp: state.xp + 3,
    lastCareAt: nowIso,
    updatedAt: nowIso,
  };
}

export function getDailyChestProgress(
  childChores: Chore[],
  state: BuddyState,
  now = new Date(),
): {
  doneTodayCount: number;
  targetCount: number;
  readyToClaim: boolean;
  claimedToday: boolean;
} {
  const dayIdx = today();
  const todayStr = localDateKey(now);
  const todays = childChores.filter((c) => isChoreScheduledOnDay(c, dayIdx));
  const doneTodayCount = todays.filter(
    (c) =>
      c.status === "approved" || c.status === "pending" || (c.completedDays ?? []).includes(dayIdx),
  ).length;
  const targetCount = todays.length === 0 ? 1 : Math.min(2, todays.length);
  const claimedToday = state.dailyChestClaimedDate === todayStr;
  const allDone = todays.length > 0 && doneTodayCount >= todays.length;
  const readyToClaim = !claimedToday && (allDone || doneTodayCount >= targetCount);
  return { doneTodayCount, targetCount, readyToClaim, claimedToday };
}

export function applyClaimDailyChest(
  state: BuddyState,
  childChores: Chore[],
  avatarDef: ChildAvatarDef,
  now = new Date(),
): { next: BuddyState; stars: number; bonusSnackId: string } {
  const progress = getDailyChestProgress(childChores, state, now);
  if (progress.claimedToday) throw new Error("Today's Chore Chest is already opened!");
  if (!progress.readyToClaim) {
    throw new Error(`Finish ${progress.targetCount} chore(s) today to unlock your Chore Chest!`);
  }

  const todayStr = localDateKey(now);
  const nowIso = now.toISOString();
  const live = computeLiveBuddyStats(state, now);
  const bonusSnackId = avatarDef.favoriteSnackId;
  return {
    stars: DAILY_CHEST_STARS,
    bonusSnackId,
    next: {
      ...state,
      stars: state.stars + DAILY_CHEST_STARS,
      totalStarsEarned: state.totalStarsEarned + DAILY_CHEST_STARS,
      xp: state.xp + 20,
      mood: clampStat(live.mood + 18),
      energy: clampStat(live.energy + 12),
      sparkle: clampStat(live.sparkle + 12),
      snackInventory: {
        ...state.snackInventory,
        [bonusSnackId]: (state.snackInventory[bonusSnackId] ?? 0) + 1,
      },
      dailyChestClaimedDate: todayStr,
      lastCareAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export function applyClaimPaydayParty(
  state: BuddyState,
  now = new Date(),
): { next: BuddyState; stars: number; weekKey: string } {
  const weekKey = currentWeekKey(now);
  if (state.lastPaydayPartyWeek === weekKey) {
    throw new Error("This week's Payday Party has already been celebrated!");
  }
  const nowIso = now.toISOString();
  const live = computeLiveBuddyStats(state, now);
  return {
    stars: PAYDAY_PARTY_STARS,
    weekKey,
    next: {
      ...state,
      stars: state.stars + PAYDAY_PARTY_STARS,
      totalStarsEarned: state.totalStarsEarned + PAYDAY_PARTY_STARS,
      xp: state.xp + 30,
      mood: clampStat(live.mood + 20),
      energy: clampStat(live.energy + 15),
      sparkle: clampStat(live.sparkle + 15),
      lastPaydayPartyWeek: weekKey,
      weeklyRibbons: Array.from(new Set([...state.weeklyRibbons, weekKey])),
      lastCareAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export function clampPercent(n: number, min = 6, max = 94): number {
  return Math.max(min, Math.min(max, Math.round(n * 10) / 10));
}

export function clampScale(n: number, min = 0.55, max = 1.85): number {
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

export function getOwnedPropCount(state: BuddyState, propId: string): number {
  const fromInv = state.propInventory?.[propId] ?? 0;
  if (fromInv > 0) return fromInv;
  return state.unlockedPropIds.includes(propId) ? 1 : 0;
}

export function getActiveHabitatLayout(
  state: BuddyState,
  habitatId = state.equippedHabitatId,
): PlacedBuddyProp[] {
  return state.habitatLayouts?.[habitatId] ?? [];
}

export function getPlacedPropCount(
  state: BuddyState,
  propId: string,
  habitatId = state.equippedHabitatId,
): number {
  return getActiveHabitatLayout(state, habitatId).filter((p) => p.propId === propId).length;
}

function defaultDropCoords(prop: BuddyPropDef, existingCount: number): { x: number; y: number } {
  // Spread successive drops neatly so newly placed items never pile identically on top of each other
  const offsets = [-24, 24, -32, 32, -16, 16, 0];
  const dx = offsets[existingCount % offsets.length] ?? 0;
  const dy = ((existingCount % 3) - 1) * 4;
  if (prop.slot === "wall") {
    return { x: clampPercent(50 + dx, 16, 84), y: clampPercent(20 + dy, 12, 34) };
  }
  if (prop.slot === "floor") {
    return { x: clampPercent(50 + dx * 0.6, 18, 82), y: clampPercent(84 + dy * 0.5, 72, 90) };
  }
  if (prop.slot === "left") {
    return {
      x: clampPercent(22 + (existingCount % 4) * 14, 14, 86),
      y: clampPercent(74 + dy, 54, 86),
    };
  }
  return {
    x: clampPercent(78 - (existingCount % 4) * 14, 14, 86),
    y: clampPercent(75 + dy, 54, 86),
  };
}

export function applyPlaceProp(
  state: BuddyState,
  propId: string,
  pos?: { x: number; y: number },
  now = new Date(),
): { next: BuddyState; placed: PlacedBuddyProp } {
  const prop = getPropById(propId);
  if (!prop) throw new Error("Room item not found");
  const owned = getOwnedPropCount(state, propId);
  const habitatId = state.equippedHabitatId;
  const current = getActiveHabitatLayout(state, habitatId);
  const placedCount = current.filter((p) => p.propId === propId).length;
  if (owned <= 0) throw new Error("Buy this room item with Care Stars first!");
  if (placedCount >= owned) {
    throw new Error(
      `All ${owned} ${owned === 1 ? "copy is" : "copies are"} already placed in this room — buy another copy to add more!`,
    );
  }
  if (current.length >= MAX_PROPS_PER_HABITAT) {
    throw new Error(`Room limit reached (${MAX_PROPS_PER_HABITAT} items per habitat)!`);
  }

  const drop = pos ?? defaultDropCoords(prop, current.length);
  const placed: PlacedBuddyProp = {
    uid: `prop-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    propId,
    x: clampPercent(drop.x, 10, 90),
    y: clampPercent(drop.y, 16, 92),
    scale: 1,
    layer: "back",
  };

  return {
    placed,
    next: {
      ...state,
      habitatLayouts: {
        ...(state.habitatLayouts ?? {}),
        [habitatId]: [...current, placed],
      },
      updatedAt: now.toISOString(),
    },
  };
}

export function applyUpdatePlacedProp(
  state: BuddyState,
  uid: string,
  patch: Partial<Pick<PlacedBuddyProp, "x" | "y" | "scale" | "flipX" | "layer" | "colors">>,
  now = new Date(),
): BuddyState {
  const habitatId = state.equippedHabitatId;
  const current = getActiveHabitatLayout(state, habitatId);
  const idx = current.findIndex((p) => p.uid === uid);
  if (idx < 0) return state;
  const prev = current[idx]!;
  const updated: PlacedBuddyProp = {
    ...prev,
    ...(patch.x !== undefined ? { x: clampPercent(patch.x, 10, 90) } : {}),
    ...(patch.y !== undefined ? { y: clampPercent(patch.y, 16, 92) } : {}),
    ...(patch.scale !== undefined ? { scale: clampScale(patch.scale) } : {}),
    ...(patch.layer !== undefined ? { layer: patch.layer } : {}),
  };
  if (patch.flipX !== undefined) {
    if (patch.flipX) updated.flipX = true;
    else delete updated.flipX;
  }
  if (patch.colors !== undefined) {
    const cleaned = Object.fromEntries(
      Object.entries(patch.colors).filter(([, hex]) => /^#[0-9a-fA-F]{6}$/.test(hex)),
    );
    if (Object.keys(cleaned).length > 0) updated.colors = cleaned;
    else delete updated.colors;
  }
  const nextList = [...current];
  nextList[idx] = updated;
  return {
    ...state,
    habitatLayouts: {
      ...(state.habitatLayouts ?? {}),
      [habitatId]: nextList,
    },
    updatedAt: now.toISOString(),
  };
}

export function applyRemovePlacedProp(
  state: BuddyState,
  uid: string,
  now = new Date(),
): BuddyState {
  const habitatId = state.equippedHabitatId;
  const current = getActiveHabitatLayout(state, habitatId);
  const nextList = current.filter((p) => p.uid !== uid);
  if (nextList.length === current.length) return state;
  return {
    ...state,
    habitatLayouts: {
      ...(state.habitatLayouts ?? {}),
      [habitatId]: nextList,
    },
    updatedAt: now.toISOString(),
  };
}

export function applyClearHabitatLayout(state: BuddyState, now = new Date()): BuddyState {
  const habitatId = state.equippedHabitatId;
  return {
    ...state,
    habitatLayouts: {
      ...(state.habitatLayouts ?? {}),
      [habitatId]: [],
    },
    updatedAt: now.toISOString(),
  };
}

export function applySetWearableColor(
  state: BuddyState,
  wearableId: string,
  zoneId: string | null,
  hex: string | null,
  now = new Date(),
): BuddyState {
  const prevAll = state.wearableColors ?? {};
  const nextAll: Record<string, Record<string, string>> = { ...prevAll };

  if (zoneId === null) {
    delete nextAll[wearableId];
  } else {
    const prevItem = { ...(prevAll[wearableId] ?? {}) };
    if (hex && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
      prevItem[zoneId] = hex.trim().toLowerCase();
    } else {
      delete prevItem[zoneId];
    }
    if (Object.keys(prevItem).length > 0) nextAll[wearableId] = prevItem;
    else delete nextAll[wearableId];
  }

  return {
    ...state,
    wearableColors: nextAll,
    updatedAt: now.toISOString(),
  };
}

export function applyBuyItem(
  state: BuddyState,
  category: "habitat" | "prop" | "wearable" | "snack" | "toy" | "aura" | "trick" | "friend",
  itemId: string,
  now = new Date(),
  initialColors?: Record<string, string>,
): BuddyState {
  const nowIso = now.toISOString();

  if (category === "wearable") {
    const item = BUDDY_WEARABLES.find((w) => w.id === itemId);
    if (!item) throw new Error("Accessory not found");
    const owned = state.unlockedWearableIds ?? [];
    const equipped = state.equippedWearables ?? {};
    if (owned.includes(itemId)) {
      const currentlyEquipped = equipped[item.slot] === itemId;
      const nextEquipped = { ...equipped };
      if (currentlyEquipped) delete nextEquipped[item.slot];
      else nextEquipped[item.slot] = itemId;
      return { ...state, equippedWearables: nextEquipped, updatedAt: nowIso };
    }
    if (state.stars < item.price) throw new Error(`Need ${item.price} Care Stars!`);
    const nextWearableColors = { ...(state.wearableColors ?? {}) };
    if (initialColors && Object.keys(initialColors).length > 0) {
      nextWearableColors[itemId] = { ...initialColors };
    }
    return {
      ...state,
      stars: state.stars - item.price,
      unlockedWearableIds: [...owned, itemId],
      equippedWearables: { ...equipped, [item.slot]: itemId },
      wearableColors: nextWearableColors,
      xp: state.xp + 12,
      updatedAt: nowIso,
    };
  }

  if (category === "habitat") {
    const item = BUDDY_HABITATS.find((h) => h.id === itemId);
    if (!item) throw new Error("Habitat not found");
    if (state.unlockedHabitatIds.includes(itemId)) {
      return { ...state, equippedHabitatId: itemId, updatedAt: nowIso };
    }
    if (state.stars < item.price) throw new Error(`Need ${item.price} Care Stars!`);
    return {
      ...state,
      stars: state.stars - item.price,
      unlockedHabitatIds: [...state.unlockedHabitatIds, itemId],
      equippedHabitatId: itemId,
      xp: state.xp + 15,
      updatedAt: nowIso,
    };
  }

  if (category === "prop") {
    const item = BUDDY_PROPS.find((p) => p.id === itemId);
    if (!item) throw new Error("Room item not found");
    if (state.stars < item.price) throw new Error(`Need ${item.price} Care Stars!`);
    const prevOwned = getOwnedPropCount(state, itemId);
    const nextPropInventory = {
      ...(state.propInventory ?? {}),
      [itemId]: prevOwned + 1,
    };
    const nextUnlocked = state.unlockedPropIds.includes(itemId)
      ? state.unlockedPropIds
      : [...state.unlockedPropIds, itemId];

    // Also auto-place the newly purchased copy onto the active habitat (if below room limit)
    const habitatId = state.equippedHabitatId;
    const currentLayout = getActiveHabitatLayout(state, habitatId);
    let nextLayouts = { ...(state.habitatLayouts ?? {}) };
    if (currentLayout.length < MAX_PROPS_PER_HABITAT) {
      const drop = defaultDropCoords(item, currentLayout.length);
      const placed: PlacedBuddyProp = {
        uid: `prop-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        propId: itemId,
        x: drop.x,
        y: drop.y,
        scale: 1,
        layer: "back",
      };
      nextLayouts = { ...nextLayouts, [habitatId]: [...currentLayout, placed] };
    }

    return {
      ...state,
      stars: state.stars - item.price,
      unlockedPropIds: nextUnlocked,
      propInventory: nextPropInventory,
      habitatLayouts: nextLayouts,
      xp: state.xp + 10,
      updatedAt: nowIso,
    };
  }

  if (category === "snack") {
    const item = BUDDY_SNACKS.find((s) => s.id === itemId);
    if (!item) throw new Error("Snack not found");
    if (state.stars < item.price) throw new Error(`Need ${item.price} Care Stars!`);
    return {
      ...state,
      stars: state.stars - item.price,
      snackInventory: {
        ...state.snackInventory,
        [itemId]: (state.snackInventory[itemId] ?? 0) + 1,
      },
      updatedAt: nowIso,
    };
  }

  if (category === "toy") {
    const item = BUDDY_TOYS.find((t) => t.id === itemId);
    if (!item) throw new Error("Toy not found");
    if (state.unlockedToyIds.includes(itemId)) return state;
    if (state.stars < item.price) throw new Error(`Need ${item.price} Care Stars!`);
    return {
      ...state,
      stars: state.stars - item.price,
      unlockedToyIds: [...state.unlockedToyIds, itemId],
      xp: state.xp + 12,
      updatedAt: nowIso,
    };
  }

  if (category === "aura") {
    const item = BUDDY_AURAS.find((a) => a.id === itemId);
    if (!item) throw new Error("Aura not found");
    if (state.unlockedAuraIds.includes(item.id)) {
      return { ...state, equippedAuraId: item.id, updatedAt: nowIso };
    }
    if (state.stars < item.price) throw new Error(`Need ${item.price} Care Stars!`);
    return {
      ...state,
      stars: state.stars - item.price,
      unlockedAuraIds: [...state.unlockedAuraIds, item.id],
      equippedAuraId: item.id,
      xp: state.xp + 10,
      updatedAt: nowIso,
    };
  }

  if (category === "trick") {
    const item = BUDDY_TRICKS.find((t) => t.id === itemId);
    if (!item) throw new Error("Trick not found");
    if (state.unlockedTrickIds.includes(item.id)) return state;
    if (state.stars < item.price) throw new Error(`Need ${item.price} Care Stars!`);
    return {
      ...state,
      stars: state.stars - item.price,
      unlockedTrickIds: [...state.unlockedTrickIds, item.id],
      xp: state.xp + 10,
      updatedAt: nowIso,
    };
  }

  // Playdate Friend (any of the 50 animals)
  const friendDef = getChildAvatarByKey(itemId);
  if (!friendDef) throw new Error("Friend avatar not found");
  if (state.playdateFriendKeys.includes(itemId)) {
    const next: BuddyState = { ...state, updatedAt: nowIso };
    if (state.activeVisitorKey === itemId) {
      delete next.activeVisitorKey;
    } else {
      next.activeVisitorKey = itemId;
    }
    return next;
  }
  if (state.stars < PLAYDATE_FRIEND_PRICE) {
    throw new Error(`Need ${PLAYDATE_FRIEND_PRICE} Care Stars to invite ${friendDef.name}!`);
  }
  return {
    ...state,
    stars: state.stars - PLAYDATE_FRIEND_PRICE,
    playdateFriendKeys: [...state.playdateFriendKeys, itemId],
    activeVisitorKey: itemId,
    xp: state.xp + 15,
    updatedAt: nowIso,
  };
}

/**
 * Generates a warm, genuinely chore-aware speech line tailored to today's chores,
 * time of day, pending approvals, streaks, and buddy mood!
 */
export function buildBuddySpeech({
  childName,
  avatarDef,
  buddy,
  childChores,
  now = new Date(),
}: {
  childName: string;
  avatarDef: ChildAvatarDef;
  buddy: BuddyState;
  childChores: Chore[];
  now?: Date;
}): string {
  const live = computeLiveBuddyStats(buddy, now);
  const tod = getTimeOfDay(now);
  const dayIdx = today();
  const displayName = buddy.nickname?.trim() || avatarDef.name;
  const todays = childChores.filter((c) => isChoreScheduledOnDay(c, dayIdx));
  const remainingToday = todays.filter((c) => c.status === "todo" || c.status === "rejected");
  const pendingToday = childChores.filter((c) => c.status === "pending");
  const chest = getDailyChestProgress(childChores, buddy, now);

  if (buddy.pendingCelebration) {
    return `Woohoo, ${childName}! ${buddy.pendingCelebration.subtitle}`;
  }

  if (chest.readyToClaim) {
    return `Yay ${childName}! Today's Chore Chest is ready to crack open for +${DAILY_CHEST_STARS}⭐!`;
  }

  if (live.vitalityState === "sleepy") {
    const nextChore = remainingToday[0];
    if (nextChore) {
      return `Yawn… ${displayName} missed you! Tick off “${nextChore.title}” (+${careStarsForChore(nextChore)}⭐) to wake up together?`;
    }
    return `Yawn… ${displayName} is feeling cosy and sleepy. Give me a quick pet or a yummy snack!`;
  }

  if (tod === "morning" && buddy.lastCheckInDate !== localDateKey(now)) {
    return `Good morning, ${childName}! Tap “Say Hi” to start our day and keep our streak glowing!`;
  }

  if (pendingToday.length > 0 && remainingToday.length === 0) {
    return `Awesome work! Waiting for Mum or Dad to tick off “${pendingToday[0]!.title}” — fingers crossed!`;
  }

  if (remainingToday.length === 1) {
    const last = remainingToday[0]!;
    return `Just 1 chore left today — “${last.title}” earns +${careStarsForChore(last)}⭐ Care Stars!`;
  }

  if (remainingToday.length > 1) {
    const easiest = [...remainingToday].sort(
      (a, b) => resolveChorePriority(a) - resolveChorePriority(b),
    )[0]!;
    return `${remainingToday.length} missions today! Try “${easiest.title}” first for +${careStarsForChore(easiest)}⭐!`;
  }

  if (todays.length > 0 && remainingToday.length === 0) {
    return `Every chore done today, ${childName}! You're a total superstar — let's play or decorate our den!`;
  }

  if (tod === "night") {
    return `Cosy evening, ${childName}! ${avatarDef.greeting}`;
  }

  return avatarDef.greeting;
}

/**
 * Resolves a display visitor for the Buddy Stage:
 * either a chosen unlocked Playdate Friend OR a sibling who recently cheered / finished a chore!
 */
export function resolveStageVisitor({
  buddy,
  siblings,
  allChores,
}: {
  buddy: BuddyState;
  siblings: Member[];
  allChores: Chore[];
}): { avatarDef: ChildAvatarDef; label: string; isSibling: boolean; caption: string } | null {
  if (buddy.activeVisitorKey) {
    const friend = getChildAvatarByKey(buddy.activeVisitorKey);
    if (friend) {
      return {
        avatarDef: friend,
        label: friend.name.split(" ")[0] ?? friend.name,
        isSibling: false,
        caption: `${friend.name} is visiting for a playdate!`,
      };
    }
  }

  // Check if a sibling sent a recent cheer today
  const todayStr = localDateKey();
  const todaysSiblingCheer = (buddy.recentCheers ?? []).find(
    (c) => c.kind === "sibling_high_five" && c.createdAt.slice(0, 10) === todayStr,
  );
  if (todaysSiblingCheer) {
    const sib = siblings.find((s) => s.id === todaysSiblingCheer.fromMemberId);
    if (sib) {
      return {
        avatarDef: resolveBuddyAvatarForChild(sib.avatar, sib.id),
        label: sib.name,
        isSibling: true,
        caption: `${sib.name}'s buddy popped in to cheer: “${todaysSiblingCheer.message}”`,
      };
    }
  }

  // Or if a sibling approved/completed a chore today, have them wave briefly!
  const dayIdx = today();
  for (const sib of siblings) {
    const sibWonToday = allChores.some(
      (c) =>
        c.childId === sib.id &&
        (c.status === "approved" || (c.completedDays ?? []).includes(dayIdx)),
    );
    if (sibWonToday) {
      return {
        avatarDef: resolveBuddyAvatarForChild(sib.avatar, sib.id),
        label: sib.name,
        isSibling: true,
        caption: `${sib.name}'s buddy stopped by to wave after finishing a chore!`,
      };
    }
  }

  return null;
}

export function getBuddyDisplayName(buddy: BuddyState, avatarDef: ChildAvatarDef): string {
  const custom = buddy.nickname?.trim();
  return custom ? custom : avatarDef.name;
}

export function getSnackById(id?: string): BuddySnackDef | undefined {
  return BUDDY_SNACKS.find((s) => s.id === id);
}

export function getHabitatById(id?: string): BuddyHabitatDef {
  return BUDDY_HABITATS.find((h) => h.id === id) ?? BUDDY_HABITATS[0]!;
}

export function getPropById(id?: string): BuddyPropDef | undefined {
  return BUDDY_PROPS.find((p) => p.id === id);
}

export function getRandomPlaydateSuggestions(
  ownedKeys: string[],
  mainAvatarKey: string,
): ChildAvatarDef[] {
  const owned = new Set([...ownedKeys, mainAvatarKey]);
  return CHILD_AVATARS.filter((a) => !owned.has(a.key));
}
