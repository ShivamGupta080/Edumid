package com.edumid.edumid_app

// LANE B bridge — the MethodChannel / EventChannel between the Flutter push
// layer (lib/push/native_calls_io.dart) and the Telecom self-managed call.
//
//   MethodChannel  edumid/native_calls
//     capability        → {isAndroid, sdkInt, permissionGranted,
//                          phoneAccountRegistered, serviceDeclared}
//     register          → bool  (registers the self-managed PhoneAccount)
//     showIncomingCall  → bool  (TelecomManager.addNewIncomingCall)
//     endCall           → bool  (disconnect the live system call)
//   EventChannel   edumid/native_calls/events
//     {action: accept|decline|failed, noticeId}
//
// The PhoneAccount is registered on every app start (idempotent) so the system
// call screen is available even before the first push arrives.

import android.os.Bundle
import android.util.Log
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try {
            EdumidCalls.register(this)
        } catch (t: Throwable) {
            Log.w("EdumID", "phone account registration failed: ${t.message}")
        }
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger

        EventChannel(messenger, EdumidCalls.EVENTS).setStreamHandler(
            object : EventChannel.StreamHandler {
                override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
                    EdumidCalls.setEventSink(events)
                }

                override fun onCancel(arguments: Any?) {
                    EdumidCalls.setEventSink(null)
                }
            }
        )

        MethodChannel(messenger, EdumidCalls.CHANNEL).setMethodCallHandler { call, result ->
            try {
                when (call.method) {
                    "capability" -> result.success(EdumidCalls.capability(this))
                    "register" -> result.success(EdumidCalls.register(this))
                    "showIncomingCall" -> result.success(
                        EdumidCalls.addIncomingCall(
                            this,
                            call.argument<String>("noticeId").orEmpty(),
                            call.argument<String>("displayName").orEmpty(),
                            call.argument<String>("school").orEmpty(),
                            call.argument<String>("title").orEmpty()
                        )
                    )
                    "endCall" -> {
                        EdumidCalls.disconnect(call.argument<String>("reason").orEmpty())
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            } catch (t: Throwable) {
                Log.e("EdumID", "native_calls ${call.method} failed: ${t.message}", t)
                result.error("NATIVE_CALLS", t.message ?: "failed", null)
            }
        }
    }
}
