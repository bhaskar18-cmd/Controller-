export const HID_BUTTONS = {
  A: 1 << 0,      // 1
  B: 1 << 1,      // 2
  X: 1 << 2,      // 4
  Y: 1 << 3,      // 8
  L1: 1 << 4,     // 16
  R1: 1 << 5,     // 32
  L2: 1 << 6,     // 64
  R2: 1 << 7,     // 128
  SELECT: 1 << 8, // 256
  START: 1 << 9,  // 512
  HOME: 1 << 10,  // 1024
} as const;

export type ButtonKey = keyof typeof HID_BUTTONS;

export const BUTTON_ORDER: readonly ButtonKey[] = [
  'A',
  'B',
  'X',
  'Y',
  'L1',
  'R1',
  'L2',
  'R2',
  'SELECT',
  'START',
  'HOME',
];

export const HAT_NEUTRAL = 8;

export const HAT_LABELS: Readonly<Record<number, string>> = {
  0: 'UP',
  1: 'UP-R',
  2: 'RIGHT',
  3: 'DN-R',
  4: 'DOWN',
  5: 'DN-L',
  6: 'LEFT',
  7: 'UP-L',
  8: 'NEUTRAL',
};

export interface HidControllerState {
  buttons: number;
  hat: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
}

export interface MouseReportState {
  buttons: number;
  dx: number;
  dy: number;
}

export const NEUTRAL_STATE: HidControllerState = {
  buttons: 0,
  hat: HAT_NEUTRAL,
  lx: 0,
  ly: 0,
  rx: 0,
  ry: 0,
};

export type ControllerMode = 'gamepad' | 'remote';

export type ConnectionStatus = 'disconnected' | 'advertising' | 'connected';

export interface PairedDevice {
  name: string;
  address: string;
  simulated?: boolean;
}

export interface HidStatusEvent {
  registered: boolean;
}

export interface ConnectionStateEvent {
  connected: boolean;
  deviceName?: string;
  address?: string;
}

export interface PluginListenerHandle {
  remove: () => Promise<void> | void;
}

export interface BluetoothHidGamepadPlugin {
  initHid: () => Promise<{ registered?: boolean } | void>;
  makeDiscoverable: (options?: { duration?: number }) => Promise<void>;
  getPairedDevices: () => Promise<{ devices?: PairedDevice[] } | PairedDevice[]>;
  connectDevice: (options: { address: string }) => Promise<{ connected?: boolean } | void>;
  disconnectDevice?: () => Promise<void>;
  sendState: (state: HidControllerState) => Promise<void> | void;
  sendMouse?: (mouse: MouseReportState) => Promise<void> | void;
  addListener(
    eventName: 'hidStatus',
    listenerFunc: (data: HidStatusEvent) => void
  ): Promise<PluginListenerHandle> | PluginListenerHandle;
  addListener(
    eventName: 'connectionState',
    listenerFunc: (data: ConnectionStateEvent) => void
  ): Promise<PluginListenerHandle> | PluginListenerHandle;
}

declare global {
  interface Window {
    Capacitor?: {
      Plugins?: {
        BluetoothHidGamepad?: BluetoothHidGamepadPlugin;
        [key: string]: unknown;
      };
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  }
}

export function statesEqual(a: HidControllerState, b: HidControllerState): boolean {
  return (
    a.buttons === b.buttons &&
    a.hat === b.hat &&
    a.lx === b.lx &&
    a.ly === b.ly &&
    a.rx === b.rx &&
    a.ry === b.ry
  );
}

/**
 * Encodes the unified gamepad state into a 7-byte little-endian HID report:
 * [buttonsLo, buttonsHi, hat, lx(int8), ly(int8), rx(int8), ry(int8)]
 */
export function encodeHidReportBytes(state: HidControllerState): number[] {
  return [
    state.buttons & 0xff,
    (state.buttons >> 8) & 0xff,
    state.hat & 0xff,
    state.lx & 0xff,
    state.ly & 0xff,
    state.rx & 0xff,
    state.ry & 0xff,
  ];
}

export function toHexByte(value: number): string {
  return (value & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

export function getActiveButtonNames(buttonsMask: number): ButtonKey[] {
  return BUTTON_ORDER.filter((key) => (buttonsMask & HID_BUTTONS[key]) !== 0);
}
