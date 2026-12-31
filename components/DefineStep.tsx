'use client';

import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Loader2,
  X,
} from 'lucide-react';
import {
  ClarifyQA,
  DECISION_LABELS,
  GoalItem,
  isGoalActiveFor2027,
  isGoalDefined,
} from '@/lib/types';
import { getTodayISO } from '@/lib/dates';

interface DefineStepProps {
  goals: GoalItem[];
  onUpdateGoal: (id: string, patch: Partial<GoalItem>) => void;
  onBack: () => void;
  onContinue: () => void;
}

interface ClarifySession {
  goalId: string;
  stage: 'loading-questions' | 'answering' | 'loading-suggestion' | 'suggested';
  gentleNote?: string;
  questions: ClarifyQA[];
  suggestion?: {
    suggestedOutcome: string;
    suggestedDeadline: string;
    rationale: string;
  };
  error?: string;
}

const DEADLINE_SHORTCUTS = [
  { label: 'Mar 2027', value: '2027-03-31' },
  { label: 'Jun 2027', value: '2027-06-30' },
  { label: 'Sep 2027', value: '2027-09-30' },
  { label: 'Dec 2027', value: '2027-12-15' },
];

export default function DefineStep({
  goals,
  onUpdateGoal,
  onBack,
  onContinue,
}: DefineStepProps) {
  const [clarify, setClarify] = useState<ClarifySession | null>(null);

  const activeGoals = goals.filter(isGoalActiveFor2027);
  const definedCount = activeGoals.filter(isGoalDefined).length;

  async function startClarify(goal: GoalItem) {
    setClarify({
      goalId: goal.id,
      stage: 'loading-questions',
      questions: [],
    });

    try {
      const res = await fetch('/api/define-goal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'questions',
          title2026: goal.outcome.trim() || goal.title2026,
          whatHelped: goal.whatHelped,
          whatGotInTheWay: goal.whatGotInTheWay,
          todayDate: getTodayISO(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load clarifying questions.');
      }
      const list: string[] = Array.isArray(data.questions)
        ? data.questions
        : [];
      setClarify({
        goalId: goal.id,
        stage: 'answering',
        gentleNote: data.gentleNote,
        questions: list.map((q) => ({ question: q, answer: '' })),
      });
    } catch (err) {
      setClarify({
        goalId: goal.id,
        stage: 'answering',
        questions: [],
        error:
          err instanceof Error
            ? err.message
            : 'Could not reach the planning helper right now.',
      });
    }
  }

  async function generateSuggestion(goal: GoalItem) {
    if (!clarify || clarify.goalId !== goal.id) return;
    setClarify({ ...clarify, stage: 'loading-suggestion', error: undefined });

    try {
      const res = await fetch('/api/define-goal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'suggest',
          title2026: goal.outcome.trim() || goal.title2026,
          whatHelped: goal.whatHelped,
          whatGotInTheWay: goal.whatGotInTheWay,
          answers: clarify.questions,
          todayDate: getTodayISO(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not suggest a concrete goal.');
      }
      setClarify({
        ...clarify,
        stage: 'suggested',
        suggestion: {
          suggestedOutcome: String(data.suggestedOutcome || ''),
          suggestedDeadline: String(data.suggestedDeadline || '2027-06-30'),
          rationale: String(data.rationale || ''),
        },
      });
    } catch (err) {
      setClarify({
        ...clarify,
        stage: 'answering',
        error:
          err instanceof Error
            ? err.message
            : 'Could not reach the planning helper right now.',
      });
    }
  }

  function applySuggestion(goal: GoalItem) {
    if (!clarify?.suggestion) return;
    onUpdateGoal(goal.id, {
      outcome: clarify.suggestion.suggestedOutcome,
      deadline: clarify.suggestion.suggestedDeadline,
      clarifyHistory: clarify.questions,
    });
    setClarify(null);
  }

  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <p className="text-xs text-[#525C57]">Step 3 of 4 · Define</p>
        <h1
          className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium leading-[1.15] tracking-[-0.02em] text-[#1E2421]"
          style={{ textWrap: 'balance' }}
        >
          Make each goal clear and doable.
        </h1>
        <p className="text-[15px] sm:text-base leading-[1.6] text-[#525C57] max-w-[62ch]">
          Every kept or new goal needs one specific outcome and a target date.
          Only have a broad intention? Tap the helper to answer three quick
          questions and shape a concrete draft you can edit.
        </p>

        {activeGoals.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs sm:text-sm text-[#525C57] tabular-nums">
            <span>
              {definedCount} of {activeGoals.length} defined
            </span>
          </div>
        )}
      </div>

      {activeGoals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C9D0CB] bg-white/60 px-6 py-10 text-center space-y-3">
          <p className="font-display text-lg text-[#1E2421]">
            No goals selected for 2027 yet
          </p>
          <p className="text-sm text-[#525C57] max-w-md mx-auto">
            Head back to Decide to carry forward or revise a 2026 goal, or add a
            fresh one for 2027.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="text-sm font-medium text-[#2F5D50] underline underline-offset-4 cursor-pointer min-h-[44px] px-3"
          >
            Go back to Decide
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {activeGoals.map((goal) => {
            const defined = isGoalDefined(goal);
            const activeClarify =
              clarify && clarify.goalId === goal.id ? clarify : null;

            return (
              <article
                key={goal.id}
                className="rounded-xl border border-[#DFE3E0] bg-white p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#525C57]">
                      <span>
                        {goal.origin === 'new-2027'
                          ? 'New 2027 goal'
                          : goal.decision
                            ? DECISION_LABELS[goal.decision]
                            : 'Carried forward'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={defined ? 'text-[#2F5D50]' : 'text-[#86652C]'}
                      >
                        {defined ? 'Ready to plan' : 'Needs outcome and date'}
                      </span>
                    </div>
                    <h2 className="font-display text-lg sm:text-xl font-medium text-[#1E2421]">
                      {goal.title2026}
                    </h2>
                  </div>

                  {!activeClarify && (
                    <button
                      type="button"
                      onClick={() => startClarify(goal)}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 min-h-[42px] text-xs sm:text-sm font-medium text-[#1E2421] hover:bg-[#E9F0ED] hover:border-[#2F5D50]/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Compass className="h-4 w-4 text-[#2F5D50]" aria-hidden="true" />
                      <span>Help me clarify</span>
                    </button>
                  )}
                </div>

                {/* Inline AI Clarifying Drawer */}
                {activeClarify && (
                  <div className="rounded-xl bg-[#F6F7F6] border border-[#DFE3E0] p-4 sm:p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#1E2421]">
                          Shape a concrete goal
                        </p>
                        {activeClarify.gentleNote && (
                          <p className="text-xs sm:text-sm text-[#525C57] mt-0.5">
                            {activeClarify.gentleNote}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setClarify(null)}
                        aria-label="Close helper"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer shrink-0"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {activeClarify.error && (
                      <p className="text-sm text-[#86652C] bg-[#F5F0E5] rounded-lg px-3.5 py-2.5">
                        {activeClarify.error}
                      </p>
                    )}

                    {activeClarify.stage === 'loading-questions' && (
                      <div className="flex items-center gap-2.5 text-sm text-[#525C57] py-3">
                        <Loader2
                          className="h-4 w-4 animate-spin text-[#2F5D50]"
                          aria-hidden="true"
                        />
                        <span>Drafting a few short questions…</span>
                      </div>
                    )}

                    {(activeClarify.stage === 'answering' ||
                      activeClarify.stage === 'loading-suggestion') &&
                      activeClarify.questions.length > 0 && (
                        <div className="space-y-3.5">
                          {activeClarify.questions.map((item, idx) => (
                            <div key={idx} className="space-y-1.5">
                              <label
                                htmlFor={`qa-${goal.id}-${idx}`}
                                className="block text-sm text-[#1E2421]"
                              >
                                {item.question}
                              </label>
                              <input
                                id={`qa-${goal.id}-${idx}`}
                                type="text"
                                value={item.answer}
                                onChange={(e) => {
                                  const next = [...activeClarify.questions];
                                  next[idx] = {
                                    ...next[idx],
                                    answer: e.target.value,
                                  };
                                  setClarify({
                                    ...activeClarify,
                                    questions: next,
                                  });
                                }}
                                placeholder="Short answer (optional)…"
                                className="w-full min-h-[42px] rounded-lg border border-[#DFE3E0] bg-white px-3 text-sm text-[#1E2421] placeholder:text-[#6B7570] focus:border-[#2F5D50] focus:outline-none"
                              />
                            </div>
                          ))}

                          <button
                            type="button"
                            disabled={
                              activeClarify.stage === 'loading-suggestion'
                            }
                            onClick={() => generateSuggestion(goal)}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-4 min-h-[44px] text-sm font-medium text-white hover:bg-[#264D42] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            {activeClarify.stage === 'loading-suggestion' ? (
                              <>
                                <Loader2
                                  className="h-4 w-4 animate-spin"
                                  aria-hidden="true"
                                />
                                <span>Suggesting a concrete goal…</span>
                              </>
                            ) : (
                              <span>Suggest a concrete goal</span>
                            )}
                          </button>
                        </div>
                      )}

                    {activeClarify.stage === 'suggested' &&
                      activeClarify.suggestion && (
                        <div className="space-y-3 rounded-lg bg-white border border-[#DFE3E0] p-4">
                          <p className="text-xs text-[#2F5D50]">
                            Suggested draft (you can edit it afterward)
                          </p>
                          <p className="text-sm sm:text-[15px] font-medium text-[#1E2421] leading-relaxed">
                            {activeClarify.suggestion.suggestedOutcome}
                          </p>
                          <p className="text-xs sm:text-sm text-[#525C57] tabular-nums">
                            Suggested date:{' '}
                            {activeClarify.suggestion.suggestedDeadline}
                          </p>
                          <p className="text-xs sm:text-sm text-[#525C57] leading-relaxed">
                            {activeClarify.suggestion.rationale}
                          </p>
                          <div className="flex flex-wrap gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => applySuggestion(goal)}
                              className="inline-flex items-center justify-center rounded-lg bg-[#2F5D50] px-4 min-h-[42px] text-sm font-medium text-white hover:bg-[#264D42] cursor-pointer"
                            >
                              Use this draft
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setClarify({
                                  ...activeClarify,
                                  stage: 'answering',
                                })
                              }
                              className="inline-flex items-center justify-center rounded-lg px-3 min-h-[42px] text-sm text-[#525C57] hover:text-[#1E2421] hover:bg-[#EDF0ED] cursor-pointer"
                            >
                              Tweak my answers
                            </button>
                          </div>
                        </div>
                      )}
                  </div>
                )}

                {/* Specific Outcome + Deadline Inputs */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-8 space-y-1.5">
                    <label
                      htmlFor={`outcome-${goal.id}`}
                      className="block text-xs text-[#525C57]"
                    >
                      Specific outcome
                    </label>
                    <textarea
                      id={`outcome-${goal.id}`}
                      rows={2}
                      value={goal.outcome}
                      onChange={(e) =>
                        onUpdateGoal(goal.id, { outcome: e.target.value })
                      }
                      placeholder="What does finished look like? (e.g., Run a relaxed 5K twice a month by June)"
                      className="w-full rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3.5 py-2.5 text-sm sm:text-[15px] text-[#1E2421] placeholder:text-[#6B7570] focus:bg-white focus:border-[#2F5D50] focus:outline-none resize-y"
                    />
                  </div>

                  <div className="lg:col-span-4 space-y-1.5">
                    <label
                      htmlFor={`deadline-${goal.id}`}
                      className="block text-xs text-[#525C57]"
                    >
                      Target date
                    </label>
                    <input
                      id={`deadline-${goal.id}`}
                      type="date"
                      value={goal.deadline}
                      onChange={(e) =>
                        onUpdateGoal(goal.id, { deadline: e.target.value })
                      }
                      className="w-full min-h-[44px] rounded-lg border border-[#DFE3E0] bg-[#F6F7F6] px-3 text-sm text-[#1E2421] tabular-nums focus:bg-white focus:border-[#2F5D50] focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {DEADLINE_SHORTCUTS.map((sc) => (
                        <button
                          key={sc.value}
                          type="button"
                          onClick={() =>
                            onUpdateGoal(goal.id, { deadline: sc.value })
                          }
                          className={`rounded-md px-2 py-1 text-xs transition-colors cursor-pointer ${
                            goal.deadline === sc.value
                              ? 'bg-[#E9F0ED] text-[#2F5D50] font-medium'
                              : 'bg-[#F6F7F6] text-[#525C57] hover:bg-[#EDF0ED]'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-[#DFE3E0] pt-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-medium text-[#525C57] hover:text-[#1E2421] hover:bg-[#EDF0ED] transition-colors whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Decide</span>
        </button>

        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-6 min-h-[46px] text-sm font-medium text-white hover:bg-[#264D42] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Continue to Plan</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
