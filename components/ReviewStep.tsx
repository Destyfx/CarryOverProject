'use client';

import { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import {
  GoalItem,
  REVIEW_STATUS_LABELS,
  ReviewStatus,
} from '@/lib/types';

interface ReviewStepProps {
  goals: GoalItem[];
  onAddGoal: (title: string) => void;
  onUpdateGoal: (id: string, patch: Partial<GoalItem>) => void;
  onDeleteGoal: (id: string) => void;
  onLoadExamples: () => void;
  onContinue: () => void;
}

const STATUS_OPTIONS: ReviewStatus[] = [
  'achieved',
  'partly',
  'not-started',
  'no-longer-important',
];

export default function ReviewStep({
  goals,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onLoadExamples,
  onContinue,
}: ReviewStepProps) {
  const [newTitle, setNewTitle] = useState('');

  const goals2026 = goals.filter((g) => g.origin === '2026');
  const achievedCount = goals2026.filter(
    (g) => g.reviewStatus === 'achieved'
  ).length;
  const unfinishedCount = goals2026.filter(
    (g) => g.reviewStatus && g.reviewStatus !== 'achieved'
  ).length;
  const unreviewedCount = goals2026.filter((g) => !g.reviewStatus).length;

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onAddGoal(trimmed);
    setNewTitle('');
  }

  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <p className="text-xs text-[#525C57]">Step 1 of 4 · Review 2026</p>
        <h1
          className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1E2421]"
          style={{ textWrap: 'balance' }}
        >
          Look back on 2026 gently.
        </h1>
        <p className="text-[15px] sm:text-base leading-[1.6] text-[#525C57] max-w-[62ch]">
          Add the goals you set for 2026, mark where each one landed, and jot down
          what helped or got in the way. Honesty matters more than perfection.
        </p>

        {goals2026.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs sm:text-sm text-[#525C57] tabular-nums">
            <span>
              {goals2026.length} {goals2026.length === 1 ? 'goal' : 'goals'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{achievedCount} achieved</span>
            <span aria-hidden="true">·</span>
            <span>{unfinishedCount} open</span>
            {unreviewedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{unreviewedCount} waiting to mark</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Add 2026 Goal Form */}
      <form
        onSubmit={handleAdd}
        className="flex flex-col sm:flex-row gap-3 rounded-xl border border-[#DFE3E0] bg-white p-4"
      >
        <label htmlFor="new-2026-goal" className="sr-only">
          Add a 2026 goal
        </label>
        <input
          id="new-2026-goal"
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a 2026 goal (e.g., Run regularly, Finish portfolio)…"
          className="flex-1 min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 text-sm sm:text-[15px] text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newTitle.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-5 min-h-[44px] text-sm font-medium text-white hover:bg-[#264D42] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add goal</span>
        </button>
      </form>

      {/* Goals List */}
      {goals2026.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C9D0CB] bg-white/60 px-6 py-12 text-center">
          <p className="font-display text-lg text-[#1E2421] mb-2">
            Start with one goal from 2026
          </p>
          <p className="text-sm text-[#525C57] max-w-md mx-auto mb-5">
            Even two or three honest entries are enough. You can also explore with
            a few sample goals and edit or remove them anytime.
          </p>
          <button
            type="button"
            onClick={onLoadExamples}
            className="text-sm font-medium text-[#2F5D50] underline underline-offset-4 hover:text-[#1E2421] cursor-pointer min-h-[44px] px-3"
          >
            Load example 2026 goals
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {goals2026.map((goal) => {
            const status = goal.reviewStatus;
            return (
              <article
                key={goal.id}
                className="rounded-xl border border-[#DFE3E0] bg-white p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <label htmlFor={`title-${goal.id}`} className="sr-only">
                      Goal title
                    </label>
                    <input
                      id={`title-${goal.id}`}
                      type="text"
                      value={goal.title2026}
                      onChange={(e) =>
                        onUpdateGoal(goal.id, { title2026: e.target.value })
                      }
                      className="w-full font-display text-lg sm:text-xl font-medium text-[#1E2421] bg-transparent border-b border-transparent hover:border-[#DFE3E0] focus:border-[#2F5D50] focus:outline-none pb-1"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(goal.id)}
                    aria-label={`Remove ${goal.title2026}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B7570] hover:bg-[#EDF0ED] hover:text-[#1E2421] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Status Selector */}
                <div className="space-y-2">
                  <p className="text-xs text-[#525C57]">How did it go?</p>
                  <div className="flex flex-wrap gap-2">
                    {STATUS_OPTIONS.map((option) => {
                      const active = status === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() =>
                            onUpdateGoal(goal.id, { reviewStatus: option })
                          }
                          className={`min-h-[42px] rounded-lg px-3.5 text-sm transition-colors whitespace-nowrap cursor-pointer border ${
                            active
                              ? option === 'achieved'
                                ? 'bg-[#E9F0ED] border-[#2F5D50] text-[#1E2421] font-medium'
                                : option === 'no-longer-important'
                                  ? 'bg-[#EDF0ED] border-[#6B7570] text-[#1E2421] font-medium'
                                  : 'bg-[#F5F0E5] border-[#86652C]/50 text-[#1E2421] font-medium'
                              : 'bg-[#F6F7F6] border-transparent text-[#525C57] hover:bg-[#EDF0ED] hover:text-[#1E2421]'
                          }`}
                        >
                          {REVIEW_STATUS_LABELS[option]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Reflection Fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`helped-${goal.id}`}
                      className="block text-xs text-[#525C57]"
                    >
                      What helped?
                    </label>
                    <textarea
                      id={`helped-${goal.id}`}
                      rows={2}
                      value={goal.whatHelped || ''}
                      onChange={(e) =>
                        onUpdateGoal(goal.id, { whatHelped: e.target.value })
                      }
                      placeholder="A habit, a person, a calmer schedule…"
                      className="w-full rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 py-2.5 text-sm text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none resize-y"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`blocker-${goal.id}`}
                      className="block text-xs text-[#525C57]"
                    >
                      What got in the way?
                    </label>
                    <textarea
                      id={`blocker-${goal.id}`}
                      rows={2}
                      value={goal.whatGotInTheWay || ''}
                      onChange={(e) =>
                        onUpdateGoal(goal.id, {
                          whatGotInTheWay: e.target.value,
                        })
                      }
                      placeholder="Too big a scope, busy season, unclear first step…"
                      className="w-full rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 py-2.5 text-sm text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none resize-y"
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Footer Navigation Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#DFE3E0] pt-6">
        <p className="text-sm text-[#525C57]">
          {goals2026.length === 0
            ? 'You can also skip ahead to add fresh 2027 goals.'
            : achievedCount > 0
              ? `Celebrate the ${achievedCount} you finished — we'll focus next on what's still open.`
              : 'Ready whenever you want to decide what comes with you.'}
        </p>
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-6 min-h-[46px] text-sm font-medium text-white hover:bg-[#264D42] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Continue to Decide</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
