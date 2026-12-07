// EdumID app smoke test.
//
// Verifies the app boots to the login screen without throwing. The Api
// instance holds only a baseUrl (no network on construction) and LoginScreen
// performs network only on user action, so a pump-and-render test is safe.

import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/main.dart';

void main() {
  testWidgets('EdumID app boots to the login screen', (WidgetTester tester) async {
    await tester.pumpWidget(const EdumIdApp());
    await tester.pump();

    // The app shell renders without throwing and shows the sign-in screen.
    expect(find.byType(EdumIdApp), findsOneWidget);
    expect(find.textContaining('Sign in'), findsWidgets);
  });
}
