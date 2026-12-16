import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { HAT_NEUTRAL } from '../types/hid';

interface DPadProps {
  activeHat: number;
  onChange: (hat: number) => void;
  onHaptic?: () => void;
  className?: string;
}

const DEADZONE_RATIO = 0.2;

function computeHatFromOffset(dx: number, dy: number, radius: number): number {
  const dist = Math.hypot(dx, dy);
  if (dist < radius * DEADZONE_RATIO) {
    return HAT_NEUTRAL;
  }
  // Map angle clockwise starting with 0 deg = Up (-90 deg in atan2)
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 450) % 360;
  return Math.floor((deg + 22.5) / 45) % 8;
}

/**
 * Tactile continuous 8-way cross D-Pad supporting both single taps and smooth
 * thumb rolling across diagonals. Emits standard HID Hat values 0..7, 8 neutral.
 */
export function DPad({ activeHat, onChange, onHaptic, className = '' }: DPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const lastHatRef = useRef<number>(HAT_NEUTRAL);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    return () => {
      if (activePointerIdRef.current !== null || lastHatRef.current !== HAT_NEUTRAL) {
        activePointerIdRef.current = null;
        lastHatRef.current = HAT_NEUTRAL;
        onChangeRef.current(HAT_NEUTRAL);
      }
    };
  }, []);

  const updateFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nextHat = computeHatFromOffset(clientX - cx, clientY - cy, rect.width / 2);

      if (nextHat !== lastHatRef.current) {
        const wasDifferentActive = nextHat !== HAT_NEUTRAL;
        lastHatRef.current = nextHat;
        if (wasDifferentActive) {
          onHaptic?.();
        }
        onChange(nextHat);
      }
    },
    [onChange, onHaptic]
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unavailable
      }
      activePointerIdRef.current = e.pointerId;
      updateFromEvent(e.clientX, e.clientY);
    },
    [updateFromEvent]
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      e.preventDefault();
      updateFromEvent(e.clientX, e.clientY);
    },
    [updateFromEvent]
  );

  const releasePad = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      activePointerIdRef.current = null;
      if (lastHatRef.current !== HAT_NEUTRAL) {
        lastHatRef.current = HAT_NEUTRAL;
        onChange(HAT_NEUTRAL);
      }
    },
    [onChange]
  );

  const up = activeHat === 0 || activeHat === 1 || activeHat === 7;
  const right = activeHat === 1 || activeHat === 2 || activeHat === 3;
  const down = activeHat === 3 || activeHat === 4 || activeHat === 5;
  const left = activeHat === 5 || activeHat === 6 || activeHat === 7;

  return (
    <div
      ref={padRef}
      role="group"
      aria-label="8-Way D-Pad"
      data-testid="dpad"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={releasePad}
      onPointerCancel={releasePad}
      onLostPointerCapture={releasePad}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-pad cluster-well size-dpad relative flex items-center justify-center rounded-full cursor-pointer ${className}`}
    >
      {/* Subtle 4 diagonal indicator pips */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[19%] right-[19%] h-2 w-2 rounded-full transition-all ${
          activeHat === 1
            ? 'bg-[#00f0ff] shadow-[0_0_8px_#00f0ff] scale-110'
            : 'bg-slate-500/20'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-[19%] right-[19%] h-2 w-2 rounded-full transition-all ${
          activeHat === 3
            ? 'bg-[#00f0ff] shadow-[0_0_8px_#00f0ff] scale-110'
            : 'bg-slate-500/20'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-[19%] left-[19%] h-2 w-2 rounded-full transition-all ${
          activeHat === 5
            ? 'bg-[#00f0ff] shadow-[0_0_8px_#00f0ff] scale-110'
            : 'bg-slate-500/20'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[19%] left-[19%] h-2 w-2 rounded-full transition-all ${
          activeHat === 7
            ? 'bg-[#00f0ff] shadow-[0_0_8px_#00f0ff] scale-110'
            : 'bg-slate-500/20'
        }`}
      />

      {/* Cross arms container */}
      <div className="pointer-events-none relative h-[82%] w-[82%]">
        {/* UP arm */}
        <div
          className={`dpad-arm absolute top-0 left-1/2 -translate-x-1/2 flex h-[39%] w-[34%] items-start justify-center rounded-t-xl pt-1.5 sm:pt-2 ${
            up ? 'dpad-arm-active text-[#00f0ff]' : 'text-slate-300/75'
          }`}
        >
          <ChevronUp className="h-[55%] w-[55%] stroke-[2.6]" />
        </div>

        {/* DOWN arm */}
        <div
          className={`dpad-arm absolute bottom-0 left-1/2 -translate-x-1/2 flex h-[39%] w-[34%] items-end justify-center rounded-b-xl pb-1.5 sm:pb-2 ${
            down ? 'dpad-arm-active text-[#00f0ff]' : 'text-slate-300/75'
          }`}
        >
          <ChevronDown className="h-[55%] w-[55%] stroke-[2.6]" />
        </div>

        {/* LEFT arm */}
        <div
          className={`dpad-arm absolute left-0 top-1/2 -translate-y-1/2 flex h-[34%] w-[39%] items-center justify-start rounded-l-xl pl-1.5 sm:pl-2 ${
            left ? 'dpad-arm-active text-[#00f0ff]' : 'text-slate-300/75'
          }`}
        >
          <ChevronLeft className="h-[55%] w-[55%] stroke-[2.6]" />
        </div>

        {/* RIGHT arm */}
        <div
          className={`dpad-arm absolute right-0 top-1/2 -translate-y-1/2 flex h-[34%] w-[39%] items-center justify-end rounded-r-xl pr-1.5 sm:pr-2 ${
            right ? 'dpad-arm-active text-[#00f0ff]' : 'text-slate-300/75'
          }`}
        >
          <ChevronRight className="h-[55%] w-[55%] stroke-[2.6]" />
        </div>

        {/* Center dished pivot cap */}
        <div className="absolute top-1/2 left-1/2 flex h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-[#141c2e]">
          <div className="h-[58%] w-[58%] rounded-full bg-[#0b101d] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)] border border-white/[0.05]" />
        </div>
      </div>
    </div>
  );
}
