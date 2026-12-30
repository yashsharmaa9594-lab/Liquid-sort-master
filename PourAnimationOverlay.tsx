import React, { useEffect, useState } from 'react';
import { type ColorId, getLiquidColor } from '../game/colors';
import { TUBE_CAPACITY } from '../game/levels';
import { type TubeState } from '../game/storage';
import { GlassTube } from './GlassTube';

export interface ActivePourAnimation {
  id: number;
  srcIdx: number;
  dstIdx: number;
  srcTube: TubeState;
  colorId: ColorId;
  amount: number;
  /** Target liquid level BEFORE pour (0..4) */
  dstStartLevel: number;
  /** Measured bounding boxes relative to playfield container */
  srcRect: { x: number; y: number; width: number; height: number };
  dstRect: { x: number; y: number; width: number; height: number };
  tubeWidth: number;
  tubeHeight: number;
}

interface PourAnimationOverlayProps {
  pour: ActivePourAnimation;
  colorblindMode: boolean;
}

/**
 * Animates the source tube flying up above the destination bottle, tilting,
 * pouring a shimmering colored stream with splash ripples, and returning smoothly.
 */
export const PourAnimationOverlay: React.FC<PourAnimationOverlayProps> = ({
  pour,
  colorblindMode,
}) => {
  // Phase machine: 'approach' -> 'tilt' -> 'return'
  const [phase, setPhase] = useState<'approach' | 'tilt' | 'return'>('approach');

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setPhase('tilt');
    });
    const returnTimer = window.setTimeout(() => {
      setPhase('return');
    }, 450);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(returnTimer);
    };
  }, [pour.id]);

  const color = getLiquidColor(pour.colorId);

  // Tilt left if target is to the left of source; tilt right otherwise
  const srcCenterX = pour.srcRect.x + pour.srcRect.width / 2;
  const dstCenterX = pour.dstRect.x + pour.dstRect.width / 2;
  const pourRight = dstCenterX >= srcCenterX;

  // Geometry math so the tilted tube's lip aligns right above the target bottle center
  const tiltDeg = pourRight ? 66 : -66;
  const rad = (tiltDeg * Math.PI) / 180;
  const halfH = pour.tubeHeight / 2;

  // Vector from tube center to its top rim center when rotated around its center
  const lipOffsetX = halfH * Math.sin(rad);
  const lipOffsetY = -halfH * Math.cos(rad);

  // Desired lip landing point: slightly above destination bottle's top rim center
  const lipTargetX = dstCenterX + (pourRight ? -6 : 6);
  const lipTargetY = pour.dstRect.y - 12;

  // Resulting top-left position for the tilted bottle
  const tiltedCenterX = lipTargetX - lipOffsetX;
  const tiltedCenterY = lipTargetY - lipOffsetY;

  const isTilted = phase === 'tilt';
  const translateX = isTilted
    ? tiltedCenterX - srcCenterX
    : 0;
  const translateY = isTilted
    ? tiltedCenterY - (pour.srcRect.y + pour.srcRect.height / 2)
    : phase === 'approach'
      ? -16
      : 0;
  const rotate = isTilted ? tiltDeg : 0;

  // Stream vertical drop inside destination bottle
  const dstBottomY = pour.dstRect.y + pour.dstRect.height - 6;
  const dstInnerHeight = pour.dstRect.height * 0.82;
  const dstSurfaceLevel = Math.min(TUBE_CAPACITY, pour.dstStartLevel + pour.amount * 0.65);
  const surfaceY = dstBottomY - (dstSurfaceLevel / TUBE_CAPACITY) * dstInnerHeight;
  const streamTopY = lipTargetY + 4;
  const streamHeight = Math.max(24, surfaceY - streamTopY);
  const streamWidth = Math.max(6, Math.round(pour.tubeWidth * 0.14));

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-visible">
      {/* Colored pouring stream */}
      {isTilted && (
        <>
          <div
            style={{
              left: `${dstCenterX - streamWidth / 2}px`,
              top: `${streamTopY}px`,
              width: `${streamWidth}px`,
              height: `${streamHeight}px`,
              backgroundImage: `linear-gradient(180deg, ${color.light} 0%, ${color.base} 35%, rgba(255,255,255,0.5) 50%, ${color.base} 65%, ${color.dark} 100%)`,
              boxShadow: `0 0 10px ${color.base}99`,
              borderRadius: '9999px',
              transition: 'opacity 140ms ease, height 280ms ease-out',
            }}
            className="pour-stream-flow absolute opacity-95"
          />

          {/* Splash ripple on the target liquid surface */}
          <div
            style={{
              left: `${dstCenterX}px`,
              top: `${surfaceY}px`,
              width: `${Math.round(pour.tubeWidth * 0.56)}px`,
              height: '12px',
              borderColor: color.surface,
              background: `radial-gradient(ellipse, ${color.surface}bb 0%, transparent 72%)`,
            }}
            className="animate-splash-pulse absolute rounded-full border"
          />
        </>
      )}

      {/* Animated floating glass tube */}
      <div
        style={{
          left: `${pour.srcRect.x}px`,
          top: `${pour.srcRect.y}px`,
          width: `${pour.srcRect.width}px`,
          height: `${pour.srcRect.height}px`,
          transformOrigin: 'center center',
          transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotate}deg)`,
          transition:
            phase === 'tilt'
              ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
              : 'transform 210ms cubic-bezier(0.32, 0, 0.67, 1)',
        }}
        className="absolute"
      >
        <GlassTube
          tube={pour.srcTube}
          width={pour.tubeWidth}
          height={pour.tubeHeight}
          colorblindMode={colorblindMode}
          isOverlay
          drainTopAmount={phase === 'tilt' ? pour.amount * 0.85 : phase === 'return' ? pour.amount : 0}
        />
      </div>
    </div>
  );
};
