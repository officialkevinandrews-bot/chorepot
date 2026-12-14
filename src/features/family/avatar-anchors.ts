/**
 * Pixel-calibrated wearable anchor coordinates for all 50 ChorePot illustrated child avatars.
 * All coordinates are percentages of the normalized 1:1 (512x512) avatar sprite frame:
 * - hat:  (x, y) is bottom-center seating point snugly between ears/horns; w is hat width %
 * - eyes: (x, y) is exact bridge center between both eyes; w is eyewear width %
 * - neck: (x, y) is chin/collar center; w is neckwear width %
 * - cape: (x, y) is top-center shoulder anchor (rendered behind character); w is cape width %
 * - hand: (x, y) is right paw/wing/side hold point; w is prop width %
 */

export type AnchorPoint = {
  x: number;
  y: number;
  w: number;
  rot?: number;
};

export type AvatarAnchorSet = {
  hat: AnchorPoint;
  eyes: AnchorPoint;
  neck: AnchorPoint;
  cape: AnchorPoint;
  hand: AnchorPoint;
};

const DEFAULT_ANCHOR: AvatarAnchorSet = {
  hat: { x: 50, y: 12, w: 25 },
  eyes: { x: 50, y: 29, w: 33 },
  neck: { x: 50, y: 47, w: 21 },
  cape: { x: 50, y: 45, w: 46 },
  hand: { x: 72, y: 70, w: 22 },
};

export const AVATAR_ANCHORS: Record<string, AvatarAnchorSet> = {
  "alice-anteater": {
    hat: { x: 50, y: 13, w: 24 },
    eyes: { x: 50, y: 29.5, w: 33.5 },
    neck: { x: 50, y: 45, w: 22 },
    cape: { x: 50, y: 43, w: 48 },
    hand: { x: 72, y: 67, w: 22 },
  },
  "annie-ant": {
    hat: { x: 50, y: 20, w: 24 },
    eyes: { x: 50, y: 32.5, w: 30 },
    neck: { x: 50, y: 49, w: 20 },
    cape: { x: 50, y: 47, w: 42 },
    hand: { x: 69, y: 68, w: 22 },
  },
  "bailey-badger": {
    hat: { x: 50, y: 11, w: 26 },
    eyes: { x: 50, y: 29.3, w: 34.5 },
    neck: { x: 50, y: 45, w: 22 },
    cape: { x: 50, y: 44, w: 48 },
    hand: { x: 74, y: 72, w: 22 },
  },
  "barry-blue-shark": {
    hat: { x: 50, y: 15, w: 25 },
    eyes: { x: 50, y: 25, w: 40 },
    neck: { x: 50, y: 44, w: 20 },
    cape: { x: 50, y: 42, w: 44 },
    hand: { x: 70, y: 68, w: 22 },
  },
  "basil-bat": {
    hat: { x: 50, y: 17, w: 24 },
    eyes: { x: 50, y: 34, w: 31 },
    neck: { x: 50, y: 49, w: 20 },
    cape: { x: 50, y: 47, w: 50 },
    hand: { x: 74, y: 69, w: 22 },
  },
  "bella-bunny": {
    hat: { x: 50, y: 28, w: 19 },
    eyes: { x: 50, y: 38.5, w: 25 },
    neck: { x: 50, y: 51, w: 18 },
    cape: { x: 50, y: 49, w: 38 },
    hand: { x: 67, y: 70, w: 20 },
  },
  "bianca-bison": {
    hat: { x: 50, y: 12, w: 24 },
    eyes: { x: 50.5, y: 30.5, w: 33 },
    neck: { x: 50, y: 47, w: 22 },
    cape: { x: 50, y: 45, w: 48 },
    hand: { x: 72, y: 69, w: 22 },
  },
  "caleb-capybara": {
    hat: { x: 50, y: 12, w: 26 },
    eyes: { x: 50, y: 25.5, w: 32.5 },
    neck: { x: 50, y: 46, w: 22 },
    cape: { x: 50, y: 44, w: 48 },
    hand: { x: 73, y: 70, w: 22 },
  },
  "carol-camel": {
    hat: { x: 50, y: 12, w: 25 },
    eyes: { x: 50, y: 28, w: 33 },
    neck: { x: 50, y: 46, w: 21 },
    cape: { x: 50, y: 44, w: 46 },
    hand: { x: 71, y: 71, w: 22 },
  },
  "christopher-cricket": {
    hat: { x: 50, y: 21, w: 23 },
    eyes: { x: 50, y: 34.5, w: 31 },
    neck: { x: 50, y: 49, w: 20 },
    cape: { x: 50, y: 48, w: 42 },
    hand: { x: 70, y: 70, w: 22 },
  },
  "cyril-centipede": {
    hat: { x: 50, y: 18, w: 24 },
    eyes: { x: 50, y: 32, w: 30.5 },
    neck: { x: 50, y: 47, w: 21 },
    cape: { x: 50, y: 45, w: 42 },
    hand: { x: 68, y: 66, w: 22 },
  },
  "daisy-dragonfly": {
    hat: { x: 50, y: 18.5, w: 24 },
    eyes: { x: 50, y: 32.5, w: 32 },
    neck: { x: 50, y: 49, w: 20 },
    cape: { x: 50, y: 48, w: 42 },
    hand: { x: 70, y: 71, w: 22 },
  },
  "darcy-dormouse": {
    hat: { x: 48, y: 12, w: 25 },
    eyes: { x: 48, y: 30.5, w: 34 },
    neck: { x: 48, y: 49, w: 22 },
    cape: { x: 48, y: 47, w: 46 },
    hand: { x: 70, y: 70, w: 22 },
  },
  "dexter-dolphin": {
    hat: { x: 50, y: 16.5, w: 24 },
    eyes: { x: 50, y: 32, w: 35.5 },
    neck: { x: 50, y: 47, w: 21 },
    cape: { x: 50, y: 46, w: 46 },
    hand: { x: 72, y: 69, w: 22 },
  },
  "drusilla-dragon": {
    hat: { x: 50, y: 16, w: 21 },
    eyes: { x: 50, y: 28.5, w: 33.5 },
    neck: { x: 50, y: 47, w: 21 },
    cape: { x: 50, y: 46, w: 48 },
    hand: { x: 72, y: 68, w: 22 },
  },
  "edward-eagle": {
    hat: { x: 50, y: 11, w: 25 },
    eyes: { x: 50, y: 28.5, w: 29.5 },
    neck: { x: 50, y: 46, w: 22 },
    cape: { x: 50, y: 45, w: 46 },
    hand: { x: 73, y: 70, w: 22 },
  },
  "elsa-elephant": {
    hat: { x: 50, y: 12, w: 26 },
    eyes: { x: 50, y: 30.5, w: 35.5 },
    neck: { x: 50, y: 49, w: 22 },
    cape: { x: 50, y: 47, w: 48 },
    hand: { x: 72, y: 70, w: 22 },
  },
  "frankie-frog": {
    hat: { x: 50, y: 11.5, w: 18 },
    eyes: { x: 50, y: 15.2, w: 47 },
    neck: { x: 50, y: 45, w: 21 },
    cape: { x: 50, y: 44, w: 46 },
    hand: { x: 71, y: 67, w: 22 },
  },
  "freddie-fox": {
    hat: { x: 50, y: 16, w: 22 },
    eyes: { x: 50, y: 30.5, w: 31.5 },
    neck: { x: 50, y: 47, w: 20 },
    cape: { x: 50, y: 46, w: 44 },
    hand: { x: 69, y: 70, w: 21 },
  },
  "georgie-giraffe": {
    hat: { x: 50, y: 16.5, w: 20 },
    eyes: { x: 50, y: 31, w: 31.5 },
    neck: { x: 50, y: 48, w: 20 },
    cape: { x: 50, y: 47, w: 44 },
    hand: { x: 70, y: 70, w: 21 },
  },
  "gordon-gopher": {
    hat: { x: 50, y: 11, w: 27 },
    eyes: { x: 50, y: 26, w: 32 },
    neck: { x: 50, y: 47, w: 23 },
    cape: { x: 50, y: 45, w: 50 },
    hand: { x: 74, y: 70, w: 22 },
  },
  "grace-gazelle": {
    hat: { x: 50, y: 17, w: 20 },
    eyes: { x: 50, y: 32, w: 30 },
    neck: { x: 50, y: 50, w: 19 },
    cape: { x: 50, y: 49, w: 44 },
    hand: { x: 70, y: 72, w: 21 },
  },
  "graham-groundhog": {
    hat: { x: 50, y: 11, w: 27 },
    eyes: { x: 50, y: 26, w: 31.5 },
    neck: { x: 50, y: 47, w: 23 },
    cape: { x: 50, y: 45, w: 50 },
    hand: { x: 74, y: 70, w: 22 },
  },
  "happy-kitten": {
    hat: { x: 50, y: 16, w: 22 },
    eyes: { x: 50, y: 28, w: 32 },
    neck: { x: 50, y: 48, w: 20 },
    cape: { x: 50, y: 47, w: 44 },
    hand: { x: 70, y: 71, w: 21 },
  },
  "james-jumping-spider": {
    hat: { x: 50, y: 12, w: 25 },
    eyes: { x: 50, y: 30, w: 31 },
    neck: { x: 50, y: 48, w: 22 },
    cape: { x: 50, y: 47, w: 50 },
    hand: { x: 76, y: 68, w: 22 },
  },
  "kelvin-kangaroo": {
    hat: { x: 53.5, y: 21.5, w: 22 },
    eyes: { x: 53.6, y: 34.8, w: 28 },
    neck: { x: 53.5, y: 48, w: 19 },
    cape: { x: 53.5, y: 47, w: 42 },
    hand: { x: 71, y: 70, w: 21 },
  },
  "koby-koala": {
    hat: { x: 50, y: 11, w: 27 },
    eyes: { x: 50, y: 30.5, w: 35.5 },
    neck: { x: 50, y: 48, w: 23 },
    cape: { x: 50, y: 46, w: 50 },
    hand: { x: 74, y: 70, w: 22 },
  },
  "luke-leopard": {
    hat: { x: 46, y: 11.5, w: 25 },
    eyes: { x: 45.9, y: 28, w: 32 },
    neck: { x: 46, y: 44, w: 21 },
    cape: { x: 46, y: 43, w: 46 },
    hand: { x: 68, y: 69, w: 22 },
  },
  "mason-mole": {
    hat: { x: 50, y: 11, w: 26 },
    eyes: { x: 50, y: 24, w: 35 },
    neck: { x: 50, y: 42, w: 24 },
    cape: { x: 50, y: 41, w: 52 },
    hand: { x: 75, y: 68, w: 22 },
  },
  "mateo-monkey": {
    hat: { x: 50, y: 12.5, w: 26 },
    eyes: { x: 50, y: 31.5, w: 30 },
    neck: { x: 50, y: 47, w: 21 },
    cape: { x: 50, y: 46, w: 46 },
    hand: { x: 70, y: 71, w: 21 },
  },
  "max-teddy-bear": {
    hat: { x: 50, y: 12, w: 25 },
    eyes: { x: 50, y: 26, w: 31 },
    neck: { x: 50, y: 44, w: 22 },
    cape: { x: 50, y: 43, w: 48 },
    hand: { x: 74, y: 69, w: 22 },
  },
  "molly-mountain-goat": {
    hat: { x: 50, y: 16, w: 21 },
    eyes: { x: 50, y: 30, w: 30 },
    neck: { x: 50, y: 49, w: 20 },
    cape: { x: 50, y: 48, w: 44 },
    hand: { x: 71, y: 70, w: 21 },
  },
  "oakley-owl": {
    hat: { x: 50, y: 15, w: 24 },
    eyes: { x: 50, y: 32, w: 31.5 },
    neck: { x: 50, y: 48, w: 22 },
    cape: { x: 50, y: 47, w: 48 },
    hand: { x: 74, y: 70, w: 22 },
  },
  "oliver-ostrich": {
    hat: { x: 50, y: 11, w: 22 },
    eyes: { x: 50, y: 26, w: 30 },
    neck: { x: 50, y: 55, w: 18 },
    cape: { x: 50, y: 54, w: 44 },
    hand: { x: 70, y: 69, w: 21 },
  },
  "olivia-orca": {
    hat: { x: 50, y: 18.5, w: 24 },
    eyes: { x: 50, y: 30.2, w: 33 },
    neck: { x: 50, y: 47, w: 20 },
    cape: { x: 50, y: 46, w: 45 },
    hand: { x: 72, y: 68, w: 22 },
  },
  "oscar-orangutan": {
    hat: { x: 50, y: 13, w: 26 },
    eyes: { x: 50, y: 31.5, w: 28.5 },
    neck: { x: 50, y: 49, w: 21 },
    cape: { x: 50, y: 47, w: 46 },
    hand: { x: 72, y: 71, w: 22 },
  },
  "paulie-pigeon": {
    hat: { x: 50, y: 12, w: 24 },
    eyes: { x: 50, y: 28.5, w: 30 },
    neck: { x: 50, y: 46, w: 21 },
    cape: { x: 50, y: 45, w: 46 },
    hand: { x: 73, y: 71, w: 22 },
  },
  "penny-panda": {
    hat: { x: 50, y: 13, w: 26 },
    eyes: { x: 50, y: 30, w: 35 },
    neck: { x: 50, y: 48, w: 22 },
    cape: { x: 50, y: 47, w: 48 },
    hand: { x: 74, y: 70, w: 22 },
  },
  "pritika-python": {
    hat: { x: 50, y: 11.5, w: 26 },
    eyes: { x: 50, y: 23.5, w: 33.5 },
    neck: { x: 50, y: 44, w: 21 },
    cape: { x: 50, y: 43, w: 46 },
    hand: { x: 72, y: 70, w: 22 },
  },
  "ruby-raven": {
    hat: { x: 50, y: 14, w: 23 },
    eyes: { x: 50, y: 30.3, w: 33 },
    neck: { x: 50, y: 49, w: 21 },
    cape: { x: 50, y: 48, w: 46 },
    hand: { x: 73, y: 71, w: 22 },
  },
  "sadie-sealion": {
    hat: { x: 50, y: 13, w: 25 },
    eyes: { x: 50, y: 28, w: 32 },
    neck: { x: 50, y: 46, w: 20 },
    cape: { x: 50, y: 45, w: 46 },
    hand: { x: 72, y: 70, w: 22 },
  },
  "sarah-squirrel": {
    hat: { x: 40.5, y: 15.5, w: 24 },
    eyes: { x: 40.3, y: 33, w: 32 },
    neck: { x: 40.5, y: 49, w: 20 },
    cape: { x: 40.5, y: 47, w: 42 },
    hand: { x: 63, y: 71, w: 21 },
  },
  "sasha-scorpion": {
    hat: { x: 47, y: 16.5, w: 24 },
    eyes: { x: 47, y: 32, w: 31 },
    neck: { x: 47, y: 48, w: 20 },
    cape: { x: 47, y: 47, w: 42 },
    hand: { x: 68, y: 68, w: 21 },
  },
  "skyla-sloth": {
    hat: { x: 50, y: 11, w: 27 },
    eyes: { x: 50, y: 29, w: 34 },
    neck: { x: 50, y: 46, w: 22 },
    cape: { x: 50, y: 45, w: 48 },
    hand: { x: 73, y: 70, w: 22 },
  },
  "stella-squid": {
    hat: { x: 50, y: 18.5, w: 25 },
    eyes: { x: 50, y: 34.5, w: 32 },
    neck: { x: 50, y: 50, w: 20 },
    cape: { x: 50, y: 49, w: 44 },
    hand: { x: 72, y: 71, w: 21 },
  },
  "theo-thornback-ray": {
    hat: { x: 46, y: 13, w: 26 },
    eyes: { x: 45.8, y: 26.5, w: 32 },
    neck: { x: 46, y: 46, w: 22 },
    cape: { x: 46, y: 45, w: 48 },
    hand: { x: 70, y: 69, w: 22 },
  },
  "toby-tarantula": {
    hat: { x: 50, y: 11, w: 27 },
    eyes: { x: 50, y: 29.5, w: 32 },
    neck: { x: 50, y: 47, w: 22 },
    cape: { x: 50, y: 46, w: 50 },
    hand: { x: 75, y: 69, w: 22 },
  },
  "una-unicorn": {
    hat: { x: 53, y: 17, w: 19, rot: 14 },
    eyes: { x: 46.5, y: 32.8, w: 33 },
    neck: { x: 49, y: 48, w: 20 },
    cape: { x: 49, y: 47, w: 46 },
    hand: { x: 70, y: 70, w: 21 },
  },
  "wendy-wombat": {
    hat: { x: 50, y: 11, w: 27 },
    eyes: { x: 50, y: 27.5, w: 34.5 },
    neck: { x: 50, y: 46, w: 23 },
    cape: { x: 50, y: 45, w: 50 },
    hand: { x: 74, y: 70, w: 22 },
  },
  "wilson-worm": {
    hat: { x: 51.2, y: 10, w: 24 },
    eyes: { x: 51.2, y: 20, w: 30 },
    neck: { x: 51.2, y: 44, w: 21 },
    cape: { x: 51.2, y: 43, w: 42 },
    hand: { x: 70, y: 68, w: 21 },
  },
};

export function getAvatarAnchors(key?: string | null): AvatarAnchorSet {
  if (!key) return DEFAULT_ANCHOR;
  return AVATAR_ANCHORS[key] ?? DEFAULT_ANCHOR;
}
