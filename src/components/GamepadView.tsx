import { Copy, Menu } from 'lucide-react';
import { HID_BUTTONS, type ButtonKey, type HidControllerState } from '../types/hid';
import { AeroPadLogo } from './AeroPadLogo';
import { AnalogStick } from './AnalogStick';
import { DPad } from './DPad';
import { TactileButton } from './TactileButton';

interface GamepadViewProps {
  state: HidControllerState;
  keyboardLeftStick: { x: number; y: number };
  onButtonChange: (button: ButtonKey, pressed: boolean) => void;
  onHatChange: (hat: number) => void;
  onStickChange: (stick: 'left' | 'right', x: number, y: number, immediate?: boolean) => void;
  onHaptic: () => void;
}

function isPressed(mask: number, button: ButtonKey): boolean {
  return (mask & HID_BUTTONS[button]) !== 0;
}

const FACE_BUTTONS: Array<{
  key: ButtonKey;
  positionClass: string;
  idleRingClass: string;
  activeClass: string;
  labelClass: string;
}> = [
  {
    key: 'Y',
    positionClass: 'top-[4%] left-1/2 -translate-x-1/2',
    idleRingClass: 'border-yellow-400/60',
    activeClass: 'face-btn-y-active',
    labelClass: 'text-yellow-300',
  },
  {
    key: 'X',
    positionClass: 'left-[4%] top-1/2 -translate-y-1/2',
    idleRingClass: 'border-sky-400/60',
    activeClass: 'face-btn-x-active',
    labelClass: 'text-sky-300',
  },
  {
    key: 'B',
    positionClass: 'right-[4%] top-1/2 -translate-y-1/2',
    idleRingClass: 'border-rose-500/65',
    activeClass: 'face-btn-b-active',
    labelClass: 'text-rose-400',
  },
  {
    key: 'A',
    positionClass: 'bottom-[4%] left-1/2 -translate-x-1/2',
    idleRingClass: 'border-emerald-400/60',
    activeClass: 'face-btn-a-active',
    labelClass: 'text-emerald-300',
  },
];

export function GamepadView({
  state,
  keyboardLeftStick,
  onButtonChange,
  onHatChange,
  onStickChange,
  onHaptic,
}: GamepadViewProps) {
  const l2 = isPressed(state.buttons, 'L2');
  const l1 = isPressed(state.buttons, 'L1');
  const r1 = isPressed(state.buttons, 'R1');
  const r2 = isPressed(state.buttons, 'R2');
  const select = isPressed(state.buttons, 'SELECT');
  const home = isPressed(state.buttons, 'HOME');
  const start = isPressed(state.buttons, 'START');

  return (
    <div
      className="deck-enter touch-pad safe-x safe-bottom mx-auto flex h-full w-full max-w-[1380px] flex-col justify-center py-2 sm:py-3"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="flex h-full max-h-[620px] w-full flex-col gap-2 sm:gap-3">
        {/* Top Shoulder Triggers Row */}
        <div className="flex shrink-0 items-center justify-between gap-4 sm:gap-10">
          {/* Top-Left: L2 (outer) and L1 (inner) */}
          <div className="flex w-[42%] max-w-[460px] items-center gap-2 sm:gap-3">
            <TactileButton
              ariaLabel="L2 Trigger"
              testId="btn-l2"
              pressed={l2}
              onPress={() => onButtonChange('L2', true)}
              onRelease={() => onButtonChange('L2', false)}
              onHaptic={onHaptic}
              className={`trigger-btn height-trigger relative flex flex-[1.2] items-center justify-between overflow-hidden rounded-tl-2xl rounded-tr-lg rounded-bl-lg rounded-br-md px-3 sm:px-5 ${
                l2 ? 'trigger-btn-violet-active' : ''
              }`}
            >
              <div className="pointer-events-none flex flex-col gap-1" aria-hidden="true">
                <span className={`h-0.5 w-4 sm:w-6 rounded-full ${l2 ? 'bg-[#8b5cf6]' : 'bg-white/15'}`} />
                <span className={`h-0.5 w-3 sm:w-4 rounded-full ${l2 ? 'bg-[#8b5cf6]/80' : 'bg-white/10'}`} />
              </div>
              <span
                className={`font-display text-sm sm:text-base font-bold tracking-wider ${
                  l2 ? 'text-violet-200' : 'text-[#f8fafc]'
                }`}
              >
                L2
              </span>
            </TactileButton>

            <TactileButton
              ariaLabel="L1 Bumper"
              testId="btn-l1"
              pressed={l1}
              onPress={() => onButtonChange('L1', true)}
              onRelease={() => onButtonChange('L1', false)}
              onHaptic={onHaptic}
              className={`trigger-btn height-trigger relative flex flex-1 items-center justify-between overflow-hidden rounded-tl-lg rounded-tr-2xl rounded-bl-md rounded-br-xl px-3 sm:px-5 ${
                l1 ? 'trigger-btn-cyan-active' : ''
              }`}
            >
              <span
                className={`font-display text-sm sm:text-base font-bold tracking-wider ${
                  l1 ? 'text-cyan-200' : 'text-[#f8fafc]'
                }`}
              >
                L1
              </span>
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  l1 ? 'bg-[#00f0ff] shadow-[0_0_8px_#00f0ff]' : 'bg-white/12'
                }`}
              />
            </TactileButton>
          </div>

          <div
            aria-hidden="true"
            className="hidden sm:flex h-1.5 w-20 md:w-32 items-center justify-center rounded-full bg-white/[0.04] border border-white/[0.06]"
          >
            <span className="h-0.5 w-10 md:w-16 rounded-full bg-gradient-to-r from-[#00f0ff]/45 via-white/25 to-[#8b5cf6]/45" />
          </div>

          {/* Top-Right: R1 (inner) and R2 (outer) */}
          <div className="flex w-[42%] max-w-[460px] items-center gap-2 sm:gap-3">
            <TactileButton
              ariaLabel="R1 Bumper"
              testId="btn-r1"
              pressed={r1}
              onPress={() => onButtonChange('R1', true)}
              onRelease={() => onButtonChange('R1', false)}
              onHaptic={onHaptic}
              className={`trigger-btn height-trigger relative flex flex-1 items-center justify-between overflow-hidden rounded-tl-2xl rounded-tr-lg rounded-bl-xl rounded-br-md px-3 sm:px-5 ${
                r1 ? 'trigger-btn-cyan-active' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  r1 ? 'bg-[#00f0ff] shadow-[0_0_8px_#00f0ff]' : 'bg-white/12'
                }`}
              />
              <span
                className={`font-display text-sm sm:text-base font-bold tracking-wider ${
                  r1 ? 'text-cyan-200' : 'text-[#f8fafc]'
                }`}
              >
                R1
              </span>
            </TactileButton>

            <TactileButton
              ariaLabel="R2 Trigger"
              testId="btn-r2"
              pressed={r2}
              onPress={() => onButtonChange('R2', true)}
              onRelease={() => onButtonChange('R2', false)}
              onHaptic={onHaptic}
              className={`trigger-btn height-trigger relative flex flex-[1.2] items-center justify-between overflow-hidden rounded-tl-lg rounded-tr-2xl rounded-bl-md rounded-br-lg px-3 sm:px-5 ${
                r2 ? 'trigger-btn-violet-active' : ''
              }`}
            >
              <span
                className={`font-display text-sm sm:text-base font-bold tracking-wider ${
                  r2 ? 'text-violet-200' : 'text-[#f8fafc]'
                }`}
              >
                R2
              </span>
              <div className="pointer-events-none flex flex-col items-end gap-1" aria-hidden="true">
                <span className={`h-0.5 w-4 sm:w-6 rounded-full ${r2 ? 'bg-[#8b5cf6]' : 'bg-white/15'}`} />
                <span className={`h-0.5 w-3 sm:w-4 rounded-full ${r2 ? 'bg-[#8b5cf6]/80' : 'bg-white/10'}`} />
              </div>
            </TactileButton>
          </div>
        </div>

        {/* Main Dual-Thumb Console Bay */}
        <div className="relative flex flex-1 min-h-0 items-stretch justify-between gap-2 sm:gap-4">
          {/* Left Control Zone */}
          <section
            aria-label="Left Controls"
            className="deck-wing grip-texture relative flex w-[46%] sm:w-[43%] lg:w-[41%] items-center justify-center rounded-2xl sm:rounded-3xl p-2 sm:p-4 lg:p-6"
          >
            <div className="relative h-full w-full max-h-[450px] max-w-[460px]">
              <div className="absolute top-[2%] left-[2%] sm:top-[4%] sm:left-[4%]">
                <AnalogStick
                  label="Left Analog Thumbstick"
                  shortTag="L"
                  accent="cyan"
                  externalX={keyboardLeftStick.x}
                  externalY={keyboardLeftStick.y}
                  onChange={(x, y, immediate) => onStickChange('left', x, y, immediate)}
                />
              </div>

              <div className="absolute bottom-[2%] right-[2%] sm:bottom-[4%] sm:right-[4%]">
                <DPad
                  activeHat={state.hat}
                  onChange={onHatChange}
                  onHaptic={onHaptic}
                />
              </div>
            </div>
          </section>

          {/* Center Cluster: SELECT, HOME, START */}
          <section
            aria-label="System Controls"
            className="pointer-events-none absolute inset-x-0 top-0 bottom-0 z-10 flex flex-col items-center justify-between pt-0.5 pb-2 sm:pt-1 sm:pb-3 lg:pt-14 lg:pb-10"
          >
            <div className="pointer-events-auto flex items-center justify-center gap-2 sm:gap-3 md:gap-4 rounded-full bg-[#0b1120]/90 px-2.5 py-1 sm:px-3.5 sm:py-1.5 lg:px-5 lg:py-2.5 border border-white/[0.08] shadow-[0_12px_28px_rgba(0,0,0,0.55)] backdrop-blur-sm">
              <div className="flex flex-col items-center gap-1">
                <TactileButton
                  ariaLabel="Select Button"
                  testId="btn-select"
                  pressed={select}
                  onPress={() => onButtonChange('SELECT', true)}
                  onRelease={() => onButtonChange('SELECT', false)}
                  onHaptic={onHaptic}
                  className={`meta-btn flex h-8 w-10 sm:h-9 sm:w-12 md:h-10 md:w-14 items-center justify-center rounded-full ${
                    select ? 'meta-btn-active text-[#00f0ff]' : 'text-slate-200'
                  }`}
                >
                  <Copy className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </TactileButton>
                <span className="font-display text-[9px] sm:text-[10px] font-semibold tracking-wider text-slate-300 whitespace-nowrap">
                  SELECT
                </span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <TactileButton
                  ariaLabel="Home Button"
                  testId="btn-home"
                  pressed={home}
                  onPress={() => onButtonChange('HOME', true)}
                  onRelease={() => onButtonChange('HOME', false)}
                  onHaptic={onHaptic}
                  className={`home-btn size-home-btn flex items-center justify-center rounded-full ${
                    home ? 'home-btn-active text-[#00f0ff]' : 'text-[#f8fafc]'
                  }`}
                >
                  <AeroPadLogo className="h-[54%] w-[54%]" />
                </TactileButton>
                <span className="font-display text-[9px] sm:text-[10px] font-semibold tracking-wider text-cyan-300/90 whitespace-nowrap">
                  HOME
                </span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <TactileButton
                  ariaLabel="Start Button"
                  testId="btn-start"
                  pressed={start}
                  onPress={() => onButtonChange('START', true)}
                  onRelease={() => onButtonChange('START', false)}
                  onHaptic={onHaptic}
                  className={`meta-btn flex h-8 w-10 sm:h-9 sm:w-12 md:h-10 md:w-14 items-center justify-center rounded-full ${
                    start ? 'meta-btn-active text-[#00f0ff]' : 'text-slate-200'
                  }`}
                >
                  <Menu className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </TactileButton>
                <span className="font-display text-[9px] sm:text-[10px] font-semibold tracking-wider text-slate-300 whitespace-nowrap">
                  START
                </span>
              </div>
            </div>

            <div
              aria-hidden="true"
              className="hidden md:grid grid-cols-5 gap-1.5 opacity-30"
            >
              {Array.from({ length: 15 }).map((_, idx) => (
                <span key={idx} className="h-1 w-1 rounded-full bg-slate-400" />
              ))}
            </div>
          </section>

          {/* Right Control Zone */}
          <section
            aria-label="Right Controls"
            className="deck-wing grip-texture relative flex w-[46%] sm:w-[43%] lg:w-[41%] items-center justify-center rounded-2xl sm:rounded-3xl p-2 sm:p-4 lg:p-6"
          >
            <div className="relative h-full w-full max-h-[450px] max-w-[460px]">
              <div className="absolute top-[1%] right-[1%] sm:top-[3%] sm:right-[3%]">
                <div
                  role="group"
                  aria-label="Action Face Buttons"
                  className="cluster-well size-diamond relative rounded-full"
                >
                  {FACE_BUTTONS.map(({ key, positionClass, idleRingClass, activeClass, labelClass }) => {
                    const pressed = isPressed(state.buttons, key);
                    return (
                      <TactileButton
                        key={key}
                        ariaLabel={`${key} Button`}
                        testId={`btn-${key.toLowerCase()}`}
                        pressed={pressed}
                        onPress={() => onButtonChange(key, true)}
                        onRelease={() => onButtonChange(key, false)}
                        onHaptic={onHaptic}
                        className={`face-btn size-face-btn absolute flex items-center justify-center rounded-full border-2 ${positionClass} ${
                          pressed ? activeClass : idleRingClass
                        }`}
                      >
                        <span
                          className={`font-display text-base sm:text-xl lg:text-2xl font-bold leading-none ${labelClass}`}
                        >
                          {key}
                        </span>
                      </TactileButton>
                    );
                  })}
                </div>
              </div>

              <div className="absolute bottom-[2%] left-[2%] sm:bottom-[4%] sm:left-[4%]">
                <AnalogStick
                  label="Right Analog Thumbstick"
                  shortTag="R"
                  accent="violet"
                  onChange={(x, y, immediate) => onStickChange('right', x, y, immediate)}
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
