import { describe, expect, it } from "vitest";
import { shouldDeleteHousehold } from "../features/family/account-deletion";

describe("deleting an account", () => {
  it("removes the whole family only when the main parent asks for it", () => {
    expect(
      shouldDeleteHousehold({ role: "primary_parent", requested: true, otherMemberCount: 3 }),
    ).toBe(true);
    expect(
      shouldDeleteHousehold({ role: "primary_parent", requested: false, otherMemberCount: 3 }),
    ).toBe(false);
  });

  it("never lets a co-parent or child remove a family others still use", () => {
    expect(shouldDeleteHousehold({ role: "co_parent", requested: true, otherMemberCount: 2 })).toBe(
      false,
    );
    expect(shouldDeleteHousehold({ role: "child", requested: true, otherMemberCount: 2 })).toBe(
      false,
    );
  });

  it("removes a family once its last member leaves", () => {
    expect(shouldDeleteHousehold({ role: "co_parent", requested: false, otherMemberCount: 0 })).toBe(
      true,
    );
  });

  it("has no family to remove for someone who never joined one", () => {
    expect(shouldDeleteHousehold({ role: null, requested: true, otherMemberCount: 0 })).toBe(false);
  });
});
