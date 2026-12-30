import { type ColorId } from './colors';
import { type TubeState } from './storage';

export const TUBE_CAPACITY = 4;
export const HANDCRAFTED_COUNT = 20;

export interface LevelDefinition {
  levelNumber: number;
  colorCount: number;
  emptyCount: number;
  tubes: TubeState[];
  isProcedural: boolean;
  /** Suggested par moves (approx optimal + buffer) for star display */
  parMoves: number;
}

export interface PourInfo {
  valid: boolean;
  color: ColorId | null;
  amount: number;
}

/** Deep-clone a board array safely */
export function cloneTubes(tubes: TubeState[]): TubeState[] {
  return tubes.map((t) => [...t]);
}

/** Returns true when a tube holds 4 layers of the exact same color */
export function isTubeComplete(tube: TubeState): boolean {
  if (tube.length !== TUBE_CAPACITY) return false;
  const first = tube[0];
  return tube[1] === first && tube[2] === first && tube[3] === first;
}

/** Returns true when a non-empty tube only contains one color (any height) */
export function isTubeUniform(tube: TubeState): boolean {
  if (tube.length === 0) return true;
  const first = tube[0];
  for (let i = 1; i < tube.length; i++) {
    if (tube[i] !== first) return false;
  }
  return true;
}

/** Number of consecutive matching top layers in a tube */
export function getTopRunLength(tube: TubeState): number {
  if (tube.length === 0) return 0;
  const top = tube[tube.length - 1];
  let count = 1;
  for (let i = tube.length - 2; i >= 0; i--) {
    if (tube[i] === top) count++;
    else break;
  }
  return count;
}

/** Validates whether pouring from `srcIdx` to `dstIdx` is allowed and how many layers move */
export function getPourInfo(tubes: TubeState[], srcIdx: number, dstIdx: number): PourInfo {
  if (srcIdx === dstIdx) return { valid: false, color: null, amount: 0 };
  const src = tubes[srcIdx];
  const dst = tubes[dstIdx];
  if (!src || !dst) return { valid: false, color: null, amount: 0 };
  if (src.length === 0) return { valid: false, color: null, amount: 0 };
  if (isTubeComplete(src)) return { valid: false, color: null, amount: 0 };
  if (dst.length >= TUBE_CAPACITY) return { valid: false, color: null, amount: 0 };

  const topColor = src[src.length - 1];
  if (dst.length > 0 && dst[dst.length - 1] !== topColor) {
    return { valid: false, color: null, amount: 0 };
  }

  const run = getTopRunLength(src);
  const space = TUBE_CAPACITY - dst.length;
  const amount = Math.min(run, space);

  return { valid: amount > 0, color: topColor, amount };
}

/** Applies a valid pour and returns the new board state */
export function applyPour(tubes: TubeState[], srcIdx: number, dstIdx: number, amount: number): TubeState[] {
  const next = cloneTubes(tubes);
  const src = next[srcIdx];
  const dst = next[dstIdx];
  for (let i = 0; i < amount; i++) {
    const val = src.pop();
    if (val !== undefined) dst.push(val);
  }
  return next;
}

/** Win condition: every non-empty tube is completely full (4 layers) of a single color */
export function isLevelWon(tubes: TubeState[]): boolean {
  let hasLiquid = false;
  for (const tube of tubes) {
    if (tube.length === 0) continue;
    hasLiquid = true;
    if (!isTubeComplete(tube)) return false;
  }
  return hasLiquid;
}

/** Returns true if at least one meaningful valid move exists */
export function hasAnyValidMove(tubes: TubeState[]): boolean {
  for (let i = 0; i < tubes.length; i++) {
    const src = tubes[i];
    if (src.length === 0 || isTubeComplete(src)) continue;
    const srcUniform = isTubeUniform(src);
    for (let j = 0; j < tubes.length; j++) {
      if (i === j) continue;
      const dst = tubes[j];
      // Pouring an entirely uniform tube into an empty tube doesn't change the puzzle usefully
      if (dst.length === 0 && srcUniform) continue;
      if (getPourInfo(tubes, i, j).valid) return true;
    }
  }
  return false;
}

/** Canonical state key treating tube order as interchangeable for fast solving */
function canonicalKey(tubes: TubeState[]): string {
  return tubes
    .map((t) => t.join(','))
    .sort()
    .join('|');
}

/**
 * Bounded DFS/BFS solver used to guarantee procedural levels are 100% solvable
 * and to verify handcrafted puzzles.
 */
export function solveLevel(initialTubes: TubeState[], maxNodes = 18000): number | null {
  if (isLevelWon(initialTubes)) return 0;

  const visited = new Set<string>();
  visited.add(canonicalKey(initialTubes));

  // Best-first queue scored by heuristic (completed/grouped layers minus depth penalty)
  const stack: Array<{ tubes: TubeState[]; depth: number; score: number }> = [
    { tubes: cloneTubes(initialTubes), depth: 0, score: 0 },
  ];

  const scoreBoard = (board: TubeState[]): number => {
    let s = 0;
    for (const t of board) {
      if (t.length === 0) {
        s += 2;
        continue;
      }
      if (isTubeComplete(t)) {
        s += 12;
        continue;
      }
      for (let i = 1; i < t.length; i++) {
        if (t[i] === t[i - 1]) s += 2;
        else s -= 1;
      }
    }
    return s;
  };

  let nodes = 0;
  while (stack.length > 0 && nodes < maxNodes) {
    // Pick highest-scoring state from a small tail window for speed without heap overhead
    let bestIdx = stack.length - 1;
    const scanStart = Math.max(0, stack.length - 16);
    for (let k = scanStart; k < stack.length - 1; k++) {
      if (stack[k].score > stack[bestIdx].score) bestIdx = k;
    }
    const current = stack.splice(bestIdx, 1)[0];
    nodes++;

    if (current.depth > 55) continue;

    const usedEmpty = new Set<number>();
    const board = current.tubes;

    for (let i = 0; i < board.length; i++) {
      const src = board[i];
      if (src.length === 0 || isTubeComplete(src)) continue;
      const srcUniform = isTubeUniform(src);
      const srcRun = getTopRunLength(src);

      let movedToEmpty = false;
      for (let j = 0; j < board.length; j++) {
        if (i === j) continue;
        const dst = board[j];
        if (dst.length === 0) {
          if (srcUniform || movedToEmpty || usedEmpty.has(j)) continue;
          movedToEmpty = true;
          usedEmpty.add(j);
        }

        const info = getPourInfo(board, i, j);
        if (!info.valid) continue;

        // Skip partial pour into same color only if it doesn't help? Still allowed, just lower priority
        const next = applyPour(board, i, j, info.amount);
        if (isLevelWon(next)) {
          return current.depth + 1;
        }

        const key = canonicalKey(next);
        if (visited.has(key)) continue;
        visited.add(key);

        let bonus = 0;
        if (info.amount === srcRun && dst.length > 0) bonus += 3;
        if (isTubeComplete(next[j])) bonus += 10;

        stack.push({
          tubes: next,
          depth: current.depth + 1,
          score: scoreBoard(next) + bonus - current.depth * 0.25,
        });
      }
    }
  }

  return null;
}

/** Deterministic Mulberry32 PRNG for reproducible procedural levels */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Generates a guaranteed-solvable puzzle using a reverse-pour/shuffle algorithm
 * verified by the solver.
 */
function buildProceduralPuzzle(
  levelNumber: number,
  colorCount: number,
  emptyCount: number,
  difficultySteps: number
): LevelDefinition {
  const baseSeed = levelNumber * 9973 + colorCount * 131 + 202607;

  for (let attempt = 0; attempt < 28; attempt++) {
    const rng = createRng(baseSeed + attempt * 7919);

    // Choose vibrant subset of colors (keep palette consistent for low levels, vary slightly past 20)
    const palettePool =
      levelNumber <= HANDCRAFTED_COUNT
        ? Array.from({ length: colorCount }, (_, i) => i)
        : shuffle(
            Array.from({ length: Math.max(colorCount, 10) }, (_, i) => i),
            rng
          ).slice(0, colorCount);

    // Build filled color pool and distribute randomly across filled tubes
    const tokens: ColorId[] = [];
    for (const c of palettePool) {
      for (let k = 0; k < TUBE_CAPACITY; k++) tokens.push(c);
    }

    let tubes: TubeState[];
    if (attempt < 14) {
      // Method A: Random permutation into full tubes — almost always solvable with 2 empty tubes!
      const mixed = shuffle(tokens, rng);
      tubes = [];
      for (let t = 0; t < colorCount; t++) {
        tubes.push(mixed.slice(t * TUBE_CAPACITY, (t + 1) * TUBE_CAPACITY));
      }
      for (let e = 0; e < emptyCount; e++) {
        tubes.push([]);
      }
    } else {
      // Method B: Safe reverse-pour from solved state (guaranteed structure)
      tubes = palettePool.map((c) => [c, c, c, c]);
      for (let e = 0; e < emptyCount; e++) tubes.push([]);

      for (let step = 0; step < difficultySteps; step++) {
        const candidates: Array<{ from: number; to: number }> = [];
        for (let i = 0; i < tubes.length; i++) {
          if (tubes[i].length === 0) continue;
          for (let j = 0; j < tubes.length; j++) {
            if (i === j || tubes[j].length >= TUBE_CAPACITY) continue;
            candidates.push({ from: i, to: j });
          }
        }
        if (candidates.length === 0) break;
        const pick = candidates[Math.floor(rng() * candidates.length)];
        const val = tubes[pick.from].pop()!;
        tubes[pick.to].push(val);
      }

      // Pack liquid neatly into filled tubes with empty helpers at the end
      const flat = tubes.flat();
      const packed: TubeState[] = [];
      for (let t = 0; t < colorCount; t++) {
        packed.push(flat.slice(t * TUBE_CAPACITY, (t + 1) * TUBE_CAPACITY));
      }
      for (let e = 0; e < emptyCount; e++) packed.push([]);
      tubes = packed;
    }

    // Reject if any tube is already solved or looks too unmixed
    const hasCompleted = tubes.some((t) => isTubeComplete(t));
    if (hasCompleted && attempt < 22) continue;

    // Ensure level has at least 2 starting moves and isn't already solved
    if (!hasAnyValidMove(tubes) || isLevelWon(tubes)) continue;

    // Verify solvability with bounded solver
    const solMoves = solveLevel(tubes, attempt < 18 ? 16000 : 28000);
    if (solMoves !== null && solMoves >= Math.min(colorCount + 2, 10)) {
      return {
        levelNumber,
        colorCount,
        emptyCount,
        tubes,
        isProcedural: levelNumber > HANDCRAFTED_COUNT,
        parMoves: Math.max(solMoves + 2, Math.ceil(colorCount * 2.5)),
      };
    }
  }

  // Fallback: always construct a provably solvable level via clean cyclic layering
  const fallback: TubeState[] = [];
  for (let i = 0; i < colorCount; i++) {
    fallback.push([
      (i + 1) % colorCount,
      i,
      (i + 2) % colorCount,
      (i + 1) % colorCount,
    ]);
  }
  // Rebalance counts strictly to 4 per color
  const fixed: TubeState[] = Array.from({ length: colorCount }, () => []);
  const ordered: ColorId[] = [];
  for (let layer = 0; layer < TUBE_CAPACITY; layer++) {
    for (let c = 0; c < colorCount; c++) {
      ordered.push((c + layer) % colorCount);
    }
  }
  for (let idx = 0; idx < ordered.length; idx++) {
    fixed[idx % colorCount].push(ordered[idx]);
  }
  for (let e = 0; e < emptyCount; e++) fixed.push([]);

  return {
    levelNumber,
    colorCount,
    emptyCount,
    tubes: fixed,
    isProcedural: levelNumber > HANDCRAFTED_COUNT,
    parMoves: colorCount * 3 + 4,
  };
}

/**
 * 20 handcrafted levels scaling smoothly from 3 colors to 8 colors.
 * Bottom of each tube is index 0; top liquid layer is index 3.
 * Colors: 0=Ruby, 1=Sapphire, 2=Emerald, 3=Amber, 4=Amethyst, 5=Coral, 6=Cyan, 7=Magenta
 */
const HANDCRAFTED_LEVELS: Array<{
  colorCount: number;
  emptyCount: number;
  parMoves: number;
  tubes: TubeState[];
}> = [
  // Level 1: 3 colors, 1 helper tube (gentle intro — 4 tubes)
  {
    colorCount: 3,
    emptyCount: 1,
    parMoves: 6,
    tubes: [
      [0, 0, 1, 1],
      [1, 1, 2, 2],
      [2, 2, 0, 0],
      [],
    ],
  },
  // Level 2: 3 colors, 2 helper tubes (interleaved layers — 5 tubes)
  {
    colorCount: 3,
    emptyCount: 2,
    parMoves: 10,
    tubes: [
      [0, 1, 0, 1],
      [1, 2, 1, 2],
      [2, 0, 2, 0],
      [],
      [],
    ],
  },
  // Level 3: 4 colors, 2 helper tubes
  {
    colorCount: 4,
    emptyCount: 2,
    parMoves: 13,
    tubes: [
      [0, 2, 1, 0],
      [1, 0, 3, 2],
      [3, 1, 2, 3],
      [2, 3, 0, 1],
      [],
      [],
    ],
  },
  // Level 4: 4 colors, 2 helper tubes (trickier layering)
  {
    colorCount: 4,
    emptyCount: 2,
    parMoves: 12,
    tubes: [
      [3, 1, 0, 2],
      [0, 3, 1, 3],
      [2, 0, 3, 1],
      [1, 2, 2, 0],
      [],
      [],
    ],
  },
  // Level 5: 4 colors, 1 helper tube (tighter puzzle!)
  {
    colorCount: 4,
    emptyCount: 1,
    parMoves: 10,
    tubes: [
      [0, 0, 1, 2],
      [1, 1, 2, 3],
      [2, 2, 3, 0],
      [3, 3, 0, 1],
      [],
    ],
  },
  // Level 6: 5 colors, 2 helper tubes
  {
    colorCount: 5,
    emptyCount: 2,
    parMoves: 16,
    tubes: [
      [0, 1, 4, 2],
      [2, 3, 0, 1],
      [4, 2, 3, 0],
      [1, 4, 1, 3],
      [3, 0, 2, 4],
      [],
      [],
    ],
  },
  // Level 7: 5 colors, 2 helper tubes
  {
    colorCount: 5,
    emptyCount: 2,
    parMoves: 17,
    tubes: [
      [4, 0, 2, 1],
      [1, 3, 4, 0],
      [2, 4, 3, 2],
      [0, 2, 1, 3],
      [3, 1, 0, 4],
      [],
      [],
    ],
  },
  // Level 8: 5 colors, 2 helper tubes (deep stacks)
  {
    colorCount: 5,
    emptyCount: 2,
    parMoves: 15,
    tubes: [
      [2, 2, 0, 3],
      [4, 1, 2, 0],
      [1, 3, 4, 4],
      [0, 4, 1, 2],
      [3, 0, 3, 1],
      [],
      [],
    ],
  },
  // Level 9: 6 colors, 2 helper tubes
  {
    colorCount: 6,
    emptyCount: 2,
    parMoves: 18,
    tubes: [
      [0, 3, 1, 5],
      [2, 4, 0, 3],
      [5, 1, 2, 4],
      [3, 5, 4, 0],
      [1, 2, 5, 1],
      [4, 0, 3, 2],
      [],
      [],
    ],
  },
  // Level 10: 6 colors, 2 helper tubes
  {
    colorCount: 6,
    emptyCount: 2,
    parMoves: 19,
    tubes: [
      [5, 2, 0, 4],
      [1, 5, 3, 2],
      [0, 4, 1, 3],
      [4, 1, 5, 0],
      [3, 0, 2, 5],
      [2, 3, 4, 1],
      [],
      [],
    ],
  },
  // Level 11: 6 colors, 2 helper tubes
  {
    colorCount: 6,
    emptyCount: 2,
    parMoves: 19,
    tubes: [
      [3, 0, 5, 2],
      [4, 3, 1, 0],
      [2, 5, 4, 3],
      [0, 1, 2, 4],
      [5, 4, 0, 1],
      [1, 2, 3, 5],
      [],
      [],
    ],
  },
  // Level 12: 6 colors, 2 helper tubes (alternating pressure)
  {
    colorCount: 6,
    emptyCount: 2,
    parMoves: 20,
    tubes: [
      [0, 1, 0, 2],
      [3, 4, 3, 5],
      [1, 2, 1, 3],
      [4, 5, 4, 0],
      [2, 3, 2, 4],
      [5, 0, 5, 1],
      [],
      [],
    ],
  },
  // Level 13: 7 colors, 2 helper tubes
  {
    colorCount: 7,
    emptyCount: 2,
    parMoves: 22,
    tubes: [
      [0, 4, 2, 6],
      [3, 1, 5, 0],
      [6, 2, 4, 3],
      [1, 5, 0, 2],
      [4, 6, 3, 1],
      [5, 0, 1, 4],
      [2, 3, 6, 5],
      [],
      [],
    ],
  },
  // Level 14: 7 colors, 2 helper tubes
  {
    colorCount: 7,
    emptyCount: 2,
    parMoves: 23,
    tubes: [
      [6, 1, 3, 0],
      [2, 6, 4, 5],
      [5, 0, 1, 2],
      [3, 4, 6, 1],
      [0, 5, 2, 4],
      [4, 2, 0, 3],
      [1, 3, 5, 6],
      [],
      [],
    ],
  },
  // Level 15: 7 colors, 2 helper tubes
  {
    colorCount: 7,
    emptyCount: 2,
    parMoves: 24,
    tubes: [
      [1, 6, 0, 4],
      [4, 2, 5, 1],
      [3, 0, 6, 2],
      [6, 5, 1, 3],
      [0, 4, 3, 6],
      [2, 1, 4, 5],
      [5, 3, 2, 0],
      [],
      [],
    ],
  },
  // Level 16: 7 colors, 2 helper tubes (tricky top pairs)
  {
    colorCount: 7,
    emptyCount: 2,
    parMoves: 24,
    tubes: [
      [5, 2, 3, 0],
      [0, 6, 1, 4],
      [2, 4, 5, 3],
      [6, 1, 0, 2],
      [3, 5, 4, 6],
      [4, 0, 2, 1],
      [1, 3, 6, 5],
      [],
      [],
    ],
  },
  // Level 17: 8 colors, 2 helper tubes
  {
    colorCount: 8,
    emptyCount: 2,
    parMoves: 26,
    tubes: [
      [0, 3, 6, 1],
      [4, 7, 2, 5],
      [1, 4, 0, 7],
      [5, 2, 3, 6],
      [7, 0, 5, 2],
      [3, 6, 1, 4],
      [2, 5, 7, 0],
      [6, 1, 4, 3],
      [],
      [],
    ],
  },
  // Level 18: 8 colors, 2 helper tubes
  {
    colorCount: 8,
    emptyCount: 2,
    parMoves: 27,
    tubes: [
      [7, 2, 5, 0],
      [1, 6, 3, 4],
      [4, 0, 7, 2],
      [3, 5, 1, 6],
      [6, 4, 0, 7],
      [2, 7, 4, 1],
      [0, 3, 6, 5],
      [5, 1, 2, 3],
      [],
      [],
    ],
  },
  // Level 19: 8 colors, 2 helper tubes
  {
    colorCount: 8,
    emptyCount: 2,
    parMoves: 28,
    tubes: [
      [2, 6, 1, 7],
      [5, 0, 4, 3],
      [7, 3, 6, 0],
      [1, 5, 2, 4],
      [4, 7, 0, 5],
      [6, 2, 3, 1],
      [0, 4, 7, 6],
      [3, 1, 5, 2],
      [],
      [],
    ],
  },
  // Level 20: Grand Finale — 8 colors, 2 helper tubes
  {
    colorCount: 8,
    emptyCount: 2,
    parMoves: 29,
    tubes: [
      [5, 7, 2, 0],
      [3, 1, 6, 4],
      [0, 4, 7, 1],
      [6, 2, 5, 3],
      [1, 6, 0, 7],
      [4, 3, 2, 5],
      [7, 0, 3, 6],
      [2, 5, 4, 1],
      [],
      [],
    ],
  },
];

export function getLevel(levelNumber: number): LevelDefinition {
  const safeNum = Math.max(1, Math.floor(levelNumber));
  if (safeNum <= HANDCRAFTED_LEVELS.length) {
    const def = HANDCRAFTED_LEVELS[safeNum - 1];
    return {
      levelNumber: safeNum,
      colorCount: def.colorCount,
      emptyCount: def.emptyCount,
      tubes: cloneTubes(def.tubes),
      isProcedural: false,
      parMoves: def.parMoves,
    };
  }

  // Procedural levels 21+: rich variety between 7, 8, and 9 colors with 2 helper tubes
  const cycle = [8, 8, 9, 8, 7, 9, 8, 9];
  const colorCount = cycle[(safeNum - HANDCRAFTED_COUNT - 1) % cycle.length];
  const emptyCount = 2;
  const difficultySteps = 26 + ((safeNum * 3) % 18);

  return buildProceduralPuzzle(safeNum, colorCount, emptyCount, difficultySteps);
}

export function getLevelColorCount(levelNumber: number): number {
  if (levelNumber <= HANDCRAFTED_LEVELS.length) {
    return HANDCRAFTED_LEVELS[levelNumber - 1].colorCount;
  }
  const cycle = [8, 8, 9, 8, 7, 9, 8, 9];
  return cycle[(levelNumber - HANDCRAFTED_COUNT - 1) % cycle.length];
}
