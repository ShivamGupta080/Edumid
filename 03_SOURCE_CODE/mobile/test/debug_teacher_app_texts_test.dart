import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_app.dart';

class _DbgApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});
}

void main() {
  testWidgets('dump teacher app texts', (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: TeacherApp(api: _DbgApi())));
    for (var i = 0; i < 12; i++) await tester.pump(const Duration(milliseconds: 100));
    while (tester.takeException() != null) {}
    final texts = tester.widgetList<Text>(find.byType(Text)).map((w) => w.data).toList();
    print('TEXTS: $texts');
    final routes = tester.widgetList<Text>(find.byType(Text)).length;
    print('text count: $routes');
  });
}
