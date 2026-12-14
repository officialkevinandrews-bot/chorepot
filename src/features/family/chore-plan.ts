// Suggested weekly chore plans: a rule-based library, priced from the pocket money total the parent sets.
import {
  calculateChildBudgetSplit,
  choreEmojiValueForKey,
  type Chore,
  type ChoreCategory,
  type ChoreFrequency,
  type ChorePriority,
} from "./model";

export type AgeTier = "4-7" | "8-11" | "12+";

export const AGE_TIERS: Array<{ id: AgeTier; label: string; name: string; description: string }> = [
  {
    id: "4-7",
    label: "Ages 4–7",
    name: "Mini Helpers",
    description: "Short, simple jobs that build everyday habits",
  },
  {
    id: "8-11",
    label: "Ages 8–11",
    name: "Growing Independence",
    description: "Regular jobs they can own without reminders",
  },
  {
    id: "12+",
    label: "Ages 12+",
    name: "Young Teens",
    description: "Real life skills and a proper share of the housework",
  },
];

export type PetKind = "dog" | "cat" | "small";
export type WashingUp = "dishwasher" | "sink";
export type WeekdayPace = "busy" | "balanced";
export type PlanFocus = "own_space" | "family" | "pets" | "balanced";
export type BudgetPeriod = "week" | "month";

export type PlanAnswers = {
  ageTier: AgeTier;
  washingUp: WashingUp;
  pets: PetKind[];
  hasOutdoorSpace: boolean;
  weekdayPace: WeekdayPace;
  focus: PlanFocus;
};

type PlanSlot = "habit" | "regular" | "pet" | "weekend" | "outdoor";
type PlanArea = "own_space" | "family" | "pets";

type PlanTemplate = {
  id: string;
  iconKey: string;
  title: string;
  description: string;
  choreCategory: ChoreCategory;
  priority: ChorePriority;
  slot: PlanSlot;
  area: PlanArea;
  // Day indexes, Monday = 0.
  days: number[];
  // Where a longer job moves to when weekday evenings are busy.
  busyDays?: number[];
  // A job of a few minutes that fits even a busy weekday.
  quick?: boolean;
  requirePhoto?: boolean;
  washingUp?: WashingUp;
  pets?: PetKind[];
};

export type PlanChore = {
  id: string;
  iconKey: string;
  title: string;
  description: string;
  choreCategory: ChoreCategory;
  priority: ChorePriority;
  frequency: ChoreFrequency;
  days: number[];
  quick: boolean;
  requirePhoto: boolean;
};

const SCHOOL_DAYS = [0, 1, 2, 3, 4];
const SCHOOL_NIGHTS = [0, 1, 2, 3, 6];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEKEND = [5, 6];
const ANY_PET: PetKind[] = ["dog", "cat", "small"];

const PLAN_LIBRARY: Record<AgeTier, PlanTemplate[]> = {
  "4-7": [
    {
      id: "shoes-coat",
      iconKey: "tidy-hallway-shoes",
      title: "Put shoes & coat away after school",
      description: "Shoes on the rack and coat on the peg as soon as you get home",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: SCHOOL_DAYS,
      quick: true,
    },
    {
      id: "clothes-basket",
      iconKey: "dirty-clothes-basket",
      title: "Put dirty clothes in the laundry basket",
      description: "Pyjamas and today's clothes go in the basket, not on the floor",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: EVERY_DAY,
      quick: true,
    },
    {
      id: "toy-tidy",
      iconKey: "organise-bookshelf",
      title: "5-minute toy tidy-up before bed",
      description: "Pop toys back in their boxes before bedtime",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: SCHOOL_DAYS,
      quick: true,
    },
    {
      id: "plates-dishwasher",
      iconKey: "load-dishwasher",
      title: "Put your plate & cup in the dishwasher",
      description: "Scrape your plate and place it carefully in the dishwasher",
      choreCategory: "house_care",
      priority: 2,
      slot: "regular",
      area: "family",
      days: [0, 2, 4],
      busyDays: WEEKEND,
      washingUp: "dishwasher",
    },
    {
      id: "cups-sink",
      iconKey: "clear-dinner-table",
      title: "Carry your plate & cup to the sink",
      description: "Scrape your plate and carry it carefully to the sink",
      choreCategory: "house_care",
      priority: 2,
      slot: "regular",
      area: "family",
      days: [0, 2, 4],
      busyDays: WEEKEND,
      washingUp: "sink",
    },
    {
      id: "wipe-table",
      iconKey: "wipe-kitchen-counters",
      title: "Wipe the dinner table with a cloth",
      description: "Wipe away crumbs and spills after tea",
      choreCategory: "house_care",
      priority: 2,
      slot: "regular",
      area: "family",
      days: [1, 3],
      busyDays: [6],
    },
    {
      id: "water-houseplants",
      iconKey: "water-houseplants",
      title: "Water the houseplants",
      description: "Give each plant a small drink with the watering can",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "regular",
      area: "family",
      days: [2],
      busyDays: [5],
    },
    {
      id: "pet-water",
      iconKey: "feed-pets",
      title: "Fill the pet's water bowl with a grown-up",
      description: "Tip out the old water and fill the bowl with fresh water",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "pet",
      area: "pets",
      days: EVERY_DAY,
      quick: true,
      pets: ANY_PET,
    },
    {
      id: "brush-pet",
      iconKey: "groom-pet",
      title: "Gently brush your pet",
      description: "Slow, gentle strokes with the pet brush",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "pet",
      area: "pets",
      days: [5],
      pets: ["dog", "cat"],
    },
    {
      id: "help-cage",
      iconKey: "clean-litter-cage",
      title: "Help a grown-up clean out the pet cage",
      description: "Help with fresh bedding, food and water",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "pet",
      area: "pets",
      days: [5],
      pets: ["small"],
    },
    {
      id: "book-corner",
      iconKey: "organise-bookshelf",
      title: "Tidy the book corner & toy boxes",
      description: "Stand books upright and sort toys into the right boxes",
      choreCategory: "self_care",
      priority: 3,
      slot: "weekend",
      area: "own_space",
      days: [5],
    },
    {
      id: "pair-socks",
      iconKey: "pair-family-socks",
      title: "Pair up clean socks for the family",
      description: "Match the socks into pairs from the clean washing",
      choreCategory: "house_care",
      priority: 3,
      slot: "weekend",
      area: "family",
      days: [6],
    },
    {
      id: "water-pots",
      iconKey: "water-outdoor-plants",
      title: "Water the garden pots & planters",
      description: "Use the small watering can on the pots and planters",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "outdoor",
      area: "family",
      days: [5],
    },
  ],
  "8-11": [
    {
      id: "make-bed",
      iconKey: "make-bed",
      title: "Make your bed neatly before school",
      description: "Pull up the duvet and straighten your pillow",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: SCHOOL_DAYS,
      quick: true,
    },
    {
      id: "pack-bag",
      iconKey: "pack-school-bag",
      title: "Pack school bag & check homework is ready",
      description: "Homework, reading book and water bottle packed the night before",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: SCHOOL_NIGHTS,
      quick: true,
    },
    {
      id: "lay-out-uniform",
      iconKey: "lay-out-uniform",
      title: "Lay out school uniform for tomorrow",
      description: "Set out uniform, socks and shoes before bed",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: SCHOOL_NIGHTS,
      quick: true,
    },
    {
      id: "empty-dishwasher",
      iconKey: "empty-dishwasher",
      title: "Empty the clean dishwasher",
      description: "Put the clean cutlery, plates and cups away",
      choreCategory: "house_care",
      priority: 3,
      slot: "regular",
      area: "family",
      days: [0, 2, 4],
      busyDays: WEEKEND,
      washingUp: "dishwasher",
    },
    {
      id: "dry-dishes",
      iconKey: "wash-dry-dishes",
      title: "Dry the washed dishes & put them away",
      description: "Dry up with a tea towel and stack everything in the cupboards",
      choreCategory: "house_care",
      priority: 3,
      slot: "regular",
      area: "family",
      days: [0, 2, 4],
      busyDays: WEEKEND,
      washingUp: "sink",
    },
    {
      id: "set-table",
      iconKey: "set-dinner-table",
      title: "Set the dinner table",
      description: "Cutlery, mats and glasses for everyone",
      choreCategory: "house_care",
      priority: 2,
      slot: "regular",
      area: "family",
      days: [0, 1, 2, 3],
      busyDays: WEEKEND,
    },
    {
      id: "recycling-out",
      iconKey: "sort-recycling",
      title: "Take food waste & recycling to the outside bin",
      description: "Empty the kitchen caddy and recycling into the right outside bins",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "regular",
      area: "family",
      days: [1, 4],
      busyDays: [5],
    },
    {
      id: "feed-pet",
      iconKey: "feed-pets",
      title: "Feed the pet & refill the water bowl",
      description: "Measure out the food and top up fresh water",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "pet",
      area: "pets",
      days: EVERY_DAY,
      quick: true,
      pets: ANY_PET,
    },
    {
      id: "walk-dog",
      iconKey: "walk-dog",
      title: "Help walk the dog",
      description: "Join the walk and hold the lead where it is safe",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "pet",
      area: "pets",
      days: [2, 5, 6],
      busyDays: WEEKEND,
      pets: ["dog"],
    },
    {
      id: "clean-cage",
      iconKey: "clean-litter-cage",
      title: "Clean out the litter tray or pet cage",
      description: "Fresh litter or bedding, with a grown-up nearby",
      choreCategory: "eco_pets_outdoors",
      priority: 3,
      slot: "pet",
      area: "pets",
      days: [5],
      pets: ["cat", "small"],
    },
    {
      id: "bedroom-tidy",
      iconKey: "full-bedroom-tidy",
      title: "Tidy bedroom & clear the floor",
      description: "Clothes, books and games away so the whole floor is clear",
      choreCategory: "self_care",
      priority: 4,
      slot: "weekend",
      area: "own_space",
      days: [5],
      requirePhoto: true,
    },
    {
      id: "hoover-living",
      iconKey: "hoover-living-hall",
      title: "Hoover the hallway or living room",
      description: "Move small things out of the way and hoover the whole floor",
      choreCategory: "house_care",
      priority: 4,
      slot: "weekend",
      area: "family",
      days: [6],
    },
    {
      id: "put-away-laundry",
      iconKey: "put-away-laundry",
      title: "Put clean laundry away in drawers",
      description: "Tops, socks and trousers folded into the right drawers",
      choreCategory: "self_care",
      priority: 2,
      slot: "weekend",
      area: "own_space",
      days: [6],
    },
    {
      id: "sweep-patio",
      iconKey: "sweep-balcony-doorstep",
      title: "Sweep leaves off the patio or front step",
      description: "Sweep into a pile and tip it into the garden waste bin",
      choreCategory: "eco_pets_outdoors",
      priority: 3,
      slot: "outdoor",
      area: "family",
      days: [5],
    },
  ],
  "12+": [
    {
      id: "make-bed",
      iconKey: "make-bed",
      title: "Make your bed & open the curtains",
      description: "Bed made and room aired before you leave for school",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: SCHOOL_DAYS,
      quick: true,
    },
    {
      id: "pack-bag",
      iconKey: "pack-school-bag",
      title: "Pack school bag & sports kit the night before",
      description: "Check your timetable and pack books, kit and water bottle",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: SCHOOL_NIGHTS,
      quick: true,
    },
    {
      id: "clothes-basket",
      iconKey: "dirty-clothes-basket",
      title: "Put dirty clothes in the laundry basket",
      description: "Nothing left on the bedroom or bathroom floor",
      choreCategory: "self_care",
      priority: 1,
      slot: "habit",
      area: "own_space",
      days: EVERY_DAY,
      quick: true,
    },
    {
      id: "dishwasher-after-dinner",
      iconKey: "load-dishwasher",
      title: "Load & unload the dishwasher after dinner",
      description: "Clear the plates, load the dishwasher and put clean things away",
      choreCategory: "house_care",
      priority: 3,
      slot: "regular",
      area: "family",
      days: SCHOOL_DAYS,
      busyDays: WEEKEND,
      washingUp: "dishwasher",
    },
    {
      id: "wash-pans",
      iconKey: "wash-dry-dishes",
      title: "Wash up the dinner pans",
      description: "Wash, rinse and leave the pans to drain",
      choreCategory: "house_care",
      priority: 3,
      slot: "regular",
      area: "family",
      days: [0, 2, 4],
      busyDays: WEEKEND,
      washingUp: "sink",
    },
    {
      id: "bins-to-kerb",
      iconKey: "wheel-bins-out",
      title: "Wheel the bins to the kerb on bin night",
      description: "Put the right bins out and bring them back after collection",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "regular",
      area: "family",
      days: [3],
      quick: true,
    },
    {
      id: "hang-washing",
      iconKey: "hang-washing-airer",
      title: "Hang washed laundry on the airer",
      description: "Shake out each item and hang it so it dries flat",
      choreCategory: "house_care",
      priority: 3,
      slot: "regular",
      area: "family",
      days: [2],
      busyDays: [5],
    },
    {
      id: "sort-kit",
      iconKey: "wash-pe-kit-washbag",
      title: "Sort school uniform & sports kit for the wash",
      description: "Empty your bags and put uniform and kit in the wash",
      choreCategory: "self_care",
      priority: 2,
      slot: "regular",
      area: "own_space",
      days: [4],
      busyDays: [5],
    },
    {
      id: "feed-pet",
      iconKey: "feed-pets",
      title: "Feed the pet & refill the water bowl",
      description: "Measure out the food and top up fresh water",
      choreCategory: "eco_pets_outdoors",
      priority: 2,
      slot: "pet",
      area: "pets",
      days: EVERY_DAY,
      quick: true,
      pets: ANY_PET,
    },
    {
      id: "walk-dog",
      iconKey: "walk-dog",
      title: "Walk the dog on the agreed route",
      description: "A proper walk on the route you have agreed with a parent",
      choreCategory: "eco_pets_outdoors",
      priority: 3,
      slot: "pet",
      area: "pets",
      days: [0, 2, 4, 6],
      busyDays: WEEKEND,
      pets: ["dog"],
    },
    {
      id: "clean-cage",
      iconKey: "clean-litter-cage",
      title: "Clean out the litter tray or pet cage",
      description: "Empty, wipe down and refill with fresh litter or bedding",
      choreCategory: "eco_pets_outdoors",
      priority: 3,
      slot: "pet",
      area: "pets",
      days: [2, 5],
      busyDays: [5],
      pets: ["cat", "small"],
    },
    {
      id: "deep-clean-bedroom",
      iconKey: "full-bedroom-tidy",
      title: "Deep clean your bedroom & empty the bin",
      description: "Tidy, dust, hoover and empty your bedroom bin",
      choreCategory: "self_care",
      priority: 4,
      slot: "weekend",
      area: "own_space",
      days: [5],
      requirePhoto: true,
    },
    {
      id: "cook-family-meal",
      iconKey: "weekend-family-breakfast",
      title: "Make weekend breakfast or a simple family lunch",
      description: "Plan it, cook it and clear up afterwards",
      choreCategory: "learning_family",
      priority: 4,
      slot: "weekend",
      area: "family",
      days: [6],
    },
    {
      id: "strip-bedsheets",
      iconKey: "strip-bedsheets",
      title: "Strip your bedsheets & put them in the wash",
      description: "Duvet cover, sheet and pillowcases into the wash basket",
      choreCategory: "self_care",
      priority: 3,
      slot: "weekend",
      area: "own_space",
      days: [5],
    },
    {
      id: "hoover-stairs",
      iconKey: "hoover-stairs",
      title: "Hoover the stairs and landing",
      description: "Work from the top step down, including the edges",
      choreCategory: "house_care",
      priority: 4,
      slot: "weekend",
      area: "family",
      days: [6],
    },
    {
      id: "garden-work",
      iconKey: "pull-weeds",
      title: "Mow the lawn or pull garden weeds",
      description: "Ask a parent which job is needed this week",
      choreCategory: "eco_pets_outdoors",
      priority: 4,
      slot: "outdoor",
      area: "family",
      days: [6],
    },
  ],
};

function slotCount(slot: PlanSlot, answers: PlanAnswers): number {
  if (slot === "habit") return answers.focus === "own_space" ? 3 : 2;
  if (slot === "regular") {
    return (answers.weekdayPace === "busy" ? 1 : 2) + (answers.focus === "family" ? 1 : 0);
  }
  if (slot === "pet") {
    if (answers.pets.length === 0) return 0;
    return answers.focus === "pets" ? 2 : 1;
  }
  if (slot === "weekend") return answers.ageTier === "12+" ? 2 : 1;
  return answers.hasOutdoorSpace ? 1 : 0;
}

/** Picks the week's chores for one child from the answers a parent gave. */
export function buildChorePlan(answers: PlanAnswers): PlanChore[] {
  const eligible = PLAN_LIBRARY[answers.ageTier].filter((tpl) => {
    if (tpl.washingUp && tpl.washingUp !== answers.washingUp) return false;
    if (tpl.pets && !tpl.pets.some((pet) => answers.pets.includes(pet))) return false;
    return true;
  });
  const busy = answers.weekdayPace === "busy";
  const slots: PlanSlot[] = ["habit", "regular", "pet", "weekend", "outdoor"];
  const plan: PlanChore[] = [];

  for (const slot of slots) {
    const inSlot = eligible.filter((tpl) => tpl.slot === slot);
    // The area the parent wants to focus on goes first; otherwise the library order stands.
    const ordered = [
      ...inSlot.filter((tpl) => tpl.area === answers.focus),
      ...inSlot.filter((tpl) => tpl.area !== answers.focus),
    ];
    for (const tpl of ordered.slice(0, slotCount(slot, answers))) {
      const quick = Boolean(tpl.quick);
      const planDays = busy && !quick && tpl.busyDays ? tpl.busyDays : tpl.days;
      plan.push({
        id: tpl.id,
        iconKey: tpl.iconKey,
        title: tpl.title,
        description: tpl.description,
        choreCategory: tpl.choreCategory,
        priority: tpl.priority,
        frequency: planDays.length === 7 ? "daily" : "weekly",
        days: [...planDays],
        quick,
        requirePhoto: Boolean(tpl.requirePhoto),
      });
    }
  }
  return plan;
}

/** The weekly total, in pence, for an amount the parent typed per week or per month. */
export function planWeeklyBudgetPence(amountPence: number, period: BudgetPeriod): number {
  const amount = Math.max(0, Math.round(amountPence));
  return period === "month" ? Math.round((amount * 12) / 52) : amount;
}

const PLAN_ID_PREFIX = "plan:";

function normaliseTitle(title: string): string {
  return title.trim().toLowerCase();
}

/** Plan chores the child already has on their list, matched by title. */
export function planChoresAlreadyOwned(plan: PlanChore[], existingChores: Chore[]): Set<string> {
  const owned = new Set(existingChores.map((chore) => normaliseTitle(chore.title)));
  return new Set(plan.filter((item) => owned.has(normaliseTitle(item.title))).map((i) => i.id));
}

export type PricedPlanChore = PlanChore & {
  // Pence paid each time the chore is done.
  valuePence: number;
  // Pence the chore can earn across the whole week.
  weeklyPence: number;
};

export type PricedPlan = {
  chores: PricedPlanChore[];
  weeklyBudgetPence: number;
  // What the child's current chores can already earn in a week.
  existingWeeklyPence: number;
  planWeeklyPence: number;
  totalWeeklyPence: number;
  overBudgetPence: number;
  unallocatedPence: number;
};

/**
 * Shares the child's weekly total across the plan. Chores the child already has keep their
 * amounts and count towards the total; a price the parent typed in is kept as it is.
 */
export function priceChorePlan(input: {
  childId: string;
  plan: PlanChore[];
  weeklyBudgetPence: number;
  existingChores: Chore[];
  manualValuePence?: Record<string, number>;
}): PricedPlan {
  const { childId, plan } = input;
  const weeklyBudgetPence = Math.max(0, Math.round(input.weeklyBudgetPence));
  const existing = input.existingChores.filter(
    (chore) => chore.childId === childId && (chore.value > 0 || chore.status === "pending"),
  );
  const drafts: Chore[] = plan.map((item) => ({
    id: `${PLAN_ID_PREFIX}${item.id}`,
    title: item.title,
    childId,
    day: item.days[0] ?? 0,
    days: item.days,
    frequency: item.frequency,
    rewardMode: "per_day",
    priority: item.priority,
    choreCategory: item.choreCategory,
    value: 0,
    emoji: choreEmojiValueForKey(item.iconKey),
    status: "todo",
  }));

  const manualLocks: Record<string, number> = {};
  for (const item of plan) {
    const typed = input.manualValuePence?.[item.id];
    if (typed === undefined) continue;
    manualLocks[`${PLAN_ID_PREFIX}${item.id}`] = Math.max(0, Math.round(typed)) * item.days.length;
  }

  const split = calculateChildBudgetSplit(
    [...existing, ...drafts],
    childId,
    weeklyBudgetPence,
    "unpriced_only",
    undefined,
    manualLocks,
  );
  const byId = new Map(split.allocations.map((allocation) => [allocation.choreId, allocation]));
  const chores: PricedPlanChore[] = plan.map((item) => {
    const allocation = byId.get(`${PLAN_ID_PREFIX}${item.id}`);
    return {
      ...item,
      valuePence: allocation?.newValue ?? 0,
      weeklyPence: allocation?.newWeeklyMax ?? 0,
    };
  });
  const planWeeklyPence = chores.reduce((sum, item) => sum + item.weeklyPence, 0);
  const totalWeeklyPence = split.allocatedWeeklyTotalPence;

  return {
    chores,
    weeklyBudgetPence,
    existingWeeklyPence: totalWeeklyPence - planWeeklyPence,
    planWeeklyPence,
    totalWeeklyPence,
    overBudgetPence: Math.max(0, totalWeeklyPence - weeklyBudgetPence),
    unallocatedPence: Math.max(0, weeklyBudgetPence - totalWeeklyPence),
  };
}

/** The chores to create for the child, in the shape the family actions take. */
export function chorePlanPayloads(
  childId: string,
  chores: PricedPlanChore[],
): Array<Record<string, unknown>> {
  return chores.map((item) => ({
    title: item.title,
    description: item.description,
    childId,
    value: item.valuePence,
    day: item.days[0] ?? 0,
    days: item.days,
    frequency: item.frequency,
    choreCategory: item.choreCategory,
    priority: item.priority,
    rewardMode: "per_day",
    emoji: choreEmojiValueForKey(item.iconKey),
    requirePhoto: item.requirePhoto,
  }));
}
