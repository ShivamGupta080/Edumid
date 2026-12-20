// Web platform lane for automatic push registration (P13 "PUSH").
//
// Reuses the existing parent web-push implementation
// (parent/parent_push_web.dart) — the same service-worker registration
// (`/push/`, see web/index.html + web/push_sw.js), the same VAPID key fetch
// and the same POST /push/subscribe call.
//
// The difference from the manual toggle: NO permission prompt is possible
// without a user gesture, so this lane only subscribes when the browser
// ALREADY granted notifications on a secure context (https or localhost). On a
// plain-HTTP LAN page (`http://192.168.x.x`) it silently skips and the
// settings tile states honestly that push needs HTTPS/localhost.
import '../parent/parent_push_web.dart';
import 'push_auto.dart';

Future<void> initPushPlatform() async {
  PushAuto.webSubscriptionSource = silentWebPushSubscription;
  PushAuto.webDeviceLabel = () => webPushDeviceLabel('');
  PushAuto.status = webPushStatus;
  PushAuto.enable = enableWebPushAlerts;
}
