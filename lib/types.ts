export type GoalOrigin = '2026' | 'new-2027';

export type ReviewStatus =
  | 'achieved'
  | 'partly'
  | 'not-started'
  | 'no-longer-important';

export type Decision = 'carry-forward' | 'revise' | 'drop';

export interface ClarifyQA {
  question: string;
  answer: string;
}

export interface MonthlyMilestone {
  id: string;
  month: string; // 'YYYY-MM', e.g., '2027-01'
  title: string;
  outcome: string;
  estimatedHours: number;
  done: boolean;
}

export interface WeeklyTarget {
  id: string;
  milestoneId: string;
  weekStart: string; // ISO date 'YYYY-MM-DD' (Monday)
  title: string;
  hours: number;
  done: boolean;
  note?: string;
}

export interface TodayStep {
  id: string;
  targetId?: string;
  date: string; // ISO date 'YYYY-MM-DD'
  title: string;
  durationMinutes: number;
  done: boolean;
}

export interface RealismCheck {
  isRealistic: boolean;
  summary: string;
  suggestedDeadline?: string;
  suggestedScope?: string;
  estimatedTotalHours: number;
  availableTotalHours: number;
}

export interface GoalPlan {
  startingPoint: string;
  weeklyHours: number;
  constraints: string;
  generatedAt: string;
  realism: RealismCheck;
  milestones: MonthlyMilestone[];
  weeklyTargets: WeeklyTarget[];
  todayStep: TodayStep;
}

export interface GoalItem {
  id: string;
  origin: GoalOrigin;
  // Step 1: Review
  title2026: string;
  reviewStatus?: ReviewStatus;
  whatHelped?: string;
  whatGotInTheWay?: string;
  // Step 2: Decide
  decision?: Decision;
  decisionNote?: string;
  // Step 3: Define
  clarifyHistory?: ClarifyQA[];
  outcome: string;
  deadline: string; // 'YYYY-MM-DD'
  // Step 4: Plan
  plan?: GoalPlan;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInEntry {
  id: string;
  date: string;
  weekStart: string;
  whatGotDone: string;
  whatShifted: string;
  hoursNextWeek: number;
  energyLevel: 'steady' | 'lighter' | 'stretched';
  summary: string;
  appliedChangesCount: number;
}

export interface CheckInAdjustmentProposal {
  goalId: string;
  goalTitle: string;
  reason: string;
  updatedWeeklyHours?: number;
  updatedTodayStep?: {
    title: string;
    durationMinutes: number;
  };
  milestoneShifts: Array<{
    milestoneId: string;
    newMonth: string;
    newTitle?: string;
    newOutcome?: string;
  }>;
  weeklyTargetUpdates: Array<{
    targetId?: string; // Omit to add a new target
    milestoneId: string;
    weekStart: string;
    title: string;
    hours: number;
    done?: boolean;
  }>;
}

export type AppStep = 'review' | 'decide' | 'define' | 'plan' | 'roadmap' | 'check-in';
export type RoadmapView = 'today' | 'week' | 'month';

export interface AppState {
  version: 1;
  hasSeenWelcome: boolean;
  goals: GoalItem[];
  checkIns: CheckInEntry[];
  activeStep: AppStep;
  roadmapView: RoadmapView;
  globalWeeklyHoursBudget: number;
  globalConstraints: string;
  lastSavedAt: string;
}

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  achieved: 'Achieved',
  partly: 'Partly',
  'not-started': 'Not started',
  'no-longer-important': 'No longer important',
};

export const DECISION_LABELS: Record<Decision, string> = {
  'carry-forward': 'Carry forward',
  revise: 'Revise',
  drop: 'Drop',
};

export function isGoalActiveFor2027(goal: GoalItem): boolean {
  if (goal.origin === 'new-2027') {
    return goal.decision !== 'drop';
  }
  if (goal.reviewStatus === 'achieved') {
    return false;
  }
  return goal.decision === 'carry-forward' || goal.decision === 'revise';
}

export function isGoalUnfinishedFrom2026(goal: GoalItem): boolean {
  return (
    goal.origin === '2026' &&
    goal.reviewStatus !== undefined &&
    goal.reviewStatus !== 'achieved'
  );
}

export function isGoalDefined(goal: GoalItem): boolean {
  return Boolean(goal.outcome.trim() && goal.deadline.trim());
}
