export type ColorId = number;

export interface LiquidColor {
  id: ColorId;
  name: string;
  /** Primary vibrant hex for confetti, stream, and glow */
  base: string;
  /** Top lighter gradient stop inside the tube */
  light: string;
  /** Bottom deeper gradient stop inside the tube */
  dark: string;
  /** Curved meniscus surface ellipse fill */
  surface: string;
  /** High-contrast foreground stroke/fill for colorblind shapes */
  glyph: string;
  /** Subtle repeating texture CSS background for pattern mode */
  patternType:
    | 'circle'
    | 'diamond'
    | 'plus'
    | 'triangle'
    | 'star'
    | 'wave'
    | 'dots'
    | 'square'
    | 'slash'
    | 'bars';
  /** Short accessible symbol label */
  symbolName: string;
}

export const LIQUID_COLORS: Record<ColorId, LiquidColor> = {
  0: {
    id: 0,
    name: 'Ruby',
    base: '#ef4444',
    light: '#f87171',
    dark: '#b91c1c',
    surface: '#fca5a5',
    glyph: 'rgba(255, 255, 255, 0.92)',
    patternType: 'circle',
    symbolName: 'Circle',
  },
  1: {
    id: 1,
    name: 'Sapphire',
    base: '#2563eb',
    light: '#60a5fa',
    dark: '#1d4ed8',
    surface: '#93c5fd',
    glyph: 'rgba(255, 255, 255, 0.92)',
    patternType: 'diamond',
    symbolName: 'Diamond',
  },
  2: {
    id: 2,
    name: 'Emerald',
    base: '#10b981',
    light: '#34d399',
    dark: '#047857',
    surface: '#6ee7b7',
    glyph: 'rgba(6, 44, 32, 0.85)',
    patternType: 'plus',
    symbolName: 'Plus',
  },
  3: {
    id: 3,
    name: 'Amber',
    base: '#f59e0b',
    light: '#fbbf24',
    dark: '#b45309',
    surface: '#fde68a',
    glyph: 'rgba(69, 26, 3, 0.86)',
    patternType: 'triangle',
    symbolName: 'Triangle',
  },
  4: {
    id: 4,
    name: 'Amethyst',
    base: '#8b5cf6',
    light: '#a78bfa',
    dark: '#6d28d9',
    surface: '#c4b5fd',
    glyph: 'rgba(255, 255, 255, 0.94)',
    patternType: 'star',
    symbolName: 'Star',
  },
  5: {
    id: 5,
    name: 'Coral',
    base: '#f97316',
    light: '#fb923c',
    dark: '#c2410c',
    surface: '#fdba74',
    glyph: 'rgba(67, 20, 7, 0.86)',
    patternType: 'wave',
    symbolName: 'Wave',
  },
  6: {
    id: 6,
    name: 'Cyan',
    base: '#06b6d4',
    light: '#22d3ee',
    dark: '#0e7490',
    surface: '#67e8f9',
    glyph: 'rgba(8, 51, 68, 0.86)',
    patternType: 'dots',
    symbolName: 'Dots',
  },
  7: {
    id: 7,
    name: 'Magenta',
    base: '#ec4899',
    light: '#f472b6',
    dark: '#be185d',
    surface: '#f9a8d4',
    glyph: 'rgba(255, 255, 255, 0.94)',
    patternType: 'square',
    symbolName: 'Square',
  },
  8: {
    id: 8,
    name: 'Lime',
    base: '#84cc16',
    light: '#a3e635',
    dark: '#4d7c0f',
    surface: '#d9f99d',
    glyph: 'rgba(26, 46, 5, 0.88)',
    patternType: 'slash',
    symbolName: 'Slash',
  },
  9: {
    id: 9,
    name: 'Pearl',
    base: '#94a3b8',
    light: '#cbd5e1',
    dark: '#475569',
    surface: '#e2e8f0',
    glyph: 'rgba(15, 23, 42, 0.88)',
    patternType: 'bars',
    symbolName: 'Bars',
  },
};

export function getLiquidColor(id: ColorId): LiquidColor {
  return LIQUID_COLORS[id] ?? LIQUID_COLORS[0];
}
