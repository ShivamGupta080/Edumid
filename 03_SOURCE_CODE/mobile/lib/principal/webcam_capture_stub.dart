import 'package:flutter/material.dart';

/// Non-web fallback for the camera module. The live webcam (getUserMedia) is a
/// browser-only feature, so on native targets this returns null and the caller
/// falls back to `image_picker` (which opens the native camera on Android/iOS).
Future<String?> captureWithCamera(BuildContext context) async => null;
