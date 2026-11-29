export type QuickResetIntent = 'overloaded' | 'stuck' | 'off-track' | 'balance';

export type RecoveryBrief = {
  intent: QuickResetIntent;
  remainingMinutes: 5 | 15 | 30;
  park: string;
  protect: string;
  nextMove: string;
};

const DRAFT_KEY = 'life-pulse-quick-reset-draft';
const BRIEF_KEY = 'life-pulse-quick-reset-brief';

const getSessionStorage = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

const isQuickResetIntent = (value: unknown): value is QuickResetIntent =>
  value === 'overloaded' || value === 'stuck' || value === 'off-track' || value === 'balance';

/**
 * These readers are intentionally pure: React StrictMode may call a lazy
 * useState initializer more than once. Never delete the handoff while reading.
 */
export const readQuickResetDraft = (): string => {
  const storage = getSessionStorage();
  if (!storage) return '';
  try {
    return (storage.getItem(DRAFT_KEY) || '').slice(0, 160);
  } catch {
    return '';
  }
};

export const readQuickResetBrief = (): RecoveryBrief | null => {
  const storage = getSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(BRIEF_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<RecoveryBrief>;
    if (!isQuickResetIntent(value.intent) ||
        ![5, 15, 30].includes(Number(value.remainingMinutes)) ||
        typeof value.park !== 'string' || typeof value.protect !== 'string' ||
        typeof value.nextMove !== 'string') return null;
    return {
      intent: value.intent,
      remainingMinutes: value.remainingMinutes as 5 | 15 | 30,
      park: value.park.slice(0, 300),
      protect: value.protect.slice(0, 300),
      nextMove: value.nextMove.slice(0, 160),
    };
  } catch {
    return null;
  }
};

/** Clear only after the receiving component has committed its initial state. */
export const clearQuickResetHandoff = (): void => {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.removeItem(DRAFT_KEY);
    storage.removeItem(BRIEF_KEY);
  } catch {
    // The planner has already captured any available handoff in component state.
  }
};
