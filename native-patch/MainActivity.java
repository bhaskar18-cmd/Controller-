package com.bhaskar.aeropad;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BluetoothHidGamepadPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
