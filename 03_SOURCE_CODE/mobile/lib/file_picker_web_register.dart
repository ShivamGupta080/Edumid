/// Web-only registration for `file_picker`.
///
/// file_picker 8.3.7 declares its web platform with `pluginClass` (NOT
/// `dartPluginClass`), so Flutter's generated `web_plugin_registrant.dart`
/// never calls `FilePickerWeb.registerWith` — leaving `FilePicker.platform`
/// (a `static late`) uninitialized on web. Any call to
/// `FilePicker.platform.pickFiles(...)` then throws
/// `LateInitializationError: Field '_instance' has not been initialized`,
/// which is exactly the "Choose file does nothing" bug.
///
/// This registers the web singleton explicitly once at app boot (before
/// `runApp`). Only compiled on JS/web targets via the conditional import in
/// `main.dart`, so mobile/desktop builds are unaffected.
import 'package:file_picker/_internal/file_picker_web.dart' as file_picker_web;
import 'package:flutter_web_plugins/flutter_web_plugins.dart';

void registerFilePickerWeb() {
  file_picker_web.FilePickerWeb.registerWith(webPluginRegistrar);
}
