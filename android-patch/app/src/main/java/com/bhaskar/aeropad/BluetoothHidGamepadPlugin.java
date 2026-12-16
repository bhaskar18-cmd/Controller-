package com.bhaskar.aeropad;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothHidDevice;
import android.bluetooth.BluetoothHidDeviceAppQosSettings;
import android.bluetooth.BluetoothHidDeviceAppSdpSettings;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "BluetoothHidGamepad",
    permissions = {
        @Permission(
            alias = "bluetoothConnect",
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT
            }
        ),
        @Permission(
            alias = "bluetoothAdvertise",
            strings = {
                Manifest.permission.BLUETOOTH_ADVERTISE
            }
        ),
        @Permission(
            alias = "bluetoothScan",
            strings = {
                Manifest.permission.BLUETOOTH_SCAN
            }
        ),
        @Permission(
            alias = "bluetoothLegacy",
            strings = {
                Manifest.permission.BLUETOOTH,
                Manifest.permission.BLUETOOTH_ADMIN
            }
        )
    }
)
public class BluetoothHidGamepadPlugin extends Plugin {

    private static final int REPORT_ID = 1;
    private static final int REPORT_BYTE_LENGTH = 7;

    /**
     * Standard Gamepad HID Report Descriptor matching AeroPad's 7-byte payload:
     * [buttonsLo, buttonsHi, hat(0..7, 8=neutral), lx(-127..127), ly(-127..127), rx(-127..127), ry(-127..127)]
     */
    private static final byte[] HID_REPORT_DESCRIPTOR = new byte[] {
        (byte) 0x05, (byte) 0x01,       // Usage Page (Generic Desktop)
        (byte) 0x09, (byte) 0x05,       // Usage (Gamepad)
        (byte) 0xA1, (byte) 0x01,       // Collection (Application)
        (byte) 0x85, (byte) REPORT_ID,  //   Report ID (1)
        (byte) 0xA1, (byte) 0x00,       //   Collection (Physical)

        // 16 Buttons (2 bytes, little-endian bitmask)
        (byte) 0x05, (byte) 0x09,       //     Usage Page (Button)
        (byte) 0x19, (byte) 0x01,       //     Usage Minimum (Button 1)
        (byte) 0x29, (byte) 0x10,       //     Usage Maximum (Button 16)
        (byte) 0x15, (byte) 0x00,       //     Logical Minimum (0)
        (byte) 0x25, (byte) 0x01,       //     Logical Maximum (1)
        (byte) 0x75, (byte) 0x01,       //     Report Size (1)
        (byte) 0x95, (byte) 0x10,       //     Report Count (16)
        (byte) 0x81, (byte) 0x02,       //     Input (Data, Var, Abs)

        // 8-Way Hat Switch (4 bits + 4-bit padding = 1 byte)
        (byte) 0x05, (byte) 0x01,       //     Usage Page (Generic Desktop)
        (byte) 0x09, (byte) 0x39,       //     Usage (Hat switch)
        (byte) 0x15, (byte) 0x00,       //     Logical Minimum (0)
        (byte) 0x25, (byte) 0x07,       //     Logical Maximum (7)
        (byte) 0x35, (byte) 0x00,       //     Physical Minimum (0)
        (byte) 0x46, (byte) 0x3B, (byte) 0x01, // Physical Maximum (315)
        (byte) 0x65, (byte) 0x14,       //     Unit (Eng Rot: Angular Pos)
        (byte) 0x75, (byte) 0x04,       //     Report Size (4)
        (byte) 0x95, (byte) 0x01,       //     Report Count (1)
        (byte) 0x81, (byte) 0x42,       //     Input (Data, Var, Abs, Null State)
        (byte) 0x75, (byte) 0x04,       //     Report Size (4)
        (byte) 0x95, (byte) 0x01,       //     Report Count (1)
        (byte) 0x81, (byte) 0x01,       //     Input (Const, Array, Abs)

        // Dual Analog Thumbsticks: LX, LY, RX(Z), RY(Rz) (-127..127)
        (byte) 0x05, (byte) 0x01,       //     Usage Page (Generic Desktop)
        (byte) 0x09, (byte) 0x30,       //     Usage (X)
        (byte) 0x09, (byte) 0x31,       //     Usage (Y)
        (byte) 0x09, (byte) 0x32,       //     Usage (Z)
        (byte) 0x09, (byte) 0x35,       //     Usage (Rz)
        (byte) 0x15, (byte) 0x81,       //     Logical Minimum (-127)
        (byte) 0x25, (byte) 0x7F,       //     Logical Maximum (127)
        (byte) 0x65, (byte) 0x00,       //     Unit (None)
        (byte) 0x75, (byte) 0x08,       //     Report Size (8)
        (byte) 0x95, (byte) 0x04,       //     Report Count (4)
        (byte) 0x81, (byte) 0x02,       //     Input (Data, Var, Abs)

        (byte) 0xC0,                    //   End Collection (Physical)
        (byte) 0xC0                     // End Collection (Application)
    };

    private final ExecutorService hidExecutor = Executors.newSingleThreadExecutor();
    private final byte[] reportBuffer = new byte[REPORT_BYTE_LENGTH];

    private BluetoothAdapter bluetoothAdapter;
    private BluetoothHidDevice hidDevice;
    private BluetoothDevice connectedDevice;
    private boolean isRegistered = false;

    private PluginCall pendingInitCall;
    private PluginCall pendingConnectCall;

    @Override
    public void load() {
        super.load();
        BluetoothManager manager =
            (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        if (manager != null) {
            bluetoothAdapter = manager.getAdapter();
        }
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        try {
            if (hidDevice != null) {
                if (hasConnectPermission()) {
                    hidDevice.unregisterApp();
                }
                if (bluetoothAdapter != null) {
                    bluetoothAdapter.closeProfileProxy(BluetoothProfile.HID_DEVICE, hidDevice);
                }
            }
        } catch (SecurityException ignored) {
            // Ignore teardown permission failures
        } finally {
            hidDevice = null;
            connectedDevice = null;
            isRegistered = false;
            hidExecutor.shutdownNow();
        }
    }

    @PluginMethod
    public void initHid(PluginCall call) {
        if (bluetoothAdapter == null) {
            call.reject("Bluetooth hardware is unavailable on this device.");
            return;
        }
        if (!bluetoothAdapter.isEnabled()) {
            call.reject("Please enable Bluetooth in Android settings first.");
            return;
        }

        if (!ensureConnectAndAdvertisePermissions(call, "initHidPermissionsCallback")) {
            return;
        }

        performInitHid(call);
    }

    @PermissionCallback
    private void initHidPermissionsCallback(PluginCall call) {
        if (!hasConnectPermission() || !hasAdvertisePermission()) {
            call.reject("Bluetooth permissions are required to activate the HID gamepad.");
            return;
        }
        performInitHid(call);
    }

    @SuppressLint("MissingPermission")
    private void performInitHid(PluginCall call) {
        if (hidDevice != null && isRegistered) {
            JSObject result = new JSObject();
            result.put("registered", true);
            emitHidStatus(true);
            call.resolve(result);
            return;
        }

        pendingInitCall = call;

        if (hidDevice != null) {
            registerHidApp();
            return;
        }

        boolean proxyRequested = bluetoothAdapter.getProfileProxy(
            getContext(),
            profileListener,
            BluetoothProfile.HID_DEVICE
        );

        if (!proxyRequested) {
            pendingInitCall = null;
            call.reject("Android Bluetooth HID Device profile is not supported on this device.");
        }
    }

    @SuppressLint("MissingPermission")
    private void registerHidApp() {
        if (hidDevice == null || !hasConnectPermission()) {
            if (pendingInitCall != null) {
                pendingInitCall.reject("Bluetooth HID profile is not ready.");
                pendingInitCall = null;
            }
            return;
        }

        BluetoothHidDeviceAppSdpSettings sdp = new BluetoothHidDeviceAppSdpSettings(
            "AeroPad HID",
            "AeroPad Virtual Bluetooth Gamepad",
            "AeroPad",
            BluetoothHidDevice.SUBCLASS2_GAMEPAD,
            HID_REPORT_DESCRIPTOR
        );

        BluetoothHidDeviceAppQosSettings qos = new BluetoothHidDeviceAppQosSettings(
            BluetoothHidDeviceAppQosSettings.SERVICE_BEST_EFFORT,
            800,
            9,
            0,
            11250,
            BluetoothHidDeviceAppQosSettings.MAX
        );

        boolean started = hidDevice.registerApp(sdp, null, qos, hidExecutor, hidCallback);
        if (!started && pendingInitCall != null) {
            pendingInitCall.reject("Failed to register Bluetooth HID application.");
            pendingInitCall = null;
        }
    }

    private final BluetoothProfile.ServiceListener profileListener =
        new BluetoothProfile.ServiceListener() {
            @Override
            public void onServiceConnected(int profile, BluetoothProfile proxy) {
                if (profile != BluetoothProfile.HID_DEVICE) return;
                hidDevice = (BluetoothHidDevice) proxy;
                registerHidApp();
            }

            @Override
            public void onServiceDisconnected(int profile) {
                if (profile != BluetoothProfile.HID_DEVICE) return;
                hidDevice = null;
                connectedDevice = null;
                isRegistered = false;
                emitHidStatus(false);
                emitConnectionState(false, null, null);
            }
        };

    private final BluetoothHidDevice.Callback hidCallback = new BluetoothHidDevice.Callback() {
        @SuppressLint("MissingPermission")
        @Override
        public void onAppStatusChanged(BluetoothDevice pluggedDevice, boolean registered) {
            isRegistered = registered;
            emitHidStatus(registered);

            if (pendingInitCall != null) {
                JSObject result = new JSObject();
                result.put("registered", registered);
                pendingInitCall.resolve(result);
                pendingInitCall = null;
            }

            if (registered && pluggedDevice != null && hidDevice != null && hasConnectPermission()) {
                int state = hidDevice.getConnectionState(pluggedDevice);
                if (state == BluetoothProfile.STATE_CONNECTED) {
                    connectedDevice = pluggedDevice;
                    emitConnectionState(
                        true,
                        safeDeviceName(pluggedDevice),
                        pluggedDevice.getAddress()
                    );
                }
            }
        }

        @SuppressLint("MissingPermission")
        @Override
        public void onConnectionStateChanged(BluetoothDevice device, int state) {
            String address = device != null ? device.getAddress() : null;
            String name = device != null ? safeDeviceName(device) : null;

            if (state == BluetoothProfile.STATE_CONNECTED) {
                connectedDevice = device;
                emitConnectionState(true, name, address);
                if (pendingConnectCall != null) {
                    JSObject res = new JSObject();
                    res.put("connected", true);
                    pendingConnectCall.resolve(res);
                    pendingConnectCall = null;
                }
            } else if (state == BluetoothProfile.STATE_DISCONNECTED) {
                if (connectedDevice == null || (address != null && address.equals(connectedDevice.getAddress()))) {
                    connectedDevice = null;
                }
                emitConnectionState(false, name, address);
                if (pendingConnectCall != null) {
                    pendingConnectCall.reject("Bluetooth HID host disconnected.");
                    pendingConnectCall = null;
                }
            }
        }
    };

    @PluginMethod
    public void makeDiscoverable(PluginCall call) {
        if (bluetoothAdapter == null) {
            call.reject("Bluetooth adapter is unavailable.");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !hasAdvertisePermission()) {
            requestPermissionForAlias("bluetoothAdvertise", call, "discoverablePermissionCallback");
            return;
        }

        launchDiscoverableIntent(call);
    }

    @PermissionCallback
    private void discoverablePermissionCallback(PluginCall call) {
        if (!hasAdvertisePermission()) {
            call.reject("BLUETOOTH_ADVERTISE permission is required to make the phone discoverable.");
            return;
        }
        launchDiscoverableIntent(call);
    }

    @SuppressLint("MissingPermission")
    private void launchDiscoverableIntent(PluginCall call) {
        int duration = call.getInt("duration", 120);
        int clampedDuration = Math.max(1, Math.min(300, duration));

        Intent intent = new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE);
        intent.putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, clampedDuration);
        startActivityForResult(call, intent, "handleDiscoverableResult");
    }

    @ActivityCallback
    private void handleDiscoverableResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.reject("Discoverable mode request was cancelled.");
            return;
        }
        JSObject res = new JSObject();
        res.put("discoverable", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getPairedDevices(PluginCall call) {
        if (bluetoothAdapter == null) {
            call.reject("Bluetooth adapter is unavailable.");
            return;
        }

        if (!ensureConnectPermission(call, "pairedDevicesPermissionCallback")) {
            return;
        }

        resolvePairedDevices(call);
    }

    @PermissionCallback
    private void pairedDevicesPermissionCallback(PluginCall call) {
        if (!hasConnectPermission()) {
            call.reject("BLUETOOTH_CONNECT permission is required to list paired devices.");
            return;
        }
        resolvePairedDevices(call);
    }

    @SuppressLint("MissingPermission")
    private void resolvePairedDevices(PluginCall call) {
        Set<BluetoothDevice> bonded = bluetoothAdapter.getBondedDevices();
        JSArray devices = new JSArray();

        if (bonded != null) {
            for (BluetoothDevice device : bonded) {
                JSObject item = new JSObject();
                item.put("name", safeDeviceName(device));
                item.put("address", device.getAddress());
                devices.put(item);
            }
        }

        JSObject result = new JSObject();
        result.put("devices", devices);
        call.resolve(result);
    }

    @PluginMethod
    public void connectDevice(PluginCall call) {
        String address = call.getString("address");
        if (address == null || address.trim().isEmpty()) {
            call.reject("Bluetooth device address is required.");
            return;
        }

        if (bluetoothAdapter == null || hidDevice == null || !isRegistered) {
            call.reject("Activate the HID Controller before connecting.");
            return;
        }

        if (!ensureConnectPermission(call, "connectDevicePermissionCallback")) {
            return;
        }

        performConnect(call, address.trim());
    }

    @PermissionCallback
    private void connectDevicePermissionCallback(PluginCall call) {
        if (!hasConnectPermission()) {
            call.reject("BLUETOOTH_CONNECT permission is required to connect.");
            return;
        }
        String address = call.getString("address");
        if (address == null || address.trim().isEmpty()) {
            call.reject("Bluetooth device address is required.");
            return;
        }
        performConnect(call, address.trim());
    }

    @SuppressLint("MissingPermission")
    private void performConnect(PluginCall call, String address) {
        BluetoothDevice target;
        try {
            target = bluetoothAdapter.getRemoteDevice(address);
        } catch (IllegalArgumentException ex) {
            call.reject("Invalid Bluetooth MAC address: " + address);
            return;
        }

        if (hidDevice.getConnectionState(target) == BluetoothProfile.STATE_CONNECTED) {
            connectedDevice = target;
            emitConnectionState(true, safeDeviceName(target), target.getAddress());
            JSObject res = new JSObject();
            res.put("connected", true);
            call.resolve(res);
            return;
        }

        pendingConnectCall = call;
        boolean initiated = hidDevice.connect(target);
        if (!initiated) {
            pendingConnectCall = null;
            call.reject("Unable to initiate HID connection to " + safeDeviceName(target));
        }
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    public void disconnectDevice(PluginCall call) {
        if (hidDevice != null && connectedDevice != null && hasConnectPermission()) {
            hidDevice.disconnect(connectedDevice);
        }
        connectedDevice = null;
        emitConnectionState(false, null, null);
        call.resolve();
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    public void sendState(PluginCall call) {
        if (hidDevice == null || connectedDevice == null || !isRegistered || !hasConnectPermission()) {
            call.resolve();
            return;
        }

        int buttons = call.getInt("buttons", 0);
        int hat = call.getInt("hat", 8);
        int lx = clampAxis(call.getInt("lx", 0));
        int ly = clampAxis(call.getInt("ly", 0));
        int rx = clampAxis(call.getInt("rx", 0));
        int ry = clampAxis(call.getInt("ry", 0));

        reportBuffer[0] = (byte) (buttons & 0xFF);
        reportBuffer[1] = (byte) ((buttons >> 8) & 0xFF);
        reportBuffer[2] = (byte) (hat & 0xFF);
        reportBuffer[3] = (byte) lx;
        reportBuffer[4] = (byte) ly;
        reportBuffer[5] = (byte) rx;
        reportBuffer[6] = (byte) ry;

        hidDevice.sendReport(connectedDevice, REPORT_ID, reportBuffer);
        call.resolve();
    }

    private static int clampAxis(int value) {
        return Math.max(-127, Math.min(127, value));
    }

    @SuppressLint("MissingPermission")
    private String safeDeviceName(BluetoothDevice device) {
        if (!hasConnectPermission()) return "Bluetooth Host";
        String name = device.getName();
        return (name == null || name.trim().isEmpty()) ? device.getAddress() : name.trim();
    }

    private void emitHidStatus(boolean registered) {
        JSObject data = new JSObject();
        data.put("registered", registered);
        notifyListeners("hidStatus", data, true);
    }

    private void emitConnectionState(boolean connected, String deviceName, String address) {
        JSObject data = new JSObject();
        data.put("connected", connected);
        if (deviceName != null) data.put("deviceName", deviceName);
        if (address != null) data.put("address", address);
        notifyListeners("connectionState", data, true);
    }

    private boolean hasConnectPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_CONNECT)
                == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasAdvertisePermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_ADVERTISE)
                == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_ADMIN)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean ensureConnectPermission(PluginCall call, String callbackName) {
        if (hasConnectPermission()) return true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            requestPermissionForAlias("bluetoothConnect", call, callbackName);
        } else {
            requestPermissionForAlias("bluetoothLegacy", call, callbackName);
        }
        return false;
    }

    private boolean ensureConnectAndAdvertisePermissions(PluginCall call, String callbackName) {
        if (hasConnectPermission() && hasAdvertisePermission()) return true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            requestPermissionForAliases(
                new String[] { "bluetoothConnect", "bluetoothAdvertise", "bluetoothScan" },
                call,
                callbackName
            );
        } else {
            requestPermissionForAlias("bluetoothLegacy", call, callbackName);
        }
        return false;
    }
}
