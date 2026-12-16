import type {
  BluetoothHidGamepadPlugin,
  ConnectionStateEvent,
  HidControllerState,
  HidStatusEvent,
  MouseReportState,
  PairedDevice,
  PluginListenerHandle,
} from '../types/hid';

export interface BridgeCallbacks {
  onHidStatus: (event: HidStatusEvent) => void;
  onConnectionState: (event: ConnectionStateEvent) => void;
}

const SIMULATED_HOST: PairedDevice = {
  name: 'Virtual Test Host',
  address: 'SIM:00:00:00:00:01',
  simulated: true,
};

function getNativePlugin(): BluetoothHidGamepadPlugin | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.Capacitor?.Plugins?.BluetoothHidGamepad;
}

export function isNativeHidAvailable(): boolean {
  return Boolean(getNativePlugin());
}

export class BluetoothHidBridge {
  private hidListeners = new Set<(event: HidStatusEvent) => void>();
  private connListeners = new Set<(event: ConnectionStateEvent) => void>();
  private nativeHandles: PluginListenerHandle[] = [];
  private disposed = false;

  public get isSimulated(): boolean {
    return !getNativePlugin();
  }

  public async registerListeners(callbacks: BridgeCallbacks): Promise<void> {
    this.disposed = false;
    this.hidListeners.add(callbacks.onHidStatus);
    this.connListeners.add(callbacks.onConnectionState);

    const plugin = getNativePlugin();
    if (!plugin) return;

    const hidHandle = await Promise.resolve(
      plugin.addListener('hidStatus', (data) => {
        callbacks.onHidStatus({ registered: Boolean(data?.registered) });
      })
    );
    const connHandle = await Promise.resolve(
      plugin.addListener('connectionState', (data) => {
        callbacks.onConnectionState({
          connected: Boolean(data?.connected),
          deviceName: data?.deviceName,
          address: data?.address,
        });
      })
    );

    if (this.disposed) {
      await Promise.resolve(hidHandle.remove());
      await Promise.resolve(connHandle.remove());
      return;
    }

    this.nativeHandles.push(hidHandle, connHandle);
  }

  public async initHid(): Promise<{ registered: boolean }> {
    const plugin = getNativePlugin();
    if (!plugin) {
      this.emitHidStatus({ registered: true });
      return { registered: true };
    }

    const result = await plugin.initHid();
    const registered = typeof result?.registered === 'boolean' ? result.registered : true;
    return { registered };
  }

  public async makeDiscoverable(duration = 120): Promise<void> {
    const plugin = getNativePlugin();
    if (!plugin) {
      this.emitHidStatus({ registered: true });
      return;
    }
    await plugin.makeDiscoverable({ duration });
  }

  public async getPairedDevices(): Promise<PairedDevice[]> {
    const plugin = getNativePlugin();
    if (!plugin) {
      return [SIMULATED_HOST];
    }

    const result = await plugin.getPairedDevices();
    const list = Array.isArray(result) ? result : result?.devices;
    if (!Array.isArray(list)) return [];

    return list
      .filter((item): item is PairedDevice => Boolean(item && typeof item.address === 'string'))
      .map((item) => ({
        name: item.name?.trim() || 'Unnamed Bluetooth Device',
        address: item.address,
      }));
  }

  public async connectDevice(address: string, deviceName?: string): Promise<void> {
    const plugin = getNativePlugin();
    if (!plugin) {
      this.emitHidStatus({ registered: true });
      this.emitConnectionState({
        connected: true,
        deviceName: deviceName || SIMULATED_HOST.name,
        address,
      });
      return;
    }

    await plugin.connectDevice({ address });
  }

  public async disconnectDevice(): Promise<void> {
    const plugin = getNativePlugin();
    if (!plugin) {
      this.emitConnectionState({ connected: false });
      return;
    }

    if (typeof plugin.disconnectDevice === 'function') {
      await plugin.disconnectDevice();
    } else {
      this.emitConnectionState({ connected: false });
    }
  }

  public sendState(state: HidControllerState): void {
    const plugin = getNativePlugin();
    if (!plugin) return;

    try {
      const maybePromise = plugin.sendState({
        buttons: state.buttons,
        hat: state.hat,
        lx: state.lx,
        ly: state.ly,
        rx: state.rx,
        ry: state.ry,
      });
      if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
        (maybePromise as Promise<void>).catch(() => {
          // Avoid unhandled rejections on transient Bluetooth link drops
        });
      }
    } catch {
      // Native call failed synchronously; connectionState listener will reflect link drops
    }
  }

  public sendMouse(mouse: MouseReportState): void {
    const plugin = getNativePlugin();
    if (!plugin || typeof plugin.sendMouse !== 'function') return;

    try {
      const maybePromise = plugin.sendMouse({
        buttons: mouse.buttons,
        dx: mouse.dx,
        dy: mouse.dy,
      });
      if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
        (maybePromise as Promise<void>).catch(() => {
          // Avoid unhandled rejections on transient Bluetooth link drops
        });
      }
    } catch {
      // Native call failed synchronously; connectionState listener will reflect link drops
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.hidListeners.clear();
    this.connListeners.clear();
    for (const handle of this.nativeHandles) {
      try {
        void Promise.resolve(handle.remove());
      } catch {
        // Ignore teardown errors
      }
    }
    this.nativeHandles = [];
  }

  private emitHidStatus(event: HidStatusEvent): void {
    for (const listener of this.hidListeners) {
      listener(event);
    }
  }

  private emitConnectionState(event: ConnectionStateEvent): void {
    for (const listener of this.connListeners) {
      listener(event);
    }
  }
}
