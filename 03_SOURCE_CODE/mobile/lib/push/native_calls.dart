// LANE B — one import for the native call bridge on every platform.
//   io  → lib/push/native_calls_io.dart   (Telecom self-managed call UI)
//   web → lib/push/native_calls_stub.dart (Option A only)
export 'native_calls_stub.dart' if (dart.library.io) 'native_calls_io.dart';
