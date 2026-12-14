import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ChoreIcon } from "./chore-icon";
import {
  AGE_TIERS,
  buildChorePlan,
  chorePlanPayloads,
  planChoresAlreadyOwned,
  planWeeklyBudgetPence,
  priceChorePlan,
  type AgeTier,
  type BudgetPeriod,
  type PetKind,
  type PlanChore,
  type PlanFocus,
  type WashingUp,
  type WeekdayPace,
} from "./chore-plan";
import { choreEmojiValueForKey, days, money, type Chore, type Member } from "./model";

export type ChorePlanSubmission = {
  childId: string;
  weeklyBudgetPence: number;
  /** Clear the child's current chores when the plan is added. */
  replaceExisting: boolean;
  chores: Array<Record<string, unknown>>;
};

const STEP_TITLES = [
  "Who is this plan for?",
  "How much pocket money?",
  "About your home",
  "Your family's week",
  "Check the plan",
];

// Quick picks only; the parent can type any amount.
const BUDGET_PICKS: Record<AgeTier, Record<BudgetPeriod, number[]>> = {
  "4-7": { week: [100, 150, 200], month: [500, 800, 1000] },
  "8-11": { week: [250, 350, 500], month: [1000, 1500, 2000] },
  "12+": { week: [500, 750, 1000], month: [2000, 3000, 4000] },
};

const PET_OPTIONS: Array<{ id: PetKind; label: string }> = [
  { id: "dog", label: "🐶 Dog" },
  { id: "cat", label: "🐱 Cat" },
  { id: "small", label: "🐹 Small pet or fish" },
];

const MIN_WEEKLY_PENCE = 50;

function scheduleLabel(chore: PlanChore): string {
  const key = chore.days.join(",");
  if (chore.days.length === 7) return "Every day";
  if (key === "0,1,2,3,4") return "Mon to Fri";
  if (key === "0,1,2,3,6") return "Sun to Thu (school nights)";
  return chore.days.map((d) => days[d] ?? "").join(", ");
}

function parsePence(text: string): number | undefined {
  if (text.trim() === "") return undefined;
  const pounds = Number(text);
  if (!Number.isFinite(pounds) || pounds < 0) return undefined;
  return Math.round(pounds * 100);
}

function Choice({
  active,
  onClick,
  title,
  detail,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  detail?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`mode-card ${active ? "active" : ""}`}
      onClick={onClick}
    >
      <div>
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
      </div>
    </button>
  );
}

export function ChorePlanWizard({
  open,
  onOpenChange,
  childMembers,
  chores,
  savedBudgets,
  busy,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  childMembers: Member[];
  chores: Chore[];
  savedBudgets?: Record<string, number> | undefined;
  busy: boolean;
  onApply: (plan: ChorePlanSubmission) => Promise<boolean>;
}) {
  const [step, setStep] = useState(0);
  const [childId, setChildId] = useState("");
  const [ageTier, setAgeTier] = useState<AgeTier | null>(null);
  const [amountStr, setAmountStr] = useState("");
  const [period, setPeriod] = useState<BudgetPeriod>("week");
  const [washingUp, setWashingUp] = useState<WashingUp | null>(null);
  const [pets, setPets] = useState<PetKind[]>([]);
  const [hasOutdoorSpace, setHasOutdoorSpace] = useState<boolean | null>(null);
  const [weekdayPace, setWeekdayPace] = useState<WeekdayPace | null>(null);
  const [focus, setFocus] = useState<PlanFocus>("balanced");
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const [manualText, setManualText] = useState<Record<string, string>>({});
  // Only asked when the child already has chores: start again, or add to them.
  const [replace, setReplace] = useState<boolean | null>(null);

  const firstChildId = childMembers[0]?.id ?? "";
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setChildId(firstChildId);
    setAgeTier(null);
    setAmountStr("");
    setPeriod("week");
    setWashingUp(null);
    setPets([]);
    setHasOutdoorSpace(null);
    setWeekdayPace(null);
    setFocus("balanced");
    setSkipped({});
    setManualText({});
  }, [open, firstChildId]);

  const child = childMembers.find((m) => m.id === childId);
  const childName = child?.name ?? "your child";
  const currentChores = useMemo(
    () => chores.filter((c) => c.childId === childId),
    [chores, childId],
  );
  const hasCurrentChores = currentChores.length > 0;
  const replacing = hasCurrentChores && replace === true;
  const awaitingApprovalCount = currentChores.filter((c) => c.status === "pending").length;
  // When replacing, the whole amount goes to the new plan and nothing counts as already owned.
  const childChores = useMemo(() => (replacing ? [] : currentChores), [replacing, currentChores]);

  useEffect(() => {
    if (open) setReplace(null);
  }, [open, childId]);
  const savedBudget = savedBudgets?.[childId];

  // Start from the amount already saved for this child, when there is one.
  useEffect(() => {
    if (!open) return;
    if (typeof savedBudget === "number" && savedBudget > 0) {
      setAmountStr((savedBudget / 100).toFixed(2));
      setPeriod("week");
    } else {
      setAmountStr("");
    }
  }, [open, childId, savedBudget]);

  const amountPence = parsePence(amountStr) ?? 0;
  const weeklyBudgetPence = planWeeklyBudgetPence(amountPence, period);

  const plan = useMemo(
    () =>
      ageTier && washingUp && hasOutdoorSpace !== null && weekdayPace
        ? buildChorePlan({ ageTier, washingUp, pets, hasOutdoorSpace, weekdayPace, focus })
        : [],
    [ageTier, washingUp, pets, hasOutdoorSpace, weekdayPace, focus],
  );
  const owned = useMemo(() => planChoresAlreadyOwned(plan, childChores), [plan, childChores]);
  const chosen = plan.filter((item) => !owned.has(item.id) && !skipped[item.id]);

  const manualValuePence: Record<string, number> = {};
  for (const item of chosen) {
    const typed = parsePence(manualText[item.id] ?? "");
    if (typed !== undefined) manualValuePence[item.id] = typed;
  }
  const priced = priceChorePlan({
    childId,
    plan: chosen,
    weeklyBudgetPence,
    existingChores: childChores,
    manualValuePence,
  });
  const pricedById = new Map(priced.chores.map((item) => [item.id, item]));
  // What the child's current chores already add up to; the weekly total has to leave room.
  const existingWeeklyPence = priceChorePlan({
    childId,
    plan: [],
    weeklyBudgetPence,
    existingChores: childChores,
  }).existingWeeklyPence;
  const minWeeklyPence = existingWeeklyPence + MIN_WEEKLY_PENCE;
  const unpaidCount = priced.chores.filter((item) => item.valuePence <= 0).length;

  const stepReady =
    step === 0
      ? Boolean(child && ageTier && (!hasCurrentChores || replace !== null))
      : step === 1
        ? weeklyBudgetPence >= minWeeklyPence
        : step === 2
          ? washingUp !== null && hasOutdoorSpace !== null
          : step === 3
            ? weekdayPace !== null
            : chosen.length > 0 &&
              priced.overBudgetPence === 0 &&
              priced.unallocatedPence === 0 &&
              unpaidCount === 0;

  function togglePet(pet: PetKind) {
    setPets((prev) => {
      const next = prev.includes(pet) ? prev.filter((p) => p !== pet) : [...prev, pet];
      if (next.length === 0 && focus === "pets") setFocus("balanced");
      return next;
    });
  }

  async function apply() {
    if (!child || !stepReady) return;
    const saved = await onApply({
      childId,
      weeklyBudgetPence,
      replaceExisting: replacing,
      chores: chorePlanPayloads(childId, priced.chores),
    });
    if (saved) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="family-dialog family-dialog-wide">
        <DialogHeader>
          <DialogTitle>{STEP_TITLES[step] ?? ""}</DialogTitle>
          <DialogDescription>
            Step {step + 1} of {STEP_TITLES.length} · A week of chores to suit {childName}
          </DialogDescription>
        </DialogHeader>

        <div className="dialog-form min-w-0">
          {step === 0 && (
            <>
              {childMembers.length > 1 && (
                <label>
                  Child
                  <select value={childId} onChange={(e) => setChildId(e.target.value)}>
                    {childMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div>
                <div className="text-sm font-semibold">How old is {childName}?</div>
                <div className="mode-toggle-grid sm:grid-cols-3!">
                  {AGE_TIERS.map((tier) => (
                    <Choice
                      key={tier.id}
                      active={ageTier === tier.id}
                      onClick={() => setAgeTier(tier.id)}
                      title={tier.label}
                      detail={`${tier.name} — ${tier.description}`}
                    />
                  ))}
                </div>
              </div>
              {hasCurrentChores && (
                <div>
                  <div className="text-sm font-semibold">
                    {childName} already has {currentChores.length}{" "}
                    {currentChores.length === 1 ? "chore" : "chores"}. What should happen to{" "}
                    {currentChores.length === 1 ? "it" : "them"}?
                  </div>
                  <div className="mode-toggle-grid">
                    <Choice
                      active={replace === true}
                      onClick={() => setReplace(true)}
                      title="Replace current chores with this plan"
                      detail="Start again from an empty week. Nothing is removed until you add the plan at the end."
                    />
                    <Choice
                      active={replace === false}
                      onClick={() => setReplace(false)}
                      title="Add to current chores"
                      detail="Current chores stay and keep their amounts."
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {step === 1 && ageTier && (
            <>
              <div>
                <div className="text-sm font-semibold">
                  How much can {childName} earn if every chore gets done?
                </div>
                <div className="mode-toggle-grid">
                  <Choice
                    active={period === "week"}
                    onClick={() => setPeriod("week")}
                    title="Per week"
                  />
                  <Choice
                    active={period === "month"}
                    onClick={() => setPeriod("month")}
                    title="Per month"
                  />
                </div>
              </div>
              <label>
                Pocket money per {period} (£)
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.05"
                  placeholder="0.00"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {BUDGET_PICKS[ageTier][period].map((pence) => (
                  <Button
                    key={pence}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAmountStr((pence / 100).toFixed(2))}
                  >
                    {money(pence)}
                  </Button>
                ))}
              </div>
              {existingWeeklyPence > 0 && (
                <div className="over-budget-warning text-sm">
                  {childName}’s current chores already add up to {money(existingWeeklyPence)} a week
                  and keep their amounts. Enter the total for the whole week — anything above{" "}
                  {money(existingWeeklyPence)} is shared across the new chores.
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {period === "month" && weeklyBudgetPence > 0
                  ? `That is about ${money(weeklyBudgetPence)} a week. `
                  : ""}
                {weeklyBudgetPence > 0 && weeklyBudgetPence < minWeeklyPence
                  ? `Please choose at least ${money(minWeeklyPence)} a week. `
                  : ""}
                You can change this amount whenever you like with “Auto-split budget”, which
                re-shares one total across all of {childName}’s chores.
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <div className="text-sm font-semibold">How do you do the washing up?</div>
                <div className="mode-toggle-grid">
                  <Choice
                    active={washingUp === "dishwasher"}
                    onClick={() => setWashingUp("dishwasher")}
                    title="We have a dishwasher"
                  />
                  <Choice
                    active={washingUp === "sink"}
                    onClick={() => setWashingUp("sink")}
                    title="We wash up in the sink"
                  />
                </div>
              </div>
              <div>
                <div className="text-sm font-semibold">Any pets? Pick all that apply.</div>
                <div className="mode-toggle-grid">
                  {PET_OPTIONS.map((pet) => (
                    <Choice
                      key={pet.id}
                      active={pets.includes(pet.id)}
                      onClick={() => togglePet(pet.id)}
                      title={pet.label}
                    />
                  ))}
                  <Choice
                    active={pets.length === 0}
                    onClick={() => {
                      setPets([]);
                      if (focus === "pets") setFocus("balanced");
                    }}
                    title="No pets"
                  />
                </div>
              </div>
              <div>
                <div className="text-sm font-semibold">Do you have a garden, patio or yard?</div>
                <div className="mode-toggle-grid">
                  <Choice
                    active={hasOutdoorSpace === true}
                    onClick={() => setHasOutdoorSpace(true)}
                    title="Yes, we have outdoor space"
                  />
                  <Choice
                    active={hasOutdoorSpace === false}
                    onClick={() => setHasOutdoorSpace(false)}
                    title="No outdoor space"
                  />
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <div className="text-sm font-semibold">How busy are weekday evenings?</div>
                <div className="mode-toggle-grid">
                  <Choice
                    active={weekdayPace === "busy"}
                    onClick={() => setWeekdayPace("busy")}
                    title="🎒 Busy"
                    detail="Clubs, sport and homework — quick habits on weekdays, bigger chores at the weekend"
                  />
                  <Choice
                    active={weekdayPace === "balanced"}
                    onClick={() => setWeekdayPace("balanced")}
                    title="⚖️ Balanced"
                    detail="There is time for a proper chore on weekday evenings"
                  />
                </div>
              </div>
              <div>
                <div className="text-sm font-semibold">What should {childName} practise most?</div>
                <div className="mode-toggle-grid">
                  <Choice
                    active={focus === "balanced"}
                    onClick={() => setFocus("balanced")}
                    title="⚖️ A bit of everything"
                  />
                  <Choice
                    active={focus === "own_space"}
                    onClick={() => setFocus("own_space")}
                    title="🧹 Looking after their own space"
                    detail="Bedroom, bed, clothes and school kit"
                  />
                  <Choice
                    active={focus === "family"}
                    onClick={() => setFocus("family")}
                    title="🍽️ Helping the whole family"
                    detail="Kitchen, table, bins and shared rooms"
                  />
                  {pets.length > 0 && (
                    <Choice
                      active={focus === "pets"}
                      onClick={() => setFocus("pets")}
                      title="🐾 Caring for pets"
                    />
                  )}
                </div>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <p className="text-sm text-muted-foreground">
                Untick anything that doesn’t suit {childName}, or type your own amount for a chore
                and the rest is shared out again.
              </p>
              <div className="starter-scroll">
                {plan.map((item) => {
                  const isOwned = owned.has(item.id);
                  const selected = !isOwned && !skipped[item.id];
                  const pricedItem = pricedById.get(item.id);
                  const typed = manualText[item.id];
                  return (
                    <div key={item.id} className={`starter-row ${selected ? "selected" : ""}`}>
                      <label className="starter-check">
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={isOwned}
                          onChange={(e) =>
                            setSkipped((prev) => ({ ...prev, [item.id]: !e.target.checked }))
                          }
                        />
                        <ChoreIcon
                          chore={{ title: item.title, emoji: choreEmojiValueForKey(item.iconKey) }}
                          className="starter-chore-icon"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold">{item.title}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {isOwned ? "Already on the list" : scheduleLabel(item)}
                            {item.requirePhoto && !isOwned && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-primary">
                                <Camera size={10} /> Photo proof
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                      {selected && pricedItem && (
                        <div className="starter-controls">
                          <div className="starter-price">
                            <span>£</span>
                            <input
                              type="number"
                              min="0"
                              step="0.05"
                              aria-label={`${item.title} amount each time`}
                              value={typed ?? (pricedItem.valuePence / 100).toFixed(2)}
                              onChange={(e) =>
                                setManualText((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                            />
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            {item.days.length > 1
                              ? `× ${item.days.length} = ${money(pricedItem.weeklyPence)}`
                              : "a week"}
                          </span>
                          {typed !== undefined && (
                            <button
                              type="button"
                              className="text-muted-foreground"
                              aria-label={`Reset ${item.title} amount`}
                              onClick={() =>
                                setManualText((prev) => {
                                  const next = { ...prev };
                                  delete next[item.id];
                                  return next;
                                })
                              }
                            >
                              <RotateCcw size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="budget-split-child" data-testid="plan-summary">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="text-sm">
                    {childName} can earn up to {money(priced.totalWeeklyPence)} a week
                  </strong>
                  <span className="text-xs text-muted-foreground">
                    Weekly pocket money: {money(weeklyBudgetPence)}
                  </span>
                </div>
                {priced.existingWeeklyPence > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {money(priced.existingWeeklyPence)} of that comes from chores already on{" "}
                    {childName}’s list; these new chores add {money(priced.planWeeklyPence)}.
                  </p>
                )}
              </div>

              {replacing && (
                <div className="over-budget-warning text-sm">
                  Adding this plan removes {childName}’s {currentChores.length} current{" "}
                  {currentChores.length === 1 ? "chore" : "chores"}.
                  {awaitingApprovalCount > 0 &&
                    ` ${awaitingApprovalCount === 1 ? "1 finished chore stays" : `${awaitingApprovalCount} finished chores stay`} in your approvals so the pocket money can still be paid.`}
                </div>
              )}

              {priced.unallocatedPence > 0 && priced.overBudgetPence === 0 && chosen.length > 0 && (
                <div className="over-budget-warning text-sm">
                  {money(priced.unallocatedPence)} of {childName}’s weekly pocket money isn’t shared
                  out yet. Raise an amount, reset one you typed, tick another chore, or go back and
                  lower the total.
                </div>
              )}

              {priced.overBudgetPence > 0 && (
                <div className="over-budget-warning text-sm">
                  This is {money(priced.overBudgetPence)} over {childName}’s weekly pocket money.
                  Lower an amount, untick a chore, or go back and raise the total.
                </div>
              )}
              {priced.overBudgetPence === 0 && unpaidCount > 0 && (
                <div className="over-budget-warning text-sm">
                  {unpaidCount === 1 ? "One chore has" : `${unpaidCount} chores have`} no pocket
                  money left to share. Untick a chore, lower another amount, or go back and raise
                  the total.
                </div>
              )}
            </>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-1">
            {step > 0 ? (
              <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}>
                <ArrowLeft size={15} /> Back
              </Button>
            ) : (
              <span />
            )}
            {step < STEP_TITLES.length - 1 ? (
              <Button type="button" disabled={!stepReady} onClick={() => setStep(step + 1)}>
                {step === STEP_TITLES.length - 2 ? (
                  <>
                    <Sparkles size={15} /> Show the plan
                  </>
                ) : (
                  <>
                    Next <ArrowRight size={15} />
                  </>
                )}
              </Button>
            ) : (
              <Button type="button" disabled={!stepReady || busy} onClick={() => void apply()}>
                <Check size={15} /> {replacing ? "Replace with" : "Add"} {chosen.length}{" "}
                {chosen.length === 1 ? "chore" : "chores"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
