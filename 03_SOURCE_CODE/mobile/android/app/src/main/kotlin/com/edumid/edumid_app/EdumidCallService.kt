package com.edumid.edumid_app

// LANE B — the self-managed ConnectionService the Android system dialer drives.
//
// Flow (owner ruling 2026-12-20, Option C):
//   Dart (FCM background handler) → EdumidCalls.addIncomingCall()
//     → TelecomManager shows the PHONE'S OWN incoming-call screen (lock screen too)
//     → user taps the system's Accept / Decline
//         Accept  → onAnswer()  → relay("accept") + setActive() → app plays the clip
//         Decline → onReject()  → relay("decline") + setDisconnected()
//         Hang up / timeout → onDisconnect() → relay("decline")
//   Every event goes to Dart over `edumid/native_calls/events`, i.e. the SAME
//   entry point A uses (parent_app.dart → _ringNotice / _endCall), so the UI,
//   the read-marking and the outcome bookkeeping stay in one place.
//
// Requires MANAGE_OWN_CALLS (normal permission) + API 26. Android 10+ blocks
// background ACTIVITY starts, which is exactly why Telecom (this service) is
// the correct lane and not a hidden Activity launch.

import android.net.Uri
import android.os.Build
import android.telecom.Connection
import android.telecom.ConnectionRequest
import android.telecom.ConnectionService
import android.telecom.DisconnectCause
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.util.Log

class EdumidCallService : ConnectionService() {

    override fun onCreateIncomingConnection(
        connectionManagerPhoneAccount: PhoneAccountHandle?,
        request: ConnectionRequest?
    ): Connection? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            Log.w(TAG, "onCreateIncomingConnection on API < 26 — falling back to A")
            EdumidCalls.relay(this, EdumidCalls.ACTION_FAILED, "")
            return null
        }
        val extras = request?.extras
        val noticeId = extras?.getString(EdumidCalls.EXTRA_NOTICE_ID).orEmpty()
            .ifEmpty { EdumidCalls.noticeIdFrom(request?.address) }
        val display = extras?.getString(EdumidCalls.EXTRA_DISPLAY_NAME).orEmpty()
            .ifEmpty { "EdumID" }
        val address: Uri = extras?.getParcelable(TelecomManager.EXTRA_INCOMING_CALL_ADDRESS)
            ?: Uri.parse(EdumidCalls.PREFIX + noticeId)
        Log.i(TAG, "onCreateIncomingConnection notice=$noticeId address=$address")

        val conn = EdumidConnection(noticeId)
        conn.setConnectionProperties(Connection.PROPERTY_SELF_MANAGED)
        conn.setConnectionCapabilities(Connection.CAPABILITY_MUTE)
        conn.setInitializing()
        conn.setAddress(address, TelecomManager.PRESENTATION_ALLOWED)
        conn.setCallerDisplayName(display, TelecomManager.PRESENTATION_ALLOWED)
        conn.setAudioModeIsVoip(true)
        conn.setRinging()
        EdumidCalls.activeConnection = conn
        return conn
    }

    override fun onCreateIncomingConnectionFailed(
        connectionManagerPhoneAccount: PhoneAccountHandle?,
        request: ConnectionRequest?
    ) {
        // The platform refused the call (account/permission/OEM quirk). Tell
        // Dart so it can show A's notification instead — never a dead call.
        Log.w(TAG, "onCreateIncomingConnectionFailed → Dart falls back to A")
        EdumidCalls.relay(
            this,
            EdumidCalls.ACTION_FAILED,
            request?.extras?.getString(EdumidCalls.EXTRA_NOTICE_ID).orEmpty()
        )
    }

    private inner class EdumidConnection(private val noticeId: String) : Connection() {
        private fun accept() {
            if (state == STATE_ACTIVE) return
            setActive()
            EdumidCalls.relay(applicationContext, EdumidCalls.ACTION_ACCEPT, noticeId)
        }

        private fun decline(cause: Int) {
            EdumidCalls.relay(applicationContext, EdumidCalls.ACTION_DECLINE, noticeId)
            EdumidCalls.setPending(applicationContext, null)
            EdumidCalls.activeConnection = null
            setDisconnected(DisconnectCause(cause))
            destroy()
        }

        override fun onAnswer(videoState: Int) = accept()

        @Deprecated("Deprecated in Java")
        override fun onAnswer() = accept()

        override fun onReject() = decline(DisconnectCause.REJECTED)

        override fun onReject(replyMessage: String?) = decline(DisconnectCause.REJECTED)

        override fun onDisconnect() = decline(DisconnectCause.LOCAL)

        override fun onAbort() = decline(DisconnectCause.CANCELED)

        override fun onHold() { /* single-leg notice call — nothing to hold */ }

        override fun onUnhold() { /* no-op */ }

        override fun onCallAudioStateChanged(state: android.telecom.CallAudioState?) {
            // The system dialer owns routing; our Dart player routes its own audio.
        }
    }

    companion object {
        private const val TAG = "EdumID CallService"
    }
}
