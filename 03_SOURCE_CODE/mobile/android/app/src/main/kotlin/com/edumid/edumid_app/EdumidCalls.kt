package com.edumid.edumid_app

// LANE B — Android native system call UI (self-managed ConnectionService).
//
// OWNER RULING 2026-12-20: Option C = A (polished Flutter full-screen call
// screen, already shipped) FIRST, then this B layer ON TOP with A as fallback.
//
// WHY: a "real phone call" look on Android can only come from Telecom —
// `PhoneAccount` + `ConnectionService` + `TelecomManager.addNewIncomingCall`.
// A Flutter screen (A) is always our own UI. This file registers the
// self-managed PhoneAccount (API 26+, permission MANAGE_OWN_CALLS — a NORMAL
// permission, no runtime dialog) and adds the incoming call; the service in
// EdumidCallService.kt is what the system dialer shows.
//
// Every decision here is reported honestly to Dart over the MethodChannel
// `edumid/native_calls` — when anything is missing (old Android, permission
// revoked, account not registered, addNewIncomingCall throwing) the caller
// falls back to A's full-screen-intent notification. Never a silent failure.

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.telecom.Connection
import android.telecom.PhoneAccount
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.util.Log
import io.flutter.plugin.common.EventChannel

object EdumidCalls {
    private const val TAG = "EdumID Calls"

    const val CHANNEL = "edumid/native_calls"
    const val EVENTS = "edumid/native_calls/events"

    const val ACCOUNT_ID = "edumid_calls"
    const val ACCOUNT_LABEL = "EdumID calls"
    const val SCHEME = "edumid"
    const val PREFIX = "$SCHEME://call/"

    const val ACTION_ACCEPT = "accept"
    const val ACTION_DECLINE = "decline"
    const val ACTION_FAILED = "failed"

    const val EXTRA_NOTICE_ID = "edumid.noticeId"
    const val EXTRA_SCHOOL = "edumid.school"
    const val EXTRA_TITLE = "edumid.title"
    const val EXTRA_DISPLAY_NAME = "edumid.displayName"

    /** flutter shared_preferences storage + the key push/android_push.dart reads. */
    private const val PREFS = "FlutterSharedPreferences"
    private const val PENDING_KEY = "flutter.push.pendingCallId"

    private var sink: EventChannel.EventSink? = null
    private val main = Handler(Looper.getMainLooper())

    /** The connection the system is showing right now (null when idle). */
    @Volatile
    var activeConnection: Connection? = null

    fun setEventSink(s: EventChannel.EventSink?) {
        sink = s
    }

    /** The system minimum for a self-managed PhoneAccount (CAPABILITY_SELF_MANAGED). */
    fun isSupported(): Boolean = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O

    private fun hasPermission(ctx: Context): Boolean =
        isSupported() &&
            ctx.checkSelfPermission(android.Manifest.permission.MANAGE_OWN_CALLS) ==
            PackageManager.PERMISSION_GRANTED

    fun phoneAccountHandle(ctx: Context): PhoneAccountHandle =
        PhoneAccountHandle(
            ComponentName(ctx.applicationContext, EdumidCallService::class.java),
            ACCOUNT_ID
        )

    private fun telecom(ctx: Context): TelecomManager? =
        ctx.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager

    /**
     * Registers (idempotent) the self-managed PhoneAccount. Safe to call on
     * every app start — Android replaces the existing registration.
     */
    fun register(ctx: Context): Boolean {
        if (!hasPermission(ctx)) {
            Log.w(TAG, "registerPhoneAccount skipped: MANAGE_OWN_CALLS missing or API < 26")
            return false
        }
        val tm = telecom(ctx) ?: return false
        return try {
            val handle = phoneAccountHandle(ctx)
            val account = PhoneAccount.builder(handle, ACCOUNT_LABEL)
                .setCapabilities(PhoneAccount.CAPABILITY_SELF_MANAGED)
                .setShortDescription("School voice-call notices")
                .setSupportedUriSchemes(listOf(SCHEME, "tel"))
                .build()
            tm.registerPhoneAccount(account)
            val stored = tm.getPhoneAccount(handle)
            val ok = stored != null &&
                stored.hasCapabilities(PhoneAccount.CAPABILITY_SELF_MANAGED)
            Log.i(TAG, "registerPhoneAccount → $ok")
            ok
        } catch (t: Throwable) {
            Log.e(TAG, "registerPhoneAccount failed: ${t.message}", t)
            false
        }
    }

    private fun registered(ctx: Context): Boolean {
        if (!isSupported()) return false
        return try {
            telecom(ctx)?.getPhoneAccount(phoneAccountHandle(ctx)) != null
        } catch (t: Throwable) {
            Log.w(TAG, "getPhoneAccount failed: ${t.message}")
            false
        }
    }

    /** What Dart needs to decide system-UI vs the A fallback. */
    fun capability(ctx: Context): Map<String, Any> = mapOf(
        "isAndroid" to true,
        "sdkInt" to Build.VERSION.SDK_INT,
        "serviceDeclared" to true,
        "permissionGranted" to hasPermission(ctx),
        "phoneAccountRegistered" to registered(ctx)
    )

    /**
     * Hands one incoming call to Telecom → the phone shows its OWN call screen.
     * Returns false (never throws) when the system UI cannot be produced; the
     * caller then shows A's full-screen-intent notification.
     */
    fun addIncomingCall(
        ctx: Context,
        noticeId: String,
        displayName: String,
        school: String,
        title: String
    ): Boolean {
        if (noticeId.isEmpty()) return false
        if (!hasPermission(ctx)) {
            Log.w(TAG, "addNewIncomingCall skipped: MANAGE_OWN_CALLS missing / API < 26")
            return false
        }
        val tm = telecom(ctx) ?: return false
        if (!registered(ctx) && !register(ctx)) {
            Log.w(TAG, "addNewIncomingCall skipped: phone account not registered")
            return false
        }
        val address = Uri.parse(PREFIX + noticeId)
        val extras = Bundle().apply {
            putParcelable(TelecomManager.EXTRA_INCOMING_CALL_ADDRESS, address)
            putString(EXTRA_NOTICE_ID, noticeId)
            putString(EXTRA_SCHOOL, school)
            putString(EXTRA_TITLE, title)
            putString(EXTRA_DISPLAY_NAME, displayName)
            putBoolean(TelecomManager.EXTRA_START_CALL_WITH_SPEAKERPHONE, true)
        }
        return try {
            tm.addNewIncomingCall(phoneAccountHandle(ctx), extras)
            Log.i(TAG, "addNewIncomingCall ok → $address")
            true
        } catch (se: SecurityException) {
            Log.e(TAG, "addNewIncomingCall SecurityException: ${se.message}", se)
            false
        } catch (t: Throwable) {
            Log.e(TAG, "addNewIncomingCall failed: ${t.message}", t)
            false
        }
    }

    /** Ends the system call (accept→connected, timeout, decline, or app close). */
    fun disconnect(reason: String) {
        main.post {
            val c = activeConnection ?: return@post
            activeConnection = null
            try {
                c.setDisconnected(
                    android.telecom.DisconnectCause(android.telecom.DisconnectCause.LOCAL)
                )
                c.destroy()
                Log.i(TAG, "disconnect ($reason)")
            } catch (t: Throwable) {
                Log.w(TAG, "disconnect failed: ${t.message}")
            }
        }
    }

    /**
     * Relays a Telecom event to Dart. Accept also persists the notice id in
     * flutter's shared_preferences so a killed app rings it on next launch —
     * the same entry point the notification Accept action uses
     * (consumePendingPushCall in push/android_push.dart).
     */
    fun relay(ctx: Context?, action: String, noticeId: String) {
        if (action == ACTION_ACCEPT && ctx != null && noticeId.isNotEmpty()) {
            setPending(ctx, noticeId)
        }
        main.post {
            try {
                sink?.success(mapOf("action" to action, "noticeId" to noticeId))
            } catch (t: Throwable) {
                Log.w(TAG, "relay($action) failed: ${t.message}")
            }
        }
        Log.i(TAG, "relay $action notice=$noticeId (dart sink=${sink != null})")
    }

    fun setPending(ctx: Context, noticeId: String?) {
        try {
            val e = ctx.applicationContext
                .getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            if (noticeId == null) e.remove(PENDING_KEY) else e.putString(PENDING_KEY, noticeId)
            e.apply()
        } catch (t: Throwable) {
            Log.w(TAG, "pending write failed: ${t.message}")
        }
    }

    fun noticeIdFrom(address: Uri?): String {
        val s = address?.toString() ?: return ""
        return if (s.startsWith(PREFIX)) s.substring(PREFIX.length) else ""
    }
}
