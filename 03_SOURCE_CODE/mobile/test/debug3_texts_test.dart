import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_app.dart';

class _Dbg3Api implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});
  @override
  Future<List<dynamic>> teacherClasses() async => [
    {'id': 'cls-6a', 'name': 'Class 6-A', 'classScope': '6-A', 'students': 24},
    {'id': 'cls-6b', 'name': 'Class 6-B', 'classScope': '6-B', 'students': 30},
  ];
}

void main() {
  testWidgets('dump all text after nav', (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: TeacherApp(api: _Dbg3Api())));
    for (var i = 0; i < 12; i++) await tester.pump(const Duration(milliseconds: 100));
    while (tester.takeException() != null) {}
    await tester.tap(find.text('Classes').first);
    for (var i = 0; i < 12; i++) await tester.pump(const Duration(milliseconds: 100));
    while (tester.takeException() != null) {}
    final texts = tester.widgetList<Text>(find.byType(Text)).map((w) => w.data).toList()..sort();
    print('TEXTS_AFTER_CLASSES_NAV: $texts');
  });
}
