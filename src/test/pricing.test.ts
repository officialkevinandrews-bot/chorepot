import { describe, expect, it } from "vitest";
import { subscriptionPence, subscriptionYearlySavingPence } from "../features/family/model";

describe("parent subscription price", () => {
  it("charges £2 a month for the first child", () => {
    expect(subscriptionPence(1, "monthly")).toBe(200);
  });

  it("adds £1 a month for each additional child", () => {
    expect(subscriptionPence(2, "monthly")).toBe(300);
    expect(subscriptionPence(4, "monthly")).toBe(500);
  });

  it("charges £20 a year for the first child", () => {
    expect(subscriptionPence(1, "yearly")).toBe(2000);
  });

  it("adds £10 a year for each additional child", () => {
    expect(subscriptionPence(2, "yearly")).toBe(3000);
    expect(subscriptionPence(4, "yearly")).toBe(5000);
  });

  it("makes yearly cheaper than twelve monthly payments", () => {
    expect(subscriptionYearlySavingPence(1)).toBe(400);
    expect(subscriptionYearlySavingPence(3)).toBe(800);
  });
});
