export type AvatarWorldId = "woodland" | "ocean" | "safari" | "bugs_skies" | "cosy_magical";

export type AvatarWorldDef = {
  id: AvatarWorldId;
  label: string;
  shortLabel: string;
  emoji: string;
  defaultHabitatId: string;
};

export const AVATAR_WORLDS: AvatarWorldDef[] = [
  {
    id: "woodland",
    label: "Woodland & Meadow",
    shortLabel: "Woodland",
    emoji: "🌿",
    defaultHabitatId: "sunny-meadow",
  },
  {
    id: "ocean",
    label: "Ocean & Water",
    shortLabel: "Ocean",
    emoji: "🌊",
    defaultHabitatId: "coral-reef",
  },
  {
    id: "safari",
    label: "Safari, Jungle & Hills",
    shortLabel: "Safari",
    emoji: "🌴",
    defaultHabitatId: "savannah-grove",
  },
  {
    id: "bugs_skies",
    label: "Bugs & Skies",
    shortLabel: "Skies",
    emoji: "🦋",
    defaultHabitatId: "sky-garden",
  },
  {
    id: "cosy_magical",
    label: "Cosy & Magical",
    shortLabel: "Magical",
    emoji: "✨",
    defaultHabitatId: "cosy-bedroom",
  },
];

export type ChildAvatarDef = {
  key: string;
  name: string;
  species: string;
  world: AvatarWorldId;
  defaultHabitatId: string;
  favoriteSnackId: string;
  fallbackEmoji: string;
  greeting: string;
  /** Optional vertical focal offset percentage for circular face badges (default 14%) */
  faceFocusY?: number;
};

export const CHILD_AVATARS: ChildAvatarDef[] = [
  // Woodland & Meadow (12)
  {
    key: "alice-anteater",
    name: "Alice Anteater",
    species: "Anteater",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🐾",
    greeting: "Let's sniff out today's easiest chore first!",
  },
  {
    key: "bailey-badger",
    name: "Bailey Badger",
    species: "Badger",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-berry-cupcake",
    fallbackEmoji: "🦡",
    greeting: "Ready to keep our cosy den sparkling tidy?",
  },
  {
    key: "bella-bunny",
    name: "Bella Bunny",
    species: "Bunny",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🐰",
    greeting: "Hop, hop, hooray! Let's bounce through today's missions!",
    faceFocusY: 28,
  },
  {
    key: "darcy-dormouse",
    name: "Darcy Dormouse",
    species: "Dormouse",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-berry-cupcake",
    fallbackEmoji: "🐭",
    greeting: "Tiny paws, huge teamwork — we've totally got this!",
  },
  {
    key: "freddie-fox",
    name: "Freddie Fox",
    species: "Fox",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-berry-cupcake",
    fallbackEmoji: "🦊",
    greeting: "Clever foxes finish chores fast and earn Care Stars!",
    faceFocusY: 22,
  },
  {
    key: "gordon-gopher",
    name: "Gordon Gopher",
    species: "Gopher",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🦫",
    greeting: "Popping up to cheer you on today!",
  },
  {
    key: "graham-groundhog",
    name: "Graham Groundhog",
    species: "Groundhog",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🐿️",
    greeting: "Sunny forecast ahead — time for a chore streak!",
  },
  {
    key: "mason-mole",
    name: "Mason Mole",
    species: "Mole",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🐾",
    greeting: "Digging for golden Care Stars together today!",
  },
  {
    key: "oakley-owl",
    name: "Oakley Owl",
    species: "Owl",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🦉",
    greeting: "Hoo-hoo! Smart helpers get their chores ticked off early!",
  },
  {
    key: "sarah-squirrel",
    name: "Sarah Squirrel",
    species: "Squirrel",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-berry-cupcake",
    fallbackEmoji: "🐿️",
    greeting: "Let's stash away some shiny stars and savings!",
  },
  {
    key: "wendy-wombat",
    name: "Wendy Wombat",
    species: "Wombat",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🐻",
    greeting: "Steady and cheerful wins the whole week!",
  },
  {
    key: "wilson-worm",
    name: "Wilson Worm",
    species: "Worm",
    world: "woodland",
    defaultHabitatId: "sunny-meadow",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🪱",
    greeting: "Wiggle-wiggle! Ready to smash today's mini-missions?",
  },

  // Ocean & Water (7)
  {
    key: "barry-blue-shark",
    name: "Barry Blue Shark",
    species: "Blue Shark",
    world: "ocean",
    defaultHabitatId: "coral-reef",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🦈",
    greeting: "Making a big splash with today's chores!",
    faceFocusY: 20,
  },
  {
    key: "dexter-dolphin",
    name: "Dexter Dolphin",
    species: "Dolphin",
    world: "ocean",
    defaultHabitatId: "coral-reef",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🐬",
    greeting: "Flipping excited to see what we unlock today!",
  },
  {
    key: "frankie-frog",
    name: "Frankie Frog",
    species: "Frog",
    world: "ocean",
    defaultHabitatId: "coral-reef",
    favoriteSnackId: "snack-berry-cupcake",
    fallbackEmoji: "🐸",
    greeting: "Ribbit! Leap into one quick chore for a happy bounce!",
  },
  {
    key: "olivia-orca",
    name: "Olivia Orca",
    species: "Orca",
    world: "ocean",
    defaultHabitatId: "coral-reef",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🐋",
    greeting: "Whale hello there! Let's make waves together!",
  },
  {
    key: "sadie-sealion",
    name: "Sadie Sealion",
    species: "Sealion",
    world: "ocean",
    defaultHabitatId: "coral-reef",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🦭",
    greeting: "Clap, clap! I'm cheering for every chore you tick off!",
  },
  {
    key: "stella-squid",
    name: "Stella Squid",
    species: "Squid",
    world: "ocean",
    defaultHabitatId: "coral-reef",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🦑",
    greeting: "Eight arms of high-fives waiting for you!",
  },
  {
    key: "theo-thornback-ray",
    name: "Theo Thornback Ray",
    species: "Thornback Ray",
    world: "ocean",
    defaultHabitatId: "coral-reef",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🐟",
    greeting: "Gliding smoothly through today's list!",
  },

  // Safari, Jungle & Mountains (16)
  {
    key: "bianca-bison",
    name: "Bianca Bison",
    species: "Bison",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🦬",
    greeting: "Big strength for big chores — let's charge!",
  },
  {
    key: "caleb-capybara",
    name: "Caleb Capybara",
    species: "Capybara",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🐾",
    greeting: "Stay chill, tick off a chore, and vibe with me!",
  },
  {
    key: "carol-camel",
    name: "Carol Camel",
    species: "Camel",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🐪",
    greeting: "No chore mountain is too tall for us!",
  },
  {
    key: "elsa-elephant",
    name: "Elsa Elephant",
    species: "Elephant",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🐘",
    greeting: "An elephant never forgets a daily habit!",
  },
  {
    key: "georgie-giraffe",
    name: "Georgie Giraffe",
    species: "Giraffe",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🦒",
    greeting: "Standing tall and spotting shiny Care Stars ahead!",
    faceFocusY: 18,
  },
  {
    key: "grace-gazelle",
    name: "Grace Gazelle",
    species: "Gazelle",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🦌",
    greeting: "Quick as a flash — let's breeze through today's chores!",
  },
  {
    key: "kelvin-kangaroo",
    name: "Kelvin Kangaroo",
    species: "Kangaroo",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🦘",
    greeting: "Let's bounce straight into a mega streak!",
  },
  {
    key: "koby-koala",
    name: "Koby Koala",
    species: "Koala",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🐨",
    greeting: "Cosy hugs ready as soon as today's chore is ticked!",
  },
  {
    key: "luke-leopard",
    name: "Luke Leopard",
    species: "Leopard",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🐆",
    greeting: "Spotted a chore champion right here!",
  },
  {
    key: "mateo-monkey",
    name: "Mateo Monkey",
    species: "Monkey",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🐒",
    greeting: "Swinging into action — let's earn some cheeky stars!",
  },
  {
    key: "molly-mountain-goat",
    name: "Molly Mountain Goat",
    species: "Mountain Goat",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🐐",
    greeting: "Climbing to the top of the chore board together!",
  },
  {
    key: "oliver-ostrich",
    name: "Oliver Ostrich",
    species: "Ostrich",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🦤",
    greeting: "Super-speedy legs ready for today's tidy-up!",
  },
  {
    key: "oscar-orangutan",
    name: "Oscar Orangutan",
    species: "Orangutan",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🦧",
    greeting: "Gentle hands make quick work of any mission!",
  },
  {
    key: "penny-panda",
    name: "Penny Panda",
    species: "Panda",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🐼",
    greeting: "Roly-poly panda cheers for every single star!",
  },
  {
    key: "pritika-python",
    name: "Pritika Python",
    species: "Python",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🐍",
    greeting: "Ssssuper proud of your chore progress!",
  },
  {
    key: "skyla-sloth",
    name: "Skyla Sloth",
    species: "Sloth",
    world: "safari",
    defaultHabitatId: "savannah-grove",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🦥",
    greeting: "One calm step at a time — no rush, just proud smiles!",
  },

  // Bugs & Skies (11)
  {
    key: "annie-ant",
    name: "Annie Ant",
    species: "Ant",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🐜",
    greeting: "Teamwork makes the biggest jobs feel tiny!",
  },
  {
    key: "basil-bat",
    name: "Basil Bat",
    species: "Bat",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🦇",
    greeting: "Flapping by to cheer on your daily missions!",
  },
  {
    key: "christopher-cricket",
    name: "Christopher Cricket",
    species: "Cricket",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-golden-apple",
    fallbackEmoji: "🦗",
    greeting: "Chirp, chirp! Let's play a winning tune today!",
  },
  {
    key: "cyril-centipede",
    name: "Cyril Centipede",
    species: "Centipede",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-carrot-cookie",
    fallbackEmoji: "🐛",
    greeting: "So many little shoes, so many chores we can crush!",
  },
  {
    key: "daisy-dragonfly",
    name: "Daisy Dragonfly",
    species: "Dragonfly",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-mango-smoothie",
    fallbackEmoji: "🦋",
    greeting: "Zooming over the garden to collect Care Stars!",
  },
  {
    key: "edward-eagle",
    name: "Edward Eagle",
    species: "Eagle",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🦅",
    greeting: "Soaring high with today's top missions!",
  },
  {
    key: "james-jumping-spider",
    name: "James Jumping Spider",
    species: "Jumping Spider",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🕷️",
    greeting: "Boing! Eight bright eyes watching you shine!",
  },
  {
    key: "paulie-pigeon",
    name: "Paulie Pigeon",
    species: "Pigeon",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-berry-cupcake",
    fallbackEmoji: "🐦",
    greeting: "Coo-coo! Special delivery of high-fives for you!",
  },
  {
    key: "ruby-raven",
    name: "Ruby Raven",
    species: "Raven",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🐦‍⬛",
    greeting: "I love collecting shiny stars and golden treasures!",
  },
  {
    key: "sasha-scorpion",
    name: "Sasha Scorpion",
    species: "Scorpion",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🦂",
    greeting: "Snappy and unstoppable — let's crush today's list!",
  },
  {
    key: "toby-tarantula",
    name: "Toby Tarantula",
    species: "Tarantula",
    world: "bugs_skies",
    defaultHabitatId: "sky-garden",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🕷️",
    greeting: "Fluffy, friendly, and ready to help you earn stars!",
  },

  // Cosy & Magical (4)
  {
    key: "drusilla-dragon",
    name: "Drusilla Dragon",
    species: "Dragon",
    world: "cosy_magical",
    defaultHabitatId: "cosy-bedroom",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🐉",
    greeting: "Sparkly dragon magic grows with every chore you finish!",
    faceFocusY: 22,
  },
  {
    key: "happy-kitten",
    name: "Happy Kitten",
    species: "Kitten",
    world: "cosy_magical",
    defaultHabitatId: "cosy-bedroom",
    favoriteSnackId: "snack-fish-biscuit",
    fallbackEmoji: "🐱",
    greeting: "Purr-fect day to tidy up and earn cosy treats!",
  },
  {
    key: "max-teddy-bear",
    name: "Max Teddy Bear",
    species: "Teddy Bear",
    world: "cosy_magical",
    defaultHabitatId: "cosy-bedroom",
    favoriteSnackId: "snack-berry-cupcake",
    fallbackEmoji: "🧸",
    greeting: "Big warm teddy hugs after every mission!",
  },
  {
    key: "una-unicorn",
    name: "Una Unicorn",
    species: "Unicorn",
    world: "cosy_magical",
    defaultHabitatId: "cosy-bedroom",
    favoriteSnackId: "snack-star-cookie",
    fallbackEmoji: "🦄",
    greeting: "Rainbow sparkles await — let's make today magical!",
  },
];

export const DEFAULT_CHILD_AVATAR_KEY = "bella-bunny";

export function avatarValueForKey(key: string): string {
  return `avatar:${key}`;
}

export function avatarImageUrl(key: string): string {
  return `/avatars/${key}.webp`;
}

export function extractAvatarKey(avatar?: string | null): string | null {
  if (!avatar) return null;
  const trimmed = avatar.trim();
  if (trimmed.startsWith("avatar:")) {
    const key = trimmed.slice("avatar:".length).trim().toLowerCase();
    return CHILD_AVATARS.some((a) => a.key === key) ? key : null;
  }
  if (trimmed.startsWith("/avatars/") && trimmed.endsWith(".webp")) {
    const key = trimmed.slice("/avatars/".length, -".webp".length).toLowerCase();
    return CHILD_AVATARS.some((a) => a.key === key) ? key : null;
  }
  return null;
}

export function getChildAvatarByKey(key?: string | null): ChildAvatarDef | undefined {
  if (!key) return undefined;
  return CHILD_AVATARS.find((a) => a.key === key);
}

/**
 * Resolves a member's avatar string to a ChildAvatarDef if it uses one of the 50 illustrated buddies.
 * For legacy emoji child avatars (like 🦊, 🐼, 🦄), returns a deterministic matching buddy for
 * the Buddy Den while keeping backward compatibility in small badges.
 */
export function resolveChildAvatarDef(avatar?: string | null): ChildAvatarDef | null {
  const key = extractAvatarKey(avatar);
  if (key) {
    return getChildAvatarByKey(key) ?? null;
  }
  return null;
}

const LEGACY_EMOJI_TO_BUDDY: Record<string, string> = {
  "🦊": "freddie-fox",
  "🐼": "penny-panda",
  "🦁": "luke-leopard",
  "🐸": "frankie-frog",
  "🦄": "una-unicorn",
  "👧🏼": "bella-bunny",
  "🧑🏼‍🚀": "drusilla-dragon",
  "👩🏻‍🎨": "happy-kitten",
  "🌱": "bella-bunny",
};

/** Always returns one of the 50 buddies so even legacy-emoji children have a full-body Buddy Den character. */
export type ParentAvatarDef = {
  key: string;
  label: string;
  fallbackEmoji: string;
};

export const PARENT_AVATARS: ParentAvatarDef[] = [
  { key: "parent-claire", label: "Warm Knit Mum", fallbackEmoji: "👩🏻" },
  { key: "parent-maya", label: "Sunny Curls Mum", fallbackEmoji: "👩🏾" },
  { key: "parent-priya", label: "Coral Cardigan Mum", fallbackEmoji: "👩🏽" },
  { key: "parent-mei", label: "Sky Sweater Mum", fallbackEmoji: "👩🏻" },
  { key: "parent-hannah", label: "Lavender Hoodie Mum", fallbackEmoji: "👩🏻‍🦰" },
  { key: "parent-gran", label: "Kind Gran / Nan", fallbackEmoji: "👵🏻" },
  { key: "parent-tom", label: "Terracotta Knit Dad", fallbackEmoji: "👨🏻" },
  { key: "parent-marcus", label: "Emerald Polo Dad", fallbackEmoji: "👨🏾" },
  { key: "parent-raj", label: "Glasses & Beard Dad", fallbackEmoji: "👨🏽" },
  { key: "parent-kenji", label: "Golden Hoodie Dad", fallbackEmoji: "👨🏻" },
  { key: "parent-owen", label: "Forest Flannel Dad", fallbackEmoji: "👨🏻‍🦰" },
  { key: "parent-grandad", label: "Kind Grandad", fallbackEmoji: "👴🏻" },
];

export const DEFAULT_PARENT_AVATAR_KEY = "parent-claire";

export function parentAvatarValueForKey(key: string): string {
  return `parent:${key}`;
}

export function parentAvatarImageUrl(key: string): string {
  return `/avatars/parents/${key}.webp`;
}

export function extractParentAvatarKey(avatar?: string | null): string | null {
  if (!avatar) return null;
  const trimmed = avatar.trim();
  if (trimmed.startsWith("parent:")) {
    const key = trimmed.slice("parent:".length).trim().toLowerCase();
    return PARENT_AVATARS.some((a) => a.key === key) ? key : null;
  }
  if (trimmed.startsWith("/avatars/parents/") && trimmed.endsWith(".webp")) {
    const key = trimmed.slice("/avatars/parents/".length, -".webp".length).toLowerCase();
    return PARENT_AVATARS.some((a) => a.key === key) ? key : null;
  }
  return null;
}

export function resolveParentAvatarDef(avatar?: string | null): ParentAvatarDef | null {
  const key = extractParentAvatarKey(avatar);
  if (!key) return null;
  return PARENT_AVATARS.find((a) => a.key === key) ?? null;
}

export function resolveBuddyAvatarForChild(
  avatar?: string | null,
  childId?: string,
): ChildAvatarDef {
  const direct = resolveChildAvatarDef(avatar);
  if (direct) return direct;
  if (avatar && LEGACY_EMOJI_TO_BUDDY[avatar]) {
    const mapped = getChildAvatarByKey(LEGACY_EMOJI_TO_BUDDY[avatar]);
    if (mapped) return mapped;
  }
  if (childId) {
    let hash = 0;
    for (let i = 0; i < childId.length; i++) {
      hash = (hash * 31 + childId.charCodeAt(i)) >>> 0;
    }
    return CHILD_AVATARS[hash % CHILD_AVATARS.length] ?? CHILD_AVATARS[0]!;
  }
  return getChildAvatarByKey(DEFAULT_CHILD_AVATAR_KEY) ?? CHILD_AVATARS[0]!;
}
