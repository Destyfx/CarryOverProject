import { AppState, GoalItem } from './types';

export const STORAGE_KEY = 'carryover-destiny-eze-v1';

export function createId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getInitialState(): AppState {
  return {
    version: 1,
    hasSeenWelcome: false,
    goals: [],
    checkIns: [],
    activeStep: 'review',
    roadmapView: 'today',
    globalWeeklyHoursBudget: 6,
    globalConstraints: '',
    lastSavedAt: new Date().toISOString(),
  };
}

export function loadState(): AppState {
  if (typeof window === 'undefined') return getInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.goals)) {
      return getInitialState();
    }
    return {
      ...getInitialState(),
      ...parsed,
      goals: parsed.goals,
      checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
    };
  } catch {
    return getInitialState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    const toStore: AppState = {
      ...state,
      lastSavedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
  } catch {
    // Gracefully skip if storage is unavailable
  }
}

export function createSample2026Goals(): GoalItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: createId('goal'),
      origin: '2026',
      title2026: 'Get back into a steady running routine',
      reviewStatus: 'partly',
      whatHelped: 'Morning walks with a friend in spring felt easy and uplifting.',
      whatGotInTheWay: 'Late workdays in autumn and trying to run 5 days a week right away.',
      decision: undefined,
      outcome: '',
      deadline: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: createId('goal'),
      origin: '2026',
      title2026: 'Finish updating my personal portfolio',
      reviewStatus: 'not-started',
      whatHelped: 'I gathered all my best project notes in one folder.',
      whatGotInTheWay: 'Perfectionism around the layout kept me from publishing a simple version.',
      decision: undefined,
      outcome: '',
      deadline: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: createId('goal'),
      origin: '2026',
      title2026: 'Read 24 books',
      reviewStatus: 'achieved',
      whatHelped: 'Twenty quiet minutes before sleep with my phone across the room.',
      whatGotInTheWay: 'Nothing major — switching to shorter books made it fun again.',
      decision: undefined,
      outcome: '',
      deadline: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: createId('goal'),
      origin: '2026',
      title2026: 'Learn video editing for a side channel',
      reviewStatus: 'no-longer-important',
      whatHelped: 'Tried one weekend tutorial.',
      whatGotInTheWay: 'Realized I actually prefer writing over filming.',
      decision: undefined,
      outcome: '',
      deadline: '',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function exportBackupJSON(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseBackupJSON(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.goals)) {
      return null;
    }
    return {
      ...getInitialState(),
      ...parsed,
      goals: parsed.goals,
      checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
    };
  } catch {
    return null;
  }
}
