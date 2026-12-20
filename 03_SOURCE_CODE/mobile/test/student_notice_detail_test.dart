import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student/student_notices_screen.dart';

/// Receiver-side notice guards for the STUDENT notification center.
///
/// UPDATED 2026-12-20 (owner ruling: OkCredit-style notification center + a
/// FULL-SCREEN viewer). The old assertions targeted the pre-ruling bottom sheet
/// (`Attachments (n)` tiles with `open_in_new` / `play_circle` and the
/// "Playback unavailable" hint). The screen now renders the shared
/// `NotificationCenterScreen`, so the guards moved to the new behaviour:
///
///   • tapping a row opens the full-screen view (it no longer just marks read);
///   • a voice-call notice shows the honest call banner;
///   • every attachment renders for real — image inline, PDF open/download,
///     voice as the INLINE player (the reused `ParentClipPlayer`);
///   • tapping the inline image opens the pinch-zoom viewer;
///   • the notice is marked read on open.
///
/// A hand-rolled `implements Api` stub records calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi();
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> studentNotices() async {
    calls.add('studentNotices');
    return [
      {
        'id': 'notice-1',
        'title': 'Fee reminder',
        'body': 'Pay by Friday.',
        'createdAt': '2026-12-10T09:00:00.000Z',
        'readAt': null,
        'voiceCallEnabled': true,
        'attachments': [
          {
            'type': 'image',
            'assetId': 'uploads/abc.png',
            'name': 'fee-slip.png',
            'size': 2048,
          },
          {
            'type': 'pdf',
            'assetId': 'uploads/abc.pdf',
            'name': 'circular.pdf',
            'size': 4096,
          },
          {
            'type': 'voice',
            'assetId': 'uploads/abc.m4a',
            'name': 'voicemail.m4a',
            'durationSec': 12,
            'size': 4096,
          },
        ],
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> studentMarkNoticeRead(String id) async {
    calls.add('markNoticeRead:$id');
    return {'id': id, 'readAt': '2026-12-10T10:00:00.000Z'};
  }

  @override
  Future<Map<String, dynamic>> studentMarkAllNoticesRead() async {
    calls.add('markAllRead');
    return {'marked': 1};
  }

  @override
  Future<Uint8List> fetchNoticeAssetBytes(String assetId) async {
    calls.add('asset:$assetId');
    // A valid 1x1 transparent PNG so Image.memory decodes in the test.
    return base64Decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8'
        'z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
  }
}

void main() {
  Future<void> pump(WidgetTester tester, _StubApi api) async {
    // Tall surface: the full-screen view lists every attachment, and an
    // off-screen ListView child is never built.
    tester.view.physicalSize = const Size(1000, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: StudentNoticesLiveScreen(api: api, onBlocked: (_, __) {}),
      ),
    ));
    await tester.pumpAndSettle();
  }

  /// Opens the first row's full-screen view. Bounded pumps (the inline image
  /// decode + route transition are async and never settle under
  /// pumpAndSettle).
  Future<void> openDetail(WidgetTester tester) async {
    await tester.tap(find.text('Fee reminder'));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 120));
    }
  }

  testWidgets('tap opens the full-screen view with call banner + attachments',
      (tester) async {
    final api = _StubApi();
    await pump(tester, api);

    expect(find.text('Fee reminder'), findsOneWidget);
    expect(find.text('Pay by Friday.'), findsOneWidget);

    await openDetail(tester);

    // Full-screen view: app-bar title, school, stamp, full body.
    expect(find.text('Notification'), findsOneWidget);
    expect(find.text('Attachments (3)'), findsOneWidget);
    expect(find.text('fee-slip.png'), findsOneWidget);
    expect(find.text('circular.pdf'), findsOneWidget);
    expect(find.text('voicemail.m4a'), findsOneWidget);
    expect(find.textContaining('Voice call notice'), findsOneWidget);
    // The notice was marked read on open.
    expect(api.calls, contains('markNoticeRead:notice-1'));
  });

  testWidgets('image attachment renders inline and opens the zoom viewer',
      (tester) async {
    tester.view.physicalSize = const Size(1000, 2200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final api = _StubApi();
    await pump(tester, api);
    await openDetail(tester);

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

  testWidgets('voice attachment plays through the INLINE player',
      (tester) async {
    final api = _StubApi();
    await pump(tester, api);
    await openDetail(tester);

    expect(find.byIcon(Icons.play_arrow), findsOneWidget);
    await tester.tap(find.byIcon(Icons.play_arrow));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(api.calls, contains('asset:uploads/abc.m4a'));
  });
}
