import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "../features/family/dashboard";
import { choreWeeklyMax, type Chore, type Family } from "../features/family/model";
import { sampleFamily } from "./sample-family";

const executeFamilyAction = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...rest }: { children: React.ReactNode; [key: string]: unknown }) => (
    <a {...rest}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));

vi.mock("../features/family/family-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../features/family/family-client")>()),
  executeFamilyAction,
}));

// A family whose first child has no chores yet, so the whole amount goes to the new plan.
const family: Family = {
  ...sampleFamily,
  state: {
    ...sampleFamily.state,
    chores: sampleFamily.state.chores.filter((c) => c.childId !== "oliver"),
  },
};

function openWizard() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Dashboard family={family} initialView="Chores" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Plan a week of chores/i }));
  return within(screen.getByRole("dialog"));
}

function answerQuestions(dialog: ReturnType<typeof within>, amount: string, perMonth = false) {
  fireEvent.click(dialog.getByRole("button", { name: /Ages 8–11/ }));
  fireEvent.click(dialog.getByRole("button", { name: /Next/ }));
  if (perMonth) fireEvent.click(dialog.getByRole("button", { name: "Per month" }));
  fireEvent.change(dialog.getByLabelText(/Pocket money per/), { target: { value: amount } });
  fireEvent.click(dialog.getByRole("button", { name: /Next/ }));
  fireEvent.click(dialog.getByRole("button", { name: "We have a dishwasher" }));
  fireEvent.click(dialog.getByRole("button", { name: /Dog/ }));
  fireEvent.click(dialog.getByRole("button", { name: "No outdoor space" }));
  fireEvent.click(dialog.getByRole("button", { name: /Next/ }));
  fireEvent.click(dialog.getByRole("button", { name: /Balanced/ }));
  fireEvent.click(dialog.getByRole("button", { name: /Show the plan/ }));
}

function weeklyTotal(chores: Array<Record<string, unknown>>): number {
  return chores.reduce((sum, chore) => sum + choreWeeklyMax(chore as unknown as Chore), 0);
}

describe("chore plan wizard", () => {
  beforeEach(() => {
    executeFamilyAction.mockReset();
    executeFamilyAction.mockResolvedValue(family);
  });

  it("adds a plan for the chosen child worth exactly the weekly amount the parent typed", async () => {
    const dialog = openWizard();
    answerQuestions(dialog, "3.50");

    expect(dialog.getByText(/can earn up to £3\.50 a week/)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: /Add \d+ chores/ }));

    await waitFor(() => expect(executeFamilyAction).toHaveBeenCalledTimes(1));
    const [, action, payload] = executeFamilyAction.mock.calls[0] as [
      Family,
      string,
      { childId: string; weeklyBudgetPence: number; chores: Array<Record<string, unknown>> },
    ];
    expect(action).toBe("apply_chore_plan");
    expect(payload.childId).toBe("oliver");
    expect(payload.weeklyBudgetPence).toBe(350);
    expect(payload.chores.length).toBeGreaterThanOrEqual(5);
    expect(payload.chores.every((c) => c["childId"] === "oliver")).toBe(true);
    expect(weeklyTotal(payload.chores)).toBe(350);
    expect(payload.chores.some((c) => /dishwasher/i.test(String(c["title"])))).toBe(true);
    expect(payload.chores.some((c) => /pet|dog/i.test(String(c["title"])))).toBe(true);
  });

  it("shares a monthly amount out as its weekly equivalent", async () => {
    const dialog = openWizard();
    answerQuestions(dialog, "26", true);

    fireEvent.click(dialog.getByRole("button", { name: /Add \d+ chores/ }));
    await waitFor(() => expect(executeFamilyAction).toHaveBeenCalledTimes(1));
    const payload = executeFamilyAction.mock.calls[0]?.[2] as {
      weeklyBudgetPence: number;
      chores: Array<Record<string, unknown>>;
    };
    expect(payload.weeklyBudgetPence).toBe(600);
    expect(weeklyTotal(payload.chores)).toBe(600);
  });

  it("leaves out a chore the parent unticks and still shares the full amount", async () => {
    const dialog = openWizard();
    answerQuestions(dialog, "3.50");

    const firstBox = dialog.getAllByRole("checkbox")[0]!;
    const before = dialog.getAllByRole("checkbox").length;
    fireEvent.click(firstBox);
    fireEvent.click(dialog.getByRole("button", { name: /Add \d+ chores/ }));

    await waitFor(() => expect(executeFamilyAction).toHaveBeenCalledTimes(1));
    const payload = executeFamilyAction.mock.calls[0]?.[2] as {
      chores: Array<Record<string, unknown>>;
    };
    expect(payload.chores.length).toBe(before - 1);
    expect(weeklyTotal(payload.chores)).toBe(350);
  });

  it("asks for a weekly total above what the child's current chores already add up to", () => {
    const current = sampleFamily.state.chores
      .filter((c) => c.childId === "amelia" && (c.value > 0 || c.status === "pending"))
      .reduce((sum, c) => sum + choreWeeklyMax(c), 0);
    expect(current).toBeGreaterThan(0);

    const dialog = openWizard();
    fireEvent.change(dialog.getByLabelText("Child"), { target: { value: "amelia" } });
    fireEvent.click(dialog.getByRole("button", { name: /Ages 8–11/ }));
    // A child with chores must first say whether the plan replaces them or adds to them.
    expect(dialog.getByRole("button", { name: /Next/ })).toBeDisabled();
    fireEvent.click(dialog.getByRole("button", { name: /Add to current chores/ }));
    fireEvent.click(dialog.getByRole("button", { name: /Next/ }));
    const amount = dialog.getByLabelText(/Pocket money per/);

    fireEvent.change(amount, { target: { value: (current / 100).toFixed(2) } });
    expect(dialog.getByRole("button", { name: /Next/ })).toBeDisabled();

    fireEvent.change(amount, { target: { value: ((current + 300) / 100).toFixed(2) } });
    expect(dialog.getByRole("button", { name: /Next/ })).toBeEnabled();
  });

  it("replaces the child's current chores and gives the plan the whole weekly amount", async () => {
    const dialog = openWizard();
    fireEvent.change(dialog.getByLabelText("Child"), { target: { value: "amelia" } });
    fireEvent.click(dialog.getByRole("button", { name: /Replace current chores with this plan/ }));
    // Below what Amelia's current chores add up to: allowed, because they are being replaced.
    answerQuestions(dialog, "1.00");

    expect(dialog.getByText(/stays? in your approvals/)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: /Replace with \d+ chores/ }));

    await waitFor(() => expect(executeFamilyAction).toHaveBeenCalledTimes(1));
    const payload = executeFamilyAction.mock.calls[0]?.[2] as {
      childId: string;
      replaceExisting: boolean;
      chores: Array<Record<string, unknown>>;
    };
    expect(payload.childId).toBe("amelia");
    expect(payload.replaceExisting).toBe(true);
    expect(weeklyTotal(payload.chores)).toBe(100);
  });

  it("keeps current chores unless the parent chooses to replace them", async () => {
    const dialog = openWizard();
    answerQuestions(dialog, "3.50");
    fireEvent.click(dialog.getByRole("button", { name: /Add \d+ chores/ }));

    await waitFor(() => expect(executeFamilyAction).toHaveBeenCalledTimes(1));
    const payload = executeFamilyAction.mock.calls[0]?.[2] as { replaceExisting: boolean };
    expect(payload.replaceExisting).toBe(false);
  });

  it("will not add a plan that leaves part of the weekly amount unshared", () => {
    const dialog = openWizard();
    answerQuestions(dialog, "3.50");

    const boxes = dialog.getAllByRole("checkbox");
    for (const box of boxes.slice(1)) fireEvent.click(box);
    fireEvent.change(dialog.getAllByRole("spinbutton")[0]!, { target: { value: "0.20" } });

    expect(dialog.getByText(/isn’t shared out yet/)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /Add 1 chore/ })).toBeDisabled();
  });

  it("will not add a plan that goes over the weekly amount", () => {
    const dialog = openWizard();
    answerQuestions(dialog, "3.50");

    const firstPrice = dialog.getAllByRole("spinbutton")[0]!;
    fireEvent.change(firstPrice, { target: { value: "5.00" } });

    expect(dialog.getByText(/over Oliver’s weekly pocket money/)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /Add \d+ chores/ })).toBeDisabled();
  });
});
