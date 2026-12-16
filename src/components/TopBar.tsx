import {
  Bluetooth,
  Gamepad2,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Terminal,
  Tv,
  Vibrate,
  VibrateOff,
} from 'lucide-react';
import type { ConnectionStatus, ControllerMode } from '../types/hid';
import { AeroPadLogo } from './AeroPadLogo';

interface TopBarProps {
  status: ConnectionStatus;
  connectedDeviceName: string | null;
  isSimulated: boolean;
  mode: ControllerMode;
  onModeChange: (mode: ControllerMode) => void;
  pointerMode: boolean;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  debugEnabled: boolean;
  onToggleDebug: () => void;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onOpenBluetooth: () => void;
}

export function TopBar({
  status,
  connectedDeviceName,
  isSimulated,
  mode,
  onModeChange,
  pointerMode,
  hapticsEnabled,
  onToggleHaptics,
  debugEnabled,
  onToggleDebug,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onOpenBluetooth,
}: TopBarProps) {
  const statusLabel =
    status === 'connected'
      ? `Connected: ${connectedDeviceName || 'Device'}`
      : status === 'advertising'
        ? 'Ready / Advertising'
        : 'Disconnected';

  const statusBadgeClass =
    status === 'connected'
      ? 'bg-emerald-500/12 text-emerald-300 border-emerald-400/35'
      : status === 'advertising'
        ? 'bg-amber-500/12 text-amber-300 border-amber-400/35'
        : 'bg-rose-500/12 text-rose-300 border-rose-400/35';

  const statusDotClass =
    status === 'connected'
      ? 'bg-emerald-400'
      : status === 'advertising'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  return (
    <header className="touch-pad safe-x safe-top z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0c1220]/95 backdrop-blur-md lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      {/* Left: Brand Logo + Live Status Badge */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5 overflow-hidden">
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <AeroPadLogo className="h-5 w-5 sm:h-6 sm:w-6 text-[#f8fafc] shrink-0" />
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-[#f8fafc] whitespace-nowrap shrink-0">
            AeroPad <span className="text-[#00f0ff]">HID</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenBluetooth}
          title={isSimulated ? `${statusLabel} (Simulation Mode)` : statusLabel}
          data-testid="status-badge"
          className={`flex min-w-0 max-w-full lg:max-w-[235px] items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] ${statusBadgeClass}`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass}`} aria-hidden="true" />
          <span className="truncate whitespace-nowrap">{statusLabel}</span>
        </button>

        {pointerMode && (
          <span
            data-testid="cursor-tap-badge"
            className="flex shrink-0 items-center gap-1 rounded-full border border-[#00f0ff]/60 bg-[#00f0ff]/18 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.28)] whitespace-nowrap"
          >
            <MousePointerClick className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>CURSOR TAP MODE</span>
          </span>
        )}
      </div>

      {/* Center: Mode Switcher Pill */}
      <nav
        aria-label="Controller Mode"
        className="flex shrink-0 items-center rounded-full border border-white/[0.09] bg-[#090d16] p-0.5"
      >
        <button
          type="button"
          aria-label="Gamepad Mode"
          aria-pressed={mode === 'gamepad'}
          data-testid="mode-gamepad"
          onClick={() => onModeChange('gamepad')}
          className={`flex h-7 sm:h-8 items-center gap-1.5 rounded-full px-2.5 sm:px-3.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#00f0ff] ${
            mode === 'gamepad'
              ? 'bg-[#00f0ff]/16 text-[#00f0ff] shadow-[inset_0_0_0_1px_rgba(0,240,255,0.45),0_0_12px_rgba(0,240,255,0.18)]'
              : 'text-slate-300 hover:text-[#f8fafc]'
          }`}
        >
          <Gamepad2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Gamepad<span className="hidden lg:inline"> Mode</span>
          </span>
        </button>

        <button
          type="button"
          aria-label="TV / Media Remote Mode"
          aria-pressed={mode === 'remote'}
          data-testid="mode-remote"
          onClick={() => onModeChange('remote')}
          className={`flex h-7 sm:h-8 items-center gap-1.5 rounded-full px-2.5 sm:px-3.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8b5cf6] ${
            mode === 'remote'
              ? 'bg-[#8b5cf6]/20 text-violet-200 shadow-[inset_0_0_0_1px_rgba(139,92,246,0.55),0_0_12px_rgba(139,92,246,0.2)]'
              : 'text-slate-300 hover:text-[#f8fafc]'
          }`}
        >
          <Tv className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            TV<span className="hidden lg:inline"> / Media</span> Remote
            <span className="hidden xl:inline"> Mode</span>
          </span>
        </button>
      </nav>

      {/* Right: Pair, Haptics, Debug, Fullscreen */}
      <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
        <button
          type="button"
          aria-label="Bluetooth / Pair"
          data-testid="btn-bluetooth-pair"
          onClick={onOpenBluetooth}
          className={`flex h-8 sm:h-9 items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] ${
            status === 'connected'
              ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/18'
              : 'border-[#00f0ff]/45 bg-[#00f0ff]/12 text-[#00f0ff] hover:bg-[#00f0ff]/20'
          }`}
        >
          <Bluetooth className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Bluetooth / Pair</span>
          <span className="inline md:hidden">Pair</span>
        </button>

        <button
          type="button"
          aria-label={hapticsEnabled ? 'Disable Haptics' : 'Enable Haptics'}
          aria-pressed={hapticsEnabled}
          title={hapticsEnabled ? 'Haptics: On' : 'Haptics: Off'}
          data-testid="btn-haptics"
          onClick={onToggleHaptics}
          className={`flex h-8 w-8 sm:h-9 sm:w-auto sm:min-w-[36px] items-center justify-center gap-1.5 rounded-lg border sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] ${
            hapticsEnabled
              ? 'border-[#8b5cf6]/50 bg-[#8b5cf6]/16 text-violet-200'
              : 'border-white/10 bg-[#111827] text-slate-400 hover:text-slate-200 hover:border-white/20'
          }`}
        >
          {hapticsEnabled ? (
            <Vibrate className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <VibrateOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden xl:inline">Haptics</span>
        </button>

        <button
          type="button"
          aria-label={debugEnabled ? 'Hide HID Debug Bar' : 'Show HID Debug Bar'}
          aria-pressed={debugEnabled}
          title={debugEnabled ? 'Debug Preview: On' : 'Debug Preview: Off'}
          data-testid="btn-debug"
          onClick={onToggleDebug}
          className={`flex h-8 w-8 sm:h-9 sm:w-auto sm:min-w-[36px] items-center justify-center gap-1.5 rounded-lg border sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] ${
            debugEnabled
              ? 'border-[#00f0ff]/55 bg-[#00f0ff]/16 text-[#00f0ff]'
              : 'border-white/10 bg-[#111827] text-slate-400 hover:text-slate-200 hover:border-white/20'
          }`}
        >
          <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden xl:inline">Debug</span>
        </button>

        {fullscreenSupported && (
          <button
            type="button"
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-pressed={isFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            data-testid="btn-fullscreen"
            onClick={onToggleFullscreen}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/10 bg-[#111827] text-slate-300 transition-colors shrink-0 cursor-pointer hover:border-white/20 hover:text-[#f8fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </header>
  );
}
