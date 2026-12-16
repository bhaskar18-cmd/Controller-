package com.bhaskar.aeropad

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothHidDevice
import android.bluetooth.BluetoothHidDeviceAppQosSettings
import android.bluetooth.BluetoothHidDeviceAppSdpSettings
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

@CapacitorPlugin(
    name = "BluetoothHidGamepad",
    permissions = [
        Permission(
            alias = "bluetoothConnect",
            strings = [Manifest.permission.BLUETOOTH_CONNECT]
        ),
        Permission(
            alias = "bluetoothAdvertise",
            strings = [Manifest.permission.BLUETOOTH_ADVERTISE]
        ),
        Permission(
            alias = "bluetoothScan",
            strings = [Manifest.permission.BLUETOOTH_SCAN]
        ),
        Permission(
            alias = "bluetoothLegacy",
            strings = [
                Manifest.permission.BLUETOOTH,
                Manifest.permission.BLUETOOTH_ADMIN
            ]
        )
    ]
)
class BluetoothHidGamepadPlugin : Plugin() {

    companion object {
        private const val GAMEPAD_REPORT_ID = 1
        private const val CONSUMER_REPORT_ID = 2
        private const val MOUSE_REPORT_ID = 3
        private const val REPORT_BYTE_LENGTH = 7

        /**
         * Triple-Report HID Descriptor:
         * - Report ID 1 (7 bytes): Gamepad (16 buttons bitmask, 4-bit Hat + 4-bit pad, lx, ly, rx, ry)
         * - Report ID 2 (1 byte): Consumer Control (Bit 0 = AC Back/SELECT, Bit 1 = Menu/START, Bit 2 = AC Home/HOME)
         * - Report ID 3 (3 bytes): Mouse Pointer (3 buttons + 5-bit pad, relative dx, relative dy)
         */
        private val HID_REPORT_DESCRIPTOR = byteArrayOf(
            // Report ID 1: Gamepad
            0x05.toByte(), 0x01.toByte(),                // Usage Page (Generic Desktop)
            0x09.toByte(), 0x05.toByte(),                // Usage (Gamepad)
            0xA1.toByte(), 0x01.toByte(),                // Collection (Application)
            0x85.toByte(), GAMEPAD_REPORT_ID.toByte(),   //   Report ID (1)
            0xA1.toByte(), 0x00.toByte(),                //   Collection (Physical)

            // 16 Buttons (2 bytes)
            0x05.toByte(), 0x09.toByte(),                //     Usage Page (Button)
            0x19.toByte(), 0x01.toByte(),                //     Usage Minimum (Button 1)
            0x29.toByte(), 0x10.toByte(),                //     Usage Maximum (Button 16)
            0x15.toByte(), 0x00.toByte(),                //     Logical Minimum (0)
            0x25.toByte(), 0x01.toByte(),                //     Logical Maximum (1)
            0x75.toByte(), 0x01.toByte(),                //     Report Size (1)
            0x95.toByte(), 0x10.toByte(),                //     Report Count (16)
            0x81.toByte(), 0x02.toByte(),                //     Input (Data, Var, Abs)

            // 8-Way Hat Switch (4 bits) + 4-bit padding = 1 byte
            0x05.toByte(), 0x01.toByte(),                //     Usage Page (Generic Desktop)
            0x09.toByte(), 0x39.toByte(),                //     Usage (Hat switch)
            0x15.toByte(), 0x00.toByte(),                //     Logical Minimum (0)
            0x25.toByte(), 0x07.toByte(),                //     Logical Maximum (7)
            0x35.toByte(), 0x00.toByte(),                //     Physical Minimum (0)
            0x46.toByte(), 0x3B.toByte(), 0x01.toByte(), //     Physical Maximum (315)
            0x65.toByte(), 0x14.toByte(),                //     Unit (Eng Rot: Angular Pos)
            0x75.toByte(), 0x04.toByte(),                //     Report Size (4)
            0x95.toByte(), 0x01.toByte(),                //     Report Count (1)
            0x81.toByte(), 0x42.toByte(),                //     Input (Data, Var, Abs, Null State)
            0x75.toByte(), 0x04.toByte(),                //     Report Size (4)
            0x95.toByte(), 0x01.toByte(),                //     Report Count (1)
            0x81.toByte(), 0x01.toByte(),                //     Input (Const, Array, Abs)

            // Dual Analog Thumbsticks: lx, ly, rx(Z), ry(Rz) (-127..127)
            0x05.toByte(), 0x01.toByte(),                //     Usage Page (Generic Desktop)
            0x09.toByte(), 0x30.toByte(),                //     Usage (X)
            0x09.toByte(), 0x31.toByte(),                //     Usage (Y)
            0x09.toByte(), 0x32.toByte(),                //     Usage (Z)
            0x09.toByte(), 0x35.toByte(),                //     Usage (Rz)
            0x15.toByte(), 0x81.toByte(),                //     Logical Minimum (-127)
            0x25.toByte(), 0x7F.toByte(),                //     Logical Maximum (127)
            0x65.toByte(), 0x00.toByte(),                //     Unit (None)
            0x75.toByte(), 0x08.toByte(),                //     Report Size (8)
            0x95.toByte(), 0x04.toByte(),                //     Report Count (4)
            0x81.toByte(), 0x02.toByte(),                //     Input (Data, Var, Abs)

            0xC0.toByte(),                               //   End Collection (Physical)
            0xC0.toByte(),                               // End Collection (Application)

            // Report ID 2: Consumer Control (SELECT=AC Back, START=Menu, HOME=AC Home)
            0x05.toByte(), 0x0C.toByte(),                // Usage Page (Consumer)
            0x09.toByte(), 0x01.toByte(),                // Usage (Consumer Control)
            0xA1.toByte(), 0x01.toByte(),                // Collection (Application)
            0x85.toByte(), CONSUMER_REPORT_ID.toByte(),  //   Report ID (2)
            0x15.toByte(), 0x00.toByte(),                //   Logical Minimum (0)
            0x25.toByte(), 0x01.toByte(),                //   Logical Maximum (1)
            0x75.toByte(), 0x01.toByte(),                //   Report Size (1)
            0x95.toByte(), 0x03.toByte(),                //   Report Count (3)
            0x0A.toByte(), 0x24.toByte(), 0x02.toByte(), //   Usage (AC Back)
            0x09.toByte(), 0x40.toByte(),                //   Usage (Menu)
            0x0A.toByte(), 0x23.toByte(), 0x02.toByte(), //   Usage (AC Home)
            0x81.toByte(), 0x02.toByte(),                //   Input (Data, Var, Abs)
            0x75.toByte(), 0x05.toByte(),                //   Report Size (5)
            0x95.toByte(), 0x01.toByte(),                //   Report Count (1)
            0x81.toByte(), 0x03.toByte(),                //   Input (Const, Var, Abs)
            0xC0.toByte(),                               // End Collection (Application)

            // Report ID 3: Mouse / Cursor Pointer
            0x05.toByte(), 0x01.toByte(),                // Usage Page (Generic Desktop)
            0x09.toByte(), 0x02.toByte(),                // Usage (Mouse)
            0xA1.toByte(), 0x01.toByte(),                // Collection (Application)
            0x09.toByte(), 0x01.toByte(),                //   Usage (Pointer)
            0xA1.toByte(), 0x00.toByte(),                //   Collection (Physical)
            0x85.toByte(), MOUSE_REPORT_ID.toByte(),     //     Report ID (3)
            0x05.toByte(), 0x09.toByte(),                //     Usage Page (Button)
            0x19.toByte(), 0x01.toByte(),                //     Usage Minimum (Button 1)
            0x29.toByte(), 0x03.toByte(),                //     Usage Maximum (Button 3)
            0x15.toByte(), 0x00.toByte(),                //     Logical Minimum (0)
            0x25.toByte(), 0x01.toByte(),                //     Logical Maximum (1)
            0x95.toByte(), 0x03.toByte(),                //     Report Count (3)
            0x75.toByte(), 0x01.toByte(),                //     Report Size (1)
            0x81.toByte(), 0x02.toByte(),                //     Input (Data, Var, Abs)
            0x95.toByte(), 0x01.toByte(),                //     Report Count (1)
            0x75.toByte(), 0x05.toByte(),                //     Report Size (5)
            0x81.toByte(), 0x03.toByte(),                //     Input (Const, Var, Abs)
            0x05.toByte(), 0x01.toByte(),                //     Usage Page (Generic Desktop)
            0x09.toByte(), 0x30.toByte(),                //     Usage (X)
            0x09.toByte(), 0x31.toByte(),                //     Usage (Y)
            0x15.toByte(), 0x81.toByte(),                //     Logical Minimum (-127)
            0x25.toByte(), 0x7F.toByte(),                //     Logical Maximum (127)
            0x75.toByte(), 0x08.toByte(),                //     Report Size (8)
            0x95.toByte(), 0x02.toByte(),                //     Report Count (2)
            0x81.toByte(), 0x06.toByte(),                //     Input (Data, Var, Rel)
            0xC0.toByte(),                               //   End Collection (Physical)
            0xC0.toByte()                                // End Collection (Application)
        )
    }

    private val hidExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private val reportBuffer = ByteArray(REPORT_BYTE_LENGTH)

    private var bluetoothAdapter: BluetoothAdapter? = null
    private var hidDevice: BluetoothHidDevice? = null
    private var connectedDevice: BluetoothDevice? = null
    private var isRegistered = false
    private var lastConsumerByte = 0

    private var pendingInitCall: PluginCall? = null
    private var pendingConnectCall: PluginCall? = null

    override fun load() {
        super.load()
        val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        bluetoothAdapter = manager?.adapter
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        try {
            hidDevice?.let { hid ->
                if (hasConnectPermission()) {
                    hid.unregisterApp()
                }
                bluetoothAdapter?.closeProfileProxy(BluetoothProfile.HID_DEVICE, hid)
            }
        } catch (_: SecurityException) {
            // Ignore permission issues during teardown
        } finally {
            hidDevice = null
            connectedDevice = null
            isRegistered = false
            lastConsumerByte = 0
            hidExecutor.shutdownNow()
        }
    }

    @PluginMethod
    fun initHid(call: PluginCall) {
        val adapter = bluetoothAdapter
        if (adapter == null) {
            call.reject("Bluetooth hardware is unavailable on this device.")
            return
        }
        if (!adapter.isEnabled) {
            call.reject("Please enable Bluetooth in Android settings first.")
            return
        }

        if (!ensureHidPermissions(call, "initHidPermissionsCallback")) {
            return
        }

        performInitHid(call)
    }

    @PermissionCallback
    fun initHidPermissionsCallback(call: PluginCall) {
        if (!hasConnectPermission() || !hasAdvertisePermission()) {
            call.reject("Bluetooth permissions are required to activate the HID gamepad.")
            return
        }
        performInitHid(call)
    }

    @SuppressLint("MissingPermission")
    private fun performInitHid(call: PluginCall) {
        val adapter = bluetoothAdapter ?: run {
            call.reject("Bluetooth adapter is unavailable.")
            return
        }

        if (hidDevice != null && isRegistered) {
            val result = JSObject().apply {
                put("registered", true)
            }
            emitHidStatus(true)
            call.resolve(result)
            return
        }

        pendingInitCall = call

        if (hidDevice != null) {
            registerHidApp()
            return
        }

        val proxyRequested = adapter.getProfileProxy(
            context,
            profileListener,
            BluetoothProfile.HID_DEVICE
        )
        if (!proxyRequested) {
            pendingInitCall = null
            call.reject("Android Bluetooth HID Device profile is not supported on this device.")
        }
    }

    @SuppressLint("MissingPermission")
    private fun registerHidApp() {
        val hid = hidDevice
        if (hid == null || !hasConnectPermission()) {
            pendingInitCall?.reject("Bluetooth HID profile is not ready.")
            pendingInitCall = null
            return
        }

        val sdp = BluetoothHidDeviceAppSdpSettings(
            "AeroPad Controller",
            "Android Virtual Gamepad",
            "Bhaskar",
            BluetoothHidDevice.SUBCLASS1_COMBO,
            HID_REPORT_DESCRIPTOR
        )

        val qos = BluetoothHidDeviceAppQosSettings(
            BluetoothHidDeviceAppQosSettings.SERVICE_BEST_EFFORT,
            800,
            9,
            0,
            11250,
            BluetoothHidDeviceAppQosSettings.MAX
        )

        val started = hid.registerApp(sdp, null, qos, hidExecutor, hidCallback)
        if (!started) {
            pendingInitCall?.reject("Failed to register Bluetooth HID application.")
            pendingInitCall = null
        }
    }

    private val profileListener = object : BluetoothProfile.ServiceListener {
        override fun onServiceConnected(profile: Int, proxy: BluetoothProfile) {
            if (profile != BluetoothProfile.HID_DEVICE) return
            hidDevice = proxy as? BluetoothHidDevice
            registerHidApp()
        }

        override fun onServiceDisconnected(profile: Int) {
            if (profile != BluetoothProfile.HID_DEVICE) return
            hidDevice = null
            connectedDevice = null
            isRegistered = false
            emitHidStatus(false)
            emitConnectionState(false, null, null)
        }
    }

    private val hidCallback = object : BluetoothHidDevice.Callback() {
        @SuppressLint("MissingPermission")
        override fun onAppStatusChanged(pluggedDevice: BluetoothDevice?, registered: Boolean) {
            isRegistered = registered
            emitHidStatus(registered)

            pendingInitCall?.let { initCall ->
                val result = JSObject().apply {
                    put("registered", registered)
                }
                initCall.resolve(result)
                pendingInitCall = null
            }

            if (registered && pluggedDevice != null && hasConnectPermission()) {
                val hid = hidDevice ?: return
                if (hid.getConnectionState(pluggedDevice) == BluetoothProfile.STATE_CONNECTED) {
                    connectedDevice = pluggedDevice
                    emitConnectionState(
                        true,
                        safeDeviceName(pluggedDevice),
                        pluggedDevice.address
                    )
                }
            }
        }

        @SuppressLint("MissingPermission")
        override fun onConnectionStateChanged(device: BluetoothDevice?, state: Int) {
            val address = device?.address
            val name = device?.let { safeDeviceName(it) }

            when (state) {
                BluetoothProfile.STATE_CONNECTED -> {
                    connectedDevice = device
                    lastConsumerByte = 0
                    emitConnectionState(true, name, address)
                    pendingConnectCall?.let { connectCall ->
                        val res = JSObject().apply {
                            put("connected", true)
                        }
                        connectCall.resolve(res)
                        pendingConnectCall = null
                    }
                }
                BluetoothProfile.STATE_DISCONNECTED -> {
                    if (connectedDevice == null || (address != null && address == connectedDevice?.address)) {
                        connectedDevice = null
                    }
                    lastConsumerByte = 0
                    emitConnectionState(false, name, address)
                    pendingConnectCall?.reject("Bluetooth HID host disconnected.")
                    pendingConnectCall = null
                }
            }
        }
    }

    @PluginMethod
    fun makeDiscoverable(call: PluginCall) {
        if (bluetoothAdapter == null) {
            call.reject("Bluetooth adapter is unavailable.")
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !hasAdvertisePermission()) {
            requestPermissionForAlias("bluetoothAdvertise", call, "discoverablePermissionCallback")
            return
        }

        launchDiscoverableIntent(call)
    }

    @PermissionCallback
    fun discoverablePermissionCallback(call: PluginCall) {
        if (!hasAdvertisePermission()) {
            call.reject("BLUETOOTH_ADVERTISE permission is required to make the phone discoverable.")
            return
        }
        launchDiscoverableIntent(call)
    }

    @SuppressLint("MissingPermission")
    private fun launchDiscoverableIntent(call: PluginCall) {
        val duration = (call.getInt("duration", 120) ?: 120).coerceIn(1, 300)
        val intent = Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE).apply {
            putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, duration)
        }
        startActivityForResult(call, intent, "handleDiscoverableResult")
    }

    @ActivityCallback
    fun handleDiscoverableResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode == Activity.RESULT_CANCELED) {
            call.reject("Discoverable mode request was cancelled.")
            return
        }
        val res = JSObject().apply {
            put("discoverable", true)
        }
        call.resolve(res)
    }

    @PluginMethod
    fun getPairedDevices(call: PluginCall) {
        if (bluetoothAdapter == null) {
            call.reject("Bluetooth adapter is unavailable.")
            return
        }

        if (!ensureConnectPermission(call, "pairedDevicesPermissionCallback")) {
            return
        }

        resolvePairedDevices(call)
    }

    @PermissionCallback
    fun pairedDevicesPermissionCallback(call: PluginCall) {
        if (!hasConnectPermission()) {
            call.reject("BLUETOOTH_CONNECT permission is required to list paired devices.")
            return
        }
        resolvePairedDevices(call)
    }

    @SuppressLint("MissingPermission")
    private fun resolvePairedDevices(call: PluginCall) {
        val bonded: Set<BluetoothDevice>? = bluetoothAdapter?.bondedDevices
        val devices = JSArray()

        bonded?.forEach { device ->
            val item = JSObject().apply {
                put("name", safeDeviceName(device))
                put("address", device.address)
            }
            devices.put(item)
        }

        val result = JSObject().apply {
            put("devices", devices)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun connectDevice(call: PluginCall) {
        val address = call.getString("address")?.trim()
        if (address.isNullOrEmpty()) {
            call.reject("Bluetooth device address is required.")
            return
        }

        if (bluetoothAdapter == null || hidDevice == null || !isRegistered) {
            call.reject("Activate the HID Controller before connecting.")
            return
        }

        if (!ensureConnectPermission(call, "connectDevicePermissionCallback")) {
            return
        }

        performConnect(call, address)
    }

    @PermissionCallback
    fun connectDevicePermissionCallback(call: PluginCall) {
        if (!hasConnectPermission()) {
            call.reject("BLUETOOTH_CONNECT permission is required to connect.")
            return
        }
        val address = call.getString("address")?.trim()
        if (address.isNullOrEmpty()) {
            call.reject("Bluetooth device address is required.")
            return
        }
        performConnect(call, address)
    }

    @SuppressLint("MissingPermission")
    private fun performConnect(call: PluginCall, address: String) {
        val adapter = bluetoothAdapter ?: run {
            call.reject("Bluetooth adapter is unavailable.")
            return
        }
        val hid = hidDevice ?: run {
            call.reject("Bluetooth HID profile is not active.")
            return
        }

        val target = try {
            adapter.getRemoteDevice(address)
        } catch (_: IllegalArgumentException) {
            call.reject("Invalid Bluetooth MAC address: $address")
            return
        }

        if (hid.getConnectionState(target) == BluetoothProfile.STATE_CONNECTED) {
            connectedDevice = target
            emitConnectionState(true, safeDeviceName(target), target.address)
            val res = JSObject().apply {
                put("connected", true)
            }
            call.resolve(res)
            return
        }

        pendingConnectCall = call
        val initiated = hid.connect(target)
        if (!initiated) {
            pendingConnectCall = null
            call.reject("Unable to initiate HID connection to ${safeDeviceName(target)}")
        }
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    fun disconnectDevice(call: PluginCall) {
        val hid = hidDevice
        val device = connectedDevice
        if (hid != null && device != null && hasConnectPermission()) {
            hid.disconnect(device)
        }
        connectedDevice = null
        emitConnectionState(false, null, null)
        call.resolve()
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    fun sendState(call: PluginCall) {
        val hid = hidDevice
        val device = connectedDevice
        if (hid == null || device == null || !isRegistered || !hasConnectPermission()) {
            call.resolve()
            return
        }

        val buttons = call.getInt("buttons", 0) ?: 0
        val hat = call.getInt("hat", 8) ?: 8
        val lx = clampAxis(call.getInt("lx", 0) ?: 0)
        val ly = clampAxis(call.getInt("ly", 0) ?: 0)
        val rx = clampAxis(call.getInt("rx", 0) ?: 0)
        val ry = clampAxis(call.getInt("ry", 0) ?: 0)

        // Report ID 1: Gamepad buttons A..R2 (bits 0..7), Hat Switch, and 4 analog axes
        val gamepadButtons = buttons and 0xFF
        reportBuffer[0] = (gamepadButtons and 0xFF).toByte()
        reportBuffer[1] = 0.toByte()
        reportBuffer[2] = (hat and 0xFF).toByte()
        reportBuffer[3] = lx.toByte()
        reportBuffer[4] = ly.toByte()
        reportBuffer[5] = rx.toByte()
        reportBuffer[6] = ry.toByte()

        hid.sendReport(device, GAMEPAD_REPORT_ID, reportBuffer)

        // Report ID 2: Consumer Control for SELECT (AC Back), START (Menu), and HOME (AC Home)
        val select = (buttons and 256) != 0
        val start = (buttons and 512) != 0
        val home = (buttons and 1024) != 0
        val consumerByte = (if (select) 1 else 0) or (if (start) 2 else 0) or (if (home) 4 else 0)

        if (consumerByte != lastConsumerByte) {
            lastConsumerByte = consumerByte
            hid.sendReport(device, CONSUMER_REPORT_ID, byteArrayOf(consumerByte.toByte()))
        }

        call.resolve()
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    fun sendMouse(call: PluginCall) {
        val hid = hidDevice
        val device = connectedDevice
        if (hid == null || device == null || !isRegistered || !hasConnectPermission()) {
            call.resolve()
            return
        }

        val buttons = (call.getInt("buttons", 0) ?: 0) and 0x07
        val dx = clampAxis(call.getInt("dx", 0) ?: 0)
        val dy = clampAxis(call.getInt("dy", 0) ?: 0)

        val report = byteArrayOf(buttons.toByte(), dx.toByte(), dy.toByte())
        hid.sendReport(device, MOUSE_REPORT_ID, report)
        call.resolve()
    }

    private fun clampAxis(value: Int): Int = value.coerceIn(-127, 127)

    @SuppressLint("MissingPermission")
    private fun safeDeviceName(device: BluetoothDevice): String {
        if (!hasConnectPermission()) return "Bluetooth Host"
        val name = device.name?.trim()
        return if (name.isNullOrEmpty()) device.address else name
    }

    private fun emitHidStatus(registered: Boolean) {
        val data = JSObject().apply {
            put("registered", registered)
        }
        notifyListeners("hidStatus", data, true)
    }

    private fun emitConnectionState(connected: Boolean, deviceName: String?, address: String?) {
        val data = JSObject().apply {
            put("connected", connected)
            if (deviceName != null) put("deviceName", deviceName)
            if (address != null) put("address", address)
        }
        notifyListeners("connectionState", data, true)
    }

    private fun hasConnectPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_CONNECT) ==
                PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH) ==
                PackageManager.PERMISSION_GRANTED
        }
    }

    private fun hasAdvertisePermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_ADVERTISE) ==
                PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_ADMIN) ==
                PackageManager.PERMISSION_GRANTED
        }
    }

    private fun ensureConnectPermission(call: PluginCall, callbackName: String): Boolean {
        if (hasConnectPermission()) return true
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            requestPermissionForAlias("bluetoothConnect", call, callbackName)
        } else {
            requestPermissionForAlias("bluetoothLegacy", call, callbackName)
        }
        return false
    }

    private fun ensureHidPermissions(call: PluginCall, callbackName: String): Boolean {
        if (hasConnectPermission() && hasAdvertisePermission()) return true
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            requestPermissionForAliases(
                arrayOf("bluetoothConnect", "bluetoothAdvertise", "bluetoothScan"),
                call,
                callbackName
            )
        } else {
            requestPermissionForAlias("bluetoothLegacy", call, callbackName)
        }
        return false
    }
}
