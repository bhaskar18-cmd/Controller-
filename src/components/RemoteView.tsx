import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Home,
  Menu,
  Play,
  Volume1,
  Volume2,
} from 'lucide-react';
import { HAT_NEUTRAL, HID_BUTTONS, type ButtonKey, type HidControllerState } from '../types/hid';
import { TactileButton } from './TactileButton';

interface RemoteViewProps {
  state: HidControllerState;
  onButtonChange: (button: ButtonKey, pressed: boolean) => void;
  onHatChange: (hat: number) => void;
  onHaptic: () => void;
}

function isPressed(mask: number, button: ButtonKey): boolean {
  return (mask & HID_BUTTONS[button]) !== 0;
}

function computeCardinalHat(dx: number, dy: number, innerRadius: number): number {
  const dist = Math.hypot(dx, dy);
  if (dist < innerRadius) return HAT_NEUTRAL;
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy < 0 ? 0 : 4; // UP : DOWN
  }
  return dx > 0 ? 2 : 6; // RIGHT : LEFT
}

export function RemoteView({
  state,
  onButtonChange,
  onHatChange,
  onHaptic,
}: RemoteViewProps) {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const lastHatRef = useRef<number>(HAT_NEUTRAL);

  const onHatChangeRef = useRef(onHatChange);
  onHatChangeRef.current = onHatChange;

  useEffect(() => {
    return () => {
      if (activePointerIdRef.current !== null || lastHatRef.current !== HAT_NEUTRAL) {
        activePointerIdRef.current = null;
        lastHatRef.current = HAT_NEUTRAL;
        onHatChangeRef.current(HAT_NEUTRAL);
      }
    };
  }, []);

  const updateRing = useCallback(
    (clientX: number, clientY: number) => {
      const el = ringRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nextHat = computeCardinalHat(clientX - cx, clientY - cy, rect.width * 0.21);

      if (nextHat !== lastHatRef.current) {
        lastHatRef.current = nextHat;
        if (nextHat !== HAT_NEUTRAL) {
          onHaptic();
        }
        onHatChange(nextHat);
      }
    },
    [onHaptic, onHatChange]
  );

  const handleRingDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unavailable
      }
      activePointerIdRef.current = e.pointerId;
      updateRing(e.clientX, e.clientY);
    },
    [updateRing]
  );

  const handleRingMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      e.preventDefault();
      updateRing(e.clientX, e.clientY);
    },
    [updateRing]
  );

  const handleRingUp = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      activePointerIdRef.current = null;
      if (lastHatRef.current !== HAT_NEUTRAL) {
        lastHatRef.current = HAT_NEUTRAL;
        onHatChange(HAT_NEUTRAL);
      }
    },
    [onHatChange]
  );

  const ok = isPressed(state.buttons, 'A');
  const back = isPressed(state.buttons, 'B');
  const home = isPressed(state.buttons, 'HOME');
  const menu = isPressed(state.buttons, 'START');
  const playPause = isPressed(state.buttons, 'X');
  const volDown = isPressed(state.buttons, 'L1');
  const volUp = isPressed(state.buttons, 'R1');

  const up = state.hat === 0 || state.hat === 1 || state.hat === 7;
  const right = state.hat === 1 || state.hat === 2 || state.hat === 3;
  const down = state.hat === 3 || state.hat === 4 || state.hat === 5;
  const left = state.hat === 5 || state.hat === 6 || state.hat === 7;

  return (
    <div
      className="deck-enter touch-pad safe-x safe-bottom mx-auto flex h-full w-full max-w-[1200px] items-center justify-center py-3 sm:py-5"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="deck-wing grid h-full max-h-[540px] w-full grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6 lg:gap-10 rounded-3xl px-4 py-4 sm:px-8 sm:py-6 lg:px-12">
        {/* Left Column: Navigation Controls (BACK, HOME, MENU) */}
        <section
          aria-label="Navigation Controls"
          className="flex h-full max-h-[340px] flex-col justify-center gap-2.5 sm:gap-4"
        >
          <TactileButton
            ariaLabel="Back"
            testId="remote-back"
            pressed={back}
            onPress={() => onButtonChange('B', true)}
            onRelease={() => onButtonChange('B', false)}
            onHaptic={onHaptic}
            className={`remote-key flex min-h-[52px] flex-1 max-h-[86px] items-center justify-between rounded-2xl px-4 sm:px-6 ${
              back ? 'remote-key-active' : ''
            }`}
          >
            <span className="flex items-center gap-2.5 sm:gap-3.5">
              <ArrowLeft
                className={`h-5 w-5 sm:h-6 sm:w-6 ${back ? 'text-[#00f0ff]' : 'text-slate-200'}`}
              />
              <span className="font-display text-sm sm:text-base lg:text-lg font-semibold tracking-wide text-[#f8fafc] whitespace-nowrap">
                BACK
              </span>
            </span>
            <span className="hidden sm:inline font-mono text-xs text-slate-400">B</span>
          </TactileButton>

          <TactileButton
            ariaLabel="Home"
            testId="remote-home"
            pressed={home}
            onPress={() => onButtonChange('HOME', true)}
            onRelease={() => onButtonChange('HOME', false)}
            onHaptic={onHaptic}
            className={`remote-key flex min-h-[52px] flex-1 max-h-[86px] items-center justify-between rounded-2xl px-4 sm:px-6 ${
              home ? 'remote-key-violet-active' : ''
            }`}
          >
            <span className="flex items-center gap-2.5 sm:gap-3.5">
              <Home
                className={`h-5 w-5 sm:h-6 sm:w-6 ${home ? 'text-[#8b5cf6]' : 'text-violet-300'}`}
              />
              <span className="font-display text-sm sm:text-base lg:text-lg font-semibold tracking-wide text-[#f8fafc] whitespace-nowrap">
                HOME
              </span>
            </span>
            <span className="hidden sm:inline font-mono text-xs text-slate-400">HOME</span>
          </TactileButton>

          <TactileButton
            ariaLabel="Menu"
            testId="remote-menu"
            pressed={menu}
            onPress={() => onButtonChange('START', true)}
            onRelease={() => onButtonChange('START', false)}
            onHaptic={onHaptic}
            className={`remote-key flex min-h-[52px] flex-1 max-h-[86px] items-center justify-between rounded-2xl px-4 sm:px-6 ${
              menu ? 'remote-key-active' : ''
            }`}
          >
            <span className="flex items-center gap-2.5 sm:gap-3.5">
              <Menu
                className={`h-5 w-5 sm:h-6 sm:w-6 ${menu ? 'text-[#00f0ff]' : 'text-slate-200'}`}
              />
              <span className="font-display text-sm sm:text-base lg:text-lg font-semibold tracking-wide text-[#f8fafc] whitespace-nowrap">
                MENU
              </span>
            </span>
            <span className="hidden sm:inline font-mono text-xs text-slate-400">START</span>
          </TactileButton>
        </section>

        {/* Center: Large Circular D-Pad + OK / ENTER */}
        <section
          aria-label="Remote Directional Pad"
          className="flex items-center justify-center"
        >
          <div
            ref={ringRef}
            data-testid="remote-dpad"
            onPointerDown={handleRingDown}
            onPointerMove={handleRingMove}
            onPointerUp={handleRingUp}
            onPointerCancel={handleRingUp}
            onLostPointerCapture={handleRingUp}
            onContextMenu={(e) => e.preventDefault()}
            className="touch-pad cluster-well size-remote-ring relative flex items-center justify-center rounded-full cursor-pointer border border-white/[0.1]"
          >
            {/* Outer elevated clickable directional ring surface */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[5%] rounded-full bg-gradient-to-b from-[#1a2438] to-[#101726] border border-white/[0.08] shadow-[inset_0_2px_4px_rgba(248,250,252,0.08),0_10px_28px_rgba(0,0,0,0.6)]"
            />

            {/* Cardinal active directional glow segments */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-[8%] left-1/2 -translate-x-1/2 flex h-[22%] w-[44%] flex-col items-center justify-center rounded-t-full transition-all ${
                up
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff] shadow-[0_-4px_18px_rgba(0,240,255,0.38)]'
                  : 'text-slate-300'
              }`}
            >
              <ChevronUp className="h-6 w-6 sm:h-8 sm:w-8 stroke-[2.5]" />
              <span className="font-display text-[9px] sm:text-[10px] font-semibold tracking-widest opacity-80">
                UP
              </span>
            </div>

            <div
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-[8%] left-1/2 -translate-x-1/2 flex h-[22%] w-[44%] flex-col items-center justify-center rounded-b-full transition-all ${
                down
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff] shadow-[0_4px_18px_rgba(0,240,255,0.38)]'
                  : 'text-slate-300'
              }`}
            >
              <span className="font-display text-[9px] sm:text-[10px] font-semibold tracking-widest opacity-80">
                DOWN
              </span>
              <ChevronDown className="h-6 w-6 sm:h-8 sm:w-8 stroke-[2.5]" />
            </div>

            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-[8%] top-1/2 -translate-y-1/2 flex h-[44%] w-[22%] flex-col items-center justify-center rounded-l-full transition-all ${
                left
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff] shadow-[-4px_0_18px_rgba(0,240,255,0.38)]'
                  : 'text-slate-300'
              }`}
            >
              <ChevronLeft className="h-6 w-6 sm:h-8 sm:w-8 stroke-[2.5]" />
              <span className="font-display text-[8px] sm:text-[9px] font-semibold tracking-widest opacity-80">
                LEFT
              </span>
            </div>

            <div
              aria-hidden="true"
              className={`pointer-events-none absolute right-[8%] top-1/2 -translate-y-1/2 flex h-[44%] w-[22%] flex-col items-center justify-center rounded-r-full transition-all ${
                right
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff] shadow-[4px_0_18px_rgba(0,240,255,0.38)]'
                  : 'text-slate-300'
              }`}
            >
              <ChevronRight className="h-6 w-6 sm:h-8 sm:w-8 stroke-[2.5]" />
              <span className="font-display text-[8px] sm:text-[9px] font-semibold tracking-widest opacity-80">
                RIGHT
              </span>
            </div>

            {/* Subtle diagonal hairline dividers inside the ring */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[14%] rounded-full border border-white/[0.04]"
            />

            {/* Center OK / ENTER button (mapped to A) */}
            <TactileButton
              ariaLabel="OK / Enter"
              testId="remote-ok"
              pressed={ok}
              stopPropagation
              onPress={() => onButtonChange('A', true)}
              onRelease={() => onButtonChange('A', false)}
              onHaptic={onHaptic}
              className={`home-btn relative z-10 flex h-[40%] w-[40%] flex-col items-center justify-center rounded-full ${
                ok ? 'home-btn-active' : ''
              }`}
            >
              <span
                className={`font-display text-lg sm:text-2xl font-bold tracking-wider leading-none ${
                  ok ? 'text-[#00f0ff]' : 'text-[#f8fafc]'
                }`}
              >
                OK
              </span>
              <span className="mt-1 font-display text-[9px] sm:text-[10px] font-semibold tracking-widest text-slate-300/80">
                ENTER
              </span>
            </TactileButton>
          </div>
        </section>

        {/* Right Column: Playback & Volume Controls (PLAY/PAUSE, VOL +, VOL -) */}
        <section
          aria-label="Media and Volume Controls"
          className="flex h-full max-h-[340px] flex-col justify-center gap-2.5 sm:gap-4"
        >
          <TactileButton
            ariaLabel="Play or Pause"
            testId="remote-play-pause"
            pressed={playPause}
            onPress={() => onButtonChange('X', true)}
            onRelease={() => onButtonChange('X', false)}
            onHaptic={onHaptic}
            className={`remote-key flex min-h-[54px] flex-1 max-h-[92px] items-center justify-between rounded-2xl px-4 sm:px-6 ${
              playPause ? 'remote-key-active' : 'border-[#00f0ff]/25'
            }`}
          >
            <span className="flex items-center gap-2.5 sm:gap-3.5">
              <Play
                className={`h-5 w-5 sm:h-6 sm:w-6 ${
                  playPause ? 'text-[#00f0ff] fill-[#00f0ff]/30' : 'text-[#00f0ff]'
                }`}
              />
              <span className="font-display text-xs sm:text-base lg:text-lg font-semibold tracking-wide text-[#f8fafc] whitespace-nowrap">
                PLAY / PAUSE
              </span>
            </span>
            <span className="hidden sm:inline font-mono text-xs text-slate-400">X</span>
          </TactileButton>

          {/* Sculpted Volume Rocker Pair */}
          <div className="flex flex-[1.9] max-h-[190px] flex-col gap-2 sm:gap-2.5">
            <TactileButton
              ariaLabel="Volume Up"
              testId="remote-vol-up"
              pressed={volUp}
              onPress={() => onButtonChange('R1', true)}
              onRelease={() => onButtonChange('R1', false)}
              onHaptic={onHaptic}
              className={`remote-key flex min-h-[48px] flex-1 items-center justify-between rounded-t-2xl rounded-b-lg px-4 sm:px-6 ${
                volUp ? 'remote-key-active' : ''
              }`}
            >
              <span className="flex items-center gap-2.5 sm:gap-3.5">
                <Volume2
                  className={`h-5 w-5 sm:h-6 sm:w-6 ${volUp ? 'text-[#00f0ff]' : 'text-slate-200'}`}
                />
                <span className="font-display text-sm sm:text-base lg:text-lg font-semibold tracking-wide text-[#f8fafc] whitespace-nowrap">
                  VOL +
                </span>
              </span>
              <span className="hidden sm:inline font-mono text-xs text-slate-400">R1</span>
            </TactileButton>

            <TactileButton
              ariaLabel="Volume Down"
              testId="remote-vol-down"
              pressed={volDown}
              onPress={() => onButtonChange('L1', true)}
              onRelease={() => onButtonChange('L1', false)}
              onHaptic={onHaptic}
              className={`remote-key flex min-h-[48px] flex-1 items-center justify-between rounded-t-lg rounded-b-2xl px-4 sm:px-6 ${
                volDown ? 'remote-key-active' : ''
              }`}
            >
              <span className="flex items-center gap-2.5 sm:gap-3.5">
                <Volume1
                  className={`h-5 w-5 sm:h-6 sm:w-6 ${volDown ? 'text-[#00f0ff]' : 'text-slate-200'}`}
                />
                <span className="font-display text-sm sm:text-base lg:text-lg font-semibold tracking-wide text-[#f8fafc] whitespace-nowrap">
                  VOL −
                </span>
              </span>
              <span className="hidden sm:inline font-mono text-xs text-slate-400">L1</span>
            </TactileButton>
          </div>
        </section>
      </div>
    </div>
  );
}
