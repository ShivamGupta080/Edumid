import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/school/notification_center.dart';

/// Notification-center + full-screen notification view guards.
///
/// OWNER RULING 2026-12-20 (OkCredit "Notifications" screenshot): the list has
/// Unread (N) / All tabs, OkCredit-style card rows, a missed-call row, and a tap
/// opens the FULL-SCREEN view where jpg/png render inline (tap → pinch zoom),
/// PDF has Open + Download, a voice note has the inline player, and a failed
/// asset load says "File abhi available nahi" instead of showing fake content.
///
/// A hand-rolled `implements Api` stub records calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({this.failAssets = false});
  bool failAssets;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Uint8List> fetchNoticeAssetBytes(String assetId) async {
    calls.add('asset:$assetId');
    if (failAssets) throw Exception('404 NOTICE_ASSET_NOT_FOUND');
    // A valid 1x1 transparent PNG so Image.memory decodes in the test.
    return base64Decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8'
        'z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
  }
}

NotifyItem _notice({
  String id = 'n1',
  bool read = false,
  bool voiceCall = false,
  List<NotifyAttachment> attachments = const [],
}) =>
    NotifyItem(
      id: id,
      title: 'Fee reminder',
      body: 'Pay by Friday.',
      createdAt: DateTime.now().subtract(const Duration(minutes: 2)),
      read: read,
      voiceCall: voiceCall,
      scopeLabel: 'School',
      attachments: attachments,
    );

const _image = NotifyAttachment(
    name: 'fee-slip.png', type: 'image', assetId: 'uploads/abc.png');
const _pdf = NotifyAttachment(
    name: 'circular.pdf',
    type: 'pdf',
    assetId: 'uploads/abc.pdf',
    sizeBytes: 2048);
const _voice = NotifyAttachment(
    name: 'voicemail.m4a',
    type: 'voice',
    assetId: 'uploads/abc.m4a',
    durationSec: 12);

void main() {
  Future<void> pumpCenter(
    WidgetTester tester,
    _StubApi api, {
    required List<NotifyItem> items,
    Set<String> missed = const <String>{},
    Future<void> Function(NotifyItem)? onRead,
    Future<int?> Function()? onMarkAll,
  }) async {
    // Tall surface: the full-screen view lists every attachment, and an
    // off-screen ListView child is never built.
    tester.view.physicalSize = const Size(1000, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: NotificationCenterScreen(
          api: api,
          schoolName: 'Edumid Demo Public School',
          load: () async => items,
          markRead: onRead ?? (n) async {},
          markAllRead: onMarkAll ?? () async => 1,
          missedIds: missed,
        ),
      ),
    ));
    await tester.pumpAndSettle();
  }

  testWidgets('Unread (N) tab counts unread rows AND missed calls', (tester) async {
    final api = _StubApi();
    await pumpCenter(tester, api,
        items: [_notice(), _notice(id: 'n2', read: true)], missed: {'n1'});

    // 1 unread notice + 1 missed-call row.
    expect(find.text('Unread (2)'), findsOneWidget);
    expect(find.text('Missed call'), findsOneWidget);
    expect(find.text('All'), findsOneWidget);

    // The read row is not in the Unread tab but is in All.
    await tester.tap(find.text('All'));
    await tester.pumpAndSettle();
    expect(find.text('Fee reminder'), findsNWidgets(2));
  });

  testWidgets('tap opens the FULL-SCREEN view and marks the notice read',
      (tester) async {
    final api = _StubApi();
    final read = <String>[];
    await pumpCenter(tester, api,
        items: [_notice(attachments: const [_image, _pdf, _voice])],
        onRead: (n) async => read.add(n.id));

    await tester.tap(find.text('Fee reminder'));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }

    expect(find.text('Notification'), findsOneWidget); // app bar
    expect(find.text('Edumid Demo Public School'), findsOneWidget);
    expect(find.text('Pay by Friday.'), findsOneWidget);
    expect(find.text('Attachments (3)'), findsOneWidget);
    expect(find.text('Open PDF'), findsOneWidget);
    expect(find.text('Download'), findsOneWidget);
    expect(find.text('voicemail.m4a'), findsOneWidget);
    expect(read, contains('n1'));
  });

  testWidgets('image renders inline and tap opens the pinch-zoom viewer',
      (tester) async {
    tester.view.physicalSize = const Size(1000, 2200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final api = _StubApi();
    await pumpCenter(tester, api, items: [_notice(attachments: const [_image])]);

    await tester.tap(find.text('Fee reminder'));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }

    expect(api.calls, contains('asset:uploads/abc.png'));
    expect(find.byType(Image), findsWidgets);

    await tester.ensureVisible(find.byIcon(Icons.zoom_out_map));
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    await tester.tap(find.byIcon(Icons.zoom_out_map));
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
    expect(find.byType(InteractiveViewer), findsOneWidget);
  });

  testWidgets('voice attachment shows the INLINE player (not a download)',
      (tester) async {
    final api = _StubApi();
    await pumpCenter(tester, api, items: [_notice(attachments: const [_voice])]);

    await tester.tap(find.text('Fee reminder'));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }

    // The reused inline player: a round play button + the clip name.
    expect(find.text('voicemail.m4a'), findsOneWidget);
    expect(find.byIcon(Icons.play_arrow), findsOneWidget);

    await tester.tap(find.byIcon(Icons.play_arrow));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(api.calls, contains('asset:uploads/abc.m4a'));
  });

  testWidgets('a failed asset load is honest — no fake content', (tester) async {
    final api = _StubApi(failAssets: true);
    await pumpCenter(tester, api, items: [_notice(attachments: const [_image])]);

    await tester.tap(find.text('Fee reminder'));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }

    expect(find.textContaining('File abhi available nahi'), findsOneWidget);
  });

  testWidgets('Mark all read reports the server count honestly', (tester) async {
    final api = _StubApi();
    var markedAll = false;
    await pumpCenter(tester, api, items: [_notice(), _notice(id: 'n2')],
        onMarkAll: () async {
      markedAll = true;
      return 2;
    });

    await tester.tap(find.text('Mark all read'));
    await tester.pumpAndSettle();

    expect(markedAll, isTrue);
    expect(find.text('2 notifications marked read.'), findsOneWidget);
  });

  testWidgets('a voice-call notice shows Call again when a handler exists',
      (tester) async {
    final api = _StubApi();
    NotifyItem? called;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: NotificationCenterScreen(
          api: api,
          schoolName: 'Edumid Demo Public School',
          load: () async => [_notice(voiceCall: true)],
          markRead: (n) async {},
          markAllRead: () async => 0,
          onCallAgain: (n) => called = n,
        ),
      ),
    ));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Fee reminder'));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }

    expect(find.text('Voice call notice — the school rang for this notice.'),
        findsOneWidget);
    await tester.tap(find.text('Replay call'));
    await tester.pump();
    expect(called?.id, 'n1');
  });
}
