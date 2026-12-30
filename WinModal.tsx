import React from 'react';

interface WinModalProps {
  open: boolean;
  levelNumber: number;
  moves: number;
  parMoves: number;
  isNewBest: boolean;
  onReplay: () => void;
  onNextLevel: () => void;
}

export const WinModal: React.FC<WinModalProps> = ({
  open,
  levelNumber,
  moves,
  parMoves,
  isNewBest,
  onReplay,
  onNextLevel,
}) => {
  if (!open) return null;

  const stars = moves <= parMoves ? 3 : moves <= Math.ceil(parMoves * 1.35) ? 2 : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 px-5 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Level ${levelNumber} Complete`}
    >
      <div className="animate-modal-pop flex w-full max-w-[340px] flex-col items-center rounded-3xl border border-slate-700/80 bg-slate-900/95 px-6 py-7 text-center shadow-2xl">
        {/* Star trio */}
        <div className="mb-4 flex items-center gap-2" aria-label={`${stars} out of 3 stars`}>
          {[1, 2, 3].map((idx) => {
            const filled = idx <= stars;
            return (
              <svg
                key={idx}
                width={idx === 2 ? 40 : 32}
                height={idx === 2 ? 40 : 32}
                viewBox="0 0 24 24"
                className={idx === 2 ? '-mt-2' : ''}
                fill={filled ? '#fbbf24' : 'rgba(51,65,85,0.7)'}
                stroke={filled ? '#f59e0b' : 'rgba(100,116,139,0.5)'}
                strokeWidth="1.4"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            );
          })}
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-white">
          Level {levelNumber} Solved
        </h2>
        <p className="mt-1.5 text-sm text-slate-300 tabular-nums">
          {moves} moves{isNewBest ? ' · Best' : ` · Par ${parMoves}`}
        </p>

        <div className="mt-6 flex w-full items-center gap-2.5">
          <button
            type="button"
            onClick={onReplay}
            className="h-12 flex-1 cursor-pointer whitespace-nowrap rounded-2xl border border-slate-700 bg-slate-800 px-4 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={onNextLevel}
            className="h-12 flex-[1.5] cursor-pointer whitespace-nowrap rounded-2xl bg-sky-500 px-5 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition-colors hover:bg-sky-400 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200"
          >
            Next Level
          </button>
        </div>
      </div>
    </div>
  );
};
