import { Maximize2, Smartphone } from 'lucide-react';
import { AeroPadLogo } from './AeroPadLogo';

interface RotateOverlayProps {
  visible: boolean;
  onRequestLandscapeFullscreen: () => void;
  onDismiss: () => void;
}

export function RotateOverlay({
  visible,
  onRequestLandscapeFullscreen,
  onDismiss,
}: RotateOverlayProps) {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rotate-overlay-title"
      data-testid="rotate-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090d16]/98 px-6 text-center backdrop-blur-md"
    >
      <div className="mb-5 flex items-center gap-2">
        <AeroPadLogo className="h-6 w-6 text-[#f8fafc]" />
        <span className="font-display text-lg font-bold tracking-tight text-[#f8fafc]">
          AeroPad <span className="text-[#00f0ff]">HID</span>
        </span>
      </div>

      <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-3xl border border-[#00f0ff]/30 bg-[#111827] shadow-[0_0_32px_rgba(0,240,255,0.16)]">
        <Smartphone className="animate-rotate-hint h-12 w-12 text-[#00f0ff]" aria-hidden="true" />
      </div>

      <h2
        id="rotate-overlay-title"
        className="font-display text-2xl font-bold tracking-tight text-[#f8fafc]"
      >
        Rotate to Landscape
      </h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-300">
        Turn your device sideways to use both thumbsticks, shoulder triggers, and multi-touch
        controls comfortably.
      </p>

      <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
        <button
          type="button"
          onClick={onRequestLandscapeFullscreen}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00f0ff] px-4 text-sm font-semibold text-[#06101c] shadow-[0_0_20px_rgba(0,240,255,0.28)] transition-all cursor-pointer hover:brightness-110 active:scale-[0.98]"
        >
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
          <span>Enter Landscape Fullscreen</span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          className="h-10 w-full rounded-xl text-xs font-medium text-slate-400 transition-colors cursor-pointer hover:text-[#f8fafc]"
        >
          Continue in portrait anyway
        </button>
      </div>
    </div>
  );
}
