import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student/student_notices_screen.dart';

/// Receiver-side notice-detail regression guards (PR21 rich notices):
///
///   • tapping a notification OPENS a detail sheet (it no longer just marks
///     read — the tap is the entry point to see attachments);
///   • a voice-call notice shows the red "Missed call" banner;
///   • every attachment renders a tile (image / pdf / voice) with a size label
///     and a Download action;
///   • tapping an image opens an in-app viewer (Dialog + InteractiveViewer);
///   • tapping a voice attachment attempts playback (off the web build this
///     resolves to the io stub, which surfaces the honest "Download" hint).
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
            'type': 'voice',
            'assetId': 'uploads/abc.m4a',
            'name': 'voicemail.m4a',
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
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: StudentNoticesLiveScreen(api: api, onBlocked: (_, __) {}),
      ),
    ));
    await tester.pumpAndSettle();
  }

  testWidgets('tap opens the detail sheet with Missed-call banner + attachments',
      (tester) async {
    final api = _StubApi();
    await pump(tester, api);

    expect(find.text('Fee reminder'), findsOneWidget);
    expect(find.text('Pay by Friday.'), findsOneWidget);

    await tester.tap(find.text('Fee reminder'));
    await tester.pumpAndSettle();

    // Detail sheet content.
    expect(find.textContaining('Missed call'), findsOneWidget);
    expect(find.text('Attachments (2)'), findsOneWidget);
    expect(find.text('fee-slip.png'), findsOneWidget);
    expect(find.text('voicemail.m4a'), findsOneWidget);
    expect(find.text('2 KB'), findsOneWidget);
    expect(find.text('4 KB'), findsOneWidget);
    // The notice was marked read on open.
    expect(api.calls, contains('markNoticeRead:notice-1'));
  });

  testWidgets('image attachment opens an in-app viewer', (tester) async {
    final api = _StubApi();
    await pump(tester, api);
    await tester.tap(find.text('Fee reminder'));
    await tester.pumpAndSettle();

    // The image tile's "View" (open_in_new) action. Use bounded pumps — the
    // in-app image decode is async and never settles under pumpAndSettle.
    await tester.tap(find.byIcon(Icons.open_in_new).first);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));

    expect(find.byType(InteractiveViewer), findsOneWidget);
    expect(api.calls, contains('asset:uploads/abc.png'));
  });

  testWidgets('voice attachment shows the honest playback hint off-web',
      (tester) async {
    final api = _StubApi();
    await pump(tester, api);
    await tester.tap(find.text('Fee reminder'));
    await tester.pumpAndSettle();

    await tester.tap(find.byIcon(Icons.play_circle));
    await tester.pumpAndSettle();

    expect(find.textContaining('Playback unavailable'), findsOneWidget);
    expect(api.calls, contains('asset:uploads/abc.m4a'));
  });
}
