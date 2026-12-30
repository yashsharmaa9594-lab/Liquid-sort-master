import { type ColorId } from './colors';

export type TubeState = ColorId[];

export interface SavedSession {
  level: number;
  tubes: TubeState[];
  history: TubeState[][];
  extraTubeUsed: boolean;
  moves: number;
}

export interface SaveData {
  version: number;
  currentLevel: number;
  highestUnlocked: number;
  completedLevels: number[];
  bestMoves: Record<number, number>;
  soundMuted: boolean;
  colorblindMode: boolean;
  activeSession: SavedSession | null;
}

const STORAGE_KEY = 'prism-pour-save-v1';

const DEFAULT_SAVE: SaveData = {
  version: 1,
  currentLevel: 1,
  highestUnlocked: 1,
  completedLevels: [],
  bestMoves: {},
  soundMuted: false,
  colorblindMode: false,
  activeSession: null,
};

export function loadSaveData(): SaveData {
  if (typeof window === 'undefined') return { ...DEFAULT_SAVE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      version: 1,
      currentLevel: typeof parsed.currentLevel === 'number' && parsed.currentLevel >= 1 ? Math.floor(parsed.currentLevel) : 1,
      highestUnlocked: typeof parsed.highestUnlocked === 'number' && parsed.highestUnlocked >= 1 ? Math.floor(parsed.highestUnlocked) : 1,
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((n): n is number => typeof n === 'number' && n >= 1)
        : [],
      bestMoves: parsed.bestMoves && typeof parsed.bestMoves === 'object' ? parsed.bestMoves : {},
      soundMuted: Boolean(parsed.soundMuted),
      colorblindMode: Boolean(parsed.colorblindMode),
      activeSession:
        parsed.activeSession &&
        typeof parsed.activeSession.level === 'number' &&
        Array.isArray(parsed.activeSession.tubes) &&
        Array.isArray(parsed.activeSession.history)
          ? parsed.activeSession
          : null,
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Gracefully ignore storage quota / privacy errors
  }
}
