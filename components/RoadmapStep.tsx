'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  GoalItem,
  MonthlyMilestone,
  RoadmapView,
  WeeklyTarget,
  isGoalActiveFor2027,
} from '@/lib/types';
import {
  formatFriendlyDate,
  formatMonthLabel,
  formatShortMonthLabel,
  formatWeekRange,
  getMonthOptions2027,
  getPlanningStartISO,
  getTodayISO,
  getUpcomingWeeks,
  isEarlierMonth,
  isEarlierThanToday,
  isEarlierWeek,
} from '@/lib/dates';
import { createId } from '@/lib/storage';

interface RoadmapStepProps {
  goals: GoalItem[];
  view: RoadmapView;
  globalWeeklyHoursBudget: number;
  onChangeView: (view: RoadmapView) => void;
  onUpdateGoal: (id: string, patch: Partial<GoalItem>) => void;
  onGoToPlan: () => void;
  onGoToCheckIn: () => void;
}

type EditingRef =
  | { type: 'todayStep'; goalId: string; title: string; date: string; durationMinutes: number }
  | { type: 'weeklyTarget'; goalId: string; targetId: string; title: string; weekStart: string; hours: number }
  | { type: 'milestone'; goalId: string; milestoneId: string; title: string; outcome: string; month: string; estimatedHours: number };

export default function RoadmapStep({
  goals,
  view,
  globalWeeklyHoursBudget,
  onChangeView,
  onUpdateGoal,
  onGoToPlan,
  onGoToCheckIn,
}: RoadmapStepProps) {
  const [selectedGoalId, setSelectedGoalId] = useState<string>('all');
  const [editing, setEditing] = useState<EditingRef | null>(null);
  const [refreshingKey, setRefreshingKey] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [addingTarget, setAddingTarget] = useState(false);
  const [addingMilestone, setAddingMilestone] = useState(false);

  const monthOptions = useMemo(() => getMonthOptions2027(), []);
  const upcomingWeeks = useMemo(() => getUpcomingWeeks(16), []);
  const defaultWeek = upcomingWeeks[0]?.value || getPlanningStartISO();
  const [selectedWeek, setSelectedWeek] = useState<string>(defaultWeek);

  const [newTargetDraft, setNewTargetDraft] = useState({
    goalId: '',
    title: '',
    hours: 1.5,
    weekStart: defaultWeek,
  });
  const [newMilestoneDraft, setNewMilestoneDraft] = useState({
    goalId: '',
    title: '',
    outcome: '',
    month: '2027-01',
    estimatedHours: 6,
  });

  const plannedGoals = goals.filter(
    (g) => isGoalActiveFor2027(g) && Boolean(g.plan)
  );
  const visibleGoals =
    selectedGoalId === 'all'
      ? plannedGoals
      : plannedGoals.filter((g) => g.id === selectedGoalId);

  const todayISO = getTodayISO();

  // Compute distinct weeks present in plans + upcomingWeeks
  const allWeekValues = useMemo(() => {
    const set = new Set<string>(upcomingWeeks.map((w) => w.value));
    for (const g of plannedGoals) {
      for (const t of g.plan?.weeklyTargets || []) {
        if (t.weekStart) set.add(t.weekStart);
      }
    }
    return Array.from(set).sort();
  }, [plannedGoals, upcomingWeeks]);

  // All weekly targets for the selected week across visible goals
  const weekItems = useMemo(() => {
    const rows: Array<{ goal: GoalItem; target: WeeklyTarget }> = [];
    for (const goal of visibleGoals) {
      for (const target of goal.plan?.weeklyTargets || []) {
        if (target.weekStart === selectedWeek) {
          rows.push({ goal, target });
        }
      }
    }
    return rows;
  }, [visibleGoals, selectedWeek]);

  const weekHoursTotal = weekItems.reduce(
    (sum, item) => sum + (Number(item.target.hours) || 0),
    0
  );

  // All months across 2027 grouped with milestones from visible goals
  const monthGroups = useMemo(() => {
    const map = new Map<string, Array<{ goal: GoalItem; milestone: MonthlyMilestone }>>();
    for (const goal of visibleGoals) {
      for (const milestone of goal.plan?.milestones || []) {
        const key = milestone.month.slice(0, 7);
        const list = map.get(key) || [];
        list.push({ goal, milestone });
        map.set(key, list);
      }
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [visibleGoals]);

  function updatePlan(goal: GoalItem, patch: Partial<NonNullable<GoalItem['plan']>>) {
    if (!goal.plan) return;
    onUpdateGoal(goal.id, { plan: { ...goal.plan, ...patch } });
  }

  function toggleTodayDone(goal: GoalItem) {
    if (!goal.plan) return;
    updatePlan(goal, {
      todayStep: { ...goal.plan.todayStep, done: !goal.plan.todayStep.done },
    });
  }

  function moveTodayStepToToday(goal: GoalItem) {
    if (!goal.plan) return;
    updatePlan(goal, {
      todayStep: { ...goal.plan.todayStep, date: todayISO },
    });
  }

  function toggleTargetDone(goal: GoalItem, targetId: string) {
    if (!goal.plan) return;
    updatePlan(goal, {
      weeklyTargets: goal.plan.weeklyTargets.map((t) =>
        t.id === targetId ? { ...t, done: !t.done } : t
      ),
    });
  }

  function deleteTarget(goal: GoalItem, targetId: string) {
    if (!goal.plan) return;
    updatePlan(goal, {
      weeklyTargets: goal.plan.weeklyTargets.filter((t) => t.id !== targetId),
    });
  }

  function toggleMilestoneDone(goal: GoalItem, milestoneId: string) {
    if (!goal.plan) return;
    updatePlan(goal, {
      milestones: goal.plan.milestones.map((m) =>
        m.id === milestoneId ? { ...m, done: !m.done } : m
      ),
    });
  }

  function deleteMilestone(goal: GoalItem, milestoneId: string) {
    if (!goal.plan) return;
    updatePlan(goal, {
      milestones: goal.plan.milestones.filter((m) => m.id !== milestoneId),
    });
  }

  function saveEdit() {
    if (!editing) return;
    const goal = plannedGoals.find((g) => g.id === editing.goalId);
    if (!goal?.plan) return;

    if (editing.type === 'todayStep') {
      updatePlan(goal, {
        todayStep: {
          ...goal.plan.todayStep,
          title: editing.title.trim() || goal.plan.todayStep.title,
          date: editing.date || todayISO,
          durationMinutes: Math.max(5, Math.min(180, Number(editing.durationMinutes) || 20)),
        },
      });
    } else if (editing.type === 'weeklyTarget') {
      updatePlan(goal, {
        weeklyTargets: goal.plan.weeklyTargets.map((t) =>
          t.id === editing.targetId
            ? {
                ...t,
                title: editing.title.trim() || t.title,
                weekStart: editing.weekStart || t.weekStart,
                hours: Math.max(0.5, Math.min(25, Number(editing.hours) || 1)),
              }
            : t
        ),
      });
    } else {
      updatePlan(goal, {
        milestones: goal.plan.milestones.map((m) =>
          m.id === editing.milestoneId
            ? {
                ...m,
                title: editing.title.trim() || m.title,
                outcome: editing.outcome.trim(),
                month: editing.month || m.month,
                estimatedHours: Math.max(1, Number(editing.estimatedHours) || 4),
              }
            : m
        ),
      });
    }
    setEditing(null);
  }

  async function regenerateTodayStep(goal: GoalItem) {
    if (!goal.plan) return;
    const key = `today-${goal.id}`;
    setRefreshingKey(key);
    setRefreshError(null);
    try {
      const res = await fetch('/api/regenerate-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemType: 'todayStep',
          goalOutcome: goal.outcome,
          goalDeadline: goal.deadline,
          weeklyHours: goal.plan.weeklyHours,
          constraints: goal.plan.constraints,
          currentItem: {
            title: goal.plan.todayStep.title,
            durationMinutes: goal.plan.todayStep.durationMinutes,
          },
          userPreference: 'Suggest a fresh, calm, doable next step under 35 minutes.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not refresh this step.');
      updatePlan(goal, {
        todayStep: {
          ...goal.plan.todayStep,
          title: String(data.title || goal.plan.todayStep.title),
          durationMinutes: Number(data.durationMinutes) || 20,
          date: todayISO,
          done: false,
        },
      });
    } catch (err) {
      setRefreshError(
        err instanceof Error ? err.message : 'Could not refresh right now.'
      );
    } finally {
      setRefreshingKey(null);
    }
  }

  async function regenerateWeeklyTarget(goal: GoalItem, target: WeeklyTarget) {
    if (!goal.plan) return;
    const key = `target-${target.id}`;
    setRefreshingKey(key);
    setRefreshError(null);
    try {
      const res = await fetch('/api/regenerate-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemType: 'weeklyTarget',
          goalOutcome: goal.outcome,
          goalDeadline: goal.deadline,
          weeklyHours: goal.plan.weeklyHours,
          constraints: goal.plan.constraints,
          currentItem: {
            title: target.title,
            weekStart: target.weekStart,
            hours: target.hours,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not refresh target.');
      updatePlan(goal, {
        weeklyTargets: goal.plan.weeklyTargets.map((t) =>
          t.id === target.id
            ? {
                ...t,
                title: String(data.title || t.title),
                hours: Number(data.hours) || t.hours,
                done: false,
              }
            : t
        ),
      });
    } catch (err) {
      setRefreshError(
        err instanceof Error ? err.message : 'Could not refresh right now.'
      );
    } finally {
      setRefreshingKey(null);
    }
  }

  async function regenerateMilestone(goal: GoalItem, milestone: MonthlyMilestone) {
    if (!goal.plan) return;
    const key = `milestone-${milestone.id}`;
    setRefreshingKey(key);
    setRefreshError(null);
    try {
      const res = await fetch('/api/regenerate-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemType: 'milestone',
          goalOutcome: goal.outcome,
          goalDeadline: goal.deadline,
          weeklyHours: goal.plan.weeklyHours,
          constraints: goal.plan.constraints,
          currentItem: {
            title: milestone.title,
            outcome: milestone.outcome,
            month: milestone.month,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not refresh milestone.');
      updatePlan(goal, {
        milestones: goal.plan.milestones.map((m) =>
          m.id === milestone.id
            ? {
                ...m,
                title: String(data.title || m.title),
                outcome: String(data.outcome || m.outcome),
                estimatedHours: Number(data.estimatedHours) || m.estimatedHours,
              }
            : m
        ),
      });
    } catch (err) {
      setRefreshError(
        err instanceof Error ? err.message : 'Could not refresh right now.'
      );
    } finally {
      setRefreshingKey(null);
    }
  }

  function handleAddWeeklyTarget(e: React.FormEvent) {
    e.preventDefault();
    const targetGoal =
      plannedGoals.find((g) => g.id === newTargetDraft.goalId) || plannedGoals[0];
    if (!targetGoal?.plan || !newTargetDraft.title.trim()) return;

    const newItem: WeeklyTarget = {
      id: createId('wk'),
      milestoneId: targetGoal.plan.milestones[0]?.id || 'm-1',
      weekStart: newTargetDraft.weekStart || selectedWeek,
      title: newTargetDraft.title.trim(),
      hours: Math.max(0.5, Math.min(20, Number(newTargetDraft.hours) || 1)),
      done: false,
    };

    updatePlan(targetGoal, {
      weeklyTargets: [...targetGoal.plan.weeklyTargets, newItem],
    });
    setSelectedWeek(newItem.weekStart);
    setNewTargetDraft({ ...newTargetDraft, title: '' });
    setAddingTarget(false);
  }

  function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    const targetGoal =
      plannedGoals.find((g) => g.id === newMilestoneDraft.goalId) ||
      plannedGoals[0];
    if (!targetGoal?.plan || !newMilestoneDraft.title.trim()) return;

    const newItem: MonthlyMilestone = {
      id: createId('m'),
      month: newMilestoneDraft.month,
      title: newMilestoneDraft.title.trim(),
      outcome: newMilestoneDraft.outcome.trim(),
      estimatedHours: Math.max(1, Number(newMilestoneDraft.estimatedHours) || 4),
      done: false,
    };

    updatePlan(targetGoal, {
      milestones: [...targetGoal.plan.milestones, newItem].sort((a, b) =>
        a.month.localeCompare(b.month)
      ),
    });
    setNewMilestoneDraft({ ...newMilestoneDraft, title: '', outcome: '' });
    setAddingMilestone(false);
  }

  if (plannedGoals.length === 0) {
    return (
      <section className="space-y-6">
        <div className="space-y-3">
          <p className="text-xs text-[#525C57]">Your 2027 Roadmap</p>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.15] text-[#1E2421]">
            One calm roadmap for the whole year.
          </h1>
          <p className="text-[15px] sm:text-base text-[#525C57] max-w-[60ch]">
            Once you generate a plan for at least one goal, its next step for
            today, weekly targets, and monthly milestones will all live right
            here.
          </p>
        </div>
        <div className="rounded-xl border border-dashed border-[#C9D0CB] bg-white/70 px-6 py-12 text-center space-y-4">
          <p className="font-display text-lg text-[#1E2421]">
            No plans built yet
          </p>
          <button
            type="button"
            onClick={onGoToPlan}
            className="inline-flex items-center justify-center rounded-lg bg-[#2F5D50] px-6 min-h-[46px] text-sm font-medium text-white hover:bg-[#264D42] cursor-pointer"
          >
            Go to Plan builder
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-7">
      {/* Header + Segmented View Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-2">
          <p className="text-xs text-[#525C57]">2027 Roadmap · One shared plan</p>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.12] tracking-[-0.02em] text-[#1E2421]">
            {view === 'today'
              ? 'One calm step for today'
              : view === 'week'
                ? 'This week in focus'
                : 'Your year by month'}
          </h1>
        </div>

        {/* Interactive Today / Week / Month Segmented Control */}
        <div
          role="tablist"
          aria-label="Roadmap view"
          className="inline-flex items-center rounded-xl bg-[#EDF0ED] p-1 self-start md:self-auto"
        >
          {(['today', 'week', 'month'] as RoadmapView[]).map((tab) => {
            const active = view === tab;
            return (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onChangeView(tab)}
                className={`min-h-[42px] px-5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#1E2421] shadow-xs'
                    : 'text-[#525C57] hover:text-[#1E2421]'
                }`}
              >
                {tab === 'today' ? 'Today' : tab === 'week' ? 'Week' : 'Month'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Goal filter row (interactive buttons, not static pills) */}
      {plannedGoals.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#DFE3E0] pb-4">
          <button
            type="button"
            onClick={() => setSelectedGoalId('all')}
            className={`min-h-[38px] rounded-lg px-3 text-xs sm:text-sm whitespace-nowrap transition-colors cursor-pointer ${
              selectedGoalId === 'all'
                ? 'bg-[#E9F0ED] text-[#1E2421] font-medium'
                : 'text-[#525C57] hover:bg-[#EDF0ED]'
            }`}
          >
            All goals ({plannedGoals.length})
          </button>
          {plannedGoals.map((goal) => {
            const active = selectedGoalId === goal.id;
            const shortName =
              goal.title2026.length > 32
                ? `${goal.title2026.slice(0, 32)}…`
                : goal.title2026;
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => setSelectedGoalId(goal.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs sm:text-sm whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E9F0ED] text-[#1E2421] font-medium'
                    : 'text-[#525C57] hover:bg-[#EDF0ED]'
                }`}
              >
                {shortName}
              </button>
            );
          })}
        </div>
      )}

      {refreshError && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-[#F5F0E5] px-4 py-3 text-sm text-[#5C441A]">
          <span>{refreshError}</span>
          <button
            type="button"
            onClick={() => setRefreshError(null)}
            aria-label="Dismiss message"
            className="p-1 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* VIEW 1: TODAY */}
      {view === 'today' && (
        <div className="space-y-4">
          {visibleGoals.map((goal) => {
            const step = goal.plan!.todayStep;
            const earlier = !step.done && isEarlierThanToday(step.date);
            const isEditing =
              editing?.type === 'todayStep' && editing.goalId === goal.id;
            const isRefreshing = refreshingKey === `today-${goal.id}`;

            return (
              <article
                key={goal.id}
                className={`rounded-xl border border-[#DFE3E0] p-5 sm:p-6 transition-colors ${
                  step.done ? 'bg-[#F1F4F2]' : 'bg-white'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-4">
                    <p className="text-xs text-[#525C57]">
                      Edit next step · {goal.title2026}
                    </p>
                    <input
                      type="text"
                      value={editing.title}
                      onChange={(e) =>
                        setEditing({ ...editing, title: e.target.value })
                      }
                      className="w-full min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 text-sm sm:text-[15px] text-[#1E2421] focus:bg-white focus:border-[#2F5D50] focus:outline-none"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1 text-xs text-[#525C57]">
                        <span>Date</span>
                        <input
                          type="date"
                          value={editing.date}
                          onChange={(e) =>
                            setEditing({ ...editing, date: e.target.value })
                          }
                          className="w-full min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums"
                        />
                      </label>
                      <label className="block space-y-1 text-xs text-[#525C57]">
                        <span>Minutes</span>
                        <input
                          type="number"
                          min={5}
                          max={180}
                          value={editing.durationMinutes}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              durationMinutes: Number(e.target.value) || 20,
                            })
                          }
                          className="w-full min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="rounded-lg bg-[#2F5D50] px-4 min-h-[42px] text-sm font-medium text-white cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="rounded-lg px-4 min-h-[42px] text-sm text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-4">
                    <button
                      type="button"
                      onClick={() => toggleTodayDone(goal)}
                      aria-label={
                        step.done ? 'Mark step open' : 'Mark step done'
                      }
                      className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                        step.done
                          ? 'bg-[#2F5D50] border-[#2F5D50] text-white'
                          : 'bg-[#F6F7F6] border-[#C9D0CB] text-transparent hover:border-[#2F5D50]'
                      }`}
                    >
                      <Check className="h-5 w-5" aria-hidden="true" />
                    </button>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#525C57] tabular-nums">
                        <span className="truncate max-w-[260px]">
                          {goal.title2026}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{step.durationMinutes} min</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {earlier
                            ? 'From earlier · move when ready'
                            : formatFriendlyDate(step.date)}
                        </span>
                      </div>

                      <p
                        className={`font-display text-lg sm:text-xl leading-snug ${
                          step.done
                            ? 'text-[#525C57] line-through'
                            : 'text-[#1E2421]'
                        }`}
                      >
                        {step.title}
                      </p>

                      <div className="flex flex-wrap items-center gap-1 pt-1">
                        {earlier && (
                          <button
                            type="button"
                            onClick={() => moveTodayStepToToday(goal)}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 min-h-[38px] text-xs font-medium text-[#2F5D50] hover:bg-[#E9F0ED] cursor-pointer"
                          >
                            Move to today
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              type: 'todayStep',
                              goalId: goal.id,
                              title: step.title,
                              date: step.date,
                              durationMinutes: step.durationMinutes,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 min-h-[38px] text-xs text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit or move</span>
                        </button>
                        <button
                          type="button"
                          disabled={isRefreshing}
                          onClick={() => regenerateTodayStep(goal)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 min-h-[38px] text-xs text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421] disabled:opacity-60 cursor-pointer"
                        >
                          {isRefreshing ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <RefreshCw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          )}
                          <span>Fresh step</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* VIEW 2: WEEK */}
      {view === 'week' && (
        <div className="space-y-5">
          {/* Week switcher & calm hour readout */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {allWeekValues.slice(0, 8).map((wk) => {
                const active = selectedWeek === wk;
                return (
                  <button
                    key={wk}
                    type="button"
                    onClick={() => setSelectedWeek(wk)}
                    className={`min-h-[42px] rounded-lg px-3.5 text-xs sm:text-sm whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2F5D50] text-white font-medium'
                        : 'bg-white border border-[#DFE3E0] text-[#525C57] hover:text-[#1E2421] hover:bg-[#EDF0ED]'
                    }`}
                  >
                    {formatWeekRange(wk)}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setNewTargetDraft({
                  goalId:
                    selectedGoalId !== 'all'
                      ? selectedGoalId
                      : plannedGoals[0]?.id || '',
                  title: '',
                  hours: 1.5,
                  weekStart: selectedWeek,
                });
                setAddingTarget((prev) => !prev);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EDF0ED] px-4 min-h-[42px] text-sm font-medium text-[#1E2421] hover:bg-[#DFE3E0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add target</span>
            </button>
          </div>

          <p className="text-xs sm:text-sm text-[#525C57] tabular-nums">
            {formatWeekRange(selectedWeek)} · {weekHoursTotal.toFixed(1)} of{' '}
            {globalWeeklyHoursBudget.toFixed(1)} hrs/week planned
            {weekHoursTotal > globalWeeklyHoursBudget + 0.01
              ? ' — feel free to slide one target to next week'
              : ''}
          </p>

          {/* Inline Add Weekly Target Form */}
          {addingTarget && (
            <form
              onSubmit={handleAddWeeklyTarget}
              className="rounded-xl border border-[#DFE3E0] bg-white p-5 space-y-4"
            >
              <p className="text-sm font-medium text-[#1E2421]">
                Add a weekly target
              </p>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={newTargetDraft.title}
                  onChange={(e) =>
                    setNewTargetDraft({
                      ...newTargetDraft,
                      title: e.target.value,
                    })
                  }
                  placeholder="What would feel good to finish this week?"
                  className="md:col-span-5 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                />
                <select
                  value={newTargetDraft.goalId}
                  onChange={(e) =>
                    setNewTargetDraft({
                      ...newTargetDraft,
                      goalId: e.target.value,
                    })
                  }
                  className="md:col-span-3 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                >
                  {plannedGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title2026}
                    </option>
                  ))}
                </select>
                <select
                  value={newTargetDraft.weekStart}
                  onChange={(e) =>
                    setNewTargetDraft({
                      ...newTargetDraft,
                      weekStart: e.target.value,
                    })
                  }
                  className="md:col-span-2 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums"
                >
                  {allWeekValues.map((wk) => (
                    <option key={wk} value={wk}>
                      {formatWeekRange(wk)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={newTargetDraft.hours}
                  onChange={(e) =>
                    setNewTargetDraft({
                      ...newTargetDraft,
                      hours: Number(e.target.value) || 1,
                    })
                  }
                  className="md:col-span-2 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[#2F5D50] px-4 min-h-[42px] text-sm font-medium text-white cursor-pointer"
                >
                  Save target
                </button>
                <button
                  type="button"
                  onClick={() => setAddingTarget(false)}
                  className="rounded-lg px-4 min-h-[42px] text-sm text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {weekItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#C9D0CB] bg-white/60 px-6 py-10 text-center space-y-2">
              <p className="font-display text-lg text-[#1E2421]">
                Open week — room to breathe
              </p>
              <p className="text-sm text-[#525C57]">
                No targets scheduled for {formatWeekRange(selectedWeek)} yet. Add
                one above or adjust your plan with a weekly check-in.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#DFE3E0] rounded-xl border border-[#DFE3E0] bg-white overflow-hidden">
              {weekItems.map(({ goal, target }) => {
                const isEditing =
                  editing?.type === 'weeklyTarget' &&
                  editing.targetId === target.id;
                const isRefreshing = refreshingKey === `target-${target.id}`;
                const earlier = !target.done && isEarlierWeek(target.weekStart);

                return (
                  <div
                    key={target.id}
                    className={`p-4 sm:p-5 transition-colors ${
                      target.done ? 'bg-[#F4F6F5]' : 'bg-white'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <input
                          type="text"
                          value={editing.title}
                          onChange={(e) =>
                            setEditing({ ...editing, title: e.target.value })
                          }
                          className="w-full min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <select
                            value={editing.weekStart}
                            onChange={(e) =>
                              setEditing({
                                ...editing,
                                weekStart: e.target.value,
                              })
                            }
                            className="min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums"
                          >
                            {allWeekValues.map((wk) => (
                              <option key={wk} value={wk}>
                                {formatWeekRange(wk)}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0.5}
                            max={20}
                            step={0.5}
                            value={editing.hours}
                            onChange={(e) =>
                              setEditing({
                                ...editing,
                                hours: Number(e.target.value) || 1,
                              })
                            }
                            className="min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="rounded-lg bg-[#2F5D50] px-4 min-h-[40px] text-sm font-medium text-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="rounded-lg px-4 min-h-[40px] text-sm text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3.5">
                        <button
                          type="button"
                          onClick={() => toggleTargetDone(goal, target.id)}
                          aria-label={
                            target.done
                              ? 'Mark target open'
                              : 'Mark target done'
                          }
                          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                            target.done
                              ? 'bg-[#2F5D50] border-[#2F5D50] text-white'
                              : 'bg-[#F6F7F6] border-[#C9D0CB] text-transparent hover:border-[#2F5D50]'
                          }`}
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#525C57] tabular-nums">
                            <span className="truncate max-w-[240px]">
                              {goal.title2026}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{target.hours} hrs</span>
                            {earlier && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#86652C]">
                                  Still open from earlier
                                </span>
                              </>
                            )}
                          </div>
                          <p
                            className={`text-[15px] leading-snug ${
                              target.done
                                ? 'text-[#525C57] line-through'
                                : 'text-[#1E2421] font-medium'
                            }`}
                          >
                            {target.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setEditing({
                                  type: 'weeklyTarget',
                                  goalId: goal.id,
                                  targetId: target.id,
                                  title: target.title,
                                  weekStart: target.weekStart,
                                  hours: target.hours,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md px-2 min-h-[36px] text-xs text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit / move</span>
                            </button>
                            <button
                              type="button"
                              disabled={isRefreshing}
                              onClick={() => regenerateWeeklyTarget(goal, target)}
                              className="inline-flex items-center gap-1 rounded-md px-2 min-h-[36px] text-xs text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421] cursor-pointer"
                            >
                              {isRefreshing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3.5 w-3.5" />
                              )}
                              <span>Refresh</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTarget(goal, target.id)}
                              aria-label="Remove target"
                              className="inline-flex items-center rounded-md px-2 min-h-[36px] text-xs text-[#6B7570] hover:bg-[#EDF0ED] hover:text-[#1E2421] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: MONTH */}
      {view === 'month' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-[#525C57] tabular-nums">
              {monthGroups.length}{' '}
              {monthGroups.length === 1 ? 'month' : 'months'} scheduled across
              your active goals
            </p>
            <button
              type="button"
              onClick={() => {
                setNewMilestoneDraft({
                  goalId:
                    selectedGoalId !== 'all'
                      ? selectedGoalId
                      : plannedGoals[0]?.id || '',
                  title: '',
                  outcome: '',
                  month: monthGroups[0]?.[0] || '2027-01',
                  estimatedHours: 6,
                });
                setAddingMilestone((prev) => !prev);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EDF0ED] px-4 min-h-[42px] text-sm font-medium text-[#1E2421] hover:bg-[#DFE3E0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add milestone</span>
            </button>
          </div>

          {addingMilestone && (
            <form
              onSubmit={handleAddMilestone}
              className="rounded-xl border border-[#DFE3E0] bg-white p-5 space-y-3"
            >
              <p className="text-sm font-medium text-[#1E2421]">
                Add a monthly milestone
              </p>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={newMilestoneDraft.title}
                  onChange={(e) =>
                    setNewMilestoneDraft({
                      ...newMilestoneDraft,
                      title: e.target.value,
                    })
                  }
                  placeholder="Milestone title"
                  className="md:col-span-4 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                />
                <input
                  type="text"
                  value={newMilestoneDraft.outcome}
                  onChange={(e) =>
                    setNewMilestoneDraft({
                      ...newMilestoneDraft,
                      outcome: e.target.value,
                    })
                  }
                  placeholder="Short outcome description"
                  className="md:col-span-4 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                />
                <select
                  value={newMilestoneDraft.goalId}
                  onChange={(e) =>
                    setNewMilestoneDraft({
                      ...newMilestoneDraft,
                      goalId: e.target.value,
                    })
                  }
                  className="md:col-span-2 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                >
                  {plannedGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title2026}
                    </option>
                  ))}
                </select>
                <select
                  value={newMilestoneDraft.month}
                  onChange={(e) =>
                    setNewMilestoneDraft({
                      ...newMilestoneDraft,
                      month: e.target.value,
                    })
                  }
                  className="md:col-span-2 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                >
                  {monthOptions.map((m) => (
                    <option key={m.value} value={m.value}>
                      {formatShortMonthLabel(m.value)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[#2F5D50] px-4 min-h-[42px] text-sm font-medium text-white cursor-pointer"
                >
                  Save milestone
                </button>
                <button
                  type="button"
                  onClick={() => setAddingMilestone(false)}
                  className="rounded-lg px-4 min-h-[42px] text-sm text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="space-y-6">
            {monthGroups.map(([monthKey, items]) => {
              const monthHours = items.reduce(
                (sum, i) => sum + (Number(i.milestone.estimatedHours) || 0),
                0
              );
              return (
                <div key={monthKey} className="space-y-3">
                  <div className="flex items-baseline justify-between border-b border-[#DFE3E0] pb-2">
                    <h2 className="font-display text-xl font-medium text-[#1E2421]">
                      {formatMonthLabel(monthKey)}
                    </h2>
                    <span className="text-xs text-[#525C57] tabular-nums">
                      ~{monthHours} hrs across {items.length}{' '}
                      {items.length === 1 ? 'milestone' : 'milestones'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {items.map(({ goal, milestone }) => {
                      const isEditing =
                        editing?.type === 'milestone' &&
                        editing.milestoneId === milestone.id;
                      const isRefreshing =
                        refreshingKey === `milestone-${milestone.id}`;
                      const earlier =
                        !milestone.done && isEarlierMonth(milestone.month);

                      return (
                        <article
                          key={milestone.id}
                          className={`rounded-xl border border-[#DFE3E0] p-5 space-y-3 transition-colors ${
                            milestone.done ? 'bg-[#F4F6F5]' : 'bg-white'
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-3">
                              <input
                                type="text"
                                value={editing.title}
                                onChange={(e) =>
                                  setEditing({
                                    ...editing,
                                    title: e.target.value,
                                  })
                                }
                                className="w-full min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                              />
                              <textarea
                                rows={2}
                                value={editing.outcome}
                                onChange={(e) =>
                                  setEditing({
                                    ...editing,
                                    outcome: e.target.value,
                                  })
                                }
                                className="w-full rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 py-2 text-sm text-[#1E2421]"
                              />
                              <div className="grid grid-cols-2 gap-3">
                                <select
                                  value={editing.month}
                                  onChange={(e) =>
                                    setEditing({
                                      ...editing,
                                      month: e.target.value,
                                    })
                                  }
                                  className="min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421]"
                                >
                                  {monthOptions.map((m) => (
                                    <option key={m.value} value={m.value}>
                                      {formatShortMonthLabel(m.value)}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  min={1}
                                  value={editing.estimatedHours}
                                  onChange={(e) =>
                                    setEditing({
                                      ...editing,
                                      estimatedHours:
                                        Number(e.target.value) || 4,
                                    })
                                  }
                                  className="min-h-[42px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={saveEdit}
                                  className="rounded-lg bg-[#2F5D50] px-4 min-h-[40px] text-sm font-medium text-white cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditing(null)}
                                  className="rounded-lg px-4 min-h-[40px] text-sm text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start gap-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleMilestoneDone(goal, milestone.id)
                                  }
                                  aria-label={
                                    milestone.done
                                      ? 'Mark milestone open'
                                      : 'Mark milestone done'
                                  }
                                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                                    milestone.done
                                      ? 'bg-[#2F5D50] border-[#2F5D50] text-white'
                                      : 'bg-[#F6F7F6] border-[#C9D0CB] text-transparent hover:border-[#2F5D50]'
                                  }`}
                                >
                                  <Check className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#525C57] tabular-nums">
                                    <span className="truncate max-w-[200px]">
                                      {goal.title2026}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>~{milestone.estimatedHours} hrs</span>
                                    {earlier && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-[#86652C]">
                                          Ready to revisit
                                        </span>
                                      </>
                                    )}
                                  </div>
                                  <h3
                                    className={`text-[15px] sm:text-base font-medium leading-snug ${
                                      milestone.done
                                        ? 'text-[#525C57] line-through'
                                        : 'text-[#1E2421]'
                                    }`}
                                  >
                                    {milestone.title}
                                  </h3>
                                  {milestone.outcome && (
                                    <p className="text-sm text-[#525C57] leading-relaxed">
                                      {milestone.outcome}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1 pl-12">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditing({
                                      type: 'milestone',
                                      goalId: goal.id,
                                      milestoneId: milestone.id,
                                      title: milestone.title,
                                      outcome: milestone.outcome,
                                      month: milestone.month,
                                      estimatedHours: milestone.estimatedHours,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md px-2 min-h-[36px] text-xs text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421] cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Edit / move</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isRefreshing}
                                  onClick={() =>
                                    regenerateMilestone(goal, milestone)
                                  }
                                  className="inline-flex items-center gap-1 rounded-md px-2 min-h-[36px] text-xs text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421] cursor-pointer"
                                >
                                  {isRefreshing ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  )}
                                  <span>Refresh</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    deleteMilestone(goal, milestone.id)
                                  }
                                  aria-label="Remove milestone"
                                  className="inline-flex items-center rounded-md px-2 min-h-[36px] text-xs text-[#6B7570] hover:bg-[#EDF0ED] hover:text-[#1E2421] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Calm footer nudge to weekly check-in */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#DFE3E0] pt-6">
        <p className="text-sm text-[#525C57]">
          Life shifted this week? A two-minute check-in reshapes the rest of the
          plan kindly.
        </p>
        <button
          type="button"
          onClick={onGoToCheckIn}
          className="inline-flex items-center justify-center rounded-lg bg-[#EDF0ED] px-5 min-h-[44px] text-sm font-medium text-[#1E2421] hover:bg-[#DFE3E0] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Do a weekly check-in
        </button>
      </div>
    </section>
  );
}
