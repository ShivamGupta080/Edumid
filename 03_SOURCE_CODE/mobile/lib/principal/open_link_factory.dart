/// Web vs native external-link opener.
///
/// On the web a `wa.me` / `tel:` intent is really launched in the browser (the
/// prototype's toast is only a mockup — the owner asked for the REAL intent).
/// On native targets the stub reports failure and the caller says so honestly
/// instead of pretending the intent opened.
export 'open_link_stub.dart' if (dart.library.html) 'open_link_web.dart';
