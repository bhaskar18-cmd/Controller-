import { useCallback, useEffect, useRef, useState } from 'react';
import { BluetoothModal } from './components/BluetoothModal';
import { DebugBar } from './components/DebugBar';
import { GamepadView } from './components/GamepadView';
import { RemoteView } from './components/RemoteView';
import { RotateOverlay } from './components/RotateOverlay';
import { TopBar } from './components/TopBar';
import { useHidController } from './hooks/useHidController';
import { HAT_NEUTRAL, type ButtonKey } from './types/hid';

const GAMEPAD_KEY_MAP: Readonly<Record<string, ButtonKey>> = {
  KeyJ: 'A',
  KeyZ: 'A',
  KeyK: 'B',
  KeyX: 'B',
  KeyU: 'X',
  KeyC: 'X',
  KeyI: 'Y',
  KeyV: 'Y',
  KeyQ: 'L1',
  KeyE: 'R1',
  Digit1: 'L2',
  Digit3: 'R2',
  Backspace: 'SELECT',
  Enter: 'START',
  KeyH: 'HOME',
};

const REMOTE_KEY_MAP: Readonly<Record<string, ButtonKey>> = {
  Enter: 'A',
  Backspace: 'B',
  Space: 'X',
  KeyH: 'HOME',
  KeyM: 'START',
  Minus: 'L1',
  Equal: 'R1',
};

function computeKeyboardHat(keys: Set<string>): number {
  const up = keys.has('ArrowUp');
  const down = keys.has('ArrowDown');
  const left = keys.has('ArrowLeft');
  const right = keys.has('ArrowRight');

  const y = (down ? 1 : 0) - (up ? 1 : 0);
  const x = (right ? 1 : 0) - (left ? 1 : 0);

  if (x === 0 && y === -1) return 0;
  if (x === 1 && y === -1) return 1;
  if (x === 1 && y === 0) return 2;
  if (x === 1 && y === 1) return 3;
  if (x === 0 && y === 1) return 4;
  if (x === -1 && y === 1) return 5;
  if (x === -1 && y === 0) return 6;
  if (x === -1 && y === -1) return 7;
  return HAT_NEUTRAL;
}

function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

export function App() {
  const controller = useHidController();
  const [bluetoothModalOpen, setBluetoothModalOpen] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(isPortraitViewport);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [keyboardLeftStick, setKeyboardLeftStick] = useState({ x: 0, y: 0 });

  const heldKeysRef = useRef<Set<string>>(new Set());

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    typeof document.documentElement?.requestFullscreen === 'function';

  // Track portrait vs. landscape viewport orientation
  useEffect(() => {
    const updateOrientation = () => {
      const portrait = isPortraitViewport();
      setIsPortrait(portrait);
      if (!portrait) {
        setPortraitDismissed(false);
      }
    };

    const mediaQuery = window.matchMedia('(orientation: portrait)');
    mediaQuery.addEventListener?.('change', updateOrientation);
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);

    return () => {
      mediaQuery.removeEventListener?.('change', updateOrientation);
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  // Track native Fullscreen API state
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const enterLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be declined by sandboxed iframe or browser policy
    }

    try {
      const orientation = window.screen?.orientation;
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock is only supported on mobile fullscreen / Capacitor WebView
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore exit errors
      }
      try {
        const orientation = window.screen?.orientation;
        if (orientation && typeof orientation.unlock === 'function') {
          orientation.unlock();
        }
      } catch {
        // Ignore unlock errors
      }
    } else {
      await enterLandscapeFullscreen();
    }
  }, [enterLandscapeFullscreen]);

  // Desktop keyboard mapping for convenient testing in Simulation Mode
  useEffect(() => {
    const {
      mode,
      setButtonPressed,
      setHatDirection,
      setAnalogStick,
      triggerHaptic,
    } = controller;

    if (bluetoothModalOpen) {
      heldKeysRef.current.clear();
      setKeyboardLeftStick({ x: 0, y: 0 });
      return;
    }

    const syncLeftStickFromKeys = () => {
      const keys = heldKeysRef.current;
      const x = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      const y = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
      if (x === 0 && y === 0) {
        setKeyboardLeftStick({ x: 0, y: 0 });
        setAnalogStick('left', 0, 0, true);
        return;
      }
      const scale = x !== 0 && y !== 0 ? 127 / Math.SQRT2 : 127;
      const sx = Math.round(x * scale);
      const sy = Math.round(y * scale);
      setKeyboardLeftStick({ x: sx, y: sy });
      setAnalogStick('left', sx, sy, true);
    };

    const isInteractiveElement = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON';
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.key === 'Enter' || e.key === ' ') && isInteractiveElement(e.target)) return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      const code = e.code;
      const keyMap = mode === 'gamepad' ? GAMEPAD_KEY_MAP : REMOTE_KEY_MAP;
      const mappedButton = keyMap[code];

      if (mappedButton) {
        e.preventDefault();
        heldKeysRef.current.add(code);
        triggerHaptic(15);
        setButtonPressed(mappedButton, true, 'keyboard');
        return;
      }

      if (code.startsWith('Arrow')) {
        e.preventDefault();
        heldKeysRef.current.add(code);
        const hat = computeKeyboardHat(heldKeysRef.current);
        if (hat !== HAT_NEUTRAL) triggerHaptic(15);
        setHatDirection(hat, 'keyboard');
        return;
      }

      if (mode === 'gamepad' && (code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD')) {
        e.preventDefault();
        heldKeysRef.current.add(code);
        syncLeftStickFromKeys();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (!heldKeysRef.current.delete(code)) return;

      const keyMap = mode === 'gamepad' ? GAMEPAD_KEY_MAP : REMOTE_KEY_MAP;
      const mappedButton = keyMap[code];
      if (mappedButton) {
        setButtonPressed(mappedButton, false, 'keyboard');
        return;
      }

      if (code.startsWith('Arrow')) {
        setHatDirection(computeKeyboardHat(heldKeysRef.current), 'keyboard');
        return;
      }

      if (mode === 'gamepad' && (code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD')) {
        syncLeftStickFromKeys();
      }
    };

    const handleBlur = () => {
      heldKeysRef.current.clear();
      setKeyboardLeftStick({ x: 0, y: 0 });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      heldKeysRef.current.clear();
      setKeyboardLeftStick({ x: 0, y: 0 });
    };
  }, [
    bluetoothModalOpen,
    controller.mode,
    controller.setAnalogStick,
    controller.setButtonPressed,
    controller.setHatDirection,
    controller.triggerHaptic,
  ]);

  const handleOpenBluetooth = useCallback(() => {
    controller.clearError();
    controller.resetAllInputs();
    setBluetoothModalOpen(true);
  }, [controller.clearError, controller.resetAllInputs]);

  const handleTouchButton = useCallback(
    (button: ButtonKey, pressed: boolean) => {
      controller.setButtonPressed(button, pressed, 'touch');
    },
    [controller.setButtonPressed]
  );

  const handleTouchHat = useCallback(
    (hat: number) => {
      controller.setHatDirection(hat, 'touch');
    },
    [controller.setHatDirection]
  );

  return (
    <div className="console-backdrop flex h-[100dvh] w-screen flex-col overflow-hidden text-[#f8fafc]">
      <TopBar
        status={controller.status}
        connectedDeviceName={controller.connectedDeviceName}
        isSimulated={controller.isSimulated}
        mode={controller.mode}
        onModeChange={controller.setMode}
        pointerMode={controller.pointerMode}
        hapticsEnabled={controller.hapticsEnabled}
        onToggleHaptics={controller.toggleHaptics}
        debugEnabled={controller.debugEnabled}
        onToggleDebug={controller.toggleDebug}
        isFullscreen={isFullscreen}
        fullscreenSupported={fullscreenSupported}
        onToggleFullscreen={toggleFullscreen}
        onOpenBluetooth={handleOpenBluetooth}
      />

      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        {controller.mode === 'gamepad' ? (
          <GamepadView
            key="gamepad"
            state={controller.state}
            keyboardLeftStick={keyboardLeftStick}
            onButtonChange={handleTouchButton}
            onHatChange={handleTouchHat}
            onStickChange={controller.setAnalogStick}
            onHaptic={controller.triggerHaptic}
          />
        ) : (
          <RemoteView
            key="remote"
            state={controller.state}
            onButtonChange={handleTouchButton}
            onHatChange={handleTouchHat}
            onHaptic={controller.triggerHaptic}
          />
        )}
      </main>

      <DebugBar
        visible={controller.debugEnabled}
        state={controller.state}
        pointerMode={controller.pointerMode}
        mouseReport={controller.mouseReport}
        packetCount={controller.packetCount}
        isSimulated={controller.isSimulated}
      />

      <BluetoothModal
        open={bluetoothModalOpen}
        onClose={() => setBluetoothModalOpen(false)}
        isSimulated={controller.isSimulated}
        status={controller.status}
        registered={controller.registered}
        connectedAddress={controller.connectedAddress}
        connectedDeviceName={controller.connectedDeviceName}
        discoverableSeconds={controller.discoverableSeconds}
        pairedDevices={controller.pairedDevices}
        devicesLoaded={controller.devicesLoaded}
        isActivating={controller.isActivating}
        isRefreshingDevices={controller.isRefreshingDevices}
        connectingAddress={controller.connectingAddress}
        errorMessage={controller.errorMessage}
        onActivateHid={controller.activateHid}
        onMakeDiscoverable={controller.makeDiscoverable}
        onRefreshDevices={controller.refreshPairedDevices}
        onConnectDevice={controller.connectDevice}
        onDisconnectDevice={controller.disconnectDevice}
      />

      <RotateOverlay
        visible={isPortrait && !portraitDismissed}
        onRequestLandscapeFullscreen={enterLandscapeFullscreen}
        onDismiss={() => setPortraitDismissed(true)}
      />
    </div>
  );
}

export default App;
