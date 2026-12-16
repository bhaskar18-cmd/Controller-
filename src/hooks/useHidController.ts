import { useCallback, useEffect, useRef, useState } from 'react';
import { BluetoothHidBridge, isNativeHidAvailable } from '../services/bluetoothHid';
import {
  HAT_NEUTRAL,
  HID_BUTTONS,
  NEUTRAL_STATE,
  statesEqual,
  type ButtonKey,
  type ConnectionStatus,
  type ControllerMode,
  type HidControllerState,
  type PairedDevice,
} from '../types/hid';

const ANALOG_THROTTLE_MS = 16; // ~60Hz max rate for analog Bluetooth packets
const STORAGE_KEYS = {
  mode: 'aeropad:mode',
  haptics: 'aeropad:haptics',
  debug: 'aeropad:debug',
} as const;

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage access restrictions
  }
  return fallback;
}

function readStoredMode(): ControllerMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.mode);
    if (raw === 'gamepad' || raw === 'remote') return raw;
  } catch {
    // Ignore storage access restrictions
  }
  return 'gamepad';
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access restrictions
  }
}

export type InputSource = 'touch' | 'keyboard';

export interface UseHidControllerResult {
  state: HidControllerState;
  packetCount: number;
  mode: ControllerMode;
  setMode: (next: ControllerMode) => void;
  hapticsEnabled: boolean;
  toggleHaptics: () => void;
  debugEnabled: boolean;
  toggleDebug: () => void;
  isSimulated: boolean;
  registered: boolean;
  connected: boolean;
  connectedDeviceName: string | null;
  connectedAddress: string | null;
  status: ConnectionStatus;
  discoverableSeconds: number;
  pairedDevices: PairedDevice[];
  devicesLoaded: boolean;
  isActivating: boolean;
  isRefreshingDevices: boolean;
  connectingAddress: string | null;
  errorMessage: string | null;
  clearError: () => void;
  triggerHaptic: (durationMs?: number) => void;
  setButtonPressed: (button: ButtonKey, pressed: boolean, source?: InputSource) => void;
  setHatDirection: (hat: number, source?: InputSource) => void;
  setAnalogStick: (stick: 'left' | 'right', x: number, y: number, immediate?: boolean) => void;
  resetAllInputs: () => void;
  activateHid: () => Promise<void>;
  makeDiscoverable: () => Promise<void>;
  refreshPairedDevices: () => Promise<void>;
  connectDevice: (device: PairedDevice) => Promise<void>;
  disconnectDevice: () => Promise<void>;
}

export function useHidController(): UseHidControllerResult {
  const bridgeRef = useRef<BluetoothHidBridge | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = new BluetoothHidBridge();
  }

  const [isSimulated] = useState<boolean>(() => !isNativeHidAvailable());
  const [mode, setModeState] = useState<ControllerMode>(readStoredMode);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() =>
    readStoredBool(STORAGE_KEYS.haptics, true)
  );
  const [debugEnabled, setDebugEnabled] = useState<boolean>(() =>
    readStoredBool(STORAGE_KEYS.debug, false)
  );

  const [registered, setRegistered] = useState(false);
  const [connected, setConnected] = useState(false);
  const [connectedDeviceName, setConnectedDeviceName] = useState<string | null>(null);
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null);
  const [discoverableSeconds, setDiscoverableSeconds] = useState(0);

  const [pairedDevices, setPairedDevices] = useState<PairedDevice[]>([]);
  const [devicesLoaded, setDevicesLoaded] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [isRefreshingDevices, setIsRefreshingDevices] = useState(false);
  const [connectingAddress, setConnectingAddress] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [state, setState] = useState<HidControllerState>(NEUTRAL_STATE);
  const [packetCount, setPacketCount] = useState(0);

  const hapticsRef = useRef(hapticsEnabled);
  hapticsRef.current = hapticsEnabled;

  // Live unified state + throttling refs for zero-latency digital & ~60Hz analog dispatch
  const currentStateRef = useRef<HidControllerState>({ ...NEUTRAL_STATE });
  const lastSentStateRef = useRef<HidControllerState>({ ...NEUTRAL_STATE });
  const lastAnalogSentAtRef = useRef<number>(0);
  const analogTimerRef = useRef<number | null>(null);

  // Separate source tracking prevents keyboard and touch from overriding each other's holds
  const buttonSourcesRef = useRef<Record<ButtonKey, Set<InputSource>>>({
    A: new Set(),
    B: new Set(),
    X: new Set(),
    Y: new Set(),
    L1: new Set(),
    R1: new Set(),
    L2: new Set(),
    R2: new Set(),
    SELECT: new Set(),
    START: new Set(),
    HOME: new Set(),
  });
  const hatSourcesRef = useRef<Record<InputSource, number>>({
    touch: HAT_NEUTRAL,
    keyboard: HAT_NEUTRAL,
  });

  const clearAnalogTimer = useCallback(() => {
    if (analogTimerRef.current !== null) {
      window.clearTimeout(analogTimerRef.current);
      analogTimerRef.current = null;
    }
  }, []);

  const flushStateNow = useCallback(
    (force = false) => {
      clearAnalogTimer();
      const snapshot = { ...currentStateRef.current };
      if (!force && statesEqual(snapshot, lastSentStateRef.current)) {
        return;
      }
      lastSentStateRef.current = snapshot;
      lastAnalogSentAtRef.current = performance.now();
      bridgeRef.current?.sendState(snapshot);
      setState(snapshot);
      setPacketCount((count) => count + 1);
    },
    [clearAnalogTimer]
  );

  const scheduleAnalogFlush = useCallback(() => {
    const now = performance.now();
    const elapsed = now - lastAnalogSentAtRef.current;

    if (elapsed >= ANALOG_THROTTLE_MS) {
      flushStateNow();
      return;
    }

    if (analogTimerRef.current === null) {
      analogTimerRef.current = window.setTimeout(() => {
        analogTimerRef.current = null;
        flushStateNow();
      }, ANALOG_THROTTLE_MS - elapsed);
    }
  }, [flushStateNow]);

  const triggerHaptic = useCallback((durationMs = 15) => {
    if (!hapticsRef.current) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(durationMs);
      } catch {
        // Ignore browser vibration restrictions before user gesture
      }
    }
  }, []);

  const setButtonPressed = useCallback(
    (button: ButtonKey, pressed: boolean, source: InputSource = 'touch') => {
      const holders = buttonSourcesRef.current[button];
      const wasPressed = holders.size > 0;
      if (pressed) {
        holders.add(source);
      } else {
        holders.delete(source);
      }
      const isNowPressed = holders.size > 0;
      if (wasPressed === isNowPressed) return;

      const bit = HID_BUTTONS[button];
      const nextButtons = isNowPressed
        ? currentStateRef.current.buttons | bit
        : currentStateRef.current.buttons & ~bit;

      currentStateRef.current = {
        ...currentStateRef.current,
        buttons: nextButtons,
      };
      // Digital button changes dispatch immediately without analog throttling
      flushStateNow();
    },
    [flushStateNow]
  );

  const setHatDirection = useCallback(
    (hat: number, source: InputSource = 'touch') => {
      const clampedHat = hat >= 0 && hat <= 7 ? hat : HAT_NEUTRAL;
      if (hatSourcesRef.current[source] === clampedHat) return;
      hatSourcesRef.current[source] = clampedHat;

      // Prefer active touch input when both touch and keyboard are engaged
      const resolvedHat =
        hatSourcesRef.current.touch !== HAT_NEUTRAL
          ? hatSourcesRef.current.touch
          : hatSourcesRef.current.keyboard;

      if (currentStateRef.current.hat === resolvedHat) return;
      currentStateRef.current = {
        ...currentStateRef.current,
        hat: resolvedHat,
      };
      flushStateNow();
    },
    [flushStateNow]
  );

  const setAnalogStick = useCallback(
    (stick: 'left' | 'right', x: number, y: number, immediate = false) => {
      const clampedX = Math.max(-127, Math.min(127, Math.round(x)));
      const clampedY = Math.max(-127, Math.min(127, Math.round(y)));
      const prev = currentStateRef.current;

      const next: HidControllerState =
        stick === 'left'
          ? { ...prev, lx: clampedX, ly: clampedY }
          : { ...prev, rx: clampedX, ry: clampedY };

      if (statesEqual(prev, next)) return;
      currentStateRef.current = next;

      if (immediate || (clampedX === 0 && clampedY === 0)) {
        flushStateNow();
      } else {
        scheduleAnalogFlush();
      }
    },
    [flushStateNow, scheduleAnalogFlush]
  );

  const resetAllInputs = useCallback(() => {
    for (const key of Object.keys(buttonSourcesRef.current) as ButtonKey[]) {
      buttonSourcesRef.current[key].clear();
    }
    hatSourcesRef.current.touch = HAT_NEUTRAL;
    hatSourcesRef.current.keyboard = HAT_NEUTRAL;
    currentStateRef.current = { ...NEUTRAL_STATE };
    flushStateNow();
  }, [flushStateNow]);

  const setMode = useCallback(
    (next: ControllerMode) => {
      setModeState((prev) => {
        if (prev === next) return prev;
        writeStored(STORAGE_KEYS.mode, next);
        return next;
      });
      resetAllInputs();
    },
    [resetAllInputs]
  );

  const toggleHaptics = useCallback(() => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      writeStored(STORAGE_KEYS.haptics, String(next));
      if (next && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(15);
        } catch {
          // Ignore blocked vibrate call
        }
      }
      return next;
    });
  }, []);

  const toggleDebug = useCallback(() => {
    setDebugEnabled((prev) => {
      const next = !prev;
      writeStored(STORAGE_KEYS.debug, String(next));
      return next;
    });
  }, []);

  const activateHid = useCallback(async () => {
    setIsActivating(true);
    setErrorMessage(null);
    try {
      const res = await bridgeRef.current!.initHid();
      setRegistered(res.registered);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to initialize Bluetooth HID service.';
      setErrorMessage(msg);
    } finally {
      setIsActivating(false);
    }
  }, []);

  const makeDiscoverable = useCallback(async () => {
    setErrorMessage(null);
    try {
      await bridgeRef.current!.makeDiscoverable(120);
      setDiscoverableSeconds(120);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to make device discoverable over Bluetooth.';
      setErrorMessage(msg);
    }
  }, []);

  const refreshPairedDevices = useCallback(async () => {
    setIsRefreshingDevices(true);
    setErrorMessage(null);
    try {
      const devices = await bridgeRef.current!.getPairedDevices();
      setPairedDevices(devices);
      setDevicesLoaded(true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to read paired Bluetooth devices.';
      setErrorMessage(msg);
    } finally {
      setIsRefreshingDevices(false);
    }
  }, []);

  const connectDevice = useCallback(async (device: PairedDevice) => {
    setConnectingAddress(device.address);
    setErrorMessage(null);
    try {
      await bridgeRef.current!.connectDevice(device.address, device.name);
      // Native plugin emits connectionState; fallback keeps UI responsive if omitted
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `Failed to connect to ${device.name}.`;
      setErrorMessage(msg);
    } finally {
      setConnectingAddress(null);
    }
  }, []);

  const disconnectDevice = useCallback(async () => {
    setErrorMessage(null);
    try {
      await bridgeRef.current!.disconnectDevice();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to disconnect device.';
      setErrorMessage(msg);
    }
  }, []);

  // Register Capacitor HID listeners and invoke initHid on mount
  useEffect(() => {
    const bridge = bridgeRef.current!;
    let cancelled = false;

    const bootstrap = async () => {
      try {
        await bridge.registerListeners({
          onHidStatus: (data) => {
            if (cancelled) return;
            setRegistered(Boolean(data.registered));
          },
          onConnectionState: (data) => {
            if (cancelled) return;
            const isConn = Boolean(data.connected);
            setConnected(isConn);
            setConnectedDeviceName(isConn ? data.deviceName || 'Bluetooth Host' : null);
            setConnectedAddress(isConn ? data.address || null : null);
            if (isConn) {
              setDiscoverableSeconds(0);
            }
          },
        });

        // On native Android Capacitor, immediately initialize HID profile on mount.
        // In browser Simulation Mode, start cleanly in Disconnected state until Activate is clicked.
        if (!bridge.isSimulated) {
          const res = await bridge.initHid();
          if (!cancelled && res.registered) {
            setRegistered(true);
          }
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : 'Bluetooth HID initialization failed.';
          setErrorMessage(msg);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      clearAnalogTimer();
      bridge.dispose();
    };
  }, [clearAnalogTimer]);

  // Countdown timer for the 120-second Bluetooth discoverable window
  useEffect(() => {
    if (discoverableSeconds <= 0) return;
    const id = window.setInterval(() => {
      setDiscoverableSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [discoverableSeconds]);

  // Release any held inputs if app loses focus or goes into background
  useEffect(() => {
    const handleRelease = () => resetAllInputs();
    const handleVisibility = () => {
      if (document.hidden) resetAllInputs();
    };
    window.addEventListener('blur', handleRelease);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleRelease);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [resetAllInputs]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const status: ConnectionStatus = connected
    ? 'connected'
    : registered
      ? 'advertising'
      : 'disconnected';

  return {
    state,
    packetCount,
    mode,
    setMode,
    hapticsEnabled,
    toggleHaptics,
    debugEnabled,
    toggleDebug,
    isSimulated,
    registered,
    connected,
    connectedDeviceName,
    connectedAddress,
    status,
    discoverableSeconds,
    pairedDevices,
    devicesLoaded,
    isActivating,
    isRefreshingDevices,
    connectingAddress,
    errorMessage,
    clearError,
    triggerHaptic,
    setButtonPressed,
    setHatDirection,
    setAnalogStick,
    resetAllInputs,
    activateHid,
    makeDiscoverable,
    refreshPairedDevices,
    connectDevice,
    disconnectDevice,
  };
}
