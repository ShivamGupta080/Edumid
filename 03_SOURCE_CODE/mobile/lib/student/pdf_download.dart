// Cross-platform byte-download facade.
//
// Compiles to the `dart:io` temp-file writer on mobile/desktop and to the
// `dart:html` Blob+anchor downloader on the web build. Keeps the caller free
// of `kIsWeb` branching and of importing `dart:html` in a shared file.
export 'pdf_download_io.dart'
    if (dart.library.html) 'pdf_download_web.dart';
