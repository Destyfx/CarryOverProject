'use client';

import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  GoalItem,
  GoalPlan,
  isGoalActiveFor2027,
  isGoalDefined,
} from '@/lib/types';
import {
  formatFriendlyDate,
  getPlanningStartISO,
  getTodayISO,
  weeksBetween,
} from '@/lib/dates';

interface PlanStepProps {
  goals: GoalItem[];
  globalWeeklyHoursBudget: number;
  globalConstraints: string;
  onUpdateBudget: (hours: number) => void;
  onUpdateGlobalConstraints: (text: string) => void;
  onUpdateGoal: (id: string, patch: Partial<GoalItem>) => void;
  onBack: () => void;
  onOpenRoadmap: () => void;
}

interface GoalPlanDraft {
  startingPoint: string;
  weeklyHours: number;
  constraints: string;
}

export default function PlanStep({
  goals,
  globalWeeklyHoursBudget,
  globalConstraints,
  onUpdateBudget,
  onUpdateGlobalConstraints,
  onUpdateGoal,
  onBack,
  onOpenRoadmap,
}: PlanStepProps) {
  const activeGoals = goals.filter(isGoalActiveFor2027);
  const definedGoals = activeGoals.filter(isGoalDefined);

  const [drafts, setDrafts] = useState<Record<string, GoalPlanDraft>>({});
  const [loadingGoalId, setLoadingGoalId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function getDraft(goal: GoalItem): GoalPlanDraft {
    if (drafts[goal.id]) return drafts[goal.id];
    const defaultShare =
      definedGoals.length > 0
        ? Math.max(
            1,
            Math.round((globalWeeklyHoursBudget / definedGoals.length) * 2) / 2
          )
        : 2;
    return {
      startingPoint: goal.plan?.startingPoint || '',
      weeklyHours: goal.plan?.weeklyHours || defaultShare,
      constraints: goal.plan?.constraints || globalConstraints || '',
    };
  }

  function updateDraft(goal: GoalItem, patch: Partial<GoalPlanDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [goal.id]: { ...getDraft(goal), ...patch },
    }));
  }

  const totalPlannedHours = definedGoals.reduce((sum, goal) => {
    const hrs = drafts[goal.id]?.weeklyHours ?? goal.plan?.weeklyHours ?? 0;
    return sum + hrs;
  }, 0);

  const overBudget = totalPlannedHours > globalWeeklyHoursBudget + 0.01;
  const plannedGoalsCount = definedGoals.filter((g) => Boolean(g.plan)).length;

  async function generatePlan(
    goal: GoalItem,
    overrides?: { outcome?: string; deadline?: string }
  ) {
    const draft = getDraft(goal);
    const outcome = (overrides?.outcome ?? goal.outcome).trim();
    const deadline = (overrides?.deadline ?? goal.deadline).trim();

    if (!outcome || !deadline) {
      setErrors((prev) => ({
        ...prev,
        [goal.id]: 'Please add a specific outcome and date in Define first.',
      }));
      return;
    }

    setLoadingGoalId(goal.id);
    setErrors((prev) => {
      const next = { ...prev };
      delete next[goal.id];
      return next;
    });

    try {
      const planningStartWeek = getPlanningStartISO();
      const availableWeeks = weeksBetween(planningStartWeek, deadline);

      const res = await fetch('/api/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcome,
          deadline,
          startingPoint: draft.startingPoint,
          weeklyHours: draft.weeklyHours,
          constraints: draft.constraints || globalConstraints,
          whatHelped: goal.whatHelped,
          whatGotInTheWay: goal.whatGotInTheWay,
          todayDate: getTodayISO(),
          planningStartWeek,
          availableWeeks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not create a plan right now.');
      }

      onUpdateGoal(goal.id, {
        outcome,
        deadline,
        plan: data as GoalPlan,
      });
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [goal.id]:
          err instanceof Error
            ? err.message
            : 'Could not create a plan right now.',
      }));
    } finally {
      setLoadingGoalId(null);
    }
  }

  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <p className="text-xs text-[#525C57]">Step 4 of 4 · Plan</p>
        <h1
          className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1E2421]"
          style={{ textWrap: 'balance' }}
        >
          Fit your goals into real weeks.
        </h1>
        <p className="text-[15px] sm:text-base leading-[1.6] text-[#525C57] max-w-[62ch]">
          Share where you&apos;re starting from, how many hours you truly have,
          and what else fills your life. We&apos;ll draft monthly milestones,
          weekly targets, and one calm step for today — and flag gently if a
          deadline feels too tight.
        </p>
      </div>

      {/* Shared Weekly Time Budget */}
      <div className="rounded-xl border border-[#DFE3E0] bg-white p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
          <div className="md:col-span-4 space-y-1.5">
            <label
              htmlFor="global-weekly-hours"
              className="block text-xs text-[#525C57]"
            >
              Total hours available per week for goals
            </label>
            <div className="flex items-center gap-2">
              <input
                id="global-weekly-hours"
                type="number"
                min={0.5}
                max={40}
                step={0.5}
                value={globalWeeklyHoursBudget}
                onChange={(e) =>
                  onUpdateBudget(
                    Math.max(0.5, Math.min(40, Number(e.target.value) || 0.5))
                  )
                }
                className="w-28 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm font-medium text-[#1E2421] tabular-nums focus:bg-white focus:border-[#2F5D50] focus:outline-none"
              />
              <span className="text-sm text-[#525C57]">hrs / week</span>
            </div>
          </div>

          <div className="md:col-span-8 space-y-1.5">
            <label
              htmlFor="global-constraints"
              className="block text-xs text-[#525C57]"
            >
              Shared constraints (work, caregiving, travel, low-energy days)
            </label>
            <input
              id="global-constraints"
              type="text"
              value={globalConstraints}
              onChange={(e) => onUpdateGlobalConstraints(e.target.value)}
              placeholder="e.g., Weeknights are tired after 7pm; traveling most of May"
              className="w-full min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 text-sm text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none"
            />
          </div>
        </div>

        {definedGoals.length > 0 && (
          <div
            className={`rounded-lg px-4 py-3 text-sm tabular-nums ${
              overBudget
                ? 'bg-[#F5F0E5] text-[#5C441A]'
                : 'bg-[#E9F0ED] text-[#24473D]'
            }`}
          >
            {overBudget
              ? `${totalPlannedHours.toFixed(1)} of ${globalWeeklyHoursBudget.toFixed(1)} hrs/week assigned across your goals. That's a bit fuller than your budget — consider trimming a goal's weekly hours or pushing one date back.`
              : `${totalPlannedHours.toFixed(1)} of ${globalWeeklyHoursBudget.toFixed(1)} hrs/week assigned across your goals — fits comfortably inside your week.`}
          </div>
        )}
      </div>

      {/* Per-goal Plan Cards */}
      {definedGoals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C9D0CB] bg-white/60 px-6 py-10 text-center space-y-3">
          <p className="font-display text-lg text-[#1E2421]">
            Define at least one goal first
          </p>
          <p className="text-sm text-[#525C57] max-w-md mx-auto">
            Each goal needs a specific outcome and target date before we can
            build realistic milestones.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="text-sm font-medium text-[#2F5D50] underline underline-offset-4 cursor-pointer min-h-[44px] px-3"
          >
            Go back to Define
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {definedGoals.map((goal) => {
            const draft = getDraft(goal);
            const isLoading = loadingGoalId === goal.id;
            const error = errors[goal.id];
            const plan = goal.plan;

            return (
              <article
                key={goal.id}
                className="rounded-xl border border-[#DFE3E0] bg-white p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#525C57] tabular-nums">
                      <span>Target: {formatFriendlyDate(goal.deadline)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={plan ? 'text-[#2F5D50]' : 'text-[#525C57]'}>
                        {plan
                          ? `Planned (${plan.milestones.length} milestones)`
                          : 'Not planned yet'}
                      </span>
                    </div>
                    <h2 className="font-display text-lg sm:text-xl font-medium text-[#1E2421]">
                      {goal.outcome}
                    </h2>
                  </div>
                </div>

                {/* Planning Inputs */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-5 space-y-1.5">
                    <label
                      htmlFor={`start-${goal.id}`}
                      className="block text-xs text-[#525C57]"
                    >
                      Where are you starting from?
                    </label>
                    <input
                      id={`start-${goal.id}`}
                      type="text"
                      value={draft.startingPoint}
                      onChange={(e) =>
                        updateDraft(goal, { startingPoint: e.target.value })
                      }
                      placeholder="e.g., Walking 20 mins twice a week right now"
                      className="w-full min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-3 space-y-1.5">
                    <label
                      htmlFor={`hrs-${goal.id}`}
                      className="block text-xs text-[#525C57]"
                    >
                      Weekly hours for this goal
                    </label>
                    <input
                      id={`hrs-${goal.id}`}
                      type="number"
                      min={0.5}
                      max={25}
                      step={0.5}
                      value={draft.weeklyHours}
                      onChange={(e) =>
                        updateDraft(goal, {
                          weeklyHours: Math.max(
                            0.5,
                            Math.min(25, Number(e.target.value) || 0.5)
                          ),
                        })
                      }
                      className="w-full min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums focus:bg-white focus:border-[#2F5D50] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-4 space-y-1.5">
                    <label
                      htmlFor={`constraints-${goal.id}`}
                      className="block text-xs text-[#525C57]"
                    >
                      Specific constraints (optional)
                    </label>
                    <input
                      id={`constraints-${goal.id}`}
                      type="text"
                      value={draft.constraints}
                      onChange={(e) =>
                        updateDraft(goal, { constraints: e.target.value })
                      }
                      placeholder="e.g., Weekends only"
                      className="w-full min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-lg bg-[#F5F0E5] px-4 py-2.5 text-sm text-[#5C441A]">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => generatePlan(goal)}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-5 min-h-[44px] text-sm font-medium text-white hover:bg-[#264D42] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Building a realistic plan…</span>
                      </>
                    ) : plan ? (
                      <>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span>Rebuild plan</span>
                      </>
                    ) : (
                      <span>Build plan</span>
                    )}
                  </button>

                  {plan && (
                    <button
                      type="button"
                      onClick={onOpenRoadmap}
                      className="text-sm font-medium text-[#2F5D50] hover:text-[#1E2421] underline underline-offset-4 cursor-pointer min-h-[44px] px-2"
                    >
                      View in Roadmap
                    </button>
                  )}
                </div>

                {/* Realism Check & Generated Summary */}
                {plan && (
                  <div className="space-y-4 border-t border-[#DFE3E0] pt-5">
                    <div
                      className={`rounded-xl p-4 space-y-2.5 ${
                        plan.realism.isRealistic
                          ? 'bg-[#E9F0ED] text-[#1E2421]'
                          : 'bg-[#F5F0E5] text-[#1E2421]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-[#525C57] tabular-nums">
                        {plan.realism.isRealistic ? (
                          <Check
                            className="h-3.5 w-3.5 text-[#2F5D50]"
                            aria-hidden="true"
                          />
                        ) : (
                          <CalendarClock
                            className="h-3.5 w-3.5 text-[#86652C]"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {plan.realism.isRealistic
                            ? 'Pace looks realistic'
                            : 'This deadline feels tight'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Est. ~{plan.realism.estimatedTotalHours} hrs needed vs
                          ~{plan.realism.availableTotalHours} hrs available
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#1E2421]">
                        {plan.realism.summary}
                      </p>

                      {!plan.realism.isRealistic && (
                        <div className="flex flex-wrap gap-2.5 pt-1">
                          {plan.realism.suggestedDeadline && (
                            <button
                              type="button"
                              disabled={isLoading}
                              onClick={() =>
                                generatePlan(goal, {
                                  deadline: plan.realism.suggestedDeadline,
                                })
                              }
                              className="rounded-lg bg-white border border-[#86652C]/35 px-3.5 min-h-[40px] text-xs sm:text-sm font-medium text-[#1E2421] hover:bg-[#FAF7F1] transition-colors cursor-pointer"
                            >
                              Move date to{' '}
                              {formatFriendlyDate(
                                plan.realism.suggestedDeadline
                              )}{' '}
                              &amp; re-plan
                            </button>
                          )}
                          {plan.realism.suggestedScope && (
                            <button
                              type="button"
                              disabled={isLoading}
                              onClick={() =>
                                generatePlan(goal, {
                                  outcome: plan.realism.suggestedScope,
                                })
                              }
                              className="rounded-lg bg-white border border-[#86652C]/35 px-3.5 min-h-[40px] text-xs sm:text-sm font-medium text-[#1E2421] hover:bg-[#FAF7F1] transition-colors cursor-pointer"
                            >
                              Trim scope &amp; re-plan
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                      <div className="space-y-1">
                        <p className="text-xs text-[#525C57]">Next step today</p>
                        <p className="text-[#1E2421] font-medium leading-snug">
                          {plan.todayStep.title}
                        </p>
                        <p className="text-xs text-[#525C57] tabular-nums">
                          {plan.todayStep.durationMinutes} min
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-[#525C57]">Weekly rhythm</p>
                        <p className="text-[#1E2421] font-medium tabular-nums">
                          {plan.weeklyTargets.length} targets drafted
                        </p>
                        <p className="text-xs text-[#525C57] tabular-nums">
                          Capped at {plan.weeklyHours} hrs/week
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-[#525C57]">
                          Monthly milestones
                        </p>
                        <p className="text-[#1E2421] font-medium tabular-nums">
                          {plan.milestones.length} months mapped
                        </p>
                        <p className="text-xs text-[#525C57]">
                          Editable in Roadmap
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Footer Nav */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-[#DFE3E0] pt-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-medium text-[#525C57] hover:text-[#1E2421] hover:bg-[#EDF0ED] transition-colors whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Define</span>
        </button>

        <button
          type="button"
          onClick={onOpenRoadmap}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-6 min-h-[46px] text-sm font-medium text-white hover:bg-[#264D42] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>
            {plannedGoalsCount > 0
              ? 'Open my 2027 Roadmap'
              : 'Continue to Roadmap'}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
