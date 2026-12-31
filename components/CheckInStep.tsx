'use client';

import { useState } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import {
  CheckInAdjustmentProposal,
  CheckInEntry,
  GoalItem,
  isGoalActiveFor2027,
} from '@/lib/types';
import {
  addDaysISO,
  formatFriendlyDate,
  formatShortMonthLabel,
  formatWeekRange,
  getPlanningStartISO,
  getTodayISO,
} from '@/lib/dates';
import { createId } from '@/lib/storage';

interface CheckInStepProps {
  goals: GoalItem[];
  checkIns: CheckInEntry[];
  globalWeeklyHoursBudget: number;
  onApplyCheckIn: (
    entry: CheckInEntry,
    selectedProposals: CheckInAdjustmentProposal[]
  ) => void;
  onGoToRoadmap: () => void;
  onGoToPlan: () => void;
}

export default function CheckInStep({
  goals,
  checkIns,
  globalWeeklyHoursBudget,
  onApplyCheckIn,
  onGoToRoadmap,
  onGoToPlan,
}: CheckInStepProps) {
  const plannedGoals = goals.filter(
    (g) => isGoalActiveFor2027(g) && Boolean(g.plan)
  );

  const [whatGotDone, setWhatGotDone] = useState('');
  const [whatShifted, setWhatShifted] = useState('');
  const [hoursNextWeek, setHoursNextWeek] = useState<number>(
    globalWeeklyHoursBudget
  );
  const [energyLevel, setEnergyLevel] = useState<
    'lighter' | 'steady' | 'stretched'
  >('steady');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<{
    summary: string;
    proposals: CheckInAdjustmentProposal[];
    selectedGoalIds: Record<string, boolean>;
  } | null>(null);

  function fillCompletedFromRoadmap() {
    const completedLines: string[] = [];
    for (const g of plannedGoals) {
      if (g.plan?.todayStep.done) {
        completedLines.push(g.plan.todayStep.title);
      }
      for (const t of g.plan?.weeklyTargets || []) {
        if (t.done) completedLines.push(t.title);
      }
    }
    if (completedLines.length === 0) {
      setWhatGotDone(
        'Still getting started — I made space to review my plan this week.'
      );
      return;
    }
    setWhatGotDone(completedLines.join('; '));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setReview(null);

    const todayISO = getTodayISO();
    const baseWeek = getPlanningStartISO();
    const nextWeekStart =
      todayISO >= baseWeek ? addDaysISO(baseWeek, 7) : baseWeek;

    try {
      const res = await fetch('/api/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whatGotDone,
          whatShifted,
          hoursNextWeek,
          energyLevel,
          todayDate: todayISO,
          nextWeekStart,
          activeGoals: plannedGoals.map((g) => ({
            id: g.id,
            outcome: g.outcome,
            deadline: g.deadline,
            weeklyHours: g.plan!.weeklyHours,
            milestones: g.plan!.milestones.map((m) => ({
              id: m.id,
              month: m.month,
              title: m.title,
              outcome: m.outcome,
              done: m.done,
            })),
            weeklyTargets: g.plan!.weeklyTargets.map((t) => ({
              id: t.id,
              milestoneId: t.milestoneId,
              weekStart: t.weekStart,
              title: t.title,
              hours: t.hours,
              done: t.done,
            })),
            todayStep: {
              title: g.plan!.todayStep.title,
              durationMinutes: g.plan!.todayStep.durationMinutes,
              done: g.plan!.todayStep.done,
            },
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not draft adjustments right now.');
      }

      const proposals: CheckInAdjustmentProposal[] = Array.isArray(
        data.proposals
      )
        ? data.proposals
        : [];
      const selectedGoalIds: Record<string, boolean> = {};
      for (const p of proposals) {
        selectedGoalIds[p.goalId] = true;
      }

      setReview({
        summary: String(
          data.summary || 'Here is a calmer plan for the week ahead.'
        ),
        proposals,
        selectedGoalIds,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the planning helper right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  function applySelected() {
    if (!review) return;
    const selected = review.proposals.filter(
      (p) => review.selectedGoalIds[p.goalId]
    );
    const todayISO = getTodayISO();
    const baseWeek = getPlanningStartISO();
    const nextWeekStart =
      todayISO >= baseWeek ? addDaysISO(baseWeek, 7) : baseWeek;

    const entry: CheckInEntry = {
      id: createId('checkin'),
      date: todayISO,
      weekStart: nextWeekStart,
      whatGotDone: whatGotDone.trim() || 'Quiet week',
      whatShifted: whatShifted.trim(),
      hoursNextWeek,
      energyLevel,
      summary: review.summary,
      appliedChangesCount: selected.length,
    };

    onApplyCheckIn(entry, selected);
    setReview(null);
    setWhatGotDone('');
    setWhatShifted('');
    onGoToRoadmap();
  }

  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <p className="text-xs text-[#525C57]">Step 5 · Weekly check-in</p>
        <h1
          className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1E2421]"
          style={{ textWrap: 'balance' }}
        >
          Adjust the plan to fit real life.
        </h1>
        <p className="text-[15px] sm:text-base leading-[1.6] text-[#525C57] max-w-[62ch]">
          Weeks rarely go exactly as sketched. Share what moved forward, what
          shifted, and how much time you have next week — we&apos;ll gently
          reshape your remaining roadmap.
        </p>
      </div>

      {plannedGoals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C9D0CB] bg-white/70 px-6 py-10 text-center space-y-3">
          <p className="font-display text-lg text-[#1E2421]">
            Build a goal plan first
          </p>
          <p className="text-sm text-[#525C57] max-w-md mx-auto">
            Once at least one goal has a plan, weekly check-ins will help keep
            it realistic over time.
          </p>
          <button
            type="button"
            onClick={onGoToPlan}
            className="inline-flex items-center justify-center rounded-lg bg-[#2F5D50] px-5 min-h-[44px] text-sm font-medium text-white cursor-pointer"
          >
            Go to Plan builder
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#DFE3E0] bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="checkin-done"
                className="text-sm font-medium text-[#1E2421]"
              >
                What got done this week?
              </label>
              <button
                type="button"
                onClick={fillCompletedFromRoadmap}
                className="text-xs font-medium text-[#2F5D50] hover:text-[#1E2421] underline underline-offset-4 cursor-pointer"
              >
                Pull checked items from roadmap
              </button>
            </div>
            <textarea
              id="checkin-done"
              rows={3}
              value={whatGotDone}
              onChange={(e) => setWhatGotDone(e.target.value)}
              placeholder="Even small steps or honest rest count here…"
              className="w-full rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 py-2.5 text-sm sm:text-[15px] text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="checkin-shifted"
              className="block text-sm font-medium text-[#1E2421]"
            >
              What shifted or got in the way?
            </label>
            <textarea
              id="checkin-shifted"
              rows={2}
              value={whatShifted}
              onChange={(e) => setWhatShifted(e.target.value)}
              placeholder="A busy deadline, low energy, travel, or realizing a task felt too big…"
              className="w-full rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 py-2.5 text-sm sm:text-[15px] text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
            <div className="space-y-1.5">
              <label
                htmlFor="checkin-hours"
                className="block text-sm font-medium text-[#1E2421]"
              >
                Hours available next week
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="checkin-hours"
                  type="number"
                  min={0.5}
                  max={40}
                  step={0.5}
                  value={hoursNextWeek}
                  onChange={(e) =>
                    setHoursNextWeek(
                      Math.max(0.5, Math.min(40, Number(e.target.value) || 0.5))
                    )
                  }
                  className="w-28 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums focus:bg-white focus:border-[#2F5D50] focus:outline-none"
                />
                <span className="text-sm text-[#525C57]">hrs total</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-[#1E2421]">
                How does your energy feel?
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'lighter', label: 'Lighter' },
                    { id: 'steady', label: 'Steady' },
                    { id: 'stretched', label: 'Stretched' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEnergyLevel(opt.id)}
                    className={`min-h-[42px] rounded-lg px-4 text-sm border transition-colors cursor-pointer ${
                      energyLevel === opt.id
                        ? 'bg-[#E9F0ED] border-[#2F5D50] text-[#1E2421] font-medium'
                        : 'bg-[#F6F7F6] border-transparent text-[#525C57] hover:bg-[#EDF0ED]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-[#F5F0E5] px-4 py-3 text-sm text-[#5C441A]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-6 min-h-[46px] text-sm font-medium text-white hover:bg-[#264D42] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Looking at your remaining plan…</span>
              </>
            ) : (
              <>
                <span>Suggest gentle adjustments</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      )}

      {/* Proposed Adjustments Preview */}
      {review && (
        <div className="rounded-xl border border-[#2F5D50]/35 bg-white p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <p className="text-xs text-[#2F5D50]">Proposed plan update</p>
            <p className="text-[15px] leading-relaxed text-[#1E2421]">
              {review.summary}
            </p>
          </div>

          <div className="space-y-4">
            {review.proposals.map((proposal) => {
              const checked = Boolean(review.selectedGoalIds[proposal.goalId]);
              return (
                <article
                  key={proposal.goalId}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    checked
                      ? 'border-[#DFE3E0] bg-[#F6F7F6]'
                      : 'border-[#DFE3E0] bg-white opacity-60'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setReview({
                          ...review,
                          selectedGoalIds: {
                            ...review.selectedGoalIds,
                            [proposal.goalId]: !checked,
                          },
                        })
                      }
                      aria-label={
                        checked ? 'Skip this adjustment' : 'Apply this adjustment'
                      }
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer ${
                        checked
                          ? 'bg-[#2F5D50] border-[#2F5D50] text-white'
                          : 'bg-white border-[#C9D0CB] text-transparent'
                      }`}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="font-display text-base font-medium text-[#1E2421]">
                        {proposal.goalTitle}
                      </h3>
                      <p className="text-sm text-[#525C57]">
                        {proposal.reason}
                      </p>
                    </div>
                  </div>

                  <div className="pl-12 space-y-2 text-xs sm:text-sm text-[#1E2421]">
                    {proposal.updatedTodayStep && (
                      <p>
                        <span className="text-[#525C57]">Today: </span>
                        {proposal.updatedTodayStep.title} (
                        {proposal.updatedTodayStep.durationMinutes} min)
                      </p>
                    )}
                    {proposal.weeklyTargetUpdates.map((u, idx) => (
                      <p key={idx} className="tabular-nums">
                        <span className="text-[#525C57]">
                          Week of {formatWeekRange(u.weekStart)}:{' '}
                        </span>
                        {u.title} ({u.hours} hrs)
                      </p>
                    ))}
                    {proposal.milestoneShifts.map((ms, idx) => (
                      <p key={idx} className="tabular-nums">
                        <span className="text-[#525C57]">Milestone shift: </span>
                        Move to {formatShortMonthLabel(ms.newMonth)}
                        {ms.newTitle ? ` — ${ms.newTitle}` : ''}
                      </p>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={applySelected}
              className="rounded-lg bg-[#2F5D50] px-5 min-h-[44px] text-sm font-medium text-white hover:bg-[#264D42] cursor-pointer"
            >
              Apply selected updates to Roadmap
            </button>
            <button
              type="button"
              onClick={() => setReview(null)}
              className="rounded-lg px-4 min-h-[44px] text-sm text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Past Check-ins Archive */}
      {checkIns.length > 0 && (
        <div className="border-t border-[#DFE3E0] pt-7 space-y-4">
          <h2 className="font-display text-xl font-medium text-[#1E2421]">
            Past check-ins
          </h2>
          <div className="divide-y divide-[#DFE3E0] rounded-xl border border-[#DFE3E0] bg-white">
            {checkIns.map((entry) => (
              <article key={entry.id} className="p-5 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#525C57] tabular-nums">
                  <span>{formatFriendlyDate(entry.date)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.hoursNextWeek} hrs planned</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{entry.energyLevel}</span>
                </div>
                <p className="text-sm leading-relaxed text-[#1E2421]">
                  {entry.summary}
                </p>
                {entry.whatGotDone && (
                  <p className="text-xs text-[#525C57]">
                    Noted progress: {entry.whatGotDone}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
