import { useEffect } from 'react';
import {
  AlertCircle,
  Bluetooth,
  BluetoothConnected,
  CheckCircle2,
  Loader2,
  Radio,
  RefreshCw,
  Unplug,
  X,
} from 'lucide-react';
import type { ConnectionStatus, PairedDevice } from '../types/hid';

interface BluetoothModalProps {
  open: boolean;
  onClose: () => void;
  isSimulated: boolean;
  status: ConnectionStatus;
  registered: boolean;
  connectedAddress: string | null;
  connectedDeviceName: string | null;
  discoverableSeconds: number;
  pairedDevices: PairedDevice[];
  devicesLoaded: boolean;
  isActivating: boolean;
  isRefreshingDevices: boolean;
  connectingAddress: string | null;
  errorMessage: string | null;
  onActivateHid: () => void;
  onMakeDiscoverable: () => void;
  onRefreshDevices: () => void;
  onConnectDevice: (device: PairedDevice) => void;
  onDisconnectDevice: () => void;
}

export function BluetoothModal({
  open,
  onClose,
  isSimulated,
  status,
  registered,
  connectedAddress,
  connectedDeviceName,
  discoverableSeconds,
  pairedDevices,
  devicesLoaded,
  isActivating,
  isRefreshingDevices,
  connectingAddress,
  errorMessage,
  onActivateHid,
  onMakeDiscoverable,
  onRefreshDevices,
  onConnectDevice,
  onDisconnectDevice,
}: BluetoothModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bt-modal-title"
      data-testid="bluetooth-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070d]/80 p-2 sm:p-5 [@media(max-height:430px)]:p-2 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] [@media(max-height:430px)]:max-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#111827] shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] px-4 py-2.5 sm:px-6 sm:py-3.5 [@media(max-height:430px)]:py-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#00f0ff]/12 text-[#00f0ff] border border-[#00f0ff]/30">
              {status === 'connected' ? (
                <BluetoothConnected className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              ) : (
                <Bluetooth className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="bt-modal-title"
                className="font-display text-sm sm:text-base font-bold tracking-tight text-[#f8fafc] truncate"
              >
                Bluetooth HID Pairing
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {status === 'connected'
                  ? `Connected to ${connectedDeviceName || 'Host'}`
                  : isSimulated
                    ? 'Simulation Mode — Android Capacitor plugin not detected'
                    : registered
                      ? 'HID profile active and ready for host connection'
                      : 'Initialize the Bluetooth HID profile to pair with a host'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close pairing dialog"
            data-testid="btn-close-modal"
            onClick={onClose}
            className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#090d16] text-slate-300 transition-colors cursor-pointer hover:border-white/20 hover:text-[#f8fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body (landscape two-column split) */}
        <div className="flex-1 overflow-y-auto px-4 py-2.5 sm:px-6 sm:py-4 [@media(max-height:430px)]:py-2.5">
          {errorMessage && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/12 px-3.5 py-2 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
            {/* Step 1: Initialize & Advertise */}
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#f8fafc] whitespace-nowrap">
                  Step 1: Initialize &amp; Advertise
                </h3>
                {registered && (
                  <span className="flex items-center gap-1 text-xs font-medium text-emerald-300 shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Active
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={isActivating}
                data-testid="btn-activate-hid"
                onClick={onActivateHid}
                className="flex h-10 sm:h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#00f0ff] px-4 text-sm font-semibold text-[#06101c] shadow-[0_0_20px_rgba(0,240,255,0.28)] transition-all cursor-pointer hover:brightness-110 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff]"
              >
                {isActivating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Bluetooth className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{registered ? 'Re-Activate HID Controller' : 'Activate HID Controller'}</span>
              </button>

              <button
                type="button"
                data-testid="btn-make-discoverable"
                onClick={onMakeDiscoverable}
                className={`flex h-10 sm:h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-all cursor-pointer active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b5cf6] ${
                  discoverableSeconds > 0
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                    : 'border-[#8b5cf6]/50 bg-[#8b5cf6]/16 text-violet-100 hover:bg-[#8b5cf6]/24'
                }`}
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">
                  {discoverableSeconds > 0
                    ? `Discoverable (${discoverableSeconds}s)`
                    : 'Make Phone Discoverable (120s)'}
                </span>
              </button>

              {/* 3-line setup instructions */}
              <div className="rounded-xl border border-white/[0.07] bg-[#090d16] p-3">
                <p className="mb-1.5 text-xs font-semibold text-slate-200">Quick Pairing Steps</p>
                <ol className="space-y-1 text-[11px] sm:text-xs leading-snug text-slate-300 list-decimal list-inside">
                  <li>Tap Activate HID Controller, then make this phone discoverable.</li>
                  <li>Open Bluetooth settings on your target phone, PC, or TV and pair.</li>
                  <li>Refresh paired devices and tap Connect next to your host.</li>
                </ol>
              </div>
            </section>

            {/* Step 2: Paired Devices List */}
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#f8fafc] whitespace-nowrap">
                  Step 2: Paired Devices List
                </h3>
                {pairedDevices.length > 0 && (
                  <span className="text-xs text-slate-400 tabular-nums shrink-0">
                    {pairedDevices.length} {pairedDevices.length === 1 ? 'device' : 'devices'}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={isRefreshingDevices}
                data-testid="btn-refresh-devices"
                onClick={onRefreshDevices}
                className="flex h-10 sm:h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#090d16] px-4 text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:border-[#00f0ff]/45 hover:text-[#00f0ff] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff]"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshingDevices ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh Paired Devices</span>
              </button>

              <div className="flex min-h-[168px] flex-1 flex-col rounded-xl border border-white/[0.07] bg-[#090d16] overflow-hidden">
                {pairedDevices.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center px-4 py-6 text-center">
                    <p className="text-xs font-medium text-slate-300">
                      {devicesLoaded
                        ? 'No bonded Bluetooth devices found.'
                        : 'Tap Refresh Paired Devices to load bonded hosts.'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {isSimulated
                        ? 'In browser preview, refresh reveals a virtual host so you can test the connection flow.'
                        : 'Pair your target device in Android Bluetooth settings first.'}
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-white/[0.06] overflow-y-auto max-h-[210px]">
                    {pairedDevices.map((device) => {
                      const isConnected =
                        status === 'connected' && connectedAddress === device.address;
                      const isConnecting = connectingAddress === device.address;

                      return (
                        <li
                          key={device.address}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#f8fafc]">
                              {device.name}
                            </p>
                            <p className="truncate font-mono text-[11px] tabular-nums text-slate-400">
                              {device.address}
                              {device.simulated ? ' · Preview only' : ''}
                            </p>
                          </div>

                          {isConnected ? (
                            <button
                              type="button"
                              onClick={onDisconnectDevice}
                              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/12 px-3 text-xs font-semibold text-rose-200 transition-colors cursor-pointer hover:bg-rose-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                            >
                              <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Disconnect</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isConnecting}
                              data-testid="btn-connect-device"
                              onClick={() => onConnectDevice(device)}
                              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#00f0ff]/45 bg-[#00f0ff]/12 px-3 text-xs font-semibold text-[#00f0ff] transition-colors cursor-pointer hover:bg-[#00f0ff]/22 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff]"
                            >
                              {isConnecting && (
                                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              )}
                              <span>{isConnecting ? 'Connecting' : 'Connect'}</span>
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
