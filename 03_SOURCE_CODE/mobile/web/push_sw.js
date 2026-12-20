// EdumID — Web Push service worker (voice-call notices, P13 "PUSH").
//
// SCOPE: registered from web/index.html as
//   navigator.serviceWorker.register('/push_sw.js', {scope: '/push/'})
// Flutter's own build-time `flutter_service_worker.js` stays untouched and
// keeps scope `/` (asset caching); a service-worker scope must be a path
// prefix, so `/push/` cannot collide with Flutter's `/`. pushManager.subscribe()
// binds to the registration this page owns (the `/push/` one), so push events
// land in THIS worker while Flutter keeps its own cache worker. This worker has
// no `fetch` handler on purpose — it never intercepts the app's network.
//
// NOTE: a scope path does not need to exist as a file; only requests under
// `/push/` would be routed here and the app makes none.
//
// PAYLOAD the backend must send (owner-approved shape):
//   { title, body, noticeId, school?, url? }
// and `type: 'voice_call'` for a call notice.
//
// LOCK-SCREEN BEHAVIOUR: requireInteraction + vibrate + Accept/Decline actions
// (Chrome on Android shows actions on the notification; on desktop it shows a
// two-button card).
//
// CLICK: accept → focus/open the app with `?voiceCall=<noticeId>` (main.dart
// reads it and rings ParentIncomingCallScreen). decline → just close; the read
// mark is a client API call, the SW must not invent one (honest: notice stays
// unread until the parent opens it in the app).

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch (e) {
    // A non-JSON push still gets a generic honest notification.
    d = { title: 'EdumID', body: event.data ? event.data.text() : '' };
  }
  const type = d.type || 'voice_call';
  const noticeId = String(d.noticeId || d.notice_id || '');
  const url = d.url || ('/?voiceCall=' + encodeURIComponent(noticeId));
  const title = d.title || 'Incoming call';
  const body = d.body || 'EdumID school notice';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      tag: d.tag || ('edumid-notice-' + noticeId),
      icon: '/icons/Icon-192.png',
      badge: '/icons/Icon-192.png',
      requireInteraction: true,
      vibrate: [400, 200, 400],
      data: { url: url, noticeId: noticeId, type: type, school: d.school || '' },
      actions: [
        { action: 'accept', title: 'Accept' },
        { action: 'decline', title: 'Decline' }
      ]
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  const action = event.action;
  const data = event.notification.data || {};
  const noticeId = String(data.noticeId || '');
  event.notification.close();

  if (action === 'decline') {
    // Close only — no backend write from the service worker. The app marks the
    // notice read when the parent actually opens it (honest state).
    return;
  }

  const target = '/?voiceCall=' + encodeURIComponent(noticeId);
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      try {
        await c.focus();
        // Tell the running app to ring the notice without a full reload.
        c.postMessage({ type: 'edumid-voice-call', noticeId: noticeId });
        // And set the URL so a refresh/deep link keeps the notice.
        if ('navigate' in c) {
          try { await c.navigate(target); } catch (e) { /* focus is enough */ }
        }
        return;
      } catch (e) { /* try the next window */ }
    }
    if (self.clients.openWindow) {
      await self.clients.openWindow(target);
    }
  })());
});
