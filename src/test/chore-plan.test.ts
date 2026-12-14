import { describe, expect, it } from "vitest";
import {
  AGE_TIERS,
  buildChorePlan,
  planChoresAlreadyOwned,
  planWeeklyBudgetPence,
  priceChorePlan,
  type AgeTier,
  type PlanAnswers,
} from "@/features/family/chore-plan";
import { STARTER_CHORES, type Chore } from "@/features/family/model";

const base: PlanAnswers = {
  ageTier: "8-11",
  washingUp: "dishwasher",
  pets: [],
  hasOutdoorSpace: false,
  weekdayPace: "balanced",
  focus: "balanced",
};
const tiers: AgeTier[] = ["4-7", "8-11", "12+"];
const titles = (answers: PlanAnswers) => buildChorePlan(answers).map((c) => c.title.toLowerCase());

describe("chore plan age groups", () => {
  it("offers the groups 4–7, 8–11 and 12+", () => {
    expect(AGE_TIERS.map((tier) => tier.id)).toEqual(["4-7", "8-11", "12+"]);
  });

  it("gives every age group its own plan of 5 to 10 chores with library icons", () => {
    const iconKeys = new Set(STARTER_CHORES.map((c) => c.key));
    const plans = tiers.map((ageTier) => buildChorePlan({ ...base, ageTier }));
    for (const plan of plans) {
      expect(plan.length).toBeGreaterThanOrEqual(5);
      expect(plan.length).toBeLessThanOrEqual(10);
      expect(plan.every((c) => iconKeys.has(c.iconKey))).toBe(true);
      expect(new Set(plan.map((c) => c.title)).size).toBe(plan.length);
    }
    expect(plans[0]?.map((c) => c.title)).not.toEqual(plans[1]?.map((c) => c.title));
    expect(plans[1]?.map((c) => c.title)).not.toEqual(plans[2]?.map((c) => c.title));
  });
});

describe("chore plan household answers", () => {
  it("suggests dishwasher chores only to homes with a dishwasher", () => {
    for (const ageTier of tiers) {
      const withDishwasher = titles({ ...base, ageTier, washingUp: "dishwasher" });
      const withSink = titles({ ...base, ageTier, washingUp: "sink" });
      expect(withDishwasher.some((t) => t.includes("dishwasher"))).toBe(true);
      expect(withSink.some((t) => t.includes("dishwasher"))).toBe(false);
    }
  });

  it("adds pet chores only when the family has pets", () => {
    for (const ageTier of tiers) {
      const noPets = buildChorePlan({ ...base, ageTier });
      const withDog = buildChorePlan({ ...base, ageTier, pets: ["dog"] });
      expect(noPets.some((c) => /pet|dog|litter|cage/i.test(c.title))).toBe(false);
      expect(withDog.some((c) => /pet|dog/i.test(c.title))).toBe(true);
    }
    expect(titles({ ...base, ageTier: "12+", pets: ["cat"] }).some((t) => t.includes("dog"))).toBe(
      false,
    );
  });

  it("adds an outdoor chore only when there is a garden", () => {
    for (const ageTier of tiers) {
      const without = buildChorePlan({ ...base, ageTier });
      const withGarden = buildChorePlan({ ...base, ageTier, hasOutdoorSpace: true });
      expect(withGarden.length).toBe(without.length + 1);
    }
  });

  it("keeps busy weekdays to quick habits and moves bigger chores to the weekend", () => {
    for (const ageTier of tiers) {
      const plan = buildChorePlan({
        ...base,
        ageTier,
        pets: ["dog", "cat"],
        hasOutdoorSpace: true,
        weekdayPace: "busy",
        focus: "family",
      });
      const longer = plan.filter((c) => !c.quick);
      expect(longer.length).toBeGreaterThan(0);
      for (const chore of longer) {
        expect(chore.days.every((d) => d >= 5)).toBe(true);
      }
    }
  });
});

describe("chore plan pocket money", () => {
  it("turns a monthly amount into a weekly one and leaves a weekly amount alone", () => {
    expect(planWeeklyBudgetPence(350, "week")).toBe(350);
    expect(planWeeklyBudgetPence(2600, "month")).toBe(600);
    expect(planWeeklyBudgetPence(2000, "month")).toBe(462);
  });

  it("shares exactly the amount the parent typed across the plan", () => {
    for (const ageTier of tiers) {
      for (const budget of [150, 350, 462, 500, 1000]) {
        const plan = buildChorePlan({ ...base, ageTier, pets: ["dog"], hasOutdoorSpace: true });
        const priced = priceChorePlan({
          childId: "kid",
          plan,
          weeklyBudgetPence: budget,
          existingChores: [],
        });
        expect(priced.totalWeeklyPence).toBe(budget);
        expect(priced.chores.every((c) => c.valuePence > 0)).toBe(true);
        expect(priced.chores.every((c) => c.weeklyPence === c.valuePence * c.days.length)).toBe(
          true,
        );
      }
    }
  });

  it("keeps a price the parent typed and re-shares the rest", () => {
    const plan = buildChorePlan(base);
    const first = plan[0]!;
    const priced = priceChorePlan({
      childId: "kid",
      plan,
      weeklyBudgetPence: 500,
      existingChores: [],
      manualValuePence: { [first.id]: 20 },
    });
    expect(priced.chores[0]?.valuePence).toBe(20);
    expect(priced.totalWeeklyPence).toBe(500);
  });

  it("counts the chores a child already has towards their weekly amount", () => {
    const existing: Chore = {
      id: "old",
      title: "Wash the car",
      childId: "kid",
      day: 5,
      value: 200,
      emoji: "🚗",
      status: "todo",
    };
    const plan = buildChorePlan(base);
    const priced = priceChorePlan({
      childId: "kid",
      plan,
      weeklyBudgetPence: 500,
      existingChores: [existing, { ...existing, id: "other", childId: "sibling" }],
    });
    expect(priced.existingWeeklyPence).toBe(200);
    expect(priced.planWeeklyPence).toBe(300);
    expect(priced.totalWeeklyPence).toBe(500);
  });

  it("spots plan chores the child already has", () => {
    const plan = buildChorePlan(base);
    const first = plan[0]!;
    const existing: Chore = {
      id: "old",
      title: `  ${first.title.toUpperCase()} `,
      childId: "kid",
      day: 0,
      value: 10,
      emoji: "🛏️",
      status: "todo",
    };
    expect([...planChoresAlreadyOwned(plan, [existing])]).toEqual([first.id]);
  });
});
