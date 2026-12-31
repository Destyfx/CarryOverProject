'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AppState,
  AppStep,
  CheckInAdjustmentProposal,
  CheckInEntry,
  GoalItem,
  RoadmapView,
} from '@/lib/types';
import {
  createId,
  createSample2026Goals,
  getInitialState,
  loadState,
  saveState,
} from '@/lib/storage';
import { getTodayISO } from '@/lib/dates';
import AppHeader from './AppHeader';
import WelcomeScreen from './WelcomeScreen';
import ReviewStep from './ReviewStep';
import DecideStep from './DecideStep';
import DefineStep from './DefineStep';
import PlanStep from './PlanStep';
import RoadmapStep from './RoadmapStep';
import CheckInStep from './CheckInStep';
import BackupModal from './BackupModal';

const emptySubscribe = () => () => {};

export default function CarryoverApp() {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [state, setState] = useState<AppState>(() =>
    typeof window !== 'undefined' ? loadState() : getInitialState()
  );
  const [backupOpen, setBackupOpen] = useState(false);

  // Persist every meaningful update to localStorage
  useEffect(() => {
    if (!hydrated) return;
    saveState(state);
  }, [hydrated, state]);

  function updateState(updater: (prev: AppState) => AppState) {
    setState((prev) => updater(prev));
  }

  function handleSelectStep(step: AppStep) {
    updateState((prev) => ({
      ...prev,
      hasSeenWelcome: true,
      activeStep: step,
    }));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleStartFresh() {
    updateState((prev) => ({
      ...prev,
      hasSeenWelcome: true,
      activeStep: 'review',
    }));
  }

  function handleStartWithExamples() {
    updateState((prev) => ({
      ...prev,
      hasSeenWelcome: true,
      goals: prev.goals.length > 0 ? prev.goals : createSample2026Goals(),
      activeStep: 'review',
    }));
  }

  function handleLoadExamples() {
    updateState((prev) => ({
      ...prev,
      hasSeenWelcome: true,
      goals: [...prev.goals, ...createSample2026Goals()],
    }));
  }

  function handleAdd2026Goal(title: string) {
    const now = new Date().toISOString();
    const goal: GoalItem = {
      id: createId('goal'),
      origin: '2026',
      title2026: title,
      reviewStatus: undefined,
      whatHelped: '',
      whatGotInTheWay: '',
      outcome: '',
      deadline: '',
      createdAt: now,
      updatedAt: now,
    };
    updateState((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
  }

  function handleAddNew2027Goal(title: string) {
    const now = new Date().toISOString();
    const goal: GoalItem = {
      id: createId('goal'),
      origin: 'new-2027',
      title2026: title,
      decision: 'carry-forward',
      outcome: '',
      deadline: '',
      createdAt: now,
      updatedAt: now,
    };
    updateState((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
  }

  function handleUpdateGoal(id: string, patch: Partial<GoalItem>) {
    const now = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id ? { ...g, ...patch, updatedAt: now } : g
      ),
    }));
  }

  function handleDeleteGoal(id: string) {
    updateState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  }

  function handleApplyCheckIn(
    entry: CheckInEntry,
    selectedProposals: CheckInAdjustmentProposal[]
  ) {
    const now = new Date().toISOString();
    const todayISO = getTodayISO();

    updateState((prev) => {
      const proposalMap = new Map(selectedProposals.map((p) => [p.goalId, p]));

      const updatedGoals = prev.goals.map((goal) => {
        const proposal = proposalMap.get(goal.id);
        if (!proposal || !goal.plan) return goal;

        // 1. Shift or refine milestones
        const shiftMap = new Map(
          proposal.milestoneShifts.map((s) => [s.milestoneId, s])
        );
        const milestones = goal.plan.milestones
          .map((m) => {
            const shift = shiftMap.get(m.id);
            if (!shift) return m;
            return {
              ...m,
              month: shift.newMonth.slice(0, 7) || m.month,
              title: shift.newTitle?.trim() || m.title,
              outcome: shift.newOutcome?.trim() || m.outcome,
            };
          })
          .sort((a, b) => a.month.localeCompare(b.month));

        // 2. Apply weekly target updates (edit matching id or add new)
        const weeklyTargets = [...goal.plan.weeklyTargets];
        for (const update of proposal.weeklyTargetUpdates) {
          const existingIdx = update.targetId
            ? weeklyTargets.findIndex((t) => t.id === update.targetId)
            : -1;
          if (existingIdx >= 0) {
            weeklyTargets[existingIdx] = {
              ...weeklyTargets[existingIdx],
              milestoneId:
                update.milestoneId || weeklyTargets[existingIdx].milestoneId,
              weekStart: update.weekStart || weeklyTargets[existingIdx].weekStart,
              title: update.title || weeklyTargets[existingIdx].title,
              hours: Number(update.hours) || weeklyTargets[existingIdx].hours,
              done: false,
            };
          } else {
            weeklyTargets.push({
              id: createId('wk'),
              milestoneId: update.milestoneId || milestones[0]?.id || 'm-1',
              weekStart: update.weekStart,
              title: update.title,
              hours: Number(update.hours) || 1,
              done: false,
            });
          }
        }

        // 3. Update today's step if proposed
        const todayStep = proposal.updatedTodayStep
          ? {
              ...goal.plan.todayStep,
              title: proposal.updatedTodayStep.title,
              durationMinutes: Math.max(
                10,
                Math.min(60, Number(proposal.updatedTodayStep.durationMinutes) || 20)
              ),
              date: todayISO,
              done: false,
            }
          : goal.plan.todayStep;

        return {
          ...goal,
          updatedAt: now,
          plan: {
            ...goal.plan,
            weeklyHours:
              typeof proposal.updatedWeeklyHours === 'number' &&
              proposal.updatedWeeklyHours > 0
                ? Number(proposal.updatedWeeklyHours.toFixed(1))
                : goal.plan.weeklyHours,
            milestones,
            weeklyTargets,
            todayStep,
          },
        };
      });

      return {
        ...prev,
        goals: updatedGoals,
        globalWeeklyHoursBudget: entry.hoursNextWeek,
        checkIns: [entry, ...prev.checkIns],
      };
    });
  }

  function handleResetAll() {
    const fresh: AppState = {
      ...getInitialState(),
      hasSeenWelcome: true,
      activeStep: 'review',
    };
    setState(fresh);
  }

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#F6F7F6] flex items-center justify-center px-4">
        <p className="font-display text-lg text-[#525C57]">Carryover</p>
      </div>
    );
  }

  if (!state.hasSeenWelcome) {
    return (
      <WelcomeScreen
        onStartFresh={handleStartFresh}
        onStartWithExamples={handleStartWithExamples}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F6]">
      <AppHeader
        activeStep={state.activeStep}
        onSelectStep={handleSelectStep}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-24 sm:px-6 sm:pt-10 md:pb-16 lg:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={state.activeStep}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {state.activeStep === 'review' && (
              <ReviewStep
                goals={state.goals}
                onAddGoal={handleAdd2026Goal}
                onUpdateGoal={handleUpdateGoal}
                onDeleteGoal={handleDeleteGoal}
                onLoadExamples={handleLoadExamples}
                onContinue={() => handleSelectStep('decide')}
              />
            )}

            {state.activeStep === 'decide' && (
              <DecideStep
                goals={state.goals}
                onUpdateGoal={handleUpdateGoal}
                onAddNew2027Goal={handleAddNew2027Goal}
                onDeleteGoal={handleDeleteGoal}
                onBack={() => handleSelectStep('review')}
                onContinue={() => handleSelectStep('define')}
              />
            )}

            {state.activeStep === 'define' && (
              <DefineStep
                goals={state.goals}
                onUpdateGoal={handleUpdateGoal}
                onBack={() => handleSelectStep('decide')}
                onContinue={() => handleSelectStep('plan')}
              />
            )}

            {state.activeStep === 'plan' && (
              <PlanStep
                goals={state.goals}
                globalWeeklyHoursBudget={state.globalWeeklyHoursBudget}
                globalConstraints={state.globalConstraints}
                onUpdateBudget={(hours) =>
                  updateState((prev) => ({
                    ...prev,
                    globalWeeklyHoursBudget: hours,
                  }))
                }
                onUpdateGlobalConstraints={(text) =>
                  updateState((prev) => ({
                    ...prev,
                    globalConstraints: text,
                  }))
                }
                onUpdateGoal={handleUpdateGoal}
                onBack={() => handleSelectStep('define')}
                onOpenRoadmap={() => handleSelectStep('roadmap')}
              />
            )}

            {state.activeStep === 'roadmap' && (
              <RoadmapStep
                goals={state.goals}
                view={state.roadmapView}
                globalWeeklyHoursBudget={state.globalWeeklyHoursBudget}
                onChangeView={(roadmapView: RoadmapView) =>
                  updateState((prev) => ({ ...prev, roadmapView }))
                }
                onUpdateGoal={handleUpdateGoal}
                onGoToPlan={() => handleSelectStep('plan')}
                onGoToCheckIn={() => handleSelectStep('check-in')}
              />
            )}

            {state.activeStep === 'check-in' && (
              <CheckInStep
                goals={state.goals}
                checkIns={state.checkIns}
                globalWeeklyHoursBudget={state.globalWeeklyHoursBudget}
                onApplyCheckIn={handleApplyCheckIn}
                onGoToRoadmap={() => handleSelectStep('roadmap')}
                onGoToPlan={() => handleSelectStep('plan')}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet minimal footer — no telemetry, just authorship and local backup access */}
      <footer className="hidden md:block border-t border-[#DFE3E0] py-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 lg:px-8 text-xs text-[#6B7570]">
          <span>Carryover by Destiny Eze</span>
          <button
            type="button"
            onClick={() => setBackupOpen(true)}
            className="hover:text-[#1E2421] underline underline-offset-4 cursor-pointer"
          >
            Saved on this device · Backup or reset
          </button>
        </div>
      </footer>

      {/* Mobile subtle backup trigger above bottom bar */}
      <div className="md:hidden pb-20 text-center">
        <button
          type="button"
          onClick={() => setBackupOpen(true)}
          className="text-xs text-[#6B7570] underline underline-offset-4 py-3 px-4 min-h-[44px] cursor-pointer"
        >
          Carryover by Destiny Eze · Backup or reset
        </button>
      </div>

      <BackupModal
        open={backupOpen}
        state={state}
        onClose={() => setBackupOpen(false)}
        onImportState={(next) => setState({ ...next, hasSeenWelcome: true })}
        onLoadExamples={handleLoadExamples}
        onResetAll={handleResetAll}
      />
    </div>
  );
}
