import {
  encodeHidReportBytes,
  getActiveButtonNames,
  HAT_LABELS,
  toHexByte,
  type HidControllerState,
  type MouseReportState,
} from '../types/hid';

interface DebugBarProps {
  visible: boolean;
  state: HidControllerState;
  pointerMode?: boolean;
  mouseReport?: MouseReportState;
  packetCount: number;
  isSimulated: boolean;
}

function formatSigned(val: number): string {
  return String(val).padStart(4, ' ');
}

export function DebugBar({
  visible,
  state,
  pointerMode = false,
  mouseReport = { buttons: 0, dx: 0, dy: 0 },
  packetCount,
  isSimulated,
}: DebugBarProps) {
  if (!visible) return null;

  const bytes = encodeHidReportBytes(state);
  const btnHex = `0x${state.buttons.toString(16).toUpperCase().padStart(4, '0')}`;
  const hatLabel = HAT_LABELS[state.hat] ?? 'NEUTRAL';
  const activeButtons = getActiveButtonNames(state.buttons);

  return (
    <footer
      aria-label="HID Report Hex Preview"
      data-testid="debug-bar"
      className="touch-pad safe-x z-20 flex h-8 shrink-0 items-center justify-between gap-2 sm:gap-3 overflow-x-auto border-t border-[#00f0ff]/20 bg-[#060a12]/98 font-mono text-[10px] sm:text-[11px] tabular-nums text-slate-300"
    >
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="font-semibold text-[#00f0ff]">HID</span>
        <code
          data-testid="debug-hex-bytes"
          className="flex items-center gap-1 sm:gap-1.5 text-[#f8fafc] tracking-wider"
        >
          {bytes.map((b, idx) => (
            <span
              key={idx}
              className={
                (idx === 2 ? b !== 8 : b !== 0) ? 'text-[#00f0ff] font-semibold' : 'text-slate-400'
              }
            >
              {toHexByte(b)}
            </span>
          ))}
        </code>

        <span className="text-slate-600" aria-hidden="true">
          |
        </span>

        <span className="text-slate-300">
          BTN <span className="text-violet-300">{btnHex}</span>
        </span>

        <span className="text-slate-300">
          HAT <span className="text-cyan-300">{state.hat}</span>{' '}
          <span className="hidden lg:inline text-slate-400">({hatLabel})</span>
        </span>

        <span className="whitespace-pre text-slate-300">
          L({formatSigned(state.lx)},{formatSigned(state.ly)})
        </span>

        <span className="whitespace-pre text-slate-300">
          R({formatSigned(state.rx)},{formatSigned(state.ry)})
        </span>

        {pointerMode && (
          <>
            <span className="text-slate-600" aria-hidden="true">
              |
            </span>
            <span data-testid="debug-mouse-report" className="text-[#00f0ff] whitespace-nowrap">
              MOUSE [{toHexByte(mouseReport.buttons)} {toHexByte(mouseReport.dx)}{' '}
              {toHexByte(mouseReport.dy)}] ({mouseReport.buttons ? 'CLICK' : 'MOVE'} {mouseReport.dx},
              {mouseReport.dy})
            </span>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="hidden lg:inline max-w-[200px] truncate text-cyan-200">
          {activeButtons.length > 0 ? activeButtons.join(' + ') : 'Idle'}
        </span>
        <span className="text-slate-400">TX {packetCount}</span>
        {isSimulated && (
          <span className="text-amber-300 whitespace-nowrap">
            Sim<span className="hidden md:inline">ulation Mode</span>
          </span>
        )}
      </div>
    </footer>
  );
}
