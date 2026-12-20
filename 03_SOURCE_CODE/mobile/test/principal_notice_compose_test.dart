import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/notice_compose.dart';

/// PR21 Add Notice compose (rich) — verifies the prototype-matching controls
/// render, the preview screen shows the composed notice, and Publish sends the
/// scope/target/attachments body to POST /school/notices. Attachment pickers
/// (image_picker / file_picker / record) are real plugins and are deliberately
/// NOT tapped here — the honest surface (validation, preview, publish body)
/// is what this pins.
class _RecordingApi implements Api {
  final List<String> calls = [];
  final List<Map<String, dynamic>> noticeBodies = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [
        {'id': 'cls-10a', 'name': 'Class 10A'},
        {'id': 'cls-9b', 'name': 'Class 9B'},
      ];

  @override
  Future<Map<String, dynamic>> createNotice(Map<String, dynamic> body) async {
    calls.add('createNotice');
    noticeBodies.add(body);
    return {'data': {'id': 'new-1', ...body}};
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 4200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: child));
    await tester.pumpAndSettle();
  }

  group('NoticeComposeScreen (PR21 rich compose)', () {
    testWidgets('renders all prototype controls', (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticeComposeScreen(api: api));

      expect(find.text('New notice'), findsOneWidget);
      expect(find.text('Push notification'), findsOneWidget);
      expect(find.text('Voice call'), findsOneWidget);
      expect(find.text('Call recording'), findsWidgets);
      expect(find.text('Image'), findsOneWidget);
      expect(find.text('PDF'), findsOneWidget);
      expect(find.text('Preview'), findsOneWidget);
      expect(find.text('Publish Notice'), findsWidgets);
      // The 5 targeting modes render; Full school is the default.
      expect(find.text('Full school'), findsOneWidget);
      expect(find.text('Class-wise'), findsOneWidget);
      expect(find.text('Student-wise'), findsOneWidget);
      expect(find.text('Teacher-wise'), findsOneWidget);
      expect(find.text('Staff-wise'), findsOneWidget);
      // Selecting Class-wise reveals the class chips.
      await tester.tap(find.text('Class-wise'));
      await tester.pumpAndSettle();
      expect(find.text('All classes'), findsOneWidget);
      expect(find.text('Class 10A'), findsOneWidget);
    });

    testWidgets('empty title is a no-op (no fabricated publish)',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticeComposeScreen(api: api));

      await tester.tap(find.text('Publish'));
      await tester.pumpAndSettle();

      expect(api.noticeBodies, isEmpty);
      expect(find.text('Enter a title to publish.'), findsOneWidget);
    });

    testWidgets('Preview shows the composed notice and Publish publishes',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticeComposeScreen(api: api));

      await tester.enterText(
          find.widgetWithText(TextField, 'Title').first, 'PTM');
      await tester.enterText(
          find.widgetWithText(TextField, 'Description').first, 'Friday 4 PM.');
      await tester.tap(find.text('Preview'));
      await tester.pumpAndSettle();

      expect(find.text('Preview notice'), findsOneWidget);
      expect(find.text('PTM'), findsOneWidget);
      expect(find.text('Friday 4 PM.'), findsOneWidget);

      await tester.tap(find.text('Publish Notice'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('createNotice'));
      final body = api.noticeBodies.single;
      expect(body['title'], 'PTM');
      expect(body['body'], 'Friday 4 PM.');
      // No class selected → full school.
      expect(body['targetScope'], 'full_school');
      expect(body['targetIds'], isEmpty);
      expect(body['attachments'], isA<List>());
      // Push is on by default; voice-call off by default (compose defaults).
      expect(body['pushEnabled'], isTrue);
      expect(body['voiceCallEnabled'], isFalse);
    });

    testWidgets('selecting a class scopes the publish to it', (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticeComposeScreen(api: api));

      await tester.enterText(
          find.widgetWithText(TextField, 'Title').first, 'Class test');
      await tester.tap(find.text('Class-wise'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Class 10A'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Publish'));
      await tester.pumpAndSettle();

      final body = api.noticeBodies.single;
      expect(body['targetScope'], 'class');
      expect(body['targetIds'], contains('cls-10a'));
    });
  });

  // Bug fix 2026-12-20 (Principal → Add Notification): the voice note must
  // show as a pill and TTS must be reachable. TTS is app-only, so it cannot
  // live behind the Call-recording switch.
  group('NoticeComposeScreen — voice note + text-to-speech', () {
    testWidgets('Text to speech is always visible (Call recording is OFF)',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticeComposeScreen(api: api));

      // Defaults: Call recording OFF → the recorder block is not rendered…
      expect(find.text('Tap to record voice note'), findsNothing);
      // …but TTS still is, in the Attachments section.
      expect(find.text('Text to speech'), findsOneWidget);
      expect(find.text('Attachments'), findsOneWidget);
    });

    testWidgets('speakTts == false → honest "nothing was spoken" message',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticeComposeScreen(api: api));

      await tester.tap(find.text('Text to speech'));
      await tester.pumpAndSettle();
      await tester.enterText(
          find.byType(TextField).last, 'Parents meeting on Friday');
      await tester.pumpAndSettle();
      await tester.tap(find.text('Speak aloud'));
      await tester.pumpAndSettle();

      // flutter test runs on the VM: the stub returns false, so the screen
      // must say so instead of pretending it spoke.
      expect(find.textContaining('nothing was spoken'), findsOneWidget);
    });

    testWidgets('voice attachment renders a prototype file-pill', (tester) async {
      final api = _RecordingApi();
      await pump(
        tester,
        NoticeComposeScreen(api: api, initialAttachments: const [
          {
            'type': 'voice',
            'assetId': 'asset-1',
            'name': 'voice-note.m4a',
            'durationSec': 12,
          },
        ]),
      );

      expect(find.text('voice-note.m4a'), findsOneWidget);
      // Prototype wording (`principal_app_prototype.html:9285`).
      expect(find.text('Voice note · 0:12 · plays on every call'),
          findsOneWidget);
      expect(find.byIcon(Icons.mic), findsWidgets);
    });

    test('attachErrorText keeps the real reason, drops the exception prefix',
        () {
      final msg = attachErrorText(
          'voice note', Exception('POST /school/notices/asset 403 Forbidden'));
      expect(msg, startsWith('Could not attach voice note: '));
      expect(msg, contains('403 Forbidden'));
      expect(attachErrorText('PDF', Exception()), 'Could not attach PDF.');
    });
  });
}
