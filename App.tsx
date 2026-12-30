import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfettiCanvas } from './ConfettiCanvas';
import { GlassTube } from './GlassTube';
import { LevelDrawer } from './LevelDrawer';
import { type ActivePourAnimation, PourAnimationOverlay } from './PourAnimationOverlay';
import { WinModal } from './WinModal';
import { soundEngine } from './audio';
import { getLiquidColor } from './colors';
import {
  applyPour,
  clone tubes,
  get level,

hasAnyValidMove,
import { LevelDrawer } from './components/LevelDrawer';
import { type ActivePourAnimation, PourAnimationOverlay } from './components/PourAnimationOverlay';
import { WinModal } from './components/WinModal';
import { soundEngine } from './game/audio';
import { getLiquidColor } from './game/colors';
} from './levels';
import { loadSavedData, persistSavedData, type SavedData, type TubeState } from './storage';

  applyPour,
  cloneTubes,
  getLevel,
  getPourInfo,
  hasAnyValidMove,
  isLevelWon,
  isTubeComplete,
  type LevelDefinition,
} from './game/levels';
import { loadSaveData, persistSaveData, type SaveData, type TubeState } from './game/storage';

function splitIntoRows<T>(items: T[]): T[][] {
  const n = items.length;
  if (n <= 5) return [items];
  const topCount = Math.ceil(n / 2);
  return [items.slice(0, topCount), items.slice(topCount)];
}

export default function App() {
  // Hydrate save data once synchronously on mount
  const initialSave = useMemo<SaveData>(() => loadSaveData(), []);
  const initialLevelDef = useMemo<LevelDefinition>(
    () => getLevel(initialSave.currentLevel),
    [initialSave.currentLevel]
  );

  // Sync mute state immediately
  useEffect(() => {
    soundEngine.setMuted(initialSave.soundMuted);
  }, [initialSave.soundMuted]);

  // Persistent progress & preferences
  const [highestUnlocked, setHighestUnlocked] = useState(initialSave.highestUnlocked);
  const [completedLevels, setCompletedLevels] = useState<number[]>(initialSave.completedLevels);
  const [bestMoves, setBestMoves] = useState<Record<number, number>>(initialSave.bestMoves);
  const [soundMuted, setSoundMuted] = useState(initialSave.soundMuted);
  const [colorblindMode, setColorblindMode] = useState(initialSave.colorblindMode);

  // Active level state
  const [levelDef, setLevelDef] = useState<LevelDefinition>(initialLevelDef);
  const [tubes, setTubes] = useState<TubeState[]>(() => {
    if (
      initialSave.activeSession &&
      initialSave.activeSession.level === initialLevelDef.levelNumber &&
      initialSave.activeSession.tubes.length >= initialLevelDef.tubes.length &&
      !isLevelWon(initialSave.activeSession.tubes)
    ) {
      return cloneTubes(initialSave.activeSession.tubes);
    }
    return cloneTubes(initialLevelDef.tubes);
  });
  const [history, setHistory] = useState<TubeState[][]>(() => {
    if (
      initialSave.activeSession &&
      initialSave.activeSession.level === initialLevelDef.levelNumber &&
      !isLevelWon(initialSave.activeSession.tubes)
    ) {
      return initialSave.activeSession.history.map((snap) => cloneTubes(snap));
    }
    return [];
  });
  const [extraTubeUsed, setExtraTubeUsed] = useState<boolean>(() => {
    if (
      initialSave.activeSession &&
      initialSave.activeSession.level === initialLevelDef.levelNumber &&
      !isLevelWon(initialSave.activeSession.tubes)
    ) {
      return Boolean(initialSave.activeSession.extraTubeUsed);
    }
    return false;
  });
  const [moves, setMoves] = useState<number>(() => {
    if (
      initialSave.activeSession &&
      initialSave.activeSession.level === initialLevelDef.levelNumber &&
      !isLevelWon(initialSave.activeSession.tubes)
    ) {
      return initialSave.activeSession.moves;
    }
    return 0;
  });

  // Ephemeral interaction state
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [shakingIdx, setShakingIdx] = useState<number | null>(null);
  const [justCompletedIdx, setJustCompletedIdx] = useState<number | null>(null);
  const [activePour, setActivePour] = useState<ActivePourAnimation | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wonModalOpen, setWonModalOpen] = useState(false);
  const [confettiActive, setConfettiActive] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);

  // Refs for DOM measuring & timers
  const playfieldRef = useRef<HTMLDivElement | null>(null);
  const tubeRefs = useRef<Map<number, HTMLDivElement | null>>(new Map());
  const shakeTimerRef = useRef<number | null>(null);
  const sweepTimerRef = useRef<number | null>(null);
  const pourTimersRef = useRef<number[]>([]);
  const pourIdRef = useRef(0);

  // Responsive playfield dimensions
  const [stageSize, setStageSize] = useState({ width: 390, height: 560 });

  useEffect(() => {
    const el = playfieldRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({
        width: el.clientWidth,
        height: el.clientHeight,
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto-save whenever progress, preferences, or board state changes
  useEffect(() => {
    const won = isLevelWon(tubes);
    persistSaveData({
      version: 1,
      currentLevel: levelDef.levelNumber,
      highestUnlocked,
      completedLevels,
      bestMoves,
      soundMuted,
      colorblindMode,
      activeSession: won
        ? null
        : {
            level: levelDef.levelNumber,
            tubes,
            history,
            extraTubeUsed,
            moves,
          },
    });
  }, [
    levelDef.levelNumber,
    highestUnlocked,
    completedLevels,
    bestMoves,
    soundMuted,
    colorblindMode,
    tubes,
    history,
    extraTubeUsed,
    moves,
  ]);

  // Clear pending timers on unmount
  const clearAllTimers = useCallback(() => {
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    if (sweepTimerRef.current) window.clearTimeout(sweepTimerRef.current);
    pourTimersRef.current.forEach((id) => window.clearTimeout(id));
    pourTimersRef.current = [];
  }, []);

  useEffect(() => {
    return clearAllTimers;
  }, [clearAllTimers]);

  // Compute optimal glass tube geometry for the current tube count & viewport size
  const tubeLayout = useMemo(() => {
    const rows = splitIntoRows(tubes.map((_, i) => i));
    const rowCount = rows.length;
    const maxCols = Math.max(...rows.map((r) => r.length));

    const padX = stageSize.width < 400 ? 16 : 24;
    const gapX = maxCols >= 6 ? 10 : maxCols >= 5 ? 14 : 20;
    const availW = Math.max(260, stageSize.width - padX * 2);

    // Reserve vertical space for lift, cork, pouring arc overhead, and row spacing
    const rowGap = rowCount === 2 ? Math.min(48, Math.max(26, stageSize.height * 0.07)) : 0;
    const topOverhead = 54; // space for tilted bottle pouring into top row
    const bottomPad = 24;
    const availH = Math.max(220, stageSize.height - topOverhead - bottomPad - rowGap);

    const maxTubeWByCols = Math.floor((availW - gapX * (maxCols - 1)) / maxCols / 1.24);
    const maxTubeHByRows = Math.floor((availH / rowCount) - 22);
    const maxTubeWByHeight = Math.floor(maxTubeHByRows / 3.15);

    const width = Math.max(38, Math.min(64, maxTubeWByCols, maxTubeWByHeight));
    const height = Math.round(width * 3.1);

    return { rows, width, height, gapX, rowGap };
  }, [tubes, stageSize.width, stageSize.height]);

  // Determine active level colors for confetti burst
  const activePalette = useMemo(() => {
    const ids = new Set<number>();
    for (const t of levelDef.tubes) {
      for (const c of t) ids.add(c);
    }
    return Array.from(ids).map((id) => getLiquidColor(id).base);
  }, [levelDef]);

  const won = isLevelWon(tubes);
  const stuck = useMemo(() => !won && !activePour && !hasAnyValidMove(tubes), [won, activePour, tubes]);

  const triggerShake = useCallback((idx: number) => {
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    setShakingIdx(null);
    requestAnimationFrame(() => {
      setShakingIdx(idx);
      shakeTimerRef.current = window.setTimeout(() => setShakingIdx(null), 380);
    });
    soundEngine.playError();
  }, []);

  const loadLevel = useCallback(
    (num: number) => {
      clearAllTimers();
      const next = getLevel(num);
      setLevelDef(next);
      setTubes(cloneTubes(next.tubes));
      setHistory([]);
      setExtraTubeUsed(false);
      setMoves(0);
      setSelectedIdx(null);
      setShakingIdx(null);
      setJustCompletedIdx(null);
      setActivePour(null);
      setWonModalOpen(false);
      setConfettiActive(false);
      setIsNewBest(false);
      setHighestUnlocked((prev) => Math.max(prev, next.levelNumber));
    },
    [clearAllTimers]
  );

  const handleRestart = useCallback(() => {
    clearAllTimers();
    soundEngine.playDeselect();
    setTubes(cloneTubes(levelDef.tubes));
    setHistory([]);
    setExtraTubeUsed(false);
    setMoves(0);
    setSelectedIdx(null);
    setShakingIdx(null);
    setJustCompletedIdx(null);
    setActivePour(null);
    setWonModalOpen(false);
    setConfettiActive(false);
    setIsNewBest(false);
  }, [clearAllTimers, levelDef]);

  const handleUndo = useCallback(() => {
    if (activePour || wonModalOpen || history.length === 0) return;
    soundEngine.playDeselect();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setTubes(cloneTubes(prev));
    setMoves((m) => Math.max(0, m - 1));
    setSelectedIdx(null);
    setJustCompletedIdx(null);
  }, [activePour, wonModalOpen, history]);

  const handleAddExtraTube = useCallback(() => {
    if (extraTubeUsed || activePour || won) return;
    soundEngine.playExtraTube();
    setExtraTubeUsed(true);
    setTubes((prev) => [...prev, []]);
    // Also pad existing history snapshots with an empty tube so Undo never loses tube indexing
    setHistory((prevHist) => prevHist.map((snap) => [...snap, []]));
    setSelectedIdx(null);
  }, [extraTubeUsed, activePour, won]);

  const handleToggleMute = useCallback(() => {
    setSoundMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      if (!next) soundEngine.playTap();
      return next;
    });
  }, []);

  const handleToggleColorblind = useCallback(() => {
    soundEngine.playTap();
    setColorblindMode((prev) => !prev);
  }, []);

  const handleWin = useCallback(
    (finalMoves: number) => {
      soundEngine.playWin();
      setConfettiActive(true);
      setCompletedLevels((prev) =>
        prev.includes(levelDef.levelNumber) ? prev : [...prev, levelDef.levelNumber]
      );
      setHighestUnlocked((prev) => Math.max(prev, levelDef.levelNumber + 1));
      setBestMoves((prev) => {
        const existing = prev[levelDef.levelNumber];
        if (existing === undefined || finalMoves < existing) {
          setIsNewBest(existing !== undefined);
          return { ...prev, [levelDef.levelNumber]: finalMoves };
        }
        setIsNewBest(false);
        return prev;
      });
      const t = window.setTimeout(() => {
        setWonModalOpen(true);
      }, 360);
      pourTimersRef.current.push(t);
    },
    [levelDef.levelNumber]
  );

  const executePour = useCallback(
    (srcIdx: number, dstIdx: number, colorId: number, amount: number) => {
      const prevBoard = cloneTubes(tubes);
      const nextBoard = applyPour(tubes, srcIdx, dstIdx, amount);
      const dstCompleted = !isTubeComplete(tubes[dstIdx]) && isTubeComplete(nextBoard[dstIdx]);
      const nextMoves = moves + 1;
      const levelNowWon = isLevelWon(nextBoard);

      setSelectedIdx(null);
      setHistory((h) => [...h, prevBoard]);
      setMoves(nextMoves);

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const containerEl = playfieldRef.current;
      const srcEl = tubeRefs.current.get(srcIdx);
      const dstEl = tubeRefs.current.get(dstIdx);

      if (reducedMotion || !containerEl || !srcEl || !dstEl) {
        soundEngine.playPour(amount);
        setTubes(nextBoard);
        if (dstCompleted) {
          soundEngine.playTubeComplete();
          setJustCompletedIdx(dstIdx);
        }
        if (levelNowWon) handleWin(nextMoves);
        return;
      }

      const cRect = containerEl.getBoundingClientRect();
      const sRect = srcEl.getBoundingClientRect();
      const dRect = dstEl.getBoundingClientRect();

      const pourAnim: ActivePourAnimation = {
        id: ++pourIdRef.current,
        srcIdx,
        dstIdx,
        srcTube: cloneTubes([tubes[srcIdx]])[0],
        colorId,
        amount,
        dstStartLevel: tubes[dstIdx].length,
        srcRect: {
          x: sRect.left - cRect.left,
          y: sRect.top - cRect.top,
          width: sRect.width,
          height: sRect.height,
        },
        dstRect: {
          x: dRect.left - cRect.left,
          y: dRect.top - cRect.top,
          width: dRect.width,
          height: dRect.height,
        },
        tubeWidth: tubeLayout.width,
        tubeHeight: tubeLayout.height,
      };

      setActivePour(pourAnim);
      soundEngine.playPour(amount);

      // Update destination tube liquid level mid-pour so it rises smoothly under the stream
      const fillTimer = window.setTimeout(() => {
        setTubes((current) => {
          const mid = cloneTubes(current);
          for (let i = 0; i < amount; i++) {
            const v = mid[srcIdx].pop();
            if (v !== undefined) mid[dstIdx].push(v);
          }
          return mid;
        });
      }, 220);

      // Finish animation cleanly
      const doneTimer = window.setTimeout(() => {
        setActivePour(null);
        setTubes(nextBoard);

        if (dstCompleted) {
          soundEngine.playTubeComplete();
          setJustCompletedIdx(dstIdx);
          if (sweepTimerRef.current) window.clearTimeout(sweepTimerRef.current);
          sweepTimerRef.current = window.setTimeout(() => setJustCompletedIdx(null), 750);
        }

        if (levelNowWon) {
          handleWin(nextMoves);
        }
      }, 640);

      pourTimersRef.current.push(fillTimer, doneTimer);
    },
    [tubes, moves, tubeLayout.width, tubeLayout.height, handleWin]
  );

  const handleTubeClick = useCallback(
    (idx: number) => {
      if (activePour || wonModalOpen) return;
      const clicked = tubes[idx];
      if (!clicked) return;

      // Case 1: Nothing selected yet
      if (selectedIdx === null) {
        if (clicked.length === 0 || isTubeComplete(clicked)) {
          triggerShake(idx);
          return;
        }
        soundEngine.playTap();
        setSelectedIdx(idx);
        return;
      }

      // Case 2: Tapped the already-selected tube -> deselect
      if (selectedIdx === idx) {
        soundEngine.playDeselect();
        setSelectedIdx(null);
        return;
      }

      // Case 3: Attempt to pour from selectedIdx -> idx
      const pourInfo = getPourInfo(tubes, selectedIdx, idx);
      if (pourInfo.valid && pourInfo.color !== null) {
        executePour(selectedIdx, idx, pourInfo.color, pourInfo.amount);
        return;
      }

      // Invalid target -> gentle horizontal shake + subtle buzz sound
      triggerShake(idx);
    },
    [activePour, wonModalOpen, tubes, selectedIdx, triggerShake, executePour]
  );

  // Convenient desktop keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (drawerOpen || wonModalOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (k === 'r') {
        e.preventDefault();
        handleRestart();
      } else if (k === 'm') {
        e.preventDefault();
        handleToggleMute();
      } else if (k === 'p') {
        e.preventDefault();
        handleToggleColorblind();
      } else if (k === 'escape') {
        setSelectedIdx(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, wonModalOpen, handleUndo, handleRestart, handleToggleMute, handleToggleColorblind]);

  const completedTubeCount = tubes.filter((t) => isTubeComplete(t)).length;

  return (
    <div className="studio-backdrop relative flex h-[100dvh] w-full flex-col items-center overflow-hidden">
      {/* Centered 9:16 portrait play column that breathes cleanly on mobile & desktop */}
      <div className="relative flex h-full w-full max-w-[540px] flex-col">
        {/* Top Control Bar — single row, ≥40px touch targets, well under 15% mobile height */}
        <header className="safe-pt relative z-30 flex items-center justify-between gap-1.5 px-2.5 pb-2 sm:px-4">
          {/* Left: Level Selector Trigger */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setDrawerOpen(true);
            }}
            aria-label={`Level ${levelDef.levelNumber}. Open level selector`}
            className="flex h-10 sm:h-11 min-w-[74px] sm:min-w-[84px] cursor-pointer items-center gap-1.5 rounded-2xl border border-slate-700/75 bg-slate-900/75 px-2.5 sm:px-3 text-sm font-bold text-slate-100 shadow-sm backdrop-blur-md transition-colors hover:bg-slate-800/90 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0 text-sky-400"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <span className="whitespace-nowrap tabular-nums">Lv. {levelDef.levelNumber}</span>
          </button>

          {/* Right: Core action buttons */}
          <div className="flex items-center gap-1">
            {/* Undo */}
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0 || Boolean(activePour)}
              aria-label="Undo last move"
              title="Undo (Z)"
              className="flex h-10 w-10 sm:h-11 sm:w-11 cursor-pointer items-center justify-center rounded-2xl border border-slate-700/70 bg-slate-900/75 text-slate-200 backdrop-blur-md transition-all hover:bg-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 14L4 9l5-5" />
                <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
              </svg>
            </button>

            {/* Restart */}
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart level"
              title="Restart (R)"
              className="flex h-10 w-10 sm:h-11 sm:w-11 cursor-pointer items-center justify-center rounded-2xl border border-slate-700/70 bg-slate-900/75 text-slate-200 backdrop-blur-md transition-all hover:bg-slate-800 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>

            {/* +1 Extra Tube (once per level) */}
            <button
              type="button"
              onClick={handleAddExtraTube}
              disabled={extraTubeUsed || won || Boolean(activePour)}
              aria-label={extraTubeUsed ? 'Extra tube already used' : 'Add 1 extra empty tube'}
              title={extraTubeUsed ? 'Extra tube used' : '+1 Extra Tube'}
              className={`relative flex h-10 w-10 sm:h-11 sm:w-11 cursor-pointer items-center justify-center rounded-2xl border backdrop-blur-md transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                extraTubeUsed
                  ? 'border-slate-800 bg-slate-900/50 text-slate-500'
                  : 'border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
              }`}
            >
              {/* Small test-tube icon with plus */}
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 4h6" />
                <path d="M7 4v13a2 2 0 0 0 4 0V4" />
                <path d="M18 8v8" />
                <path d="M14 12h8" />
              </svg>
            </button>

            {/* Colorblind / Shape-Pattern Toggle */}
            <button
              type="button"
              onClick={handleToggleColorblind}
              aria-label="Toggle colorblind shape patterns"
              aria-pressed={colorblindMode}
              title="Colorblind Patterns (P)"
              className={`flex h-10 w-10 sm:h-11 sm:w-11 cursor-pointer items-center justify-center rounded-2xl border backdrop-blur-md transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                colorblindMode
                  ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                  : 'border-slate-700/70 bg-slate-900/75 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="8" cy="8" r="3" />
                <polygon points="16.5,5 20,11 13,11" />
                <rect x="5" y="14" width="6" height="6" rx="1" />
                <path d="M16.5 14L20 17.5L16.5 21L13 17.5Z" />
              </svg>
            </button>

            {/* Sound Mute Toggle */}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
              aria-pressed={!soundMuted}
              title="Sound (M)"
              className="flex h-10 w-10 sm:h-11 sm:w-11 cursor-pointer items-center justify-center rounded-2xl border border-slate-700/70 bg-slate-900/75 text-slate-200 backdrop-blur-md transition-all hover:bg-slate-800 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              {soundMuted ? (
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M22 9l-6 6" />
                  <path d="M16 9l6 6" />
                </svg>
              ) : (
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
          </div>
        </header>

        {/* Quiet unboxed status metadata line (no pills) */}
        <div className="flex items-center justify-center gap-2 px-4 pt-0.5 pb-1 text-xs font-medium text-slate-400 tabular-nums">
          <span>
            {completedTubeCount}/{levelDef.colorCount} sorted
          </span>
          <span aria-hidden="true">·</span>
          <span>{moves} {moves === 1 ? 'move' : 'moves'}</span>
          {levelDef.isProcedural && (
            <>
              <span aria-hidden="true">·</span>
              <span>Endless</span>
            </>
          )}
        </div>

        {/* Main interactive glass tube playfield */}
        <main
          ref={playfieldRef}
          className="relative flex flex-1 flex-col items-center justify-center px-3 pt-8 pb-4 select-none"
        >
          <div
            className="flex flex-col items-center justify-center"
            style={{ gap: `${tubeLayout.rowGap}px` }}
          >
            {tubeLayout.rows.map((rowIndices, rowIdx) => (
              <div key={rowIdx} className="relative flex flex-col items-center">
                <div
                  className="relative z-10 flex items-end justify-center"
                  style={{ gap: `${tubeLayout.gapX}px` }}
                >
                  {rowIndices.map((tubeIdx) => {
                    const tube = tubes[tubeIdx];
                    const isSelected = selectedIdx === tubeIdx;
                    const isPourSrc = activePour?.srcIdx === tubeIdx;
                    const isValidTarget =
                      selectedIdx !== null &&
                      selectedIdx !== tubeIdx &&
                      !activePour &&
                      getPourInfo(tubes, selectedIdx, tubeIdx).valid;
                    const labelParts = [
                      `Bottle ${tubeIdx + 1}`,
                      tube.length === 0
                        ? 'empty'
                        : isTubeComplete(tube)
                          ? `complete, ${getLiquidColor(tube[0]).name}`
                          : tube
                              .slice()
                              .reverse()
                              .map((c) => {
                                const info = getLiquidColor(c);
                                return colorblindMode ? `${info.name} ${info.symbolName}` : info.name;
                              })
                              .join(', '),
                    ];

                    return (
                      <GlassTube
                        key={tubeIdx}
                        index={tubeIdx}
                        tube={tube}
                        width={tubeLayout.width}
                        height={tubeLayout.height}
                        selected={isSelected}
                        shaking={shakingIdx === tubeIdx}
                        colorblindMode={colorblindMode}
                        isHidden={isPourSrc}
                        hideCork={activePour?.dstIdx === tubeIdx}
                        justCompleted={justCompletedIdx === tubeIdx}
                        isValidTarget={isValidTarget}
                        onClick={() => handleTubeClick(tubeIdx)}
                        tubeRef={(el) => {
                          if (el) tubeRefs.current.set(tubeIdx, el);
                          else tubeRefs.current.delete(tubeIdx);
                        }}
                        ariaLabel={labelParts.join(': ')}
                      />
                    );
                  })}
                </div>

                {/* Subtle backlit studio shelf under each row */}
                <div
                  aria-hidden="true"
                  className="tube-shelf -mt-1.5 h-[3px] w-[108%] max-w-[480px] rounded-full"
                />
              </div>
            ))}
          </div>

          {/* Tilting bottle & colored pouring stream overlay */}
          {activePour && (
            <PourAnimationOverlay pour={activePour} colorblindMode={colorblindMode} />
          )}
        </main>

        {/* Quiet bottom helper strip — appears only when stuck (no moves) or on Level 1 onboarding */}
        <footer className="safe-pb flex min-h-[44px] items-center justify-center px-4">
          {stuck ? (
            <div className="flex items-center gap-3 text-xs font-medium text-amber-200/95">
              <span>No moves left</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="cursor-pointer font-semibold text-sky-300 underline-offset-4 hover:underline"
                >
                  Undo
                </button>
              )}
              {!extraTubeUsed && (
                <button
                  type="button"
                  onClick={handleAddExtraTube}
                  className="cursor-pointer font-semibold text-sky-300 underline-offset-4 hover:underline"
                >
                  +1 Tube
                </button>
              )}
              <button
                type="button"
                onClick={handleRestart}
                className="cursor-pointer font-semibold text-slate-200 underline-offset-4 hover:underline"
              >
                Restart
              </button>
            </div>
          ) : levelDef.levelNumber === 1 && moves === 0 && selectedIdx === null ? (
            <p className="text-xs text-slate-400">
              Tap a bottle to lift it, then tap another to pour
            </p>
          ) : null}
        </footer>
      </div>

      {/* Confetti celebration overlay */}
      <ConfettiCanvas active={confettiActive} colors={activePalette} />

      {/* Level select slide-up drawer */}
      <LevelDrawer
        open={drawerOpen}
        currentLevel={levelDef.levelNumber}
        highestUnlocked={highestUnlocked}
        completedLevels={completedLevels}
        bestMoves={bestMoves}
        onSelectLevel={loadLevel}
        onClose={() => setDrawerOpen(false)}
      />

      {/* Victory modal */}
      <WinModal
        open={wonModalOpen}
        levelNumber={levelDef.levelNumber}
        moves={moves}
        parMoves={levelDef.parMoves}
        isNewBest={isNewBest}
        onReplay={handleRestart}
        onNextLevel={() => loadLevel(levelDef.levelNumber + 1)}
      />
    </div>
  );
}
