import React, { useEffect, useState } from 'react';
import { getLevelColorCount, HANDCRAFTED_COUNT } from '../game/levels';

interface LevelDrawerProps {
  open: boolean;
  currentLevel: number;
  highestUnlocked: number;
  completedLevels: number[];
  bestMoves: Record<number, number>;
  onSelectLevel: (level: number) => void;
  onClose: () => void;
}

export const LevelDrawer: React.FC<LevelDrawerProps> = ({
  open,
  currentLevel,
  highestUnlocked,
  completedLevels,
  bestMoves,
  onSelectLevel,
  onClose,
}) => {
  const [customLevel, setCustomLevel] = useState(String(Math.max(HANDCRAFTED_COUNT + 1, highestUnlocked)));

  useEffect(() => {
    if (open) {
      setCustomLevel(String(Math.max(HANDCRAFTED_COUNT + 1, highestUnlocked)));
    }
  }, [open, highestUnlocked]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const completedSet = new Set(completedLevels);
  const maxEndlessTile = Math.max(30, highestUnlocked + 4);
  const handcrafted = Array.from({ length: HANDCRAFTED_COUNT }, (_, i) => i + 1);
  const endless = Array.from(
    { length: Math.min(20, maxEndlessTile - HANDCRAFTED_COUNT) },
    (_, i) => HANDCRAFTED_COUNT + 1 + i
  );

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customLevel, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 9999) {
      onSelectLevel(parsed);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Select Level"
      onClick={onClose}
    >
      <div
        className="animate-drawer-slide safe-pb flex max-h-[82dvh] w-full max-w-[520px] flex-col rounded-t-3xl border border-b-0 border-slate-700/70 bg-slate-900/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle & Header */}
        <div className="flex flex-col items-center px-5 pt-3 pb-3 border-b border-slate-800/90">
          <div className="mb-3 h-1.5 w-10 rounded-full bg-slate-700" aria-hidden="true" />
          <div className="flex w-full items-center justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-100">
                Levels
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                {completedLevels.length} solved · Highest Lv. {highestUnlocked}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close level selector"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable level grid */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 overscroll-contain">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-slate-400">
                Handcrafted · 3 to 8 colors
              </h3>
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              {handcrafted.map((num) => {
                const isDone = completedSet.has(num);
                const isCurrent = num === currentLevel;
                const colors = getLevelColorCount(num);
                const best = bestMoves[num];

                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      onSelectLevel(num);
                      onClose();
                    }}
                    className={`relative flex min-h-[60px] cursor-pointer flex-col items-center justify-center rounded-2xl border px-1 py-2 transition-transform active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                      isCurrent
                        ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                        : isDone
                          ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-100 hover:bg-emerald-500/20'
                          : 'border-slate-700/80 bg-slate-800/75 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-base font-bold leading-none tabular-nums">
                      {num}
                    </span>
                    <span className="mt-1 text-[10px] leading-none text-slate-400 tabular-nums">
                      {best ? `${best} mv` : `${colors}c`}
                    </span>
                    {isDone && (
                      <span
                        aria-label="Solved"
                        className="absolute right-1.5 top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 text-slate-950"
                      >
                        <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2.2 6.4L4.8 9L9.8 3.2" />
                        </svg>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-xs font-semibold tracking-wide text-slate-400">
                Endless Procedural · Lv. 21+
              </h3>
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              {endless.map((num) => {
                const isDone = completedSet.has(num);
                const isCurrent = num === currentLevel;
                const colors = getLevelColorCount(num);
                const best = bestMoves[num];

                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      onSelectLevel(num);
                      onClose();
                    }}
                    className={`relative flex min-h-[60px] cursor-pointer flex-col items-center justify-center rounded-2xl border px-1 py-2 transition-transform active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                      isCurrent
                        ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                        : isDone
                          ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-100 hover:bg-emerald-500/20'
                          : 'border-slate-700/80 bg-slate-800/60 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-base font-bold leading-none tabular-nums">
                      {num}
                    </span>
                    <span className="mt-1 text-[10px] leading-none text-slate-400 tabular-nums">
                      {best ? `${best} mv` : `${colors}c`}
                    </span>
                    {isDone && (
                      <span
                        aria-label="Solved"
                        className="absolute right-1.5 top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 text-slate-950"
                      >
                        <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2.2 6.4L4.8 9L9.8 3.2" />
                        </svg>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick jump to any procedural level number */}
            <form onSubmit={handleJump} className="mt-4 flex items-center gap-2">
              <label htmlFor="jump-level-input" className="sr-only">
                Jump to level number
              </label>
              <input
                id="jump-level-input"
                type="number"
                min={1}
                max={9999}
                value={customLevel}
                onChange={(e) => setCustomLevel(e.target.value)}
                placeholder="Level #"
                className="h-11 flex-1 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 text-sm font-medium text-slate-100 tabular-nums placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 cursor-pointer whitespace-nowrap rounded-xl bg-slate-100 px-5 text-sm font-semibold text-slate-900 transition-colors hover:bg-white active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                Go to Level
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};
