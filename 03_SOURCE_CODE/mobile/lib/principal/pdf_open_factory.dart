/// Web vs native proof-reading PDF opener.
///
/// The proof-reading PDF route is Bearer-authenticated, so the app fetches the
/// real bytes through [Api.proofReadingPdf] and hands them to the browser as a
/// blob (web). On native targets the stub reports failure and the caller shows
/// the honest result instead of pretending a file opened.
export 'pdf_open_stub.dart' if (dart.library.html) 'pdf_open_web.dart';
