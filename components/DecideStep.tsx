'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import {
  DECISION_LABELS,
  Decision,
  GoalItem,
  REVIEW_STATUS_LABELS,
  isGoalUnfinishedFrom2026,
} from '@/lib/types';

interface DecideStepProps {
  goals: GoalItem[];
  onUpdateGoal: (id: string, patch: Partial<GoalItem>) => void;
  onAddNew2027Goal: (title: string) => void;
  onDeleteGoal: (id: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

const DECISIONS: Array<{
  value: Decision;
  hint: string;
}> = [
  { value: 'carry-forward', hint: 'Keep the spirit as it is' },
  { value: 'revise', hint: 'Shrink or reshape for 2027' },
  { value: 'drop', hint: 'Let it go cleanly' },
];

export default function DecideStep({
  goals,
  onUpdateGoal,
  onAddNew2027Goal,
  onDeleteGoal,
  onBack,
  onContinue,
}: DecideStepProps) {
  const [newGoalTitle, setNewGoalTitle] = useState('');

  const unfinished = goals.filter(isGoalUnfinishedFrom2026);
  const unreviewed = goals.filter(
    (g) => g.origin === '2026' && !g.reviewStatus
  );
  const achieved = goals.filter(
    (g) => g.origin === '2026' && g.reviewStatus === 'achieved'
  );
  const newGoals2027 = goals.filter((g) => g.origin === 'new-2027');

  const keepingCount =
    unfinished.filter(
      (g) => g.decision === 'carry-forward' || g.decision === 'revise'
    ).length + newGoals2027.length;
  const droppedCount = unfinished.filter((g) => g.decision === 'drop').length;

  function handleAddNew(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newGoalTitle.trim();
    if (!trimmed) return;
    onAddNew2027Goal(trimmed);
    setNewGoalTitle('');
  }

  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <p className="text-xs text-[#525C57]">Step 2 of 4 · Decide</p>
        <h1
          className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1E2421]"
          style={{ textWrap: 'balance' }}
        >
          Choose what earns space in 2027.
        </h1>
        <p className="text-[15px] sm:text-base leading-[1.6] text-[#525C57] max-w-[62ch]">
          Dropping a goal makes room for what truly matters now. For each open
          goal from 2026, choose whether to carry it forward, revise it, or set it
          down cleanly.
        </p>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs sm:text-sm text-[#525C57] tabular-nums">
          <span>{keepingCount} coming into 2027</span>
          <span aria-hidden="true">·</span>
          <span>{droppedCount} set down</span>
          {achieved.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{achieved.length} completed in 2026</span>
            </>
          )}
        </div>
      </div>

      {/* Unfinished 2026 goals */}
      {unfinished.length > 0 && (
        <div className="space-y-4">
          {unfinished.map((goal) => {
            const decision = goal.decision;
            return (
              <article
                key={goal.id}
                className={`rounded-xl border p-5 sm:p-6 space-y-4 transition-colors ${
                  decision === 'drop'
                    ? 'border-[#DFE3E0] bg-[#F1F3F1]/80'
                    : 'border-[#DFE3E0] bg-white'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#525C57]">
                    <span>
                      2026 ·{' '}
                      {goal.reviewStatus
                        ? REVIEW_STATUS_LABELS[goal.reviewStatus]
                        : 'Open'}
                    </span>
                  </div>
                  <h2
                    className={`font-display text-lg sm:text-xl font-medium ${
                      decision === 'drop' ? 'text-[#525C57]' : 'text-[#1E2421]'
                    }`}
                  >
                    {goal.title2026}
                  </h2>
                  {(goal.whatHelped || goal.whatGotInTheWay) && (
                    <p className="text-sm text-[#525C57] leading-relaxed pt-1">
                      {goal.whatGotInTheWay
                        ? `What got in the way: ${goal.whatGotInTheWay}`
                        : ''}
                      {goal.whatGotInTheWay && goal.whatHelped ? ' · ' : ''}
                      {goal.whatHelped ? `What helped: ${goal.whatHelped}` : ''}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {DECISIONS.map(({ value, hint }) => {
                    const active = decision === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() =>
                          onUpdateGoal(goal.id, { decision: value })
                        }
                        className={`text-left rounded-lg border px-4 py-3 min-h-[56px] transition-colors cursor-pointer ${
                          active
                            ? value === 'carry-forward'
                              ? 'bg-[#E9F0ED] border-[#2F5D50] text-[#1E2421]'
                              : value === 'revise'
                                ? 'bg-[#F5F0E5] border-[#86652C]/50 text-[#1E2421]'
                                : 'bg-[#EDF0ED] border-[#6B7570] text-[#1E2421]'
                            : 'bg-[#F6F7F6] border-transparent text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421]'
                        }`}
                      >
                        <div className="text-sm font-medium">
                          {DECISION_LABELS[value]}
                        </div>
                        <div className="text-xs text-[#525C57] mt-0.5">
                          {hint}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {decision === 'drop' && (
                  <p className="text-xs text-[#525C57]">
                    Thank you for noticing what no longer fits. It stays quietly
                    in your review archive — nothing to keep up with.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {unfinished.length === 0 && unreviewed.length === 0 && (
        <div className="rounded-xl border border-dashed border-[#C9D0CB] bg-white/60 px-6 py-8 text-center">
          <p className="font-display text-lg text-[#1E2421]">
            No unfinished 2026 goals waiting here
          </p>
          <p className="text-sm text-[#525C57] mt-1">
            You can head back to Review anytime, or add a fresh goal for 2027
            below.
          </p>
        </div>
      )}

      {unreviewed.length > 0 && (
        <p className="text-sm text-[#525C57]">
          Note: {unreviewed.length}{' '}
          {unreviewed.length === 1 ? 'goal' : 'goals'} from 2026 still{' '}
          {unreviewed.length === 1 ? 'needs' : 'need'} a status in Review before
          appearing here.
        </p>
      )}

      {/* Optional fresh 2027 goals */}
      <div className="space-y-4 border-t border-[#DFE3E0] pt-8">
        <div>
          <h2 className="font-display text-xl font-medium text-[#1E2421]">
            Add a fresh 2027 goal
          </h2>
          <p className="text-sm text-[#525C57] mt-1">
            Optional — add something new you feel genuinely ready to focus on.
          </p>
        </div>

        <form
          onSubmit={handleAddNew}
          className="flex flex-col sm:flex-row gap-3 rounded-xl border border-[#DFE3E0] bg-white p-4"
        >
          <label htmlFor="new-2027-goal" className="sr-only">
            Add a new 2027 goal
          </label>
          <input
            id="new-2027-goal"
            type="text"
            value={newGoalTitle}
            onChange={(e) => setNewGoalTitle(e.target.value)}
            placeholder="A fresh goal or broad intention for 2027…"
            className="flex-1 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 text-sm sm:text-[15px] text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newGoalTitle.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#EDF0ED] px-5 min-h-[44px] text-sm font-medium text-[#1E2421] hover:bg-[#DFE3E0] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add for 2027</span>
          </button>
        </form>

        {newGoals2027.length > 0 && (
          <ul className="divide-y divide-[#DFE3E0] rounded-xl border border-[#DFE3E0] bg-white">
            {newGoals2027.map((g) => (
              <li
                key={g.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm sm:text-[15px] font-medium text-[#1E2421] truncate">
                    {g.title2026}
                  </p>
                  <p className="text-xs text-[#525C57]">New for 2027</p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteGoal(g.id)}
                  aria-label={`Remove ${g.title2026}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B7570] hover:bg-[#EDF0ED] hover:text-[#1E2421] shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Quiet achieved 2026 reflection */}
      {achieved.length > 0 && (
        <div className="border-t border-[#DFE3E0] pt-6">
          <p className="text-xs text-[#525C57] mb-2">
            Completed in 2026 · Resting here
          </p>
          <ul className="space-y-1.5">
            {achieved.map((g) => (
              <li
                key={g.id}
                className="text-sm text-[#525C57] flex items-center gap-2"
              >
                <span className="text-[#2F5D50]" aria-hidden="true">
                  ✓
                </span>
                <span>{g.title2026}</span>
              </li>
            ))}
          </ul>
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
          <span>Back to Review</span>
        </button>

        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-6 min-h-[46px] text-sm font-medium text-white hover:bg-[#264D42] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Continue to Define</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
