import React from 'react';
import { type ColorId, getLiquidColor, type LiquidColor } from '../game/colors';
import { isTubeComplete, TUBE_CAPACITY } from '../game/levels';
import { type TubeState } from '../game/storage';

interface GlassTubeProps {
  tube: TubeState;
  index?: number;
  width: number;
  height: number;
  selected?: boolean;
  shaking?: boolean;
  colorblindMode: boolean;
  isHidden?: boolean;
  justCompleted?: boolean;
  /** Temporarily suppress cork while this bottle is actively receiving a pour */
  hideCork?: boolean;
  /** Render as a floating overlay bottle without button wrapper */
  isOverlay?: boolean;
  /** Custom inner liquid fraction (0..1 per slot) for smooth draining during tilt animation */
  drainTopAmount?: number;
  /** Optional subtle highlight when target is valid while another tube is selected */
  isValidTarget?: boolean;
  onClick?: () => void;
  tubeRef?: (el: HTMLDivElement | null) => void;
  ariaLabel?: string;
}

/** Crisp inline SVG geometric glyph for colorblind / pattern mode */
function PatternGlyph({ color, size }: { color: LiquidColor; size: number }) {
  const s = Math.max(12, Math.min(20, size));
  const stroke = color.glyph;
  const common = {
    width: s,
    height: s,
    viewBox: '0 0 20 20',
    'aria-hidden': true as const,
    className: 'drop-shadow-[0_1px_1px_rgba(0,0,0,0.28)]',
  };

  switch (color.patternType) {
    case 'circle':
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="5.5" fill="none" stroke={stroke} strokeWidth="2.4" />
        </svg>
      );
    case 'diamond':
      return (
        <svg {...common}>
          <polygon points="10,3 17,10 10,17 3,10" fill={stroke} />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <path d="M10 3.5V16.5M3.5 10H16.5" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'triangle':
      return (
        <svg {...common}>
          <polygon points="10,3.5 17,15.5 3,15.5" fill="none" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <polygon
            points="10,2.5 12.2,7.4 17.5,8 13.6,11.6 14.7,16.8 10,14 5.3,16.8 6.4,11.6 2.5,8 7.8,7.4"
            fill={stroke}
          />
        </svg>
      );
    case 'wave':
      return (
        <svg {...common}>
          <path
            d="M2.5 8.5C5 5.5 7.5 5.5 10 8.5C12.5 11.5 15 11.5 17.5 8.5M2.5 13.5C5 10.5 7.5 10.5 10 13.5C12.5 16.5 15 16.5 17.5 13.5"
            fill="none"
            stroke={stroke}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'dots':
      return (
        <svg {...common}>
          <circle cx="6.2" cy="7" r="2.2" fill={stroke} />
          <circle cx="13.8" cy="7" r="2.2" fill={stroke} />
          <circle cx="10" cy="13.8" r="2.2" fill={stroke} />
        </svg>
      );
    case 'square':
      return (
        <svg {...common}>
          <rect x="4.5" y="4.5" width="11" height="11" rx="2" fill="none" stroke={stroke} strokeWidth="2.4" />
        </svg>
      );
    case 'slash':
      return (
        <svg {...common}>
          <path d="M5 15L15 5M4 9.5L9.5 4M10.5 16L16 10.5" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'bars':
      return (
        <svg {...common}>
          <path d="M5.5 4.5V15.5M10 4.5V15.5M14.5 4.5V15.5" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
  }
}

/** Subtle repeating texture inside each liquid layer when pattern mode is enabled */
function getPatternBackground(color: LiquidColor): string | undefined {
  switch (color.patternType) {
    case 'slash':
      return 'repeating-linear-gradient(135deg, rgba(0,0,0,0.14) 0px, rgba(0,0,0,0.14) 3px, transparent 3px, transparent 9px)';
    case 'bars':
      return 'repeating-linear-gradient(90deg, rgba(0,0,0,0.13) 0px, rgba(0,0,0,0.13) 2px, transparent 2px, transparent 8px)';
    case 'wave':
      return 'repeating-linear-gradient(0deg, rgba(255,255,255,0.11) 0px, rgba(255,255,255,0.11) 2px, transparent 2px, transparent 8px)';
    default:
      return undefined;
  }
}

/** Groups consecutive identical liquid colors so matching layers blend seamlessly */
interface LiquidGroup {
  colorId: ColorId;
  count: number;
  bottomSlot: number;
}

function groupLayers(tube: TubeState): LiquidGroup[] {
  const groups: LiquidGroup[] = [];
  for (let i = 0; i < tube.length; i++) {
    const colorId = tube[i];
    const last = groups[groups.length - 1];
    if (last && last.colorId === colorId) {
      last.count++;
    } else {
      groups.push({ colorId, count: 1, bottomSlot: i });
    }
  }
  return groups;
}

export const GlassTube: React.FC<GlassTubeProps> = ({
  tube,
  width,
  height,
  selected = false,
  shaking = false,
  colorblindMode,
  isHidden = false,
  justCompleted = false,
  hideCork = false,
  isOverlay = false,
  drainTopAmount = 0,
  isValidTarget = false,
  onClick,
  tubeRef,
  ariaLabel,
}) => {
  const complete = isTubeComplete(tube);
  const topColorId = tube.length > 0 ? tube[tube.length - 1] : null;
  const topColor = topColorId !== null ? getLiquidColor(topColorId) : null;

  // Dimensions relative to tube size
  const rimWidth = Math.round(width * 1.18);
  const rimHeight = Math.max(8, Math.round(width * 0.17));
  const bodyHeight = height - rimHeight;
  const innerBottomRadius = Math.round(width * 0.48);
  const slotHeightPct = 100 / TUBE_CAPACITY;

  // Build displayed layer stack (if draining top layer during pour animation, reduce top count visually)
  const effectiveLength = Math.max(0, tube.length - drainTopAmount);
  const groups = groupLayers(tube).map((g, idx, arr) => {
    if (idx === arr.length - 1 && drainTopAmount > 0) {
      return { ...g, count: Math.max(0, g.count - drainTopAmount) };
    }
    return g;
  }).filter((g) => g.count > 0.01);

  const glowColor = selected && topColor
    ? `${topColor.base}55`
    : complete && topColor
      ? `${topColor.base}38`
      : isValidTarget
        ? 'rgba(226, 232, 240, 0.24)'
        : 'transparent';

  const tubeVisual = (
    <div
      ref={tubeRef}
      style={{
        width: `${rimWidth}px`,
        height: `${height}px`,
        transform: selected ? 'translate3d(0, -16px, 0)' : 'translate3d(0, 0, 0)',
        opacity: isHidden ? 0 : 1,
        transition: isOverlay
          ? 'none'
          : 'transform 190ms cubic-bezier(0.16, 1, 0.3, 1), opacity 100ms ease',
      }}
      className={`relative flex flex-col items-center ${shaking ? 'animate-tube-shake' : ''}`}
    >
      {/* Cork stopper on completed bottles */}
      {complete && !isOverlay && !hideCork && (
        <div
          aria-hidden="true"
          style={{
            width: `${Math.round(width * 0.68)}px`,
            height: `${Math.max(12, Math.round(width * 0.24))}px`,
            top: `${-Math.round(width * 0.09)}px`,
            background:
              'linear-gradient(90deg, #7c4d26 0%, #c68b53 28%, #d9a066 48%, #9e6635 80%, #6b3f1d 100%)',
            boxShadow: '0 2px 6px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,235,205,0.45)',
          }}
          className="animate-cork-drop absolute left-1/2 z-30 rounded-t-md rounded-b-[3px] border border-[#5c3618]/70"
        />
      )}

      {/* Subtle ambient glow ring when selected or valid drop target */}
      {(selected || isValidTarget || complete) && !isOverlay && (
        <div
          aria-hidden="true"
          style={{
            width: `${width + 14}px`,
            height: `${bodyHeight + 10}px`,
            top: `${rimHeight - 3}px`,
            borderBottomLeftRadius: `${innerBottomRadius + 7}px`,
            borderBottomRightRadius: `${innerBottomRadius + 7}px`,
            borderTopLeftRadius: '10px',
            borderTopRightRadius: '10px',
            boxShadow: selected
              ? `0 0 22px 2px ${glowColor}, 0 14px 28px rgba(0,0,0,0.48)`
              : complete
                ? `0 0 16px 0px ${glowColor}`
                : `0 0 12px 0px ${glowColor}`,
          }}
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 transition-opacity duration-200"
        />
      )}

      {/* Flared glass rim lip */}
      <div
        aria-hidden="true"
        style={{
          width: `${rimWidth}px`,
          height: `${rimHeight}px`,
          background:
            'linear-gradient(90deg, rgba(255,255,255,0.38) 0%, rgba(226,232,240,0.14) 22%, rgba(255,255,255,0.06) 52%, rgba(226,232,240,0.18) 84%, rgba(255,255,255,0.42) 100%)',
          boxShadow:
            'inset 0 2px 2px rgba(255,255,255,0.52), inset 0 -1px 2px rgba(15,23,42,0.4), 0 2px 6px rgba(0,0,0,0.32)',
          borderColor: selected
            ? 'rgba(248, 250, 252, 0.72)'
            : isValidTarget
              ? 'rgba(226, 232, 240, 0.45)'
              : 'rgba(226, 232, 240, 0.34)',
        }}
        className="relative z-20 rounded-full border transition-colors duration-150"
      >
        {/* Top inner oval rim opening */}
        <div
          style={{
            background: 'linear-gradient(180deg, rgba(8,14,28,0.55) 0%, rgba(255,255,255,0.08) 100%)',
          }}
          className="absolute inset-x-[4px] inset-y-[1.5px] rounded-full"
        />
      </div>

      {/* Main glass cylinder body */}
      <div
        style={{
          width: `${width}px`,
          height: `${bodyHeight}px`,
          marginTop: '-2px',
          borderBottomLeftRadius: `${innerBottomRadius}px`,
          borderBottomRightRadius: `${innerBottomRadius}px`,
          borderTopLeftRadius: '4px',
          borderTopRightRadius: '4px',
          background:
            'linear-gradient(90deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 20%, rgba(15,23,42,0.22) 50%, rgba(255,255,255,0.04) 82%, rgba(255,255,255,0.16) 100%)',
          boxShadow:
            'inset 0 -8px 14px rgba(255,255,255,0.11), inset 2px 0 4px rgba(255,255,255,0.14), inset -2px 0 4px rgba(255,255,255,0.09), 0 10px 22px rgba(0,0,0,0.42)',
          borderColor: selected
            ? 'rgba(248, 250, 252, 0.72)'
            : complete
              ? 'rgba(248, 250, 252, 0.48)'
              : isValidTarget
                ? 'rgba(226, 232, 240, 0.46)'
                : 'rgba(203, 213, 225, 0.28)',
        }}
        className="relative overflow-hidden border border-t-0 backdrop-blur-[1.5px] transition-colors duration-150"
      >
        {/* Subtle volumetric inner measurement ticks */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col justify-evenly h-full opacity-20">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              style={{ bottom: `${idx * 25}%` }}
              className="absolute right-[5px] h-[1px] w-[7px] rounded-full bg-white/70"
            />
          ))}
        </div>

        {/* Liquid layers clipped neatly inside the glass interior */}
        <div
          style={{
            borderBottomLeftRadius: `${Math.max(8, innerBottomRadius - 2)}px`,
            borderBottomRightRadius: `${Math.max(8, innerBottomRadius - 2)}px`,
          }}
          className="absolute inset-x-[2px] bottom-[3px] top-[6px] overflow-hidden"
        >
          {/* Total liquid space reservation */}
          <div className="relative h-full w-full">
            {groups.map((group, gIdx) => {
              const color = getLiquidColor(group.colorId);
              const isTopGroup = gIdx === groups.length - 1;
              const bottomPct = group.bottomSlot * slotHeightPct;
              // Slightly cap top height at 92% of inner area so meniscus breathes beneath rim
              const heightPct = group.count * slotHeightPct * 0.94;
              const scaledBottomPct = bottomPct * 0.94;
              const patternBg = colorblindMode ? getPatternBackground(color) : undefined;

              return (
                <div
                  key={`${group.bottomSlot}-${group.colorId}`}
                  style={{
                    bottom: `${scaledBottomPct}%`,
                    height: `${heightPct}%`,
                    background: `linear-gradient(180deg, ${color.light} 0%, ${color.base} 28%, ${color.dark} 100%)`,
                    boxShadow:
                      gIdx > 0
                        ? 'inset 0 2px 3px rgba(255,255,255,0.22), 0 -1px 0 rgba(15,23,42,0.28)'
                        : 'inset 0 2px 4px rgba(255,255,255,0.18)',
                    transition: isOverlay
                      ? 'height 220ms ease-out'
                      : 'height 260ms cubic-bezier(0.22, 1, 0.36, 1), bottom 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className="absolute inset-x-0"
                >
                  {/* Optional pattern texture for colorblind accessibility */}
                  {patternBg && (
                    <div
                      aria-hidden="true"
                      style={{ backgroundImage: patternBg }}
                      className="pointer-events-none absolute inset-0"
                    />
                  )}

                  {/* Per-slot centered geometric symbol in Colorblind Mode */}
                  {colorblindMode &&
                    Array.from({ length: Math.max(1, Math.round(group.count)) }).map((_, slotOffset) => {
                      const slotFrac = ((slotOffset + 0.5) / Math.max(1, group.count)) * 100;
                      return (
                        <div
                          key={slotOffset}
                          aria-hidden="true"
                          style={{ top: `${slotFrac}%` }}
                          className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                        >
                          <PatternGlyph color={color} size={width * 0.34} />
                        </div>
                      );
                    })}

                  {/* Curved glowing meniscus ellipse on top liquid surface */}
                  {isTopGroup && effectiveLength > 0.05 && (
                    <div
                      aria-hidden="true"
                      style={{
                        height: `${Math.max(7, Math.round(width * 0.16))}px`,
                        top: `${-Math.max(3.5, Math.round(width * 0.08))}px`,
                        background: `radial-gradient(ellipse at 42% 35%, rgba(255,255,255,0.65) 0%, ${color.surface} 42%, ${color.base} 100%)`,
                        boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.2)',
                      }}
                      className="absolute inset-x-0 rounded-full opacity-95"
                    />
                  )}

                  {/* Inner horizontal side highlight matching liquid depth */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-[12%] w-[16%] bg-gradient-to-r from-white/25 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-[8%] w-[10%] bg-gradient-to-l from-black/15 to-transparent"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Upward crystalline sweep when a bottle completes */}
        {justCompleted && (
          <div
            aria-hidden="true"
            className="animate-solved-sweep pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-transparent via-white/45 to-transparent"
          />
        )}

        {/* Crisp glass specular vertical reflection (left) */}
        <div
          aria-hidden="true"
          style={{
            borderBottomLeftRadius: `${Math.max(6, innerBottomRadius - 8)}px`,
          }}
          className="pointer-events-none absolute left-[11%] top-[4%] bottom-[12%] z-20 w-[11%] bg-gradient-to-b from-white/45 via-white/18 to-white/8 opacity-80 blur-[0.4px]"
        />

        {/* Secondary fine rim highlight (right) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[10%] top-[8%] bottom-[18%] z-20 w-[5%] rounded-full bg-gradient-to-b from-white/25 via-white/10 to-transparent"
        />

        {/* Thick curved glass bottom base refraction */}
        <div
          aria-hidden="true"
          style={{
            height: `${Math.max(9, Math.round(width * 0.22))}px`,
            borderBottomLeftRadius: `${innerBottomRadius}px`,
            borderBottomRightRadius: `${innerBottomRadius}px`,
            background:
              'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 72%, rgba(255,255,255,0.34) 100%)',
          }}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20"
        />
      </div>
    </div>
  );

  if (isOverlay) {
    return tubeVisual;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={selected}
      className="group relative flex cursor-pointer items-end justify-center border-0 bg-transparent p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/80 focus-visible:rounded-2xl touch-manipulation"
      style={{
        minWidth: `${rimWidth + 6}px`,
        minHeight: `${height + 20}px`,
      }}
    >
      {tubeVisual}
    </button>
  );
};
