import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

const DEADZONE = 8; // Out of 127 normalized radial range
const MAX_AXIS = 127;

interface AnalogStickProps {
  label: string;
  shortTag: 'L' | 'R';
  accent: 'cyan' | 'violet';
  externalX?: number;
  externalY?: number;
  onChange: (x: number, y: number, immediate?: boolean) => void;
  onEngage?: () => void;
  className?: string;
}

export function AnalogStick({
  label,
  shortTag,
  accent,
  externalX = 0,
  externalY = 0,
  onChange,
  onEngage,
  className = '',
}: AnalogStickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const geometryRef = useRef<{ cx: number; cy: number; maxRadius: number } | null>(null);
  const [engaged, setEngaged] = useState(false);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const setKnobTransform = useCallback((px: number, py: number, intensity: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
    }
    if (indicatorRef.current) {
      if (intensity > 0.08) {
        const angleDeg = (Math.atan2(py, px) * 180) / Math.PI + 90;
        indicatorRef.current.style.opacity = Math.min(1, intensity).toFixed(2);
        indicatorRef.current.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
      } else {
        indicatorRef.current.style.opacity = '0';
      }
    }
  }, []);

  // Mirror keyboard-driven analog inputs when no touch pointer is active
  useEffect(() => {
    if (activePointerIdRef.current !== null) return;
    const base = baseRef.current;
    if (!base) return;
    const maxRadius = base.clientWidth * 0.27;
    const px = (externalX / MAX_AXIS) * maxRadius;
    const py = (externalY / MAX_AXIS) * maxRadius;
    const intensity = Math.hypot(externalX, externalY) / MAX_AXIS;
    setKnobTransform(px, py, intensity);
  }, [externalX, externalY, setKnobTransform]);

  // Snap back to neutral if unmounted mid-drag
  useEffect(() => {
    return () => {
      if (activePointerIdRef.current !== null) {
        activePointerIdRef.current = null;
        onChangeRef.current(0, 0, true);
      }
    };
  }, []);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const geom = geometryRef.current;
      if (!geom) return;

      const dx = clientX - geom.cx;
      const dy = clientY - geom.cy;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, geom.maxRadius);

      const nx = dist > 0 ? dx / dist : 0;
      const ny = dist > 0 ? dy / dist : 0;

      const visX = nx * clampedDist;
      const visY = ny * clampedDist;
      const normalizedMag = geom.maxRadius > 0 ? (clampedDist / geom.maxRadius) * MAX_AXIS : 0;

      setKnobTransform(visX, visY, normalizedMag / MAX_AXIS);

      if (normalizedMag <= DEADZONE) {
        onChange(0, 0, false);
        return;
      }

      // Smoothly rescale post-deadzone range so precision starts right outside 8
      const scaledMag = ((normalizedMag - DEADZONE) / (MAX_AXIS - DEADZONE)) * MAX_AXIS;
      const outX = Math.max(-MAX_AXIS, Math.min(MAX_AXIS, Math.round(nx * scaledMag)));
      const outY = Math.max(-MAX_AXIS, Math.min(MAX_AXIS, Math.round(ny * scaledMag)));
      onChange(outX, outY, false);
    },
    [onChange, setKnobTransform]
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointerIdRef.current !== null) return;
      e.preventDefault();

      const el = baseRef.current;
      if (!el) return;

      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }

      const rect = el.getBoundingClientRect();
      geometryRef.current = {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        maxRadius: rect.width * 0.27,
      };

      activePointerIdRef.current = e.pointerId;
      setEngaged(true);
      onEngage?.();
      updateFromClientPoint(e.clientX, e.clientY);
    },
    [onEngage, updateFromClientPoint]
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      e.preventDefault();
      updateFromClientPoint(e.clientX, e.clientY);
    },
    [updateFromClientPoint]
  );

  const releaseStick = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      activePointerIdRef.current = null;
      geometryRef.current = null;
      setEngaged(false);
      setKnobTransform(0, 0, 0);
      onChange(0, 0, true);
    },
    [onChange, setKnobTransform]
  );

  const isCyan = accent === 'cyan';
  const isVisuallyActive = engaged || externalX !== 0 || externalY !== 0;
  const wellActiveClass = isVisuallyActive
    ? isCyan
      ? 'stick-well-cyan-active'
      : 'stick-well-violet-active'
    : '';
  const capActiveClass = isVisuallyActive
    ? isCyan
      ? 'stick-cap-cyan-active'
      : 'stick-cap-violet-active'
    : '';
  const accentTextClass = isVisuallyActive
    ? isCyan
      ? 'text-[#00f0ff]'
      : 'text-[#8b5cf6]'
    : 'text-slate-400/75';
  const tickColorClass = isVisuallyActive
    ? isCyan
      ? 'bg-[#00f0ff]/65'
      : 'bg-[#8b5cf6]/70'
    : 'bg-slate-400/20';

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label={label}
      data-testid={`stick-${shortTag.toLowerCase()}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={releaseStick}
      onPointerCancel={releaseStick}
      onLostPointerCapture={releaseStick}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-pad stick-well size-stick relative flex items-center justify-center rounded-full cursor-grab active:cursor-grabbing ${wellActiveClass} ${className}`}
    >
      {/* Inner recessed gate track ring */}
      <div
        className="pointer-events-none absolute inset-[12%] rounded-full border border-white/[0.06]"
        aria-hidden="true"
      />

      {/* 8-way perimeter gate micro-notches */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        <span className={`absolute top-[5%] left-1/2 -translate-x-1/2 h-1.5 w-0.5 rounded-full transition-colors ${tickColorClass}`} />
        <span className={`absolute bottom-[5%] left-1/2 -translate-x-1/2 h-1.5 w-0.5 rounded-full transition-colors ${tickColorClass}`} />
        <span className={`absolute left-[5%] top-1/2 -translate-y-1/2 w-1.5 h-0.5 rounded-full transition-colors ${tickColorClass}`} />
        <span className={`absolute right-[5%] top-1/2 -translate-y-1/2 w-1.5 h-0.5 rounded-full transition-colors ${tickColorClass}`} />
        <span className="absolute top-[18%] left-[18%] h-1 w-1 rounded-full bg-slate-400/20" />
        <span className="absolute top-[18%] right-[18%] h-1 w-1 rounded-full bg-slate-400/20" />
        <span className="absolute bottom-[18%] left-[18%] h-1 w-1 rounded-full bg-slate-400/20" />
        <span className="absolute bottom-[18%] right-[18%] h-1 w-1 rounded-full bg-slate-400/20" />
      </div>

      {/* Directional rim deflection arc driven directly via ref */}
      <div
        ref={indicatorRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-[3%] rounded-full opacity-0 transition-opacity duration-75"
      >
        <div
          className={`mx-auto h-1.5 w-[34%] rounded-full blur-[1px] ${
            isCyan ? 'bg-[#00f0ff]' : 'bg-[#8b5cf6]'
          }`}
        />
      </div>

      {/* Draggable concave thumbstick cap */}
      <div
        ref={knobRef}
        className={`pointer-events-none stick-cap relative flex h-[48%] w-[48%] items-center justify-center rounded-full ${
          engaged ? '' : 'stick-cap-spring'
        } ${capActiveClass}`}
      >
        <div className="stick-cap-dish flex h-[74%] w-[74%] items-center justify-center rounded-full border border-white/[0.06]">
          <span
            className={`font-display text-xs sm:text-sm font-bold tracking-wider transition-colors ${accentTextClass}`}
          >
            {shortTag}
          </span>
        </div>
      </div>
    </div>
  );
}
