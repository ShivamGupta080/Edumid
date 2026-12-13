import 'dart:async';
import 'dart:convert';
import 'dart:html' as html;
import 'dart:typed_data';
import 'dart:ui_web' as ui_web;

import 'package:flutter/material.dart';

/// Live webcam capture for the Flutter web app (WEB ONLY — kept behind a
/// conditional import so native builds use the stub).
///
/// Uses the browser's `getUserMedia` with a real `<video>` element and a
/// canvas frame grab, so it opens the laptop webcam on desktop and the phone
/// camera on mobile web. Returns a base64 JPEG, or null if cancelled/errored.
Future<String?> captureWithCamera(BuildContext context) async {
  final bytes = await Navigator.of(context).push<Uint8List>(
    MaterialPageRoute(builder: (_) => const WebcamCaptureScreen()),
  );
  if (bytes == null) return null;
  return base64Encode(bytes);
}

/// Full-screen live camera preview with a circular shutter and a flip button.
class WebcamCaptureScreen extends StatefulWidget {
  const WebcamCaptureScreen({super.key});

  @override
  State<WebcamCaptureScreen> createState() => _WebcamCaptureScreenState();
}

class _WebcamCaptureScreenState extends State<WebcamCaptureScreen> {
  html.MediaStream? _stream;
  html.VideoElement? _video;
  String? _error;
  bool _ready = false;
  bool _rear = true;
  int _viewId = 0;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    _stop();
    setState(() {
      _ready = false;
      _error = null;
    });
    try {
      final mediaDevices = html.window.navigator.mediaDevices;
      if (mediaDevices == null) {
        throw Exception('MediaDevices API not available in this browser.');
      }
      final stream = await mediaDevices.getUserMedia({
        'video': {
          'facingMode': _rear ? 'environment' : 'user',
          'width': {'ideal': 1024},
          'height': {'ideal': 1024},
        },
        'audio': false,
      });
      final video = html.VideoElement()
        ..autoplay = true
        ..muted = true;
      video.setAttribute('playsinline', '');
      video.srcObject = stream;
      await video.play();
      if (!mounted) return;
      setState(() {
        _stream = stream;
        _video = video;
        _ready = true;
        _viewId++;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'Camera not available. Check permission: $e');
    }
  }

  void _stop() {
    _stream?.getTracks().forEach((t) => t.stop());
    _stream = null;
  }

  void _flip() {
    setState(() => _rear = !_rear);
    _start();
  }

  Uint8List? _capture() {
    final v = _video;
    if (v == null || v.videoWidth == 0) return null;
    final canvas = html.CanvasElement(width: v.videoWidth, height: v.videoHeight);
    canvas.context2D.drawImage(v, 0, 0);
    final dataUrl = canvas.toDataUrl('image/jpeg', 0.85);
    final comma = dataUrl.indexOf(',');
    if (comma < 0) return null;
    return base64Decode(dataUrl.substring(comma + 1));
  }

  @override
  void dispose() {
    _stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: const Text('Take photo'),
        actions: [
          IconButton(
            icon: const Icon(Icons.switch_camera_outlined),
            tooltip: 'Flip camera',
            onPressed: _ready ? _flip : null,
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: Center(
              child: _error != null
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.videocam_off_outlined, color: Colors.white70, size: 48),
                        const SizedBox(height: 12),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 32),
                          child: Text(_error!,
                              textAlign: TextAlign.center,
                              style: const TextStyle(color: Colors.white70)),
                        ),
                        const SizedBox(height: 16),
                        FilledButton.tonal(onPressed: _start, child: const Text('Retry')),
                      ],
                    )
                  : _ready
                      ? AspectRatio(
                          aspectRatio: 3 / 4,
                          child: HtmlElementView(viewType: _registerView()),
                        )
                      : const CircularProgressIndicator(color: Colors.white),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 28),
            child: GestureDetector(
              onTap: () {
                final b = _capture();
                if (b != null) Navigator.of(context).pop(b);
              },
              child: Container(
                width: 76,
                height: 76,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white,
                  border: Border.all(color: Colors.white24, width: 5),
                ),
                child: const Icon(Icons.camera_alt, color: Colors.black87, size: 30),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Registers the platform view for the current video element. A fresh
  /// viewType per camera instance forces Flutter to create a new element when
  /// the user flips cameras.
  String _registerView() {
    final vt = 'edumid-webcam-$_viewId';
    ui_web.platformViewRegistry.registerViewFactory(vt, (int id) => _video!);
    return vt;
  }
}
