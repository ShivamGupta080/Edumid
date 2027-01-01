import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

/// EdumID mobile API client (M7). Talks to the NestJS backend /api/v1.
/// Security: role/authorization is decided server-side; the app never trusts
/// client-supplied role. The access token is held in memory; refresh token is
/// kept in secure storage in production.
///
/// Session persistence (D-021): tokens are mirrored to [SharedPreferences]
/// (localStorage on web, native prefs on Android/iOS) so an app restart or a
/// browser refresh does NOT log the user out. On startup call [restoreSession]
/// then [refreshSession] to re-validate server-side; if the refresh token is
/// revoked/expired the session clears and the user lands on login again.
class Api {
  static const _kAccess = 'session.accessToken';
  static const _kRefresh = 'session.refreshToken';
  static const _kRole = 'session.role';
  static const _kUserId = 'session.userId';
  static const _kClientId = 'session.clientId';

  Api({
    this.baseUrl = 'https://edumid-production.up.railway.app/api/v1',
    http.Client? client,
  }) : _client = client ?? http.Client();
  final String baseUrl;

  /// HTTP transport. Injectable so the 401 → refresh → retry path can be
  /// exercised by tests with `package:http/testing.dart` MockClient.
  final http.Client _client;
  String? _accessToken;
  String? _refreshToken;
  String? _cachedRole;
  String? _clientId;

  /// Absolute expiry of [_accessToken], decoded from its JWT `exp` claim (the
  /// backend signs 900 s tokens — auth.module.ts signOptions.expiresIn).
  DateTime? _accessExpiry;

  /// Proactive window: refresh BEFORE a call once the access token has under
  /// 3 min left (= the token is ~12 min old), so the UI never eats a 401.
  static const _proactiveWindow = Duration(minutes: 3);
  static const _accessFallbackTtl = Duration(minutes: 15);

  /// Single-flight gate — exactly one POST /auth/refresh in flight at a time;
  /// every concurrent 401 awaits the same future. Without it, refresh-token
  /// rotation turns a burst of 401s into a revoked-token logout.
  Completer<bool>? _refreshGate;

  /// True only when the server rejected the refresh token itself (revoked /
  /// expired) — the single case where the session is genuinely dead.
  bool _sessionRevoked = false;

  /// Shell hook fired when the session is hard-dead, so the app can route back
  /// to the login screen from any role surface.
  void Function()? onSessionExpired;

  /// The tenant/campus id carried by the session, if the backend returned one.
  String? get clientId => _clientId;

  /// The in-memory access token. Read by the driver trip's foreground service,
  /// which POSTs fixes from its OWN isolate (the UI isolate's token is not
  /// reachable from there).
  String? get accessToken => _accessToken;


  Map<String, String> get _auth => {
        'Content-Type': 'application/json',
        if (_accessToken != null) 'Authorization': 'Bearer $_accessToken',
      };

  void setToken(String token) {
    _accessToken = token;
    _noteTokenExpiry();
  }

  /// Record when the in-memory access token dies (JWT `exp`, else now+15 min).
  void _noteTokenExpiry() {
    final t = _accessToken;
    if (t == null || t.isEmpty) {
      _accessExpiry = null;
      return;
    }
    _accessExpiry = _jwtExpiry(t) ?? DateTime.now().add(_accessFallbackTtl);
  }

  /// Decode a JWT's `exp` claim (seconds since epoch). Null when the token is
  /// not a three-part JWT (e.g. an opaque test token).
  static DateTime? _jwtExpiry(String token) {
    try {
      final parts = token.split('.');
      if (parts.length != 3) return null;
      final payload = jsonDecode(
          utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))));
      if (payload is Map && payload['exp'] is num) {
        return DateTime.fromMillisecondsSinceEpoch(
            ((payload['exp'] as num) * 1000).round());
      }
    } catch (_) {
      // Not a readable JWT — caller falls back to the TTL default.
    }
    return null;
  }

  /// Mirror a successful login/refresh response to local storage. Fields the
  /// refresh response does not carry (it returns {accessToken, refreshToken,
  /// role, clientId} — no userId) keep their current value instead of being
  /// wiped with an empty string.
  Future<void> _persistSession(Map<String, dynamic> body) async {
    final p = await SharedPreferences.getInstance();
    _cachedRole = (body['role'] as String?) ?? _cachedRole;
    _clientId = (body['clientId'] as String?) ?? _clientId;
    final userId = (body['userId'] as String?) ?? p.getString(_kUserId);
    await p.setString(
        _kAccess, (body['accessToken'] as String?) ?? _accessToken ?? '');
    await p.setString(
        _kRefresh, (body['refreshToken'] as String?) ?? _refreshToken ?? '');
    await p.setString(_kRole, _cachedRole ?? '');
    await p.setString(_kUserId, userId ?? '');
    await p.setString(_kClientId, _clientId ?? '');
  }

  Future<void> _clearSession() async {
    _accessToken = null;
    _refreshToken = null;
    _cachedRole = null;
    _clientId = null;
    _accessExpiry = null;
    final p = await SharedPreferences.getInstance();
    await p.remove(_kAccess);
    await p.remove(_kRefresh);
    await p.remove(_kRole);
    await p.remove(_kUserId);
    await p.remove(_kClientId);
  }

  /// Load a persisted session into memory (no server call). Returns the role
  /// string if a session was found, or null if there is nothing to restore.
  Future<String?> restoreSession() async {
    final p = await SharedPreferences.getInstance().timeout(const Duration(seconds: 6));
    _accessToken = p.getString(_kAccess);
    _refreshToken = p.getString(_kRefresh);
    _cachedRole = p.getString(_kRole);
    _clientId = p.getString(_kClientId);
    _noteTokenExpiry();
    if ((_accessToken == null || _accessToken!.isEmpty) &&
        (_refreshToken == null || _refreshToken!.isEmpty)) {
      return null;
    }
    return _cachedRole;
  }

  /// Re-validate a restored session against the server (POST /auth/refresh,
  /// which rotates the refresh token). Returns the fresh role on success; on a
  /// hard failure (revoked/expired) the session clears and null is returned; on
  /// a network failure the cached session is kept (offline tolerance) and the
  /// cached role is returned.
  Future<String?> refreshSession() async {
    if (_refreshToken == null || _refreshToken!.isEmpty) return null;
    _sessionRevoked = false;
    final ok = await _refreshOnce();
    if (ok) return _cachedRole;
    // Hard failure: the server rejected the refresh token itself.
    if (_sessionRevoked) return null;
    // Network error — keep the cached session (works offline).
    return _cachedRole;
  }

  /// Silent resume check (app brought back to the foreground). Refreshes the
  /// access token when it is stale and returns false ONLY when the session is
  /// genuinely dead, so the shell can route to the login screen.
  Future<bool> validateSession() async {
    if (_refreshToken == null || _refreshToken!.isEmpty) return false;
    _sessionRevoked = false;
    final exp = _accessExpiry;
    final stale = exp == null ||
        !DateTime.now().isBefore(exp.subtract(_proactiveWindow));
    if (stale) {
      await _refreshOnce();
      if (_sessionRevoked) return false;
    }
    return true;
  }

  // ─── Session refresh (the access token lives only 900 s) ──────────────────
  //
  // The backend signs 15-minute access tokens (auth.module.ts:19) and rotates
  // the refresh token on every POST /auth/refresh. Without an in-app refresh,
  // every call after 15 minutes returns 401 and the user looks logged out.

  /// Single-flight refresh: one POST /auth/refresh at a time. Concurrent 401s
  /// await the same future — a second parallel refresh would present an
  /// already-rotated (revoked) token and kill the session.
  Future<bool> _refreshOnce() {
    final running = _refreshGate;
    if (running != null) return running.future;
    final gate = Completer<bool>();
    _refreshGate = gate;
    _doRefresh().then((ok) {
      _refreshGate = null;
      gate.complete(ok);
    }, onError: (_) {
      _refreshGate = null;
      gate.complete(false);
    });
    return gate.future;
  }

  Future<bool> _doRefresh() async {
    final rt = _refreshToken;
    if (rt == null || rt.isEmpty) return false;
    try {
      final r = await _client
          .post(
            Uri.parse('$baseUrl/auth/refresh'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'refreshToken': rt}),
          )
          .timeout(const Duration(seconds: 10));
      if (r.statusCode == 200) {
        final decoded = jsonDecode(r.body);
        if (decoded is Map) {
          final body = Map<String, dynamic>.from(decoded);
          _accessToken = _tokenString(body['accessToken']);
          _refreshToken = _tokenString(body['refreshToken']);
          // Never persist the raw field — a rotated token must be a STRING in
          // storage (shared_preferences_web JSON-decodes it on read).
          body['accessToken'] = _accessToken;
          body['refreshToken'] = _refreshToken;
          _noteTokenExpiry();
          await _persistSession(body);
          _sessionRevoked = false;
          return _accessToken != null && _accessToken!.isNotEmpty;
        }
        return false;
      }
      if (r.statusCode == 401 || r.statusCode == 400) {
        // The refresh token itself was rejected (revoked/expired/rotated) —
        // this is the ONLY case where the session is dead: clear it and tell
        // the shell to go back to login.
        await _clearSession();
        _sessionRevoked = true;
        onSessionExpired?.call();
      }
      // Any other status (5xx) — keep the session; the caller surfaces the
      // original response instead of logging the user out.
    } catch (_) {
      // Network/timeout — keep the session (offline tolerance).
    }
    return false;
  }

  /// Extract a token string from a response field that is *supposed* to be a
  /// string. `POST /auth/refresh` used to return `refreshToken` as the whole
  /// `{refreshToken, ttlSeconds}` object (backend auth.service.ts destructuring
  /// bug); an `as String?` cast then threw a TypeError that the outer catch
  /// swallowed, so a browser reload logged the user out. Accept both shapes so
  /// the session survives a rotation regardless of the backend's version.
  static String? _tokenString(Object? v) {
    if (v is String) return v.isEmpty ? null : v;
    if (v is Map) return _tokenString(v['refreshToken'] ?? v['token'] ?? v['accessToken']);
    return null;
  }

  /// Refresh ahead of time when the access token has under 3 minutes left, so
  /// a normal screen load never eats a 401.
  Future<void> _maybeProactiveRefresh() async {
    if (_refreshToken == null || _refreshToken!.isEmpty) return;
    final exp = _accessExpiry;
    if (exp == null) return;
    if (DateTime.now().isBefore(exp.subtract(_proactiveWindow))) return;
    await _refreshOnce();
  }

  /// Every authenticated call goes through here: proactive refresh, then one
  /// single-flight refresh + ONE retry on a 401.
  Future<http.Response> _send(
    String path,
    Future<http.Response> Function() call,
  ) async {
    // Auth endpoints (login/refresh/logout/signup) never trigger the refresh
    // lane — a 401 there is a credential problem, not an expired token.
    if (path.startsWith('/auth/')) return call();
    await _maybeProactiveRefresh();
    var r = await call();
    if (r.statusCode != 401) return r;
    final ok = await _refreshOnce();
    if (!ok) return r; // session dead or refresh unreachable — surface the 401
    return call();
  }

  Future<http.Response> _post(String path, Map<String, dynamic> body) => _send(
      path,
      () => _client.post(Uri.parse('$baseUrl$path'),
          headers: _auth, body: jsonEncode(body)));

  Future<http.Response> _put(String path, Map<String, dynamic> body) => _send(
      path,
      () => _client.put(Uri.parse('$baseUrl$path'),
          headers: _auth, body: jsonEncode(body)));

  Future<http.Response> _get(String path) =>
      _send(path, () => _client.get(Uri.parse('$baseUrl$path'), headers: _auth));

  /// Login. The backend resolves the role; this app never sends one (§13.5).
  /// Returns the parsed response ({accessToken, refreshToken, role, userId})
  /// on success, or null on failure. The bearer token is stored internally and
  /// the caller only reads [role] for UI routing — never the reverse.
  Future<Map<String, dynamic>?> login(String email, String password) async {
    final r = await _post('/auth/login', {'email': email, 'password': password});
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) {
        _accessToken = _tokenString(body['accessToken']);
        _refreshToken = _tokenString(body['refreshToken']);
        _noteTokenExpiry();
        _sessionRevoked = false;
        await _persistSession(Map<String, dynamic>.from(body));
        return Map<String, dynamic>.from(body);
      }
    }
    return null;
  }

  /// Login by identifier (mobile / email / user_id) — the backend resolves
  /// email vs mobile server-side, so a single field covers both (design: D-021).
  /// [schoolCode] is the campus authenticator for school-scoped accounts
  /// (matched case-insensitively server-side); [admissionNo] is optional and
  /// only validated for the `student` role on the account's own campus. Both
  /// are ignored for vendor/platform accounts. Same response shape as [login].
  /// Returns null on failure.
  Future<Map<String, dynamic>?> loginIdentifier(
    String identifier,
    String password, {
    String? schoolCode,
    String? admissionNo,
    String? vendorCode,
  }) async {
    final r = await _post('/auth/login', {
      'identifier': identifier,
      'password': password,
      if (schoolCode != null && schoolCode.trim().isNotEmpty)
        'schoolCode': schoolCode.trim(),
      if (admissionNo != null && admissionNo.trim().isNotEmpty)
        'admissionNo': admissionNo.trim(),
      if (vendorCode != null && vendorCode.trim().isNotEmpty)
        'vendorCode': vendorCode.trim(),
    });
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) {
        _accessToken = _tokenString(body['accessToken']);
        _refreshToken = _tokenString(body['refreshToken']);
        _noteTokenExpiry();
        _sessionRevoked = false;
        await _persistSession(Map<String, dynamic>.from(body));
        return Map<String, dynamic>.from(body);
      }
    }
    return null;
  }

  /// Activate teacher account via Principal-shared activation link.
  /// POST /auth/activate-link — body: { activationLink }.
  /// Returns {userId, roleKey, accessToken, refreshToken} on success, null on failure.
  Future<Map<String, dynamic>?> activateViaLink(String activationLink) async {
    final r = await _post('/auth/activate-link', {'activationLink': activationLink});
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) {
        _accessToken = _tokenString(body['accessToken']);
        _refreshToken = _tokenString(body['refreshToken']);
        _noteTokenExpiry();
        _sessionRevoked = false;
        await _persistSession(Map<String, dynamic>.from(body));
        return Map<String, dynamic>.from(body);
      }
    }
    return null;
  }

  /// Activate teacher account via QR code scanned from Principal's QR.
  /// POST /auth/verify-qr — body: { qrToken }.
  /// Returns {userId, roleKey, accessToken, refreshToken} on success, null on failure.
  Future<Map<String, dynamic>?> activateViaQr(String qrToken) async {
    final r = await _post('/auth/verify-qr', {'qrToken': qrToken});
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) {
        _accessToken = _tokenString(body['accessToken']);
        _refreshToken = _tokenString(body['refreshToken']);
        _noteTokenExpiry();
        _sessionRevoked = false;
        await _persistSession(Map<String, dynamic>.from(body));
        return Map<String, dynamic>.from(body);
      }
    }
    return null;
  }

  /// In-app school signup (owner ruling 2026-12-05) — Principal / Super
  /// Principal / Vice Principal. POST /auth/signup/school (public). Returns
  /// {requestId, status, nextStep} on success, null on failure. No account is
  /// created until the routed vendor approves.
  Future<Map<String, dynamic>?> signUpSchool({
    required String schoolName,
    required String schoolCode,
    required String email,
    required String password,
    String? adminName,
    String? phone,
    String? intendedRole,
    String? vendorCode,
  }) async {
    final r = await http.post(
      Uri.parse('$baseUrl/auth/signup/school'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'schoolName': schoolName,
        'schoolCode': schoolCode,
        'email': email,
        'password': password,
        if (adminName != null && adminName.isNotEmpty) 'adminName': adminName,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
        if (intendedRole != null && intendedRole.isNotEmpty)
          'intendedRole': intendedRole,
        if (vendorCode != null && vendorCode.isNotEmpty) 'vendorCode': vendorCode,
      }),
    );
    if (r.statusCode == 201) {
      final body = jsonDecode(r.body);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    return null;
  }

  /// Main Vendor queue: pending school signup requests (GET /school-signup).
  /// Returns the raw response; the caller reads the list. Null on failure.
  Future<List<dynamic>?> listSchoolSignups() async {
    final r = await _get('/school-signup');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is List) return body;
    }
    return null;
  }

  /// Main Vendor approves a school signup request (POST /school-signup/:id/approve).
  Future<Map<String, dynamic>?> approveSchoolSignup(String requestId) async {
    final r = await http.post(
      Uri.parse('$baseUrl/school-signup/$requestId/approve'),
      headers: _auth,
    );
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    return null;
  }

  /// Main Vendor rejects a school signup request (POST /school-signup/:id/reject).
  Future<Map<String, dynamic>?> rejectSchoolSignup(String requestId, {String? reason}) async {
    final r = await http.post(
      Uri.parse('$baseUrl/school-signup/$requestId/reject'),
      headers: _auth,
      body: jsonEncode({if (reason != null && reason.isNotEmpty) 'reason': reason}),
    );
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    return null;
  }

  /// Logout — revoke the refresh token server-side (`POST /auth/logout`, C61)
  /// and clear the local session. Best-effort: the local session clears even if
  /// the server call fails (the refresh token expires regardless).
  Future<void> logout() async {
    final rt = _refreshToken;
    _accessToken = null;
    _refreshToken = null;
    await _clearSession();
    if (rt == null) return;
    try {
      await http.post(Uri.parse('$baseUrl/auth/logout'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'refreshToken': rt}));
    } catch (_) {
      // best-effort — the server token is revoked by expiry anyway.
    }
  }

  /// Self-service password change (POST /auth/change-password, C61/§13.5).
  /// Verifies the current password server-side, enforces the §10.1 policy,
  /// revokes all sessions (forces re-login). Returns null on success, or a
  /// user-facing error message string on failure.
  Future<String?> changePassword(String currentPassword, String newPassword) async {
    final r = await _post('/auth/change-password', {
      'currentPassword': currentPassword,
      'newPassword': newPassword,
    });
    if (r.statusCode == 200) return null;
    try {
      final body = jsonDecode(r.body);
      if (body is Map) {
        final msg = body['message'];
        if (msg is String && msg.isNotEmpty) return msg;
        final code = body['code'];
        if (code is String) return code;
      }
    } catch (_) {
      // fall through to the generic message.
    }
    return 'Password change failed (${r.statusCode})';
  }

  /// Update the signed-in user's own display name (P-171). Returns null on
  /// success, or a user-facing error message string on failure.
  Future<String?> updateProfile(String fullName) async {
    final r = await _patch('/auth/profile', {'fullName': fullName});
    if (r.statusCode == 200) return null;
    try {
      final body = jsonDecode(r.body);
      if (body is Map) {
        final msg = body['message'];
        if (msg is String && msg.isNotEmpty) return msg;
        final code = body['code'];
        if (code is String) return code;
      }
    } catch (_) {
      // fall through to the generic message.
    }
    return 'Profile update failed (${r.statusCode})';
  }

  /// Fetch the student roster for a client (tenant-scoped server-side).
  Future<List<dynamic>> students(String clientId) async {
    final r = await _get('/clients/$clientId/students');
    if (r.statusCode == 200) {
      return (jsonDecode(r.body) as Map)['data'] as List<dynamic>;
    }
    throw Exception('students ${r.statusCode}');
  }

  /// School dashboard summary for the caller's own school. Client-scoped —
  /// the JWT carries the client id; the backend resolves the school itself.
  /// GET /school/overview -> the `data` map
  /// ({schoolName, schoolCode, academicYear, counts{students,staff,classes},
  /// attendanceToday{present,absent,total}|null, pendingProofs}).
  Future<Map<String, dynamic>> schoolOverview() async {
    final r = await _get('/school/overview');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('schoolOverview ${r.statusCode}');
  }

  /// The caller's OWN digital V-card (student OR staff). Client-scoped —
  /// the backend mints a fresh card token for the logged-in user and returns
  /// the person's live data + the school's selected design + the encrypted
  /// share URL. GET /identity/my-vcard -> `data`
  /// ({kind, token, url, person:{id,name,role,...}, school:{name,profile,...}}).
  Future<Map<String, dynamic>> myVcard() async {
    final r = await _get('/identity/my-vcard');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('myVcard ${r.statusCode}');
  }

  /// Report-group breakdowns for the report drill (K). Client-scoped.
  /// GET /school/reports -> `data.groups`
  /// {student:[{classId,className,count}], teacher:[{id,name,roleName,classes}],
  ///  attendance:[{classId,className,present,absent,total}], idcard:[]}.
  Future<Map<String, dynamic>> schoolReports() async {
    final r = await _get('/school/reports');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('schoolReports ${r.statusCode}');
  }

  /// REAL report file (C28 — exports need explicit permission + audit).
  /// GET /school/reports/export?format=csv -> raw CSV text (Content-Type
  /// text/csv). Throws on 403 (no report.view_scoped) or any non-200.
  Future<String> exportSchoolReportsCsv() async {
    final r = await _get('/school/reports/export?format=csv');
    if (r.statusCode == 200) return r.body;
    throw Exception('exportSchoolReportsCsv ${r.statusCode}');
  }

  /// ONE student's full record — GET /school/students/:id (BW2 detail read).
  /// The roster projection deliberately omits parent contacts / DOB / address
  /// (C28/§15.4), so the tracker's DETAIL card reads this endpoint for the
  /// contact fields + the tel:/wa.me/sms: actions. Empty-not-leak on a foreign
  /// id (404). Throws on non-200 — never a silent empty map.
  Future<Map<String, dynamic>> schoolStudent(String id) =>
      _schoolMap('/school/students/$id');

  /// Full roster of the caller's own school. Client-scoped server-side.
  /// GET /school/students -> the `data` list
  /// ({id, admissionNo, fullName, rollNo, gender, guardian, bloodGroup, status,
  ///  classId, className}); `unassigned:true` returns only students with no class.
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    final r = await _get('/school/students${unassigned ? '?unassigned=1' : ''}');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
    }
    throw Exception('schoolStudents ${r.statusCode}');
  }

  /// Release a student's card data for printing (P1-4). Sets
  /// `print_release_status='sent'` and records `sent_for_printing_at=now()`.
  /// POST /school/students/:id/send-print -> the `data` map
  /// ({id, print_release_status}). Permission `student.card.send_print`.
  Future<Map<String, dynamic>> sendForPrinting(String studentId) async {
    final r = await _post('/school/students/$studentId/send-print', {});
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return data.cast<String, dynamic>();
      return <String, dynamic>{};
    }
    throw Exception('sendForPrinting ${r.statusCode}');
  }

  /// One student's tracking summary + chronological audit timeline (G3).
  /// GET /school/students/:id/tracking -> the `data` map
  /// ({id, admissionNo, fullName, rollNo, status, className, projectName,
  ///  printReleaseStatus, cardStage{...}, timeline[{type, at, actor, qty, note}]}).
  Future<Map<String, dynamic>> studentTracking(String studentId) async {
    final r = await _get('/school/students/$studentId/tracking');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('studentTracking ${r.statusCode}');
  }

  /// BW3 item 3 — POST /school/students/:id/parent-link `{expiresInDays?}`:
  /// mints the signed, expiring parent-profile link for ONE student of the
  /// caller's OWN school (school-data.controller.ts:224, service :2647).
  /// Returns `{token, url, expiresAt, studentId, studentName}`; a student with
  /// no parent contact on file answers 409 PARENT_CONTACT_MISSING — surfaced
  /// here with the server message, never a fabricated token.
  Future<Map<String, dynamic>> studentParentLink(String studentId,
          {int expiresInDays = 7}) async {
    const path = '/school/students';
    try {
      return await _schoolPost('$path/$studentId/parent-link',
          <String, dynamic>{'expiresInDays': expiresInDays});
    } on Exception catch (e) {
      // Surface the server's own reason (e.g. 409 PARENT_CONTACT_MISSING) —
      // never a fabricated token, never a swallowed failure.
      throw Exception(
          e.toString().replaceFirst('Exception: ', '').replaceFirst(
              '$path/$studentId/parent-link ', ''));
    }
  }

  /// BW3 item 2 — PATCH /school/students/:id/lock `{locked, reason?}`:
  /// "Prevent further edits once verified" (school-data.controller.ts:216,
  /// service :2581). Returns `{id, locked, lockedAt, lockedBy, message}`. Once
  /// locked, PATCH /school/students/:id answers 409 PROFILE_LOCKED.
  Future<Map<String, dynamic>> setStudentProfileLock(String studentId,
      bool locked,
      {String? reason}) async {
    final r = await _patch('/school/students/$studentId/lock', <String, dynamic>{
      'locked': locked,
      if (reason != null && reason.isNotEmpty) 'reason': reason,
    });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw Exception('setStudentProfileLock ${r.statusCode} ${_errText(r)}');
  }

  /// Push offline-collected records (idempotent upsert, C43/C68).
  Future<List<dynamic>> syncStudents(String clientId, List<Map<String, dynamic>> records) async {
    final r = await _post('/sync/students', {'client_id': clientId, 'records': records});
    if (r.statusCode == 200) {
      return (jsonDecode(r.body) as Map)['results'] as List<dynamic>;
    }
    throw Exception('sync ${r.statusCode}');
  }

  Future<http.Response> _patch(String path, Map<String, dynamic> body) => _send(
      path,
      () => _client.patch(Uri.parse('$baseUrl$path'),
          headers: _auth, body: jsonEncode(body)));
  Future<http.Response> _delete(String path) => _send(
      path, () => _client.delete(Uri.parse('$baseUrl$path'), headers: _auth));

  /// Generic `{data: ...}` list getter for a client-scoped school collection.
  Future<List<dynamic>> _schoolList(String path) async {
    final r = await _get(path);
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception('$path ${r.statusCode}');
  }

  /// Generic `{data: ...}` map getter for a client-scoped school resource.
  Future<Map<String, dynamic>> _schoolMap(String path) async {
    final r = await _get(path);
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('$path ${r.statusCode}');
  }

  /// POST to a client-scoped school resource; returns the created `data` map.
  Future<Map<String, dynamic>> _schoolPost(
      String path, Map<String, dynamic> body) async {
    final r = await _post(path, body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  String _errText(http.Response r) {
    try {
      final b = jsonDecode(r.body);
      final m = b is Map ? (b['message'] ?? b['error'] ?? '') : '';
      return m.toString();
    } catch (_) {
      return '';
    }
  }

  /// DELETE a client-scoped school resource; returns true on 2xx.
  Future<bool> _schoolDelete(String path) async {
    final r = await _delete(path);
    if (r.statusCode >= 200 && r.statusCode < 300) return true;
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  /// Teachers of the caller's own school.
  /// GET /school/teachers -> [{id,fullName,email,phone,status}]
  Future<List<dynamic>> schoolTeachers() => _schoolList('/school/teachers');

  /// POST /school/teachers -> {data:{id,...}} (password hashed server-side).
  Future<Map<String, dynamic>> createTeacher(Map<String, dynamic> body) =>
      _schoolPost('/school/teachers', body);

  /// Staff of the caller's own school. GET /school/staff.
  Future<List<dynamic>> schoolStaff() => _schoolList('/school/staff');

  /// POST /school/staff -> {data:{id,...}}.
  Future<Map<String, dynamic>> createStaff(Map<String, dynamic> body) =>
      _schoolPost('/school/staff', body);

  /// Classes of the caller's own school. GET /school/classes ->
  /// [{id,name,classScope,studentCount}]; `deleted:true` returns the Deleted
  /// Classes section [{id,name,classScope,deletedAt,deletedBy,restoredAt,restoredBy}].
  Future<List<dynamic>> schoolClasses({bool deleted = false}) =>
      _schoolList('/school/classes${deleted ? '?deleted=1' : ''}');

  /// Impact assessment BEFORE class deletion. GET /school/classes/:id/impact ->
  /// {id, studentCount}.
  Future<Map<String, dynamic>> classImpact(String id) =>
      _schoolMap('/school/classes/$id/impact');

  /// POST /school/classes/:id/restore -> {data:{id,name,classScope}}.
  /// Never touches student assignments.
  Future<Map<String, dynamic>> restoreClass(String id) =>
      _schoolPost('/school/classes/$id/restore', {});

  /// POST /school/students/assign — bulk reassign students to a class.
  Future<Map<String, dynamic>> assignStudents(
          List<String> studentIds, String classId) =>
      _schoolPost('/school/students/assign',
          {'studentIds': studentIds, 'classId': classId});

  /// PATCH /school/teachers/:id/classes — set a teacher's assigned classes (replace).
  Future<Map<String, dynamic>> assignTeacherClasses(
          String id, List<String> classIds) =>
      _schoolPatch('/school/teachers/$id/classes', {'classIds': classIds});

  /// POST /school/classes -> {data:{id,...}}.
  Future<Map<String, dynamic>> createClass(Map<String, dynamic> body) =>
      _schoolPost('/school/classes', body);

  /// PATCH /school/classes/:id -> {data:{id,name,classScope}}.
  Future<Map<String, dynamic>> updateClass(
          String id, Map<String, dynamic> body) =>
      _schoolPatch('/school/classes/$id', body);

  /// DELETE /school/classes/:id -> true (soft-deleted).
  Future<bool> deleteClass(String id) => _schoolDelete('/school/classes/$id');

  /// Proofs of the caller's own school. GET /school/proofs.
  Future<List<dynamic>> schoolProofs() => _schoolList('/school/proofs');

  /// Principal sign-off on a proof. POST /school/proofs/:proofId/sign-off.
  /// Client-scoped, `proof.approve` permission (C89 gate). Returns the
  /// updated proof record; throws on non-2xx.
  Future<Map<String, dynamic>> signOffProof(String proofId) async {
    final r = await _post('/school/proofs/$proofId/sign-off', {});
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('signOffProof ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body) as Map<String, dynamic>;
    return (j['data'] as Map?)?.cast<String, dynamic>() ?? j;
  }

  /// P-141 Principal bulk sign-off. POST /school/proofs/bulk-sign-off with
  /// { proofIds: [...] }. Each proof is validated + audited individually (C36);
  /// returns { total, approved: [...], skipped: [...], rejected: [...] }.
  /// Throws on non-2xx.
  Future<Map<String, dynamic>> bulkSignOffProof(List<String> proofIds) async {
    final r = await _post('/school/proofs/bulk-sign-off', { 'proofIds': proofIds });
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('bulkSignOffProof ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body) as Map<String, dynamic>;
    return (j['data'] as Map?)?.cast<String, dynamic>() ?? j;
  }

  // ─── R-2 approval delegation ledger (C36/C88) ──────────────────────────────

  /// GET /school/delegations — the R-2 delegation ledger for the caller's
  /// campus (school-proof.controller.ts, `@RequireScope('client')` + the
  /// service's grantor-role gate D-97). Rows:
  /// {id, principal_id, delegate_id, authority, client_id, is_active,
  ///  granted_at, revoked_at, expires_at, delegate_name, principal_name}.
  Future<List<dynamic>> schoolDelegations() => _schoolList('/school/delegations');

  /// POST /school/delegations — grant one delegable C88 authority
  /// (proof.approve | attendance.override | complaint.close |
  /// delivery.coordinate) to a VP/Coordinator of the caller's own campus.
  /// GrantDelegationDto {delegate_id, authority, client_id?, expires_at?}.
  Future<Map<String, dynamic>> grantSchoolDelegation({
    required String delegateId,
    required String authority,
    String? clientId,
    String? expiresAt,
  }) =>
      _schoolPost('/school/delegations', {
        'delegate_id': delegateId,
        'authority': authority,
        if (clientId != null && clientId.isNotEmpty) 'client_id': clientId,
        if (expiresAt != null && expiresAt.isNotEmpty) 'expires_at': expiresAt,
      });

  /// POST /school/delegations/:id/revoke — revoke a delegation (the next
  /// request from the delegate is denied; audited `delegation.revoked`).
  Future<Map<String, dynamic>> revokeSchoolDelegation(String id) =>
      _schoolPost('/school/delegations/$id/revoke', {});

  /// Notices of the caller's own school. GET /school/notices -> [{id,title,body,createdAt}].
  Future<List<dynamic>> schoolNotices() => _schoolList('/school/notices');

  /// POST /school/notices -> {data:{id,...}}.
  Future<Map<String, dynamic>> createNotice(Map<String, dynamic> body) =>
      _schoolPost('/school/notices', body);

  /// POST /school/notices/asset — multipart upload of a notice attachment
  /// (image / pdf / voice). Returns {assetId, name, type, size}.
  Future<Map<String, dynamic>> uploadNoticeAsset(
      Uint8List bytes, String filename, String type) async {
    final req = http.MultipartRequest(
        'POST', Uri.parse('$baseUrl/school/notices/asset'));
    req.headers.addAll(_auth);
    req.fields['type'] = type;
    req.files.add(http.MultipartFile.fromBytes(
      'file',
      bytes,
      filename: filename,
    ));
    final r = await http.Response.fromStream(await req.send());
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('uploadNoticeAsset ${r.statusCode} ${_errText(r)}');
  }

  /// PATCH /school/notices/read-all -> {data:{marked:N}}. Marks all of the
  /// caller's own school notices as read (migration 0028). Throws on non-2xx.
  Future<Map<String, dynamic>> markAllNoticesRead() async {
    final r = await _patch('/school/notices/read-all', {});
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('markAllNoticesRead ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body) as Map<String, dynamic>;
    return (j['data'] as Map?)?.cast<String, dynamic>() ?? j;
  }

  /// PATCH /school/notices/:id/read -> {data:{id,readAt}}. Marks ONE of the
  /// caller's own school notices read (migration 0028). Throws on non-2xx.
  Future<Map<String, dynamic>> markNoticeRead(String id) async {
    final r = await _patch('/school/notices/$id/read', {});
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('markNoticeRead ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body) as Map<String, dynamic>;
    return (j['data'] as Map?)?.cast<String, dynamic>() ?? j;
  }

  /// GET /school/notices/asset/:assetId -> the raw attachment bytes. The route
  /// is tenant-scoped (asset must belong to a notice in the caller's own
  /// school). Returns the bytes so the app can view an image, open a PDF or
  /// play a voice recording in-app without exposing the asset URL.
  Future<Uint8List> fetchNoticeAssetBytes(String assetId) async {
    final r = await _get('/school/notices/asset/${Uri.encodeComponent(assetId)}');
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('notice asset ${r.statusCode} ${_errText(r)}');
    }
    return r.bodyBytes;
  }

  /// Complaints of the caller's own school. GET /school/complaints.
  Future<List<dynamic>> schoolComplaints() => _schoolList('/school/complaints');

  /// GET /school/projects — the school's design projects (master designs, incl.
  /// global ones). Client-scoped. Feeds the Design Studio projects step.
  Future<List<dynamic>> schoolProjects() => _schoolList('/school/projects');

  /// GET /school/projects/:id/stages — BW2 studio read (matrix row 3). The
  /// backend answers per prototype step: `stages[{key,label,status,count?,
  /// mapped?,reason?}]` + `history[]`; `status:'not_available'` carries the
  /// reason a step has no school-scoped source (never a fake count). The
  /// envelope `meta` (stagesAvailable / stagesTotal / note) is folded in under
  /// `_meta` so the screen can name coverage honestly.
  Future<Map<String, dynamic>> projectStages(String projectId) async {
    final r = await _get('/school/projects/$projectId/stages');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      final meta = body is Map ? body['meta'] : null;
      if (data is Map) {
        return <String, dynamic>{
          ...Map<String, dynamic>.from(data),
          '_meta': meta is Map ? Map<String, dynamic>.from(meta) : <String, dynamic>{},
        };
      }
    }
    throw Exception('projectStages ${r.statusCode}');
  }

  /// GET /projects — cross-campus project READ for Owner / Super Principal
  /// (ODR-3: multi-campus consolidation). The backend ABAC gate
  /// (campus.read + RequireScopeAny('platform','campus')) scopes the rows per
  /// role: super_admin → ALL, super_principal → ALL their user_campuses,
  /// everyone else → 403. Feeds the Owner/SP cross-campus Projects screen.
  Future<List<dynamic>> listProjects() => _schoolList('/projects');

  /// GET /school/attendance-trend?days=14 — day-by-day present/absent/late for
  /// the school (client-scoped). Feeds the home attendance-trend chart.
  Future<List<dynamic>> schoolAttendanceTrend({int days = 14}) =>
      _schoolList('/school/attendance-trend?days=$days');

  /// LIVE GPS — latest fix per driver for the caller's school. Client-scoped.
  /// GET /transport/locations -> `data` list
  /// ({id,name,driver_code,vehicle,route,status,gps_enabled,lat,lng,speed,
  ///   heading,ts,stale}). Poll this for live bus movement on the map.
  Future<List<dynamic>> transportLocations() => _schoolList('/transport/locations');

  /// GET /transport/live/me — the caller's OWN bus, LIVE (owner request
  /// 2026-12-21). Parent → `{data:[row…]}` (one row per ward); student →
  /// `{data:{row}|null, meta:{available,reason}}`. Each row carries the honest
  /// `status` (`active|stale|no_signal`), route/vehicle/driver identity, the
  /// latest REAL `fix` (null unless fresh — never a fabricated coordinate),
  /// route `stops`, `etaSeconds` and the school point. Backend:
  /// `transport.controller.ts` `@Get('live/me')` → `transport.service.ts liveMe`.
  Future<Map<String, dynamic>> transportLiveMe() async {
    final r = await _get('/transport/live/me');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    throw Exception('/transport/live/me ${r.statusCode} ${_errText(r)}');
  }

  /// GET /transport/live — the school authority's fleet overview (one row per
  /// ACTIVE trip: vehicle/route/driver/studentCount/lastFix/stale). Campus
  /// scoped by the BACKEND (`resolveReadCampuses`): school_admin and
  /// vice_principal see their own campus, super_principal its `user_campuses`.
  /// Returns the whole `{data:[…]}` envelope.
  Future<Map<String, dynamic>> transportLiveFleet() => _sectionMap('/transport/live');

  /// Report a live GPS fix for a driver (driver device / demo simulator).
  /// POST /transport/locations {driverId,lat,lng,speed,heading}.
  Future<Map<String, dynamic>> reportDriverLocation(String driverId, double lat,
          double lng, {double? speed, double? heading}) async =>
      _schoolPost('/transport/locations', {
        'driverId': driverId,
        'lat': lat,
        'lng': lng,
        if (speed != null) 'speed': speed,
        if (heading != null) 'heading': heading,
      });

  // ---------------- Design / Pre-Press (vendor designer, C15) ----------------
  // The `designer` role is VENDOR-scoped (migration 0032 granted it these keys).
  // Note the `/api/...` path segment: the design module mounts under the global
  // api/v1 prefix AND its own `api/` segment -> api/v1/api/....

  /// GET /api/designs — the designer's master designs (+ latest revision).
  Future<List<dynamic>> listDesigns() => _schoolList('/api/designs');

  /// POST /api/designs — create a master design (design.create).
  Future<Map<String, dynamic>> createDesign({
    required String name,
    String? product,
    String? category,
    num? cardWmm,
    num? cardHmm,
    String? orientation,
    Object? designJson,
  }) =>
      _schoolPost('/api/designs', {
        'name': name,
        if (product != null) 'product': product,
        if (category != null) 'category': category,
        if (cardWmm != null) 'card_w_mm': cardWmm,
        if (cardHmm != null) 'card_h_mm': cardHmm,
        if (orientation != null) 'orientation': orientation,
        if (designJson != null) 'design_json': designJson,
      });

  /// POST /api/designs/:id/revisions — publish a new revision (freeze, BR-073).
  Future<Map<String, dynamic>> publishRevision(String designId,
          {Object? designJson}) =>
      _schoolPost('/api/designs/$designId/revisions', {
        if (designJson != null) 'design_json': designJson,
      });

  /// POST /api/batches — print a LOCKED proof into a production batch.
  Future<Map<String, dynamic>> createBatch({
    required String proofId,
    int? sheetCount,
    int? cardCount,
  }) =>
      _schoolPost('/api/batches', {
        'proof_id': proofId,
        if (sheetCount != null) 'sheet_count': sheetCount,
        if (cardCount != null) 'card_count': cardCount,
      });

  /// POST /api/batches/:id/release — release a batch to production (after QC).
  Future<Map<String, dynamic>> releaseBatch(String batchId) =>
      _schoolPost('/api/batches/$batchId/release', {});

  /// POST /api/designs/:id/change-requests — raise a change request (A-32).
  Future<Map<String, dynamic>> raiseChangeRequest(String designId,
          String reason,
          {String? scope}) =>
      _schoolPost('/api/designs/$designId/change-requests', {
        'reason': reason,
        if (scope != null) 'scope': scope,
      });

  /// POST /api/change-requests/:id/decide — approve/reject a change request (A-33).
  Future<Map<String, dynamic>> decideChangeRequest(
          String changeId, String decision) =>
      _schoolPost('/api/change-requests/$changeId/decide',
          {'decision': decision});

  /// GET /api/batches — the vendor's print batches (production queue).
  Future<List<dynamic>> listBatches() => _schoolList('/api/batches');

  /// GET /api/change-requests — post-lock change control list.
  Future<List<dynamic>> listChangeRequests() =>
      _schoolList('/api/change-requests');

  /// POST /api/jobs — enqueue a background job (render/export/...).
  Future<Map<String, dynamic>> enqueueJob(String jobType, {Object? payload}) =>
      _schoolPost('/api/jobs', {
        'job_type': jobType,
        if (payload != null) 'payload': payload,
      });

  /// PATCH /school/complaints/:id {status} -> {data:{...}}.
  Future<Map<String, dynamic>> updateComplaintStatus(
          String id, String status) =>
      _schoolPatch('/school/complaints/$id', {'status': status});

  Future<Map<String, dynamic>> _schoolPatch(
          String path, Map<String, dynamic> body) async {
    final r = await _patch(path, body);
    if (r.statusCode == 200) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  /// POST /school/students -> {data:{id,...}}.
  Future<Map<String, dynamic>> createStudent(Map<String, dynamic> body) =>
      _schoolPost('/school/students', body);

  /// PATCH /school/students/:id -> {data:{...}}.
    /// Persists whitelisted field changes from TeacherEditProfileScreen.
    Future<Map<String, dynamic>> updateStudent(
          String id, Map<String, dynamic> body) =>
      _schoolPatch('/school/students/$id', body);

  // ─── §6.5 OTP login ──────────────────────────────────────────────────────

  /// POST /auth/otp/login/request {identifier[, schoolCode, admissionNo]} —
  /// neutral on unknown identifier. Returns the parsed body (e.g. {sent,
  /// expiresIn, devCode}) or null on failure.
  Future<Map<String, dynamic>?> loginOtpRequest(
    String identifier, {
    String? schoolCode,
    String? admissionNo,
    String? vendorCode,
  }) async {
    final r = await _post('/auth/otp/login/request', {
      'identifier': identifier,
      if (schoolCode != null && schoolCode.trim().isNotEmpty)
        'schoolCode': schoolCode.trim(),
      if (admissionNo != null && admissionNo.trim().isNotEmpty)
        'admissionNo': admissionNo.trim(),
      if (vendorCode != null && vendorCode.trim().isNotEmpty)
        'vendorCode': vendorCode.trim(),
    });
    if (r.statusCode == 200) {
      final b = jsonDecode(r.body);
      if (b is Map) return Map<String, dynamic>.from(b);
    }
    return null;
  }

  /// POST /auth/otp/login/verify {identifier, otp[, schoolCode, admissionNo]}
  /// — same backend checks as password login. On success stores the access +
  /// refresh tokens, persists the session (D-021) and returns the body
  /// ({accessToken, refreshToken, role, userId}).
  Future<Map<String, dynamic>?> loginOtpVerify(
    String identifier,
    String otp, {
    String? schoolCode,
    String? admissionNo,
    String? vendorCode,
  }) async {
    final r = await _post('/auth/otp/login/verify', {
      'identifier': identifier,
      'otp': otp,
      if (schoolCode != null && schoolCode.trim().isNotEmpty)
        'schoolCode': schoolCode.trim(),
      if (admissionNo != null && admissionNo.trim().isNotEmpty)
        'admissionNo': admissionNo.trim(),
      if (vendorCode != null && vendorCode.trim().isNotEmpty)
        'vendorCode': vendorCode.trim(),
    });
    if (r.statusCode == 200) {
      final b = jsonDecode(r.body);
      if (b is Map) {
        final body = Map<String, dynamic>.from(b);
        _accessToken = _tokenString(body['accessToken']);
        _refreshToken = _tokenString(body['refreshToken']);
        body['accessToken'] = _accessToken;
        body['refreshToken'] = _refreshToken;
        _noteTokenExpiry();
        _sessionRevoked = false;
        await _persistSession(body);
        return body;
      }
    }
    return null;
  }

  // ─── Staff gate / bus (client-scoped) ─────────────────────────────────────

  /// POST /staff/gate-scan (GateScanDto) — record + audit an entry/exit scan.
  Future<Map<String, dynamic>> gateScan(Map<String, dynamic> body) =>
      _schoolPost('/staff/gate-scan', body);

  /// GET /staff/bus-manifest/:routeId — boarding checklist (read-only).
  /// The backend returns {data:{route_id, students:[...]}}; we surface the
  /// student rows, which is what the checklist screen renders.
  Future<List<dynamic>> busManifest(String routeId) async {
    final data = await _schoolMap('/staff/bus-manifest/$routeId');
    final students = data['students'];
    return students is List ? students : const [];
  }

  // ─── Attendance (C16/C34) — daily class marking + audited override ────────

  /// POST /attendance/bulk — Class Teacher bulk-marks ONE class for a date
  /// (daily; `period` omitted) or a period. Body matches BulkMarkDto:
  /// {class_id, att_date (YYYY-MM-DD), period?, marks:[{student_id,status}...]}
  /// Idempotent upsert server-side. A class the caller is not assigned to is
  /// rejected with 403/404 (C16) — surfaced to the UI, never faked.
  Future<Map<String, dynamic>> bulkAttendance(Map<String, dynamic> body) =>
      _schoolPost('/attendance/bulk', body);

  /// POST /attendance/scan — QR-scan attendance from a student's digital vcard
  /// / ID-card token. `token` is the same HMAC identity token minted by
  /// /student/id-card and surfaced by the vCard QR (C13/C24). Body matches
  /// ScanMarkDto: {token, att_date?, period?, status?} — status defaults to
  /// `present` server-side. Idempotent upsert; a token outside the caller's
  /// assigned classes is 403 (C16).
  Future<Map<String, dynamic>> attendanceScan(String token,
          {String? attDate, int? period, String? status}) =>
      _schoolPost('/attendance/scan', {
        'token': token,
        if (attDate != null) 'att_date': attDate,
        if (period != null) 'period': period,
        if (status != null) 'status': status,
      });

  /// POST /attendance/face — face-capture attendance (C16/C34). `photo` is a
  /// data-URL / base64 image from the device camera (the proof); the backend
  /// writes it under `uploads/face/` and upserts the student's attendance row
  /// as present. Body matches ScanFaceDto: {student_id, photo, att_date?}.
  Future<Map<String, dynamic>> attendanceFace(String studentId, String photo,
          {String? attDate}) =>
      _schoolPost('/attendance/face', {
        'student_id': studentId,
        'photo': photo,
        if (attDate != null) 'att_date': attDate,
      });

  /// POST /attendance/face-recognize — group-photo attendance (C16/C34).
  /// One or two photos of the whole class: every face is detected, matched
  /// against the enrolled students' profile photos and marked present.
  /// Body matches RecognizeFaceDto: {photo, att_date?}.
  Future<Map<String, dynamic>> attendanceFaceRecognize(String photo,
          {String? attDate}) =>
      _schoolPost('/attendance/face-recognize', {
        'photo': photo,
        if (attDate != null) 'att_date': attDate,
      });

  /// GET /attendance/summary — present/absent/late counts within the caller's
  /// scope. [query] keys map to AttendanceSummaryQuery:
  /// {class_id?, att_date?, date_from?, date_to?}. Query params are appended
  /// inline (the GET helpers take a path). Returns the `data` map
  /// ({scope, att_date, classes:[{class_id,class_name,present,absent,late,total}]}).
  Future<Map<String, dynamic>> attendanceSummary(Map<String, dynamic> query) {
    final qs = query.entries
        .where((e) => e.value != null && '${e.value}'.trim().isNotEmpty)
        .map((e) => '${Uri.encodeQueryComponent(e.key)}='
            '${Uri.encodeQueryComponent('${e.value}'.trim())}')
        .join('&');
    final path =
        qs.isEmpty ? '/attendance/summary' : '/attendance/summary?$qs';
    return _schoolMap(path);
  }

  /// GET /attendance/roster/:classId — the roster of ONE class the caller may
  /// mark (C16). The backend returns {data:[...]} where the rows carry ONLY
  /// identification fields (id, admissionNo, rollNo, fullName, status) per C28
  /// (no parent PII). Unwraps the `data` list.
  Future<List<dynamic>> attendanceRoster(String classId) async {
    final r = await _get('/attendance/roster/$classId');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception('attendance/roster/$classId ${r.statusCode} ${_errText(r)}');
  }

  /// PATCH /attendance/:id/override — Principal audited override (C16).
  /// Body matches OverrideAttendanceDto: {status, override_reason} (the reason
  /// key is `override_reason` per the backend DTO, not `reason`). Records the
  /// previous value, new value, reason and timestamp server-side.
  Future<Map<String, dynamic>> overrideAttendance(
          String id, Map<String, dynamic> body) =>
      _schoolPatch('/attendance/$id/override', body);

  /// GET /attendance/records?class_id=&att_date= — per-student attendance rows
  /// for ONE class + date (C16/C34). Scope is the same as the roster: a
  /// school-wide (Principal) caller gets every row of their own school's class;
  /// an unassigned caller is rejected server-side (403). Each row carries only
  /// identification + the mark: {studentId, admissionNo, rollNo, fullName,
  /// status (null = unmarked), attendanceId (null = no record yet),
  /// previousStatus, overriddenBy, overriddenAt, overrideReason}. Unwraps the
  /// `data` list like [busManifest].
  Future<List<dynamic>> attendanceRecords(
      {required String classId, required String attDate}) async {
    final path = '/attendance/records?class_id='
        '${Uri.encodeQueryComponent(classId)}'
        '&att_date=${Uri.encodeQueryComponent(attDate)}';
    final r = await _get(path);
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception('attendance/records ${r.statusCode} ${_errText(r)}');
  }

  // ─── Profile + Settings (C59) ─────────────────────────────────────────────

  /// GET /school/profile — the caller's own profile: {id, fullName, email,
  /// phone, status, schoolName, schoolCode} (fills the Profile screen's live
  /// fields; DOB/address/designation have no column and stay sample).
  Future<Map<String, dynamic>> schoolProfile() => _schoolMap('/school/profile');

  /// §13 context / membership list for the signed-in account (GET /auth/contexts).
  /// For the Super Principal this is the campus list it oversees: each school
  /// membership ({membershipId, role, contextType:'school', contextId,
  /// contextName, schoolCode, status, canEnter}). The campus gate uses this to
  /// discover the REAL campuses server-side — never a client-side sample list.
  /// Provably maps to GET /auth/contexts (verified 200 for super_principal).
  Future<List<dynamic>> schoolContexts() async {
    final r = await _get('/auth/contexts');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['memberships'] : null;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception('schoolContexts ${r.statusCode}');
  }

  // ─── Bulk upload wizard (M3) — ONE shared screen for ALL school-side roles.
  // Maps 1:1 to the backend `bulk-import` module (BULK_UPLOAD_CONTRACT.md):
  //   GET  /bulk-import/fields?section=&campusId=      → field list + synonyms
  //   POST /bulk-import/preview   {section,rows,mapping,options} → cleaned rows
  //   POST /bulk-import/commit    {... ,decisions,idempotencyKey} → batch result
  //   GET  /bulk-import/batches?campusId=              → history (last 50)
  //   GET  /bulk-import/skipped-report/:batchId        → text/csv download
  // Role + campus + vendor scope is enforced server-side on every call; the
  // app never decides role/permission (SHARED SCREEN RULE).

  /// GET /bulk-import/fields — the section's Form-Settings fields + synonyms.
  Future<Map<String, dynamic>> bulkImportFields(
      String section, {String? campusId}) async {
    final q = (campusId != null && campusId.isNotEmpty)
        ? '&campusId=${Uri.encodeQueryComponent(campusId)}'
        : '';
    final r = await _get('/bulk-import/fields?section=$section$q');
    if (r.statusCode == 200) {
      final b = jsonDecode(r.body);
      if (b is Map) return Map<String, dynamic>.from(b);
    }
    throw Exception(
        'bulk-import/fields ${r.statusCode} ${_errText(r)}');
  }

  /// POST /bulk-import/preview — cleaned rows + statuses + notes (no writes).
  /// Body: {section, campusId?, rows, mapping, options:{idMode,mobileMode}}.
  Future<Map<String, dynamic>> bulkImportPreview(
          Map<String, dynamic> body) async {
    final r = await _post('/bulk-import/preview', body);
    if (r.statusCode == 200) {
      final b = jsonDecode(r.body);
      if (b is Map) return Map<String, dynamic>.from(b);
    }
    throw Exception(
        'bulk-import/preview ${r.statusCode} ${_errText(r)}');
  }

  /// POST /bulk-import/commit — one transaction per batch, idempotent on
  /// idempotencyKey. Body: {section, campusId?, rows, mapping, options,
  /// decisions:{rowIndex:'import'|'skip'}, idempotencyKey?}.
  Future<Map<String, dynamic>> bulkImportCommit(
          Map<String, dynamic> body) async {
    final r = await _post('/bulk-import/commit', body);
    if (r.statusCode == 200) {
      final b = jsonDecode(r.body);
      if (b is Map) return Map<String, dynamic>.from(b);
    }
    throw Exception(
        'bulk-import/commit ${r.statusCode} ${_errText(r)}');
  }

  /// GET /bulk-import/batches — import history [{id,section,total_rows,...}].
  Future<List<dynamic>> bulkImportBatches({String? campusId}) async {
    final q = (campusId != null && campusId.isNotEmpty)
        ? '?campusId=${Uri.encodeQueryComponent(campusId)}'
        : '';
    return _schoolList('/bulk-import/batches$q');
  }

  /// GET /bulk-import/skipped-report/:batchId — raw text/csv of skipped rows.
  Future<String> bulkImportSkippedReport(String batchId) async {
    final r = await _get('/bulk-import/skipped-report/$batchId');
    if (r.statusCode == 200) return r.body;
    throw Exception(
        'bulk-import/skipped-report $batchId ${r.statusCode} ${_errText(r)}');
  }

  /// GET /settings/:scope — the caller's scope settings rows [{key,value}].
  /// Principal (client scope) reads school-level notification prefs (C59).
  Future<List<dynamic>> settingsGet(String scope) async {
    final r = await _get('/settings/$scope');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception('settings/$scope ${r.statusCode} ${_errText(r)}');
  }

  /// PUT /settings/:scope — upsert one setting {key, value} (JSONB server-side).
  Future<Map<String, dynamic>> settingsPut(
          String scope, String key, dynamic value) async {
    final r = await _put('/settings/$scope', {'key': key, 'value': value});
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('settings/$scope ${r.statusCode} ${_errText(r)}');
  }

  // ─── School Profile & V-Card (School admin digital V-Card config) ────────

  /// GET /school/vcard-profile — the school's current digital V-Card config.
  /// Returns the saved config, or a default skeleton the wizard pre-fills.
  Future<Map<String, dynamic>> schoolVcardProfile() async {
    final r = await _get('/school/vcard-profile');
    if (r.statusCode == 200) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('school/vcard-profile ${r.statusCode} ${_errText(r)}');
  }

  /// PUT /school/vcard-profile — validate + save the school V-Card config.
  Future<Map<String, dynamic>> saveSchoolVcardProfile(
      Map<String, dynamic> profile) async {
    final r = await _put('/school/vcard-profile', profile);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('school/vcard-profile ${r.statusCode} ${_errText(r)}');
  }

  /// GET /school/vcard-designs — the selectable V-Card template catalog.
  Future<List<dynamic>> schoolVcardDesigns() async {
    final r = await _get('/school/vcard-designs');
    if (r.statusCode == 200) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is List) return data;
    }
    throw Exception('school/vcard-designs ${r.statusCode} ${_errText(r)}');
  }

  /// GET /school/share-link — the school's public share link (real web-app URL
  /// + persisted expiry). `{url, expiryDays, expiryEnabled, expiresAt}`.
  Future<Map<String, dynamic>> schoolShareLink() async {
    final r = await _get('/school/share-link');
    if (r.statusCode == 200) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('school/share-link ${r.statusCode} ${_errText(r)}');
  }

  /// PUT /school/share-link — persist the expiry settings.
  Future<Map<String, dynamic>> updateSchoolShareLink(
      Map<String, dynamic> body) async {
    final r = await _put('/school/share-link', body);
    if (r.statusCode == 200) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('school/share-link ${r.statusCode} ${_errText(r)}');
  }

  // ─── Commerce reads (C70 · C73 · C76 · C82 · C88 · C95) ────────────────────

  /// GET /client/orders — the caller's OWN school print orders.
  Future<List<dynamic>> clientOrders() => _schoolList('/client/orders');

  /// GET /client/quotes — the caller's OWN school quotes.
  Future<List<dynamic>> clientQuotes() => _schoolList('/client/quotes');

  /// GET /client/shipments — the caller's OWN school deliveries.
  Future<List<dynamic>> clientShipments() => _schoolList('/client/shipments');

  /// POST /client/requests — send a request to a vendor by school_code (D2 fix:
  /// the app previously showed a fabricated "Request sent" with no API call).
  /// Success is returned ONLY on a real 2xx; any other status throws with the
  /// server's own message so the UI never shows a false success.
  /// `items` is the order builder's line payload (`[{product_id, qty}]`, the
  /// shape prototype `PR_screenNewRequest` collects); the flat product/qty pair
  /// is kept for the single-item callers.
  /// NOTE: the /client/requests endpoint does not exist yet — this method makes
  /// a real round-trip and surfaces the server's honest response (404) until an
  /// owner-approved endpoint is implemented.
  Future<Map<String, dynamic>> sendVendorRequest({
    required String product,
    required String qty,
    String note = '',
    List<Map<String, dynamic>>? items,
  }) async {
    final r = await _post('/client/requests', {
      'product': product,
      'qty': qty,
      'note': note,
      if (items != null && items.isNotEmpty) 'items': items,
    });
    final body = jsonDecode(r.body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final data = body is Map ? body['data'] : null;
      if (data is Map) return data.cast<String, dynamic>();
      return <String, dynamic>{};
    }
    // Surface the server's own error, never a fabricated success.
    final msg = body is Map
        ? (body['message'] ?? body['code'] ?? body['error'])
        : null;
    throw Exception(
        msg != null ? '$msg (HTTP ${r.statusCode})' : 'sendVendorRequest HTTP ${r.statusCode}');
  }

  // ─── Principal BW1 surface (matrix §9 rows 10 · 19 · 28 · 30 · 34 · 35 · 39)
  //
  // The `{data, meta}` envelope is kept whole on purpose: the server's `meta`
  // carries the honest-empty reason (recognition), the campus count and the
  // activity stats, so the screen can name WHY a list is empty instead of
  // guessing. Success is only ever a real 2xx; anything else throws with the
  // server's own message (never a fabricated success).

  Future<Map<String, dynamic>> _envelope(String path) async {
    final r = await _get(path);
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  Future<Map<String, dynamic>> _postEnvelope(
      String path, Map<String, dynamic> body) async {
    final r = await _post(path, body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
      return <String, dynamic>{};
    }
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  Future<Map<String, dynamic>> _putEnvelope(
      String path, Map<String, dynamic> body) async {
    final r = await _put(path, body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
      return <String, dynamic>{};
    }
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  /// GET /client/requests — the school's own order requests (row 34).
  /// `{data:[{id, requestNo, status, items, note, totalAmount, currency,
  /// raisedByName, decidedByName, decidedAt, decisionNote, createdAt}],
  /// meta:{campuses, status}}`. `status` = all|pending|approved|rejected|
  /// cancelled (the prototype filters client-side, so `all` is the default).
  Future<Map<String, dynamic>> clientRequests({String status = 'all'}) =>
      _envelope('/client/requests?status=${Uri.encodeQueryComponent(status)}');

  /// POST /client/requests — raise an order request (row 35). The canonical
  /// body is `{items:[{product_id, qty}], note}`; the server prices every line
  /// from the catalogue and answers `{data:{id, requestNo, status, items,
  /// totalAmount, ...}, meta:{priced}}` — never a client-supplied total.
  Future<Map<String, dynamic>> createClientRequest({
    required List<Map<String, dynamic>> items,
    String note = '',
  }) =>
      _postEnvelope('/client/requests', {
        'items': items,
        if (note.trim().isNotEmpty) 'note': note.trim(),
      });

  /// POST /client/orders — the checkout's final step (row 39). Cart + delivery
  /// address + payment method → a real project + `print_orders` row (status
  /// `draft`). The server computes `subtotal`/`amount`; nothing is charged
  /// (C87: only a server-verified gateway callback marks a payment paid) and
  /// the response says so in `payment:{status, reason}`.
  Future<Map<String, dynamic>> placeClientOrder({
    required List<Map<String, dynamic>> items,
    required Map<String, dynamic> address,
    String paymentMethod = 'cod',
    String note = '',
  }) =>
      _postEnvelope('/client/orders', {
        'items': items,
        'address': address,
        'paymentMethod': paymentMethod,
        if (note.trim().isNotEmpty) 'note': note.trim(),
      });

  /// GET /school/attendance-alerts — per-campus alert settings (row 10).
  /// `{data:{clientId, settings, configured, updatedBy, updatedAt},
  /// meta:{defaulted}}`. `configured:false` + `meta.defaulted:true` means the
  /// school has not saved its own row yet — the documented defaults are shown.
  Future<Map<String, dynamic>> attendanceAlertSettings() =>
      _envelope('/school/attendance-alerts');

  /// PUT /school/attendance-alerts — persist the toggle/threshold document.
  /// Known keys only (master · on.{Present,Absent,Leave} · callClip ·
  /// dailySummary · summaryTime · sms · smsDaily · smsTime · quiet ·
  /// quietFrom · quietTo · smsIncludeLink · appName · appLink); the server
  /// normalises times to 24h `HH:MM` and 400s an unknown key.
  Future<Map<String, dynamic>> saveAttendanceAlertSettings(
          Map<String, dynamic> settings) =>
      _putEnvelope('/school/attendance-alerts', {'settings': settings});

  /// GET /school/attendance-alerts/log — what was actually sent. No sender
  /// writes this table yet, so a live school answers `[]` with
  /// `meta:{available:true, count:0}` (never a sample send).
  Future<List<dynamic>> attendanceAlertLog({int limit = 50}) =>
      _schoolList('/school/attendance-alerts/log?limit=$limit');

  /// GET /school/activity — school-scoped audit trail (row 30). Platform
  /// `GET /audit` is Owner-only (403 for a Principal); this read serves the same
  /// `audit_events` rows filtered to the caller's campuses.
  /// `{data:[{id, action, target, tenant, actor:{id,name,email,role}, meta, at}],
  /// meta:{count, limit, stats:{events, sign_ins, access_changes}}}`.
  Future<Map<String, dynamic>> schoolActivity({int limit = 50}) =>
      _envelope('/school/activity?limit=$limit');

  /// GET /school/recognition — the social screen's feed (row 28). Today the
  /// backend answers an explicit honest-empty (`meta.available:false,
  /// reason:'recognition_not_tracked'`) because no recognition source exists;
  /// the same route serves real rows the day such a table is approved.
  Future<Map<String, dynamic>> schoolRecognition() =>
      _envelope('/school/recognition');

  /// GET /school/forms/:id — one campus's saved Form Settings document (row 19).
  Future<Map<String, dynamic>> schoolFormSettings(String id) =>
      _schoolMap('/school/forms/${Uri.encodeComponent(id)}');

  /// PUT /school/forms/:id — persist the Form Settings document server-side so
  /// every Principal/Super Principal of the campus reads the same config.
  /// NOTE (probe :3110 2026-12-19): the route accepts ONLY the FLAT projection
  /// `{settings:{fields:[{key,label,type,show,required,locked,options}],custom,admn}}`;
  /// the nested `{fields:{student:[{k,on,…}]}}` document is answered with
  /// `400 INVALID_SETTINGS`. Use [saveSchoolFormFields] for the live contract.
  Future<Map<String, dynamic>> saveSchoolFormSettings(
          String id, Map<String, dynamic> settings) =>
      _putEnvelope('/school/forms/${Uri.encodeComponent(id)}',
          {'settings': settings});

  /// PUT /school/forms/:id — the LIVE write contract (probe :3110 2026-12-19:
  /// `{settings:{fields:[flat key/show…]}}` → 200, and `GET` then reports the
  /// new `show` flags + a bumped `updatedAt`). `custom`/`admn` are round-tripped
  /// unchanged so the server never loses the campus's custom fields.
  Future<Map<String, dynamic>> saveSchoolFormFields(
          String id, List<Map<String, dynamic>> fields,
          {List<dynamic>? custom, String? admn}) =>
      _putEnvelope('/school/forms/${Uri.encodeComponent(id)}', {
        'settings': {
          'fields': fields,
          if (custom != null) 'custom': custom,
          if (admn != null) 'admn': admn,
        }
      });

  /// POST /forms — upsert the campus's Form Settings row. Used only to create
  /// the row when the school has none yet (then `PUT /school/forms/:id` takes
  /// over), so the app never invents a form id.
  Future<Map<String, dynamic>> createSchoolForms(
          Map<String, dynamic> settings) =>
      _postEnvelope('/forms', {'settings': settings});

  /// Confirm a shipment receipt / delivery acknowledgement (C26 · G1).
  /// POST /orders/shipments/:shipmentId/receipt with a ReceiptDto body:
  ///   action: 'confirm_full' | 'confirm_partial' | 'distribute' | 'report_issue'
  ///   level:  'vendor' | 'principal' | 'teacher'   (default principal/teacher)
  ///   qty:    required for 'distribute'; qty_received for 'confirm_partial'
  /// Permission `distribution.confirm` (Principal school_admin + Teacher + Vendor).
  /// Returns the `data` map ({shipment_id, action, ...}).
  Future<Map<String, dynamic>> confirmShipmentReceipt(
    String shipmentId,
    Map<String, dynamic> body,
  ) async {
    final r = await _post('/orders/shipments/$shipmentId/receipt', body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return data.cast<String, dynamic>();
      return <String, dynamic>{};
    }
    throw Exception('confirmShipmentReceipt ${r.statusCode} ${_errText(r)}');
  }

  /// GET /forms — the caller's OWN school form definitions.
  Future<List<dynamic>> forms() => _schoolList('/forms');

  /// GET /client/invoices — the caller's OWN school invoices (finance module).
  Future<List<dynamic>> clientInvoices() => _schoolList('/client/invoices');

  /// GET /client/invoices — FULL `{data, meta}` envelope for the caller's OWN
  /// school invoices (finance.service.listForClient). Mirrors the vendor READ
  /// envelope: live rows are returned verbatim, and an empty ledger is an
  /// explicit `{data: [], meta:{reason}}` (`no_client_scope` / `no_invoices`)
  /// — never a fabricated row (C28). Surfacing `meta` lets the Accountant
  /// screens name the honest-empty reason instead of showing sample data.
  /// Throws on non-2xx (e.g. 403 no client scope), which the screen surfaces
  /// as the error + Retry state.
  Future<Map<String, dynamic>> clientInvoicesEnvelope() =>
      _vendorEnvelope('/client/invoices');

  /// GET /reprint — the caller's OWN school reprint requests (reprint module).
  Future<List<dynamic>> reprintRequests() => _schoolList('/reprint');

  /// POST /reprint — raise a reprint request (C31/C38). The school office
  /// (Principal / SP / VP / Coordinator) raises it against an EXISTING print
  /// order; the backend derives the C38 liability from `reason` and enforces
  /// C1=A two-stage approval (POST /reprint/:id/school-approve). Returns the
  /// created row (status `pending`); any non-2xx throws with the server's own
  /// message — never a fake "requested".
  Future<Map<String, dynamic>> createReprint({
    required String orderId,
    required String studentId,
    required String reason,
    int quantity = 1,
    String? note,
  }) async {
    final r = await _post('/reprint', {
      'order_id': orderId,
      'original_student_id': studentId,
      'reason': reason,
      'quantity': quantity,
      if (note != null && note.isNotEmpty) 'note': note,
      'request_channel': 'app',
    });
    if (r.statusCode == 201 || r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw Exception('reprint ${r.statusCode} ${_errText(r)}');
  }

  /// C1=A stage 1 — the school Principal's sign-off on a reprint.
  /// POST /reprint/:id/school-approve. `reprint.school_approve` permission
  /// (granted to school_admin / vice_principal / super_principal, scope
  /// 'client', migration 0033). Body = SchoolApproveReprintDto {note?}; the
  /// note is optional + audited, so an empty {} is sent when none is given.
  /// Records school_approved_by/at and stays `pending` until the VENDOR-side
  /// `POST /reprint/:id/resolve` (C38/C57 stage 2 — a different role). Throws
  /// on non-2xx with the server message.
  Future<Map<String, dynamic>> schoolApproveReprint(String id, {String? note}) async {
    final r = await _post('/reprint/$id/school-approve',
        note == null ? <String, dynamic>{} : {'note': note});
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('schoolApproveReprint ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body) as Map<String, dynamic>;
    return (j['data'] as Map?)?.cast<String, dynamic>() ?? j;
  }

  /// C6=A — the REQUESTER's cancel of their own reprint.
  /// POST /reprint/:id/cancel. Requester-only (the backend enforces
  /// requester_id == the caller), while pending|hold and pre-production-
  /// release. Body = CancelReprintDto {cancel_reason} (required, non-empty).
  /// Throws on non-2xx with the server message.
  Future<Map<String, dynamic>> cancelReprint(String id, {String? reason}) async {
    final r = await _post('/reprint/$id/cancel',
        <String, dynamic>{'cancel_reason': (reason ?? '').trim()});
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('cancelReprint ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body) as Map<String, dynamic>;
    return (j['data'] as Map?)?.cast<String, dynamic>() ?? j;
  }

  /// GET /public/catalog — the product catalogue (seeded; read-only).
  Future<List<dynamic>> catalog() => _schoolList('/public/catalog');

  /// GET /public/product/:id — ONE catalogue item (public.controller.ts,
  /// `@Public()`, rate-limited). Returns `{id, sku, name, category, slug, line,
  /// status, desc, unit, moq, rate, channel_rates, purchasable, variants:[
  /// {name, opts:[...]}]}`. 404 `PRODUCT_NOT_FOUND` for an unknown id — the
  /// caller renders an honest "detail not available" state, never a sample
  /// product.
  Future<Map<String, dynamic>> catalogProduct(String id) async {
    final r = await _get('/public/product/${Uri.encodeComponent(id)}');
    final body = jsonDecode(r.body);
    if (r.statusCode == 200 && body is Map) {
      final data = body['data'];
      if (data is Map) return data.cast<String, dynamic>();
    }
    throw Exception('catalogProduct ${r.statusCode} ${_errText(r)}');
  }

  /// POST /client/quotes/:quoteId/accept — the school ACCEPTS a supplier quote
  /// (orders.controller.ts `acceptQuoteForClient`, `@RequireScope('client')`).
  /// Locks pricing and converts the quote to a print order (C36). Throws on
  /// non-2xx with the server message, so the UI never claims an acceptance the
  /// server did not record.
  Future<Map<String, dynamic>> acceptClientQuote(String quoteId) async {
    final r = await _post('/client/quotes/$quoteId/accept', <String, dynamic>{});
    final body = jsonDecode(r.body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final data = body is Map ? body['data'] : null;
      if (data is Map) return data.cast<String, dynamic>();
      return <String, dynamic>{};
    }
    throw Exception('acceptClientQuote ${r.statusCode} ${_errText(r)}');
  }

  /// POST /client/payments/initiate {invoice_id, amount, currency?, gateway,
  /// gateway_ref} — records a PENDING payment intent against the caller's OWN
  /// school invoice (finance.controller.ts `initiatePaymentForClient`). It never
  /// marks a payment successful: only the signature-verified gateway webhook
  /// does (C87 / BR-090). Returns `data` `{id|payment_id, status, amount,
  /// currency, payment_link?}` (a duplicate gateway_ref returns the first row).
  Future<Map<String, dynamic>> initiateClientPayment({
    required String invoiceId,
    required num amount,
    String? currency,
    String gatewayRef = 'razorpay',
  }) async {
    final r = await _post('/client/payments/initiate', <String, dynamic>{
      'invoice_id': invoiceId,
      'amount': amount,
      if (currency != null && currency.isNotEmpty) 'currency': currency,
      'gateway': 'razorpay',
      'gateway_ref': gatewayRef,
    });
    final body = jsonDecode(r.body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final data = body is Map ? body['data'] : null;
      if (data is Map) return data.cast<String, dynamic>();
      return <String, dynamic>{};
    }
    throw Exception('initiateClientPayment ${r.statusCode} ${_errText(r)}');
  }

  // ─── School Owner (super_admin / platform) reads ──────────────────────────
  //
  // The Owner is a top-level (platform) role: PermissionsGuard returns true for
  // `super_admin` and ScopeGuard treats it as isPlatform, so it passes the
  // platform-scope audit route and the client-scoped school/commerce reads.
  // The client-scoped reads return EMPTY for a platform token (no `client`
  // claim) — the app surfaces that empty/error state honestly, never fake data.

  /// GET /school/access — access states across the caller's resolved campus set
  /// (P1-6 §20.12(6)). Owner (super_admin) → all campuses; SP → its OWN
  /// user_campuses; other roles → single token campus. Rows carry
  /// user_id/full_name/email/role_key/status/active_sessions.
  Future<List<dynamic>> schoolAccess() => _schoolList('/school/access');

  /// GET /audit — recent audit events. Platform scope only (`@RequireScope
  /// ('platform')` + `report.view_scoped`), which `super_admin` satisfies.
  /// Backs the Owner "App Activity" screen (C59 login & action audit).
  Future<List<dynamic>> auditRecent() => _schoolList('/audit');

  /// GET /transport/drivers — drivers + routes of the caller's own school
  /// (client-scoped). Backs the Owner "Transport" screen (J).
  Future<List<dynamic>> transportDrivers() => _schoolList('/transport/drivers');

  /// GET /transport/routes — BW2 route list (matrix row 23), derived from the
  /// school's driver registry + student transport assignments. Returns the
  /// WHOLE envelope `{data:[{name,drivers,vehicles,student_count}], meta:
  /// {available,count,reason}}` so an empty school can name the honest reason
  /// (`no_routes`) instead of showing a bare empty list.
  Future<Map<String, dynamic>> transportRoutesEnvelope() async {
    final r = await _get('/transport/routes');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    throw Exception('transportRoutes ${r.statusCode}');
  }

  /// PATCH /transport/drivers/:id — school admin binds a route/vehicle to ONE
  /// driver of its OWN school (BindDriverDto {route?, vehicle?}; `null` keeps the
  /// stored value, so this can never blank a field). Role-gated server-side
  /// (school_admin / super_principal / admin / vice_principal) and audited as
  /// `transport.driver.bind`. Returns the updated registry row.
  Future<Map<String, dynamic>> bindTransportDriver(
          String driverId, Map<String, dynamic> body) =>
      _schoolPatch('/transport/drivers/$driverId', body);

  // ─── Vendor / Field-Executive (vendor-scoped) reads ────────────────────────
  //
  // These map to controller routes guarded by `@RequireScope('vendor')`, i.e.
  // they require the JWT `vendor` claim. Verified against the backend modules:
  //   GET    /clients                                   (clients.controller)
  //   GET    /clients/:clientId/students                (data/students.controller)
  //   GET    /clients/:clientId/students/roster-counts  (data/students.controller)
  //   PATCH  /clients/:clientId/students/:studentId     (data/students.controller)
  // ScopeGuard denies any caller without a vendor tenant (403 SCOPE), so these
  // are only reachable for vendor roles carrying a `vendor` claim.

  /// GET /clients — the caller's vendor assigned clients (schools).
  /// Returns `{id, school_code, name}` rows. Backs "Assigned schools".
  Future<List<dynamic>> vendorClients() => _schoolList('/clients');

  /// GET /clients/:clientId/students — the roster of ONE assigned client.
  /// Returns `{id, admission_no, roll_no, full_name, class_id, status, profile,
  /// custom_fields}`. A foreign client id yields 404 (never another tenant).
  Future<List<dynamic>> vendorStudents(String clientId) =>
      _schoolList('/clients/$clientId/students');

  /// GET /clients/:clientId/students/roster-counts — per-class counts
  /// `[{class_id, class_name, student_count}]`. Backs the class filter chips.
  Future<List<dynamic>> vendorRosterCounts(String clientId) =>
      _schoolList('/clients/$clientId/students/roster-counts');

  /// PATCH /clients/:clientId/students/:studentId — collect permitted fields.
  /// Body matches UpdateStudentDto: {full_name?, admission_no?, roll_no?,
  /// class_id?, profile?, custom_fields?}. Returns the updated student row.
  Future<Map<String, dynamic>> vendorUpdateStudent(
          String clientId, String studentId, Map<String, dynamic> body) =>
      _schoolPatch('/clients/$clientId/students/$studentId', body);

  /// GET a vendor READ endpoint and return the FULL `{data, meta}` envelope
  /// (NOT just `data`). The vendor READ endpoints are honest: real rows are
  /// returned verbatim, an absent field is an explicit `null`, and "no matching
  /// row" is `{data:null, meta:{reason}}` (no_vendor_scope,
  /// vendor_profile_not_found, no_project_for_client, ...) — never fabricated.
  /// Surfacing `meta` lets the screen render the honest empty state and name the
  /// exact reason (C28). Throws on non-2xx (e.g. a foreign id -> 404), which the
  /// screen surfaces as an error + Retry. Same envelope shape as [_sectionMap].
  Future<Map<String, dynamic>> _vendorEnvelope(String path) async {
    final r = await _get(path);
    if (r.statusCode >= 200 && r.statusCode < 300) {
      final body = jsonDecode(r.body);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  /// GET /vendor/profile — the signed-in vendor staff member's own profile +
  /// vendor org. Returns the full `{data, meta}` envelope. `data` is
  /// `{user:{id,full_name,email,phone,status}, vendor:{id,code,name,kind,status},
  /// school:null, personal_info:null, emergency_contact:null, signature:null}`;
  /// the null fields are not stored for a vendor (org-scoped) and must render the
  /// honest empty marker. `data:null` + `meta.reason` = honest-empty.
  Future<Map<String, dynamic>> vendorProfile() =>
      _vendorEnvelope('/vendor/profile');

  /// GET /vendor/clients/:clientId/project — the vendor's REAL project/session/
  /// progress metadata for ONE assigned client. Returns the full `{data, meta}`
  /// envelope. `data` is `{project:{id,name,status,product_kind,created_at,
  /// updated_at}, counts:{assigned,photos_captured,progress_pct,status_active,
  /// status_graduated,status_left}, session:null, address:null, contact_person:
  /// null, contact_mobile:null, assigned_date:null, deadline:null}`. `data:null`
  /// + `meta.reason` (e.g. no_project_for_client) = honest-empty. A foreign
  /// clientId yields 404 -> throws.
  Future<Map<String, dynamic>> vendorClientProject(String clientId) =>
      _vendorEnvelope('/vendor/clients/$clientId/project');

  /// GET /vendor/students/:studentId/collection-workflow — the vendor's REAL
  /// collection-workflow state for ONE student. Returns the full `{data, meta}`
  /// envelope. `data` is `{student:{id,admission_no,full_name,status,verified_at,
  /// photo_captured,updated_at}, print_order:{...}|null, identity_recorded:bool,
  /// data_status:null, submission_status:null, sync_status:null,
  /// data_completion_pct:null, collected_by:null}`. The null per-step fields are
  /// not stored and must render the honest empty marker. `data:null` +
  /// `meta.reason` = honest-empty. A foreign studentId yields 404 -> throws.
  Future<Map<String, dynamic>> vendorStudentCollectionWorkflow(
          String studentId) =>
      _vendorEnvelope('/vendor/students/$studentId/collection-workflow');

  /// GET /vendor/social-cards — the vendor's recognition cards + share/reach
  /// metrics (owner decision §16.4.3 in-scope). Returns the full `{data, meta}`
  /// envelope. There is NO social_cards table in the schema (verified — the
  /// sibling parent/student/teacher social-cards honest-empty for the same
  /// reason), so the backend honestly answers `{data:null, meta:{available:
  /// false, reason:'no-social-cards-table'}}` — nothing is fabricated (C28).
  /// The screen names `meta.reason` verbatim and invents NO card. `data:null`
  /// + `meta.reason` = honest-empty.
  Future<Map<String, dynamic>> vendorSocialCards() =>
      _vendorEnvelope('/vendor/social-cards');

  /// GET /vendor/print-jobs — the vendor's REAL print production orders
  /// (owner decision §16.4.3 in-scope). Returns the full `{data, meta}`
  /// envelope. `data` is a List of order rows `{order_id, order_no, status,
  /// project_id, project_name, product_kind, client_id, client_name,
  /// confirmed_at, released_at, created_at, job_count}` scoped to the caller's
  /// vendor (owner OR servicing — C53 visibility, never another tenant's
  /// orders). Per-student identity (name/admission/class) is NOT a column on
  /// print_orders → null → the screen renders the honest marker `—` (C28).
  /// `data:null` + `meta.reason` (no_print_jobs / no_vendor_scope) =
  /// honest-empty; a non-vendor caller gets 403 at the ScopeGuard → throws →
  /// the screen surfaces an error + Retry.
  Future<Map<String, dynamic>> vendorPrintJobs() =>
      _vendorEnvelope('/vendor/print-jobs');

  /// POST /orders/:orderId/ready-for-dispatch — C46 step 1 (dispatch.mark_ready).
  /// Vendor marks a print order Ready for Dispatch. Body = MarkReadyDto
  /// {packed_qty?, dispatch_docs?}. Returns `{data:{print_order_id, status}}`.
  /// Permission `dispatch.mark_ready` (granted to vendor_staff per migration
  /// 0059); a role without it gets 403, surfaced as the error + Retry — never a
  /// fake success. The demo vendor_admin account does NOT hold this key (the
  /// grant is on vendor_staff / production_manager), so a demo tap returns the
  /// honest 403 — the wiring is real, the role is the gate (R-1).
  Future<Map<String, dynamic>> markOrderReadyForDispatch(
    String orderId, {
    int? packedQty,
    Map<String, dynamic>? dispatchDocs,
  }) async {
    final r = await _post('/orders/$orderId/ready-for-dispatch', {
      if (packedQty != null) 'packed_qty': packedQty,
      if (dispatchDocs != null) 'dispatch_docs': dispatchDocs,
    });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (body is Map) return Map<String, dynamic>.from(body);
    }
    throw Exception(
        'markOrderReadyForDispatch $orderId ${r.statusCode} ${_errText(r)}');
  }

  /// POST /orders/:orderId/dispatch — C46 step 2 (dispatch.record_courier).
  /// Records courier/tracking/date/parcel/qty and creates a shipment row.
  /// Body = DispatchDto {channel, carrier_name?, tracking_no?, awb_no?, qty?,
  /// receiver_type?, student_id?, recipient?, parcel?, parcel_details?, note?}.
  /// Returns `{data:{...}}`. Permission `dispatch.record_courier` (granted to
  /// vendor_staff per migration 0059); a role without it gets 403 — surfaced
  /// honestly, never a fake success.
  Future<Map<String, dynamic>> recordOrderDispatch(
    String orderId,
    Map<String, dynamic> body,
  ) async {
    final r = await _post('/orders/$orderId/dispatch', body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('recordOrderDispatch $orderId ${r.statusCode} ${_errText(r)}');
  }

  /// POST /clients/:clientId/photos — register a captured photo (M4, vendor
  /// scope). Body = RegisterPhotoDto {data_base64?, mime?, filename?,
  /// student_id?, source?, match_key?}. Returns `{data:{...}}`. `@RequireScope
  /// ('vendor')` — any vendor-role caller with the vendor claim may register.
  Future<Map<String, dynamic>> vendorPhotoRegister(
    String clientId,
    Map<String, dynamic> body,
  ) async {
    final r = await _post('/clients/$clientId/photos', body);
    if (r.statusCode == 200 || r.statusCode == 201) {
      final parsed = jsonDecode(r.body);
      final data = parsed is Map ? parsed['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('vendorPhotoRegister $clientId ${r.statusCode} ${_errText(r)}');
  }

  // ─── Vendor client/project WRITE (Phase B §3.1 · migration 0038) ────────────
  //
  // These map to the owner-applied vendor WRITE routes (verified against the
  // live backend):
  //   POST  /clients        → clients.controller  `client.create` permission
  //   PATCH /clients/:id    → clients.controller  `client.edit`   permission
  //   POST  /projects       → projects.controller `project.create` permission
  //   PATCH /projects/:id   → projects.controller `project.edit`   permission
  // All four are `@RequireScope('vendor')` + `@RequirePermission(...)`; the
  // service asserts the owner_vendor_id SERVER-SIDE from the verified `vendor`
  // claim (own-vendor isolation, empty-not-leak: a foreign id → 404). The
  // grants are held by main_vendor / vendor_admin (migration 0038 §2) — the
  // roles that route to [VendorApp]. A role without the key (e.g.
  // production_manager) gets 403, which the screen surfaces honestly as the
  // error + Retry state — never a fake success, never invented data.

  /// POST /clients — vendor creates a client (school) it OWNS. Body matches
  /// CreateClientDto: {schoolCode?, name?, status?, servicingVendorId?}.
  /// schoolCode is normalized UPPER + trimmed server-side. Returns the created
  /// `{id, school_code, name, status}` row in `data`. Throws on non-2xx
  /// (409 SCHOOL_CODE_TAKEN, 403 no permission, 400 VALIDATION).
  Future<Map<String, dynamic>> createClient(Map<String, dynamic> body) =>
      _schoolPost('/clients', body);

  /// PATCH /clients/:id — vendor edits a client it OWNS. Body matches
  /// UpdateClientDto: {name?, status?, servicingVendorId?}. Returns the updated
  /// `{id, school_code, name, status}` row. A foreign/other-vendor id → 404.
  Future<Map<String, dynamic>> updateClient(
          String id, Map<String, dynamic> body) =>
      _schoolPatch('/clients/$id', body);

  /// POST /projects — vendor creates a project under a client it OWNS. Body
  /// matches CreateProjectDto: {clientId?, name?, productKind?, status?}. The
  /// client's ownership is asserted server-side (owner_vendor_id = the verified
  /// `vendor` claim) — a body-supplied foreign clientId → 404. Returns the
  /// created `{id, client_id, name, product_kind, status}` row.
  Future<Map<String, dynamic>> createProject(Map<String, dynamic> body) =>
      _schoolPost('/projects', body);

  /// PATCH /projects/:id — vendor edits a project whose client it OWNS. Body
  /// matches UpdateProjectDto: {name?, productKind?, status?}. Returns the
  /// updated `{id, client_id, name, product_kind, status}` row. A foreign
  /// project id → 404 (empty-not-leak).
  Future<Map<String, dynamic>> updateProject(
          String id, Map<String, dynamic> body) =>
      _schoolPatch('/projects/$id', body);

  // ─── Notifications (user-scoped, any authenticated role) ────────────────────

  /// GET /notifications — the signed-in user's in-app notifications.
  /// Returns `{data:{unread:int, notifications:[{id,event_key,title,body,status,
  /// read_at,created_at}]}}`; we surface the `data` map.
  Future<Map<String, dynamic>> notifications() => _schoolMap('/notifications');

  /// POST /notifications/:id/read — mark ONE notification read. Returns true
  /// on 2xx. There is no mark-all endpoint (see honest-block on the screen).
  Future<bool> markNotificationRead(String id) async {
    final r = await _post('/notifications/$id/read', {});
    if (r.statusCode >= 200 && r.statusCode < 300) return true;
    throw Exception('notifications/$id/read ${r.statusCode} ${_errText(r)}');
  }

  /// GET /notifications/preferences — the caller's own per-event per-channel
  /// preferences (C55). Returns [{event_key, channel, enabled, updated_at}].
  Future<List<dynamic>> notificationPreferences() =>
      _schoolList('/notifications/preferences');

  /// POST /notifications/preferences — set one per-event per-channel preference
  /// (C55). `whatsappConsent` must be true to enable the whatsapp channel.
  /// Throws on non-2xx.
  Future<void> setNotificationPreference(
      String eventKey, String channel, bool enabled,
      {bool? whatsappConsent}) async {
    final r = await _post('/notifications/preferences', {
      'event_key': eventKey,
      'channel': channel,
      'enabled': enabled,
      if (whatsappConsent != null) 'whatsapp_consent': whatsappConsent,
    });
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('notifications/preferences ${r.statusCode} ${_errText(r)}');
    }
  }

  // ─── Ops / Machine-Operator (C45 stage progress) ───────────────────────────
  //
  // Verified against backend/src/modules/ops/ops.controller.ts + ops.service.ts
  // (no @RequireScope on these routes; authorisation is enforced IN the
  // service). For the `operator` role the ONLY permitted route is
  // POST /ops/stages/:assignmentId/progress, which C45 restricts to the
  // operator ASSIGNED to that stage (`stage_assignments.operator_id ===
  // token.sub`) within the caller's own vendor scope. Every other ops route is
  // Super-Admin / Production-Manager / client-scoped only (verified in
  // ops.service.spec.ts), so the operator app honest-blocks them — never
  // invents a permission.

  /// POST /ops/stages/:assignmentId/progress — the ASSIGNED operator records
  /// stage progress (C45). Body matches StageProgressDto:
  /// `{startedAt?, completedAt?, quantity?, remarks?, wastage?}`. Returns the
  /// created progress row. A non-assigned or foreign-tenant caller is rejected
  /// 403/404 server-side — never faked client-side.
  Future<Map<String, dynamic>> opsRecordStageProgress(
          String assignmentId, Map<String, dynamic> body) =>
      _schoolPost('/ops/stages/$assignmentId/progress', body);

  /// GET /ops/jobs — the ASSIGNED operator's own job list (C45). Returns the
  /// FULL `{data, meta}` envelope (like the vendor reads) so the screen can
  /// honest-empty on `{data:null}`. `data` is the list of
  /// {assignmentId, orderNo, stage, designName, qty, status, deadline,
  /// progress}; `deadline` is `null` (no schema column — honest marker '—').
  /// `data:null` + `meta.reason` (no_operator_scope / no_assigned_jobs) =
  /// honest-empty. A non-operator caller gets 403 NOT_AUTHORISED -> throws ->
  /// the screen surfaces error + Retry. Never fabricates a job.
  Future<Map<String, dynamic>> opsJobs() => _vendorEnvelope('/ops/jobs');

  // ─── Student identity (PRS §15.3/§15.4 — student-scoped) ───────────────────
  //
  // Verified against the live backend with a `student`-role token:
  //   GET /student/id-card      → 200 {data:{student, photo_url, template, card,
  //                               verification_token, verify_url}}
  //   GET /student/id-card/pdf  → 200 application/pdf (watermarked Digital Copy)
  //   GET /student/vcard        → 200 text/vcard (.vcf, C28: no parent PII)
  // All three are `@RequireScope('client')` and the service resolves the student
  // STRICTLY to the caller's OWN record (user id = student id, same client) — a
  // student cannot read another student's card (verified: `?student_id=` → 404).

  /// GET /student/id-card — the caller's own render-ready digital ID + a signed,
  /// time-limited verification token. Returns the `data` map.
  Future<Map<String, dynamic>> studentIdCard() async {
    final r = await _get('/student/id-card');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('student/id-card ${r.statusCode} ${_errText(r)}');
  }

  /// GET /student/id-card/pdf — the watermarked "Digital Copy" PDF bytes.
  Future<List<int>> studentIdCardPdf() async {
    final r = await _get('/student/id-card/pdf');
    if (r.statusCode == 200) return r.bodyBytes;
    throw Exception('student/id-card/pdf ${r.statusCode} ${_errText(r)}');
  }

  /// GET /student/id-card/payload — the caller's OWN ID-card print payload:
  /// ONLY the school's Form Settings `show:true` fields
  /// (`fields:[{key,label,type,required,locked,options,value}]`), the
  /// `hidden` keys, `missingRequired`, and the project's selected
  /// `design:{designId,designName,color,accent}`. Own record only (a foreign
  /// `student_id` is 403). Returns the `data` map. Verified live 2026-12-20:
  /// 200, 28 fields.
  Future<Map<String, dynamic>> studentIdCardPayload() async {
    final r = await _get('/student/id-card/payload');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('student/id-card/payload ${r.statusCode} ${_errText(r)}');
  }

  /// GET /student/id-card/events — the caller's OWN card stage history
  /// (append-only `card_events`): `[{stage, status, note, at}]` newest first.
  /// `actorId`/`actorName` are null for an end recipient. Returns the rows.
  Future<List<dynamic>> studentIdCardEvents() async {
    final r = await _get('/student/id-card/events');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
    }
    throw Exception('student/id-card/events ${r.statusCode} ${_errText(r)}');
  }

  /// POST /student/id-card/reprint — raise a reprint request for the caller's
  /// OWN card. `reason` must be >= 5 chars (server-validated, min 5). Reuses
  /// the `reprint_requests` pipeline (`request_channel='app'`,
  /// `requester_role='student'`) and records a `reprint_requested` card event.
  /// Returns the created row (`{id, orderId, projectId, reason, reasonText,
  /// quantity, status, requestChannel, requesterRole, note, createdAt}`).
  Future<Map<String, dynamic>> studentReprint(String reason,
      {int? quantity, String? note}) async {
    final r = await _post('/student/id-card/reprint', {
      'reason': reason,
      if (quantity != null) 'quantity': quantity,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    });
    if (r.statusCode == 201 || r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('student/id-card/reprint ${r.statusCode} ${_errText(r)}');
  }

  /// POST /corrections — raise a data correction (Type-2 reprint source;
  /// §20.8, owner ruling D6=A). Faithful port of the prototype
  /// `stu-idc-correction`/`submit-correction` flow. GOTCHA: the server default
  /// for `raised_by_role` is `'parent'` (the corrections D8 gate reads
  /// `dto.raised_by_role ?? 'parent'`), so a STUDENT submit MUST pass
  /// `'student'` (this method's default) and a PARENT submit MUST pass
  /// `'parent'` — otherwise the D8 on/off gate checks the WRONG channel
  /// setting (studentCorrection vs parentCorrection). `field` is the
  /// on-record field that is wrong (e.g. `full_name`, `blood_group`,
  /// `class_section`, `date_of_birth`, `guardian_name`, `attendance` — or,
  /// for the parent prototype's free-form categories, the category label
  /// verbatim: the backend stores any non-empty string). `oldValue` = the
  /// on-record value shown today; `newValue` = the corrected value. Returns
  /// the created correction row (status `pending`); throws with the server
  /// message on non-2xx (403 CORRECTION_DISABLED when the school turned this
  /// role's channel off).
  /// `raisedByRole` is OMITTED from the body when null — a school-office
  /// caller (Principal/VP/SP/Coordinator) must NOT send it: the DTO only
  /// accepts student|parent|teacher and the backend derives the raiser from the
  /// verified token role.
  Future<Map<String, dynamic>> raiseCorrection({
    required String studentId,
    required String field,
    String? oldValue,
    String? newValue,
    String? note,
    String? raisedByRole = 'student',
    String? faultParty,
  }) async {
    final r = await _post('/corrections', {
      'student_id': studentId,
      'field': field,
      if (oldValue != null) 'old_value': oldValue,
      if (newValue != null) 'new_value': newValue,
      if (note != null) 'note': note,
      if (raisedByRole != null) 'raised_by_role': raisedByRole,
      if (faultParty != null) 'fault_party': faultParty,
    });
    if (r.statusCode == 201 || r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('corrections ${r.statusCode} ${_errText(r)}');
  }

  /// GET /corrections?student_id= — the signed-in student's own correction
  /// requests (pending/approved/rejected), newest first. Empty list when the
  /// student has raised none.
  Future<List<dynamic>> studentCorrections(String studentId) async {
    final r = await _get('/corrections?student_id=$studentId');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
    }
    throw Exception('corrections ${r.statusCode} ${_errText(r)}');
  }

  /// GET /student/profile — the caller's own student profile (real `students`
  /// table: fullName, admissionNo, rollNo, className, profile, customFields).
  Future<Map<String, dynamic>> studentProfile() => _schoolMap('/student/profile');

  /// GET a student section endpoint and return the parsed body map
  /// ({data, meta}) — honest-empty sections carry `meta.available:false`.
  Future<Map<String, dynamic>> _sectionMap(String path) async {
    final r = await _get(path);
    final body = jsonDecode(r.body);
    if (body is Map) return Map<String, dynamic>.from(body);
    throw Exception('$path ${r.statusCode} ${_errText(r)}');
  }

  /// GET /student/timetable — honest-empty until a timetable table exists.
  Future<Map<String, dynamic>> studentTimetable() => _sectionMap('/student/timetable');

  /// GET /student/events — honest-empty until an events table exists.
  Future<Map<String, dynamic>> studentEvents() => _sectionMap('/student/events');

  /// GET /student/documents — honest-empty until a student-documents table exists.
  Future<Map<String, dynamic>> studentDocuments() => _sectionMap('/student/documents');

  /// GET /student/transport — the student's OWN bus (safeguard 8, backend
  /// b9cfb2d): `data` is a SINGLE OBJECT (route/driverName/vehicle/tripActive),
  /// or `{data:null, meta.available:false, reason:'no-assignment'}`. Never the
  /// child's own GPS coordinates, never ETA/speed/capacity (§20.4 D4 b).
  Future<Map<String, dynamic>> studentTransport() => _sectionMap('/student/transport');

  /// GET /student/school-extras — honest-empty until a school-extras table exists.
  Future<Map<String, dynamic>> studentSchoolExtras() => _sectionMap('/student/school-extras');

  /// GET /student/social-cards — honest-empty until a social-cards table exists.
  Future<Map<String, dynamic>> studentSocialCards() => _sectionMap('/student/social-cards');

  /// GET /student/tickets — the caller's OWN support tickets (real rows).
  /// Unwraps the {data:[...]} envelope before returning the list; an empty list
  /// is a real empty (the student has raised none), not a block.
  Future<List<dynamic>> getStudentTickets() async {
    final r = await _get('/student/tickets');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception('student/tickets ${r.statusCode} ${_errText(r)}');
  }

  /// POST /student/tickets — raise a support ticket (C37).
  /// Body: {subject (required, max 200), detail? (max 2000), priority? (low|normal|high)}.
  /// Returns the created ticket row map ({id, subject, status, createdAt, ...}).
  Future<Map<String, dynamic>> fileStudentTicket({
    required String subject,
    String? detail,
    String? priority,
  }) async {
    final r = await _post('/student/tickets', {
      'subject': subject,
      if (detail != null && detail.trim().isNotEmpty) 'detail': detail.trim(),
      if (priority != null && priority.trim().isNotEmpty)
        'priority': priority.trim(),
    });
    if (r.statusCode == 201 || r.statusCode == 200) {
      final parsed = jsonDecode(r.body);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('student/tickets ${r.statusCode} ${_errText(r)}');
  }

  /// GET /student/attendance — the caller's OWN attendance marks (real rows).
  /// Honest-empty (`meta.reason = no-attendance-rows`) until marks are recorded.
  /// `month` (YYYY-MM) narrows to one month; the response's `meta.months` /
  /// `meta.term` carry the per-month roll-up the prototype's month chips + 4
  /// stat tiles render (student.service.ts `attendanceSummary`).
  Future<Map<String, dynamic>> studentAttendance({String? month}) =>
      _sectionMap((month == null || month.isEmpty)
          ? '/student/attendance'
          : '/student/attendance?month=${Uri.encodeComponent(month)}');

  /// GET /student/home — the student dashboard in ONE read
  /// (student.service.ts `home()`): hero identity, the ID-card stage flow,
  /// attendance roll-up + month list, latest notices, achievements count, the
  /// caller's own bus row, today's timetable periods and the school fee block.
  /// Every block is real-or-honest-empty (`available:false` + `reason`), so a
  /// missing block renders `—`, never a sample.
  Future<Map<String, dynamic>> studentHome() => _sectionMap('/student/home');


  /// GET /student/reprints — reprint requests for the caller's OWN ID record.
  /// Honest-empty (`meta.reason = no-reprint-rows`) when the student has none.
  Future<Map<String, dynamic>> studentReprints() => _sectionMap('/student/reprints');

  // ─────────────────────────── Teacher console ───────────────────────────

  /// GET a teacher list endpoint → the `data` array. Real queues/rosters return
  /// rows; honest-empty sections return `[]` with `meta.available:false`.
  Future<List<dynamic>> _teacherList(String path) async {
    final body = await _sectionMap(path);
    final data = body['data'];
    if (data is List) return data;
    return <dynamic>[];
  }

  /// GET /teacher/profile — the teacher's own account + role (real `users`).
  Future<Map<String, dynamic>> teacherProfile() => _sectionMap('/teacher/profile');

  /// GET /teacher/home — the ONE dashboard aggregate the teacher home renders
  /// (`teacher.service.ts:home`): `dayProgress`, `stats`, `classes`,
  /// `timetableToday`, `notifications`, plus `meta` reasons so a tile with no
  /// backing table (project deadline) stays honest instead of sampled.
  Future<Map<String, dynamic>> teacherHome() => _sectionMap('/teacher/home');

  /// GET /teacher/notices — full-school broadcasts + notices of the teacher's
  /// OWN classes (C24: another class's targeted notice never comes back).
  Future<List<dynamic>> teacherNotices() => _teacherList('/teacher/notices');

  /// POST /teacher/attendance — the audited teacher write path (C16). Body is
  /// the canonical `{class_id, att_date, marks:[{student_id, status}]}`; the
  /// stored states are present | absent | late (a 'leave' is rejected by name,
  /// never silently stored as something else).
  Future<Map<String, dynamic>> teacherMarkAttendance(
          Map<String, dynamic> body) =>
      _postEnvelope('/teacher/attendance', body);

  /// GET /teacher/classes — the teacher's assigned classes (real `user_classes`).
  Future<List<dynamic>> teacherClasses() => _teacherList('/teacher/classes');

  /// GET /teacher/students — roster in the teacher's assigned classes.
  Future<List<dynamic>> teacherStudents() => _teacherList('/teacher/students');

  /// GET /teacher/subjects — honest-empty until a teacher-subject table exists.
  Future<Map<String, dynamic>> teacherSubjects() => _sectionMap('/teacher/subjects');

  /// GET /teacher/timetable — honest-empty until a timetable table exists.
  Future<Map<String, dynamic>> teacherTimetable() => _sectionMap('/teacher/timetable');

  /// GET /teacher/verify-queue — proofs awaiting review (status=sent).
  Future<List<dynamic>> teacherVerifyQueue() => _teacherList('/teacher/verify-queue');

  /// GET /teacher/proof-queue — in-flight proofs for the school.
  Future<List<dynamic>> teacherProofQueue() => _teacherList('/teacher/proof-queue');

  /// GET /teacher/reprint-queue — reprint requests for the school.
  Future<List<dynamic>> teacherReprintQueue() => _teacherList('/teacher/reprint-queue');

  /// GET /teacher/corrections — correction requests for this teacher/school.
  Future<List<dynamic>> teacherCorrections() => _teacherList('/teacher/corrections');

  /// POST /corrections/:id/teacher-approve — the CLASS-SCOPED teacher review +
  /// approve (C24). Only a teacher assigned to the correction's class (via
  /// `user_classes`) may approve, and only while it is `pending`; the scope is
  /// asserted SERVER-SIDE (a non-assigned teacher is rejected 403
  /// NOT_ASSIGNED_TO_CLASS — never faked client-side). Body matches
  /// TeacherApproveCorrectionDto {note?}. Returns the updated correction row.
  Future<Map<String, dynamic>> teacherApproveCorrection(
          String id, {String? note}) =>
      _schoolPost('/corrections/$id/teacher-approve',
          note == null ? <String, dynamic>{} : {'note': note});

  /// POST /corrections/:id/reject — the reviewing teacher rejects a correction
  /// with a reason (C38; a rejected correction never reaches reprint). Body
  /// matches RejectCorrectionDto {reject_reason} (required, non-empty). Returns
  /// the updated correction row; throws on non-2xx with the server message.
  Future<Map<String, dynamic>> rejectCorrection(String id, String reason) =>
      _schoolPost('/corrections/$id/reject', {'reject_reason': reason});

  /// GET /teacher/notifications — the teacher's in-app notifications.
  Future<Map<String, dynamic>> teacherNotifications() => _sectionMap('/teacher/notifications');

  /// GET /teacher/tickets — complaints for the teacher's school.
  Future<List<dynamic>> teacherTickets() => _teacherList('/teacher/tickets');

  /// POST /teacher/proofs/:id/flag — record a proof defect (audited).
  /// Body: {reason (required, <=60), note? (<=1000)}. Returns the updated proof row.
  Future<Map<String, dynamic>> flagTeacherProof(
          String id, {required String reason, String? note}) =>
      _schoolPost('/teacher/proofs/$id/flag',
          {'reason': reason, if (note != null) 'note': note});

  /// POST /teacher/proofs/:id/correction — raise a Type-2 data correction from
  /// proof review (audited). Body: {field (required), old_value?, new_value
  /// (required), evidence_ref?, student_id?}.
  Future<Map<String, dynamic>> submitTeacherCorrection(
          String id, {
          required String field,
          String? oldValue,
          required String newValue,
          String? evidenceRef,
          String? studentId}) =>
      _schoolPost('/teacher/proofs/$id/correction', {
        'field': field,
        if (oldValue != null) 'old_value': oldValue,
        'new_value': newValue,
        if (evidenceRef != null) 'evidence_ref': evidenceRef,
        if (studentId != null) 'student_id': studentId,
      });

  /// POST /complaints — raise a support ticket (C37) for the teacher's own
  /// school. Body matches CreateComplaintDto: {subject (required, <=200),
  /// detail?}. The backend sets status='open', raised_by = the caller and
  /// derives the C44 SLA clocks from the complaint category.
  /// @RequireScope('client') — the teacher's JWT carries `client`, so a teacher
  /// may raise a ticket for their own school. Returns the created `data` map.
  Future<Map<String, dynamic>> teacherRaiseTicket(Map<String, dynamic> body) =>
      _schoolPost('/complaints', body);

  /// GET /teacher/deadlines — honest-empty until a deadline table exists.
  Future<Map<String, dynamic>> teacherDeadlines() => _sectionMap('/teacher/deadlines');

  /// GET /teacher/social-cards — honest-empty until a social-cards table exists.
  Future<Map<String, dynamic>> teacherSocialCards() => _sectionMap('/teacher/social-cards');

  /// GET /teacher/reports — the Reports screen's REAL class aggregates
  /// (`studentsInScope`, `missingPhotos`, `unverified`, `proofsPending`,
  /// `correctionsPending`, `perClass[{students,verified,completeness}]`,
  /// `deadlines`). `meta.deadlinesAvailable:false` means no deadline table
  /// exists yet — the screen says so instead of inventing deadlines.
  Future<Map<String, dynamic>> teacherReports() => _sectionMap('/teacher/reports');

  /// GET /teacher/products — published products list (`teacher.service.ts`
  /// `products`). No products table exists yet → honest empty
  /// `{data:[], meta:{available:false, reason:'no-products-table'}}`; the
  /// gallery names that reason instead of a sample catalogue.
  Future<Map<String, dynamic>> teacherProducts() => _sectionMap('/teacher/products');

  /// GET /teacher/proofs/:id — ONE class-scoped proof + its review trail.
  /// A proof outside the caller's classes 404s (`PROOF_NOT_FOUND`).
  Future<Map<String, dynamic>> teacherProof(String id) async {
    final body = await _sectionMap('/teacher/proofs/$id');
    final d = body['data'];
    return d is Map ? Map<String, dynamic>.from(d) : <String, dynamic>{};
  }

  /// POST /teacher/proofs/:id/review `{decision:'approve'|'reject', note?}` —
  /// the CLASS-SCOPED teacher proof review (C24/C36). The decision lands in
  /// `proof_reviews` (`approved` / `changes_requested`); the response carries
  /// `finalApproval:false` because the final sign-off stays the Principal's.
  Future<Map<String, dynamic>> teacherReviewProof(String id, String decision,
          {String? note}) =>
      _schoolPost('/teacher/proofs/$id/review', {
        'decision': decision,
        if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      });

  /// POST /teacher/students/:id/verify — record the class teacher's data
    /// verification (`students.verified_at`). Body: {verdict, remarks, marks}.
    /// Class-scoped; a student outside the caller's classes 404s (`STUDENT_NOT_FOUND`).
    /// Non-2xx throws with the server's own message so the UI surfaces an honest
    /// error instead of a fake success. On 2xx, the UI should render `—` for
    /// absent fields (honest-empty), never a sample value. Relies on GET
    /// /teacher/verify-queue fetch to populate the queue before navigating
    /// Save/Next/Prev actions.
    /// *Honest-empty guarantee:* when the student has no verification record,
    /// the method returns a map with `verified_at: null` and `verdict: null` —
    /// the UI must render `—` for all absent fields, never fabricated data.
    /// The endpoint is scoped to the caller's school; cross-campus access returns 404.
  Future<Map<String, dynamic>> teacherVerifyStudent(String id,
          {Map<String, dynamic> body = const {}}) =>
      _schoolPost('/teacher/students/$id/verify', body);

  /// GET /teacher/students/:id/card-events — the BW3 ID-card stage history of
  /// one student inside the caller's classes (class-scoped; foreign → 404).
  /// Returns an empty list with `meta.available:false` (honest-empty) when the
  /// student has no card-events recorded.
  Future<List<dynamic>> teacherCardEvents(String id) =>
      _teacherList('/teacher/students/$id/card-events');

  /// GET /student/id-card/pdf?student_id= — a PARENT's ward digital copy.
  /// The service resolves the student strictly within the caller's school and
  /// blocks a student from reading another student's card (`?student_id=` 404).
  Future<List<int>> studentIdCardPdfFor(String studentId) async {
    final r = await _get('/student/id-card/pdf?student_id=$studentId');
    if (r.statusCode == 200) return r.bodyBytes;
    throw Exception('student/id-card/pdf?student_id= ${r.statusCode} ${_errText(r)}');
  }

  /// GET /id-cards/class-pdf?class_id= — proof-reading PDF of ONE class.
  /// Teacher: only their assigned class; principal: any class. 403 otherwise.
  Future<List<int>> classIdCardPdf(String classId) async {
    final r = await _get('/id-cards/class-pdf?class_id=$classId');
    if (r.statusCode == 200) return r.bodyBytes;
    throw Exception('id-cards/class-pdf ${r.statusCode} ${_errText(r)}');
  }

  /// GET /id-cards/classes-pdf — principal: proof-reading PDF of ALL classes,
  /// class-wise (each class on its own page with a header). 403 for non-principals.
  Future<List<int>> classesIdCardPdf() async {
    final r = await _get('/id-cards/classes-pdf');
    if (r.statusCode == 200) return r.bodyBytes;
    throw Exception('id-cards/classes-pdf ${r.statusCode} ${_errText(r)}');
  }

  // ── ACCESS GOVERNANCE (P0/P1 · GATE-1; backend 7590f7c) ───────────────────
  // A campus Principal governs the ACCESS STATE of users on its OWN campus.
  // All five are @RequireScope('client'); the backend derives the campus from
  // the caller's token (never the body — S1.4) and rejects a non-native
  // authority with 403 NOT_DELEGATOR, another-campus targets with 403
  // NOT_IN_CAMPUS_SCOPE (C22) and Principal/platform targets with 403
  // CANNOT_RESTRICT_PRINCIPAL (C66). restrict / deactivate / force-logout
  // revoke the target's active sessions (C61) and every mutation is audited
  // (C37).

  /// GET /school/access — access states for the caller's OWN campus
  /// (tenant-isolated). Returns the `data` list of
  /// {user_id, full_name, email, role_key, status, active_sessions}.
  Future<List<dynamic>> listAccess() => _schoolList('/school/access');

  /// POST /school/access/:userId/restrict — status='restricted' + revoke all
  /// sessions (C61). `reason` is required and non-empty (≤200) and is audited.
  Future<Map<String, dynamic>> restrictUser(String userId, String reason) =>
      _schoolPost('/school/access/$userId/restrict', {'reason': reason});

  /// POST /school/access/:userId/deactivate — status='deactivated' + revoke all
  /// sessions. Optional `reason` (audited when supplied).
  Future<Map<String, dynamic>> deactivateUser(String userId, String? reason) =>
      _schoolPost('/school/access/$userId/deactivate', {'reason': reason});

  /// POST /school/access/:userId/force-logout — revoke ALL sessions WITHOUT
  /// changing status (C61, e.g. a stolen device). Optional `reason`.
  Future<Map<String, dynamic>> forceLogoutUser(String userId, String? reason) =>
      _schoolPost('/school/access/$userId/force-logout', {'reason': reason});

  /// POST /school/access/:userId/activate — restore status='active'
  /// (reactivation). Optional `reason`.
  Future<Map<String, dynamic>> activateUser(String userId, String? reason) =>
      _schoolPost('/school/access/$userId/activate', {'reason': reason});

  /// GET /parent/wards — the signed-in PARENT's wards, resolved by phone
  /// (real student ids). Parent role only; 403 otherwise.
  Future<List<dynamic>> parentWards() async {
    final r = await _get('/parent/wards');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) {
        final wards = data['wards'];
        if (wards is List) return wards;
      }
    }
    throw Exception('parent/wards ${r.statusCode} ${_errText(r)}');
  }

  // ─────────────────────────── Parent console ───────────────────────────

  /// GET /parent/profile — the parent's own account (real `users`).
  Future<Map<String, dynamic>> parentProfile() => _sectionMap('/parent/profile');

  /// GET /parent/transport — the parent's OWN children's bus (safeguard 3,
  /// backend bd0a25d): `data` is a LIST of per-child objects
  /// (studentName/route/driverName/vehicle/tripActive). Phone-bound wards only,
  /// never another family's bus, never the child's own GPS coordinates.
  Future<Map<String, dynamic>> parentTransport() => _sectionMap('/parent/transport');

  /// GET /parent/proofs — the parent's wards' proofs (real, via class→project).
  Future<List<dynamic>> parentProofs() => _teacherList('/parent/proofs');

  /// GET /parent/attendance — the parent's wards' attendance (real).
  Future<List<dynamic>> parentAttendance({int limit = 60}) =>
      _teacherList('/parent/attendance?limit=$limit');

  /// GET /parent/calendar — honest-empty until a calendar table exists.
  Future<Map<String, dynamic>> parentCalendar() => _sectionMap('/parent/calendar');

  /// GET /parent/notices — the school's notices (real `notices`).
  Future<List<dynamic>> parentNotices() => _teacherList('/parent/notices');

  /// GET /parent/id-card-status — wards' photo/card availability (real).
  Future<List<dynamic>> parentIdCardStatus() => _teacherList('/parent/id-card-status');

  /// GET /parent/corrections — wards' correction requests (real).
  Future<List<dynamic>> parentCorrections() => _teacherList('/parent/corrections');

  /// GET /parent/fees — honest-empty until a parent-fees table exists.
  Future<Map<String, dynamic>> parentFees() => _sectionMap('/parent/fees');

  /// GET /parent/social-cards — honest-empty until a social-cards table exists.
  Future<Map<String, dynamic>> parentSocialCards() => _sectionMap('/parent/social-cards');

  /// GET /parent/wards/:id/profile — the ward's OWN record (DOB, gender, blood
  /// group, father/mother guardian, address, valid-till) for the child-detail
  /// table. Ward-scoped + tenant-bound (404 STUDENT_NOT_FOUND for a foreign or
  /// deleted id). The parent-side replacement for `GET /student/profile?student_id=`
  /// (D-88 deliberately refuses that to parents). Returns the `{data:{...}}`
  /// envelope.
  Future<Map<String, dynamic>> parentWardProfile(String wardId) =>
      _sectionMap('/parent/wards/$wardId/profile');

  /// GET /parent/wards/:id/card-payload — the ward's ID-card preview/print
  /// payload (the school Form-Settings `show:true` fields + design metadata):
  /// the parent-side twin of `GET /school/students/:id/card-payload`. The
  /// backend route is being built — until it answers 200 the caller degrades
  /// to the honest `—` card (never a fabricated field). Returns the
  /// `{data:{...}}` envelope.
  Future<Map<String, dynamic>> parentWardCardPayload(String wardId) =>
      _sectionMap('/parent/wards/$wardId/card-payload');

  /// POST /parent/verify — the parent CONFIRMS the ward's data (the Verify
  /// screen's "Approve details" / "Confirm information").
  ///
  /// The body field is **snake_case `student_id`** — the backend DTO
  /// (`VerifyWardDto`) rejects `studentId` with a 400
  /// ("property studentId should not exist"). `fields` optionally narrows the
  /// confirmation to a subset of the visible card-payload keys (omitted =
  /// every `show:true` field is snapshotted); `note` is informational.
  ///
  /// Records who/when/what in `parent_verifications` + a `parent_verified`
  /// card event; only the caller's OWN ward resolves (another family's child
  /// → 404 STUDENT_NOT_FOUND). Returns the created `data` map
  /// `{id, studentId, verified, verifiedAt, by, proofVersion, fields, note}`.
  Future<Map<String, dynamic>> parentVerify(
    String studentId, {
    List<String>? fields,
    String? note,
  }) =>
      _schoolPost('/parent/verify', {
        'student_id': studentId,
        if (fields != null && fields.isNotEmpty) 'fields': fields,
        if (note != null && note.isNotEmpty) 'note': note,
      });

  /// GET /parent/wards/:id/verification — the ward's CURRENT verification
  /// state (the latest `parent_verifications` row, client-bounded). A never
  /// confirmed ward is an honest `{verified:false, verifiedAt:null, by:null,
  /// fields:[]}` — never fabricated. Returns the `{data:{...}}` map.
  Future<Map<String, dynamic>> parentVerification(String wardId) => _sectionMap('/parent/wards/$wardId/verification');

  /// GET /parent/tickets — the caller's OWN support tickets (real rows).
  /// Unwraps the {data:[...]} envelope before returning the list; an empty list
  /// is a real empty (the parent has raised none), not a block.
  Future<List<dynamic>> getParentTickets() async {
    final r = await _get('/parent/tickets');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception('parent/tickets ${r.statusCode} ${_errText(r)}');
  }

  /// POST /parent/tickets — raise a support ticket.
  /// Body: {subject (required, max 200), detail? (max 2000), priority? (low|normal|high)}.
  /// Returns the created ticket row map ({id, subject, status, createdAt, ...}).
  Future<Map<String, dynamic>> fileParentTicket({
    required String subject,
    String? detail,
    String? priority,
  }) async {
    final r = await _post('/parent/tickets', {
      'subject': subject,
      if (detail != null && detail.trim().isNotEmpty) 'detail': detail.trim(),
      if (priority != null && priority.trim().isNotEmpty)
        'priority': priority.trim(),
    });
    if (r.statusCode == 201 || r.statusCode == 200) {
      final parsed = jsonDecode(r.body);
      if (parsed is Map) return Map<String, dynamic>.from(parsed);
    }
    throw Exception('parent/tickets ${r.statusCode} ${_errText(r)}');
  }

  /// POST /notifications/mark-all-read — mark ALL of the caller's own unread
  /// in-app notifications read. User-scoped on the verified token (no body,
  /// no `user_id` trusted); already-read rows are untouched, so a re-run is
  /// `updated: 0`. Returns the `updated` count from `{data:{updated:N}}`.
  Future<int> notificationsMarkAllRead() async {
    final d = await _schoolPost('/notifications/mark-all-read', {});
    final n = d['updated'];
    return n is num ? n.toInt() : 0;
  }

  // ─────────────────────────── Staff console ───────────────────────────

  /// GET /staff/me — the signed-in staff member's own profile (real `users`).
  Future<Map<String, dynamic>> staffMe() => _sectionMap('/staff/me');

  /// GET /staff/wallet — the school's prepaid wallet balance (real `wallets`).
  Future<Map<String, dynamic>> staffWallet() => _sectionMap('/staff/wallet');

  /// GET /tasks — the C51-visible task/milestone list for the caller's scope.
  /// A client (school) caller sees ONLY `client_visible` tasks (notes stripped
  /// server-side); a vendor caller sees its assigned internal tasks; Super Admin
  /// sees all. Returns `{data:[…]}` newest-first. Never `/staff/tasks`.
  Future<List<dynamic>> tasksList() => _schoolList('/tasks');

  // ─────────────────────────── Driver console ───────────────────────────

  /// GET /driver/incidents — honest-empty until a driver-incidents table exists.
  Future<Map<String, dynamic>> driverIncidents() => _sectionMap('/driver/incidents');

  /// GET /driver/recognition-cards — honest-empty until a recognition-cards table exists.
  Future<Map<String, dynamic>> driverRecognitionCards() => _sectionMap('/driver/recognition-cards');

  /// GET /transport/driver/me — the signed-in DRIVER's OWN registry row
  /// (route/vehicle/status + latest GPS fix), server-resolved via the user_id
  /// link. Driver role only (`transport.driver.view_own`); a driver with no
  /// linked row -> 403 DRIVER_NOT_LINKED. The map/fix-poll stays honest-blocked
  /// on the client (B3/C75) — this is the read surface, not live GPS.
  Future<Map<String, dynamic>> transportDriverMe() =>
      _schoolMap('/transport/driver/me');

  // ── LIVE trip lifecycle (driver device, owner request 2026-12-21) ─────────
  // Backend: src/modules/transport/transport.controller.ts. All four routes are
  // `@RequirePermission('transport.driver.view_own')` + `@RequireScope('client')`
  // and resolve the caller's OWN transport_drivers row server-side — the body
  // never carries a driverId (a mismatched one would be 403 anyway).

  /// POST /transport/consent {given, noticeVersion?} — safeguard 1. The trip
  /// start is 403 CONSENT_REQUIRED until a current consent row exists.
  Future<Map<String, dynamic>> transportConsent({
    required bool given,
    String? noticeVersion,
  }) =>
      _schoolPost('/transport/consent', {
        'given': given,
        if (noticeVersion != null) 'noticeVersion': noticeVersion,
      });

  /// POST /transport/trips/start {route?, vehicle?} — opens the driver's ONE
  /// active trip. A second active trip -> 409 ALREADY_ACTIVE.
  Future<Map<String, dynamic>> startTransportTrip({
    String? route,
    String? vehicle,
  }) =>
      _schoolPost('/transport/trips/start', {
        if (route != null) 'route': route,
        if (vehicle != null) 'vehicle': vehicle,
      });

  /// POST /transport/trips/:id/end {reason} — closes the driver's OWN trip.
  Future<Map<String, dynamic>> endTransportTrip(String tripId,
          {String reason = 'driver'}) =>
      _schoolPost('/transport/trips/$tripId/end', {'reason': reason});

  /// POST /transport/locations {lat,lng,speed?,heading?} — a live GPS fix from
  /// the driver device. The server requires an ACTIVE trip (409 NO_ACTIVE_TRIP)
  /// and the C75 platform setting `live_location.enabled` (403
  /// LIVE_LOCATION_DISABLED when off). `accuracy` stays client-side: the backend
  /// DTO does not declare it.
  Future<Map<String, dynamic>> transportReportFix({
    required double lat,
    required double lng,
    double? speed,
    double? heading,
  }) =>
      _schoolPost('/transport/locations', {
        'lat': lat,
        'lng': lng,
        if (speed != null && speed.isFinite) 'speed': speed,
        if (heading != null && heading.isFinite) 'heading': heading,
      });


  /// GET /student/vcard — the caller's own .vcf contact card (raw text).
  Future<String> studentVcard() async {
    final r = await _get('/student/vcard');
    if (r.statusCode == 200) return r.body;
    throw Exception('student/vcard ${r.statusCode} ${_errText(r)}');
  }

  /// GET /school/notices — the caller's own school notices (client-scoped).
  /// Verified live with a `student` token → 200 {data:[...]} (a student JWT
  /// carries the `client` claim, so ScopeGuard's `@RequireScope('client')`
  /// passes; the route declares no extra permission key).
  Future<List<dynamic>> studentNotices() => _schoolList('/school/notices');

  /// PATCH /school/notices/:id/read — mark ONE of the caller's own school
  /// notices read (migration 0028). Verified live with a `student` token → 200.
  Future<Map<String, dynamic>> studentMarkNoticeRead(String id) async {
    final r = await _patch('/school/notices/$id/read', {});
    if (r.statusCode >= 200 && r.statusCode < 300) {
      final j = jsonDecode(r.body);
      return j is Map ? Map<String, dynamic>.from(j) : <String, dynamic>{};
    }
    throw Exception('school/notices/$id/read ${r.statusCode} ${_errText(r)}');
  }

  /// PATCH /school/notices/read-all — mark ALL of the caller's own school
  /// notices read (migration 0028). Verified live with a `student` token → 200.
  Future<Map<String, dynamic>> studentMarkAllNoticesRead() async {
    final r = await _patch('/school/notices/read-all', {});
    if (r.statusCode >= 200 && r.statusCode < 300) {
      final j = jsonDecode(r.body);
      return j is Map ? Map<String, dynamic>.from(j) : <String, dynamic>{};
    }
    throw Exception('school/notices/read-all ${r.statusCode} ${_errText(r)}');
  }

  /// DELETE /school/students/:id — soft-delete the caller's own student
  /// (matrix §4.6 grants the teacher `student.soft_delete` in their assigned
  /// scope; the backend enforces school-authority + teacher-class scope and
  /// never a permanent delete from this surface). Returns true on 2xx.
  Future<bool> deleteStudent(String id) => _schoolDelete('/school/students/$id');

  // ================= lane/designer (Designer / Pre-Press app) =================
  // APPEND-ONLY block. The `designer` role is VENDOR-scoped (migration 0032), so
  // the Designer app reads the vendor-scoped routes (auth-only @RequireScope
  // ('vendor')) and the design module's vendor-scoped /api/* routes. The
  // client-scoped instance/proof-lock cycle is NOT reachable by this role —
  // those methods exist so the screen can make the real call and surface the
  // honest 403 scope note instead of inventing a success.

  /// GET /vendor/proofs — the vendor's REAL proofs (proof → project → client,
  /// C53 owner OR servicing). `data` rows:
  /// `{id, project_id, project_name, client_name, version, status,
  ///   watermarked_pdf_url, created_at, updated_at}`; `data:null` +
  /// `meta.reason` (no_proofs) = honest-empty. Throws on non-2xx.
  Future<Map<String, dynamic>> vendorProofs() =>
      _vendorEnvelope('/vendor/proofs');

  /// GET /vendor/projects — the vendor's REAL projects (C53). Rows:
  /// `{id, client_id, client_name, name, product_kind, status, created_at,
  ///   updated_at}`; `data:null` + `meta.reason` (no_projects) = honest-empty.
  Future<Map<String, dynamic>> vendorProjects() =>
      _vendorEnvelope('/vendor/projects');

  /// GET /vendor/overview — ONE aggregate of REAL counts:
  /// `{clients, students, projects, open_orders, awaiting_confirm, in_production}`.
  Future<Map<String, dynamic>> vendorOverview() =>
      _vendorEnvelope('/vendor/overview');

  /// GET /vendor/tickets — support tickets (complaints) assigned to this vendor.
  /// `data:null` + `meta.reason` (no_tickets) = honest-empty.
  Future<Map<String, dynamic>> vendorTickets() =>
      _vendorEnvelope('/vendor/tickets');

  /// POST /proofs/:proofId/review — record a proof review decision.
  /// Vendor-scoped (photos/templates.controller `@RequireScope('vendor')`, no
  /// permission key). `decision` is `approved` | `changes_requested`; `remarks`
  /// optional. NOTE: this is the vendor-side QA record (proof_reviews,
  /// append-only) — NOT the Principal's C36 sign-off, which stays on
  /// POST /school/proofs/:id/sign-off. Throws on non-2xx (404 for a foreign id).
  Future<Map<String, dynamic>> reviewProof(String proofId, String decision,
          {String? remarks}) async {
    final r = await _post('/proofs/$proofId/review', {
      'decision': decision,
      if (remarks != null && remarks.isNotEmpty) 'remarks': remarks,
    });
    if (r.statusCode >= 200 && r.statusCode < 300) {
      final j = jsonDecode(r.body);
      final data = j is Map ? j['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (j is Map) return Map<String, dynamic>.from(j);
    }
    throw Exception('proofs/$proofId/review ${r.statusCode} ${_errText(r)}');
  }

  /// POST /api/proofs/:id/lock — lock a design proof revision (immutable).
  /// CLIENT-scoped (`@RequireScope('client')`, design.proof.lock) so a
  /// vendor-scoped `designer` token gets 403 — the Designer app calls it only
  /// to report the honest scope result, never to fake a lock. Throws on non-2xx.
  Future<Map<String, dynamic>> lockDesignProof(String proofId) =>
      _schoolPost('/api/proofs/$proofId/lock', {});

  /// POST /api/projects/:pid/instances — use a master design in a project.
  /// CLIENT-scoped (`@RequireScope('client')`, design.instance.create) → 403 for
  /// the vendor-scoped designer. Throws on non-2xx.
  Future<Map<String, dynamic>> createDesignInstance(String projectId,
          {required String templateDesignId}) =>
      _schoolPost('/api/projects/$projectId/instances', {
        'template_design_id': templateDesignId,
      });

  /// POST /api/instances/:id/proofs — generate a proof revision for an instance.
  /// CLIENT-scoped (design.instance.proof.generate) → 403 for the designer.
  Future<Map<String, dynamic>> generateInstanceProof(String instanceId,
          {int? cardCount, Object? dataRef}) =>
      _schoolPost('/api/instances/$instanceId/proofs', {
        if (cardCount != null) 'card_count': cardCount,
        if (dataRef != null) 'data_ref': dataRef,
      });

  /// GET /designer/proof-queue — the designer's proof review queue
  /// (`{data:[{proofId, designName, schoolName, version, status, submittedAt,
  /// slaDueAt}], meta:{count}}`). Requested from the backend wave (BW3); it is
  /// NOT built yet, so this is STRICT: a non-2xx throws (404 route-missing
  /// included) and the screen renders the honest blocked state naming the exact
  /// missing route instead of an empty queue that looks like "no work".
  Future<List<dynamic>> designerProofQueue() async {
    final r = await _get('/designer/proof-queue');
    if (r.statusCode >= 200 && r.statusCode < 300) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : body;
      if (data is List) return data;
      if (data == null) return const [];
    }
    throw Exception(
        'designer/proof-queue ${r.statusCode} ${_errText(r)}');
  }

  /// POST /api/proofs/:id/review — the DESIGNER review decision (BW3 · matrix
  /// DS2). `decision` is `approve` | `reject`; `note` is optional. This is the
  /// design-module route (design_proof_revisions), NOT the photo-proof route
  /// `POST /proofs/:id/review` that [reviewProof] calls. `approve` runs the
  /// same transition as proof lock (status `locked`, instance `proof_locked`);
  /// `reject` sets status `rejected` + the note. Server errors surface
  /// verbatim: 400 VALIDATION (bad decision), 400 ALREADY_REJECTED / 400
  /// ALREADY_LOCKED (state), 403 NOT_AUTHORISED (non-vendor role), 404
  /// PROOF_NOT_FOUND (another vendor's school → empty-not-leak).
  Future<Map<String, dynamic>> designerReviewProof(String proofId,
          {required String decision, String? note}) async {
    final r = await _post('/api/proofs/$proofId/review', {
      'decision': decision,
      if (note != null && note.isNotEmpty) 'note': note,
    });
    if (r.statusCode >= 200 && r.statusCode < 300) {
      final j = jsonDecode(r.body);
      final data = j is Map ? j['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      if (j is Map) return Map<String, dynamic>.from(j);
    }
    throw Exception(
        'api/proofs/$proofId/review ${r.statusCode} ${_errText(r)}');
  }

  /// BW3 item 1 — GET /school/students/:id/card-events: append-only per-student
  /// ID-card stage history (school-data.controller.ts:206, client scope,
  /// `student.view`). Returns `[{stage, status, actorId, actorName, note, at}]`
  /// in chronological order — `stage` is one of data|photo|send_print|receipt|
  /// reprint|correction|status. This read NEVER derives an event: the ID-card
  /// stage stamps come from it verbatim, and a stage with no row stays absent.
  Future<List<Map<String, dynamic>>> studentCardEvents(String studentId) async {
    final r = await _get('/school/students/$studentId/card-events');
    if (r.statusCode >= 200 && r.statusCode < 300) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : body;
      if (data is List) {
        return data
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
      if (data == null) return const <Map<String, dynamic>>[];
    }
    throw Exception(
        'studentCardEvents $studentId ${r.statusCode} ${_errText(r)}');
  }

  // ── PR5 ROUND 3 (owner 2026-12-20) — send-print clarifications, photo,
  //    flat Form-Settings entities and the card payload. All APPENDED; no
  //    existing method's behaviour changed. ──────────────────────────────────

  /// POST /school/students/:id/send-print WITH clarifications (owner rule 2).
  /// `clarifications` is `[{fieldKey, reason}]` — ONE reason per blank
  /// `required:true && show:true` Form-Settings field. The server persists
  /// them and echoes them in tracking / card-payload. A non-authority role
  /// (teacher / staff) is refused regardless: 400 REQUIRED_FIELDS_MISSING
  /// (no bypass). An authority role missing any reason gets 400
  /// CLARIFICATION_REQUIRED with the unanswered `fields`. On 2xx returns the
  /// server `data` map; the two 400 codes throw [SendPrintException] so the
  /// screen can show the exact missing-field sheet and re-prompt.
  Future<Map<String, dynamic>> sendForPrintingClarified(
      String studentId, List<Map<String, dynamic>> clarifications) async {
    final r = await _post('/school/students/$studentId/send-print',
        <String, dynamic>{'clarifications': clarifications});
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    if (r.statusCode == 400) {
      throw SendPrintException.fromResponse(r.body, r.statusCode);
    }
    throw Exception('sendForPrintingClarified $studentId '
        '${r.statusCode} ${_errText(r)}');
  }

  /// POST /school/students/:id/photo — base64-in-JSON photo upload
  /// (school-data.controller.ts:196, `student.photo.upload`). Body:
  /// `{data_base64, mime, filename}`. Returns the server `data`
  /// ({id, url, student_id, review_status}). A locked profile (BW3 item 2)
  /// answers 409 PROFILE_LOCKED; a disabled channel 403 PHOTO_UPLOAD_DISABLED.
  Future<Map<String, dynamic>> uploadStudentPhoto(String studentId,
      {required String base64,
      required String mime,
      required String filename}) async {
    final r = await _post('/school/students/$studentId/photo',
        <String, dynamic>{
          'data_base64': base64,
          'mime': mime,
          'filename': filename,
        });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw Exception(
        'uploadStudentPhoto $studentId ${r.statusCode} ${_errText(r)}');
  }

  /// GET /school/forms/:tab (students | teachers | staff) — the campus's
  /// PER-ENTITY Form-Settings document, FLAT: `data.fields` is the full list
  /// ({key, label, type, show, required, locked, options}), `data.id` the
  /// entity slug. This is the single source of truth the Form Settings screen
  /// and the Add/Edit forms render (owner ruling 2026-12-19).
  Future<Map<String, dynamic>> schoolFormFields(String tab) async {
    final r = await _get('/school/forms/${Uri.encodeComponent(tab)}');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception('schoolFormFields $tab ${r.statusCode} ${_errText(r)}');
  }

  /// GET /school/students/:id/card-payload — the ID-card preview/print payload
  /// (school-data.controller.ts:121). `data` carries `fields[{key,label,
  /// type,required,locked,value}]` (only `show:true` fields), `missingRequired`
  /// and `clarifications[]` (the persisted send-print reasons).
  Future<Map<String, dynamic>> studentCardPayload(String studentId) async {
    final r = await _get('/school/students/$studentId/card-payload');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
    }
    throw Exception(
        'studentCardPayload $studentId ${r.statusCode} ${_errText(r)}');
  }

  // ============ Design & Proof Studio (PR3) — school-scoped ============
  // APPEND-ONLY block (2026-12-20). Every path here is the LIVE
  // `school-design.controller.ts` route (probed on :3100), never the
  // prototype's fake `api.js`. Reads are reader-scoped (principal/teacher/
  // staff); the writes are authority-only SERVER-side, so teacher/staff get
  // 403 NOT_AUTHORISED and a locked project gets 403 PROJECT_LOCKED.

  /// GET /school/design-projects — the school's card projects:
  /// `[{id,name,scope,designCount,status,due,stat,locked}]`.
  Future<List<dynamic>> schoolDesignProjects() =>
      _schoolList('/school/design-projects');

  /// GET /school/designs — the tenant's design catalog
  /// `[{id,name,cat,desc,color,previewUrl}]`.
  Future<List<dynamic>> schoolDesigns() => _schoolList('/school/designs');

  /// GET /school/design-selection[?projectId=] — the tenant-wide selection,
  /// one per project: `[{projectId,designId,designName,projectName,scope}]`.
  Future<List<dynamic>> schoolDesignSelection({String? projectId}) =>
      _schoolList('/school/design-selection'
          '${(projectId ?? '').isEmpty ? '' : '?projectId=$projectId'}');

  /// PUT /school/design-selection `{projectId, designId}` — ONE design per
  /// project, applied to the whole tenant. Throws [StudioApiException] with
  /// code `PROJECT_LOCKED` when the project is locked (change-request only).
  Future<Map<String, dynamic>> setSchoolDesignSelection({
    required String projectId,
    required String designId,
  }) async {
    final r = await _put('/school/design-selection',
        {'projectId': projectId, 'designId': designId});
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw StudioApiException.fromResponse(r.body, r.statusCode);
  }

  /// GET /school/design-rules?projectId= — the project's assignment rules
  /// `[{id,designId,field,op,values}]` (op: in|eq|neq|has|empty).
  Future<List<dynamic>> schoolDesignRules(String projectId) =>
      _schoolList('/school/design-rules?projectId=$projectId');

  /// POST /school/design-rules `{projectId,designId,field,op,values}` — one
  /// single-field rule. 400 `INVALID_RULE_FIELD` when the field is not in the
  /// students Form Settings document.
  Future<Map<String, dynamic>> createDesignRule({
    required String projectId,
    required String designId,
    required String field,
    required String op,
    List<String> values = const [],
  }) async {
    final r = await _post('/school/design-rules', {
      'projectId': projectId,
      'designId': designId,
      'field': field,
      'op': op,
      'values': values,
    });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw StudioApiException.fromResponse(r.body, r.statusCode);
  }

  /// DELETE /school/design-rules/:id — soft delete; true on 2xx.
  Future<bool> deleteDesignRule(String ruleId) =>
      _schoolDelete('/school/design-rules/$ruleId');

  /// GET /school/design-allocation?class=&projectId= — one row per student:
  /// `{studentId,name,admno,class,designId,designName,source,conflictWith[]}`
  /// where source is `Rule` | `Selection` | `Conflict` | `Unassigned`.
  Future<List<dynamic>> schoolDesignAllocation({String? cls, String? projectId}) {
    final q = <String>[
      if ((cls ?? '').isNotEmpty) 'class=${Uri.encodeComponent(cls!)}',
      if ((projectId ?? '').isNotEmpty) 'projectId=$projectId',
    ];
    return _schoolList(
        '/school/design-allocation${q.isEmpty ? '' : '?${q.join('&')}'}');
  }

  /// POST /school/design-projects/:id/validate — the real checklist:
  /// `{projectId, checks:[{key,label,pass,detail}], allPass}`.
  Future<Map<String, dynamic>> validateDesignProject(String projectId) async {
    final r = await _post('/school/design-projects/$projectId/validate', {});
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw StudioApiException.fromResponse(r.body, r.statusCode);
  }

  /// POST /school/design-projects/:id/lock — the lock gate: the server
  /// re-runs the validation checks AND requires the three Principal
  /// confirmations. A 400 carries code `LOCK_GATE_FAILED` with `failing[]`
  /// (check keys + `confirm.source|photos|layout`) → [StudioApiException].
  Future<Map<String, dynamic>> lockDesignProject(
    String projectId, {
    required bool source,
    required bool photos,
    required bool layout,
  }) async {
    final r = await _post('/school/design-projects/$projectId/lock', {
      'confirmations': {'source': source, 'photos': photos, 'layout': layout},
    });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw StudioApiException.fromResponse(r.body, r.statusCode);
  }

  /// GET /school/design-change-requests[?projectId=] — change requests
  /// `[{id,project_id,design_id,reason,status,decision_note,created_at,...}]`.
  Future<List<dynamic>> schoolDesignChanges({String? projectId}) =>
      _schoolList('/school/design-change-requests'
          '${(projectId ?? '').isEmpty ? '' : '?projectId=$projectId'}');

  /// POST /school/design-change-requests `{projectId, designId?, reason}`.
  Future<Map<String, dynamic>> raiseDesignChange({
    required String projectId,
    String? designId,
    required String reason,
  }) async {
    final r = await _post('/school/design-change-requests', {
      'projectId': projectId,
      if ((designId ?? '').isNotEmpty) 'designId': designId,
      'reason': reason,
    });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw StudioApiException.fromResponse(r.body, r.statusCode);
  }

  /// POST /school/design-change-requests/:id/decide
  /// `{decision: 'approve'|'reject', note?}` — authority-only.
  Future<Map<String, dynamic>> decideDesignChange(String changeId,
      String decision,
      {String? note}) async {
    final r = await _post('/school/design-change-requests/$changeId/decide', {
      'decision': decision,
      if ((note ?? '').isNotEmpty) 'note': note,
    });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    throw StudioApiException.fromResponse(r.body, r.statusCode);
  }

  /// GET /school/design-history?projectId= — audit trail
  /// `[{at,actor,action,detail}]` (newest first).
  Future<List<dynamic>> schoolDesignHistory({String? projectId}) =>
      _schoolList('/school/design-history'
          '${(projectId ?? '').isEmpty ? '' : '?projectId=$projectId'}');

  /// The proof-reading PDF route as an ABSOLUTE url. Principal:
  /// `/school/proof-reading/:projectId/pdf`, teacher: `/teacher/proof-reading/…`
  /// (the teacher route 403s `CLASS_SCOPE` for a class that is not theirs).
  String proofReadingPdfUrl(String projectId,
      {String? cls, bool teacher = false}) {
    final base = teacher ? '/teacher/proof-reading' : '/school/proof-reading';
    final q = (cls ?? '').isEmpty
        ? ''
        : '?class=${Uri.encodeComponent(cls!)}';
    return '$baseUrl$base/$projectId/pdf$q';
  }

  /// GET /school/proof-reading/:projectId/pdf?class= — the REAL generated PDF
  /// (~19 KB, pdfkit, the school's own student data). Throws
  /// [StudioApiException] (`CLASS_SCOPE` / `PROJECT_NOT_FOUND`) — never a fake
  /// file. Returns the raw bytes for the caller to open/download.
  Future<Uint8List> proofReadingPdf(String projectId,
      {String? cls, bool teacher = false}) async {
    final r = await _get(proofReadingPdfUrl(projectId, cls: cls, teacher: teacher)
        .substring(baseUrl.length));
    if (r.statusCode == 200) return r.bodyBytes;
    throw StudioApiException.fromResponse(r.body, r.statusCode);
  }

  // ── D8 school channel settings + correction review (2026-12-20) ───────────
  // Live-proven on :3100 with the demo Principal token:
  //   GET   /school/settings → 200 {data:{parents:{photo_upload,correction},
  //                                      students:{photo_upload,correction}}}
  //   PATCH /school/settings {group, setting, enabled} → 200
  //         {data:{key,value:{enabled}}}; a wrong body → 400 VALIDATION.
  //   GET   /corrections → 200 {data:[{id,student_id,class_id,field,old_value,
  //         new_value,raised_by_role,status,student_name,…}]} (school-scoped
  //         for a client token; /school/corrections is 404 — NOT the route).
  //   POST  /corrections/:id/sign-off → 200 {data:{…status:'signed_off'}}.

  /// GET /school/settings — the parent/student channels the Principal toggles.
  /// Returns the inner `data` map: `{parents:{photo_upload,correction},
  /// students:{photo_upload,correction}}` (server defaults ON).
  Future<Map<String, dynamic>> schoolChannelSettings() async {
    final body = await _envelope('/school/settings');
    final data = body['data'];
    if (data is Map) return Map<String, dynamic>.from(data);
    return <String, dynamic>{};
  }

  /// PATCH /school/settings — toggle ONE channel (Principal / Super Principal /
  /// Owner only, enforced server-side). `group` ∈ {parents, students};
  /// `setting` ∈ {photo_upload, correction}; `enabled` boolean. A malformed body
  /// is refused 400 `VALIDATION` with the server's own message — never faked.
  Future<Map<String, dynamic>> schoolChannelSettingsUpdate({
    required String group,
    required String setting,
    required bool enabled,
  }) async {
    final r = await _patch('/school/settings', <String, dynamic>{
      'group': group,
      'setting': setting,
      'enabled': enabled,
    });
    if (r.statusCode == 200 || r.statusCode == 201) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is Map) return Map<String, dynamic>.from(data);
      return <String, dynamic>{};
    }
    // Keep the server's own code + message (a wrong body is refused
    // 400 `VALIDATION` with the exact required shape) so the screen can show it
    // verbatim instead of a generic failure.
    String code = '';
    String message = '';
    try {
      final b = jsonDecode(r.body);
      if (b is Map) {
        code = '${b['code'] ?? ''}';
        message = '${b['message'] ?? ''}';
      }
    } catch (_) {
      // malformed body — the status below still surfaces honestly.
    }
    throw SchoolSettingsException(
        statusCode: r.statusCode, code: code, message: message);
  }

  /// GET /corrections[?status=] — the school's data-correction requests
  /// (`{data:[…]}`, newest first). A client token is scoped to its own school
  /// server-side (empty-not-leak). Never `/school/corrections` (404).
  Future<List<dynamic>> schoolCorrections({String? status}) async {
    final q = (status ?? '').isEmpty
        ? ''
        : '?status=${Uri.encodeComponent(status!)}';
    return _schoolList('/corrections$q');
  }

  /// POST /corrections/:id/sign-off — the final sign-off (Principal / Super
  /// Principal / Owner; server enforces `SIGN_OFF_NOT_PERMITTED` /
  /// `TEACHER_APPROVAL_REQUIRED`). Returns the updated correction row.
  Future<Map<String, dynamic>> signOffCorrection(String id) =>
      _schoolPost('/corrections/$id/sign-off', <String, dynamic>{});

  // ─── Push notifications (P13 "PUSH") ─────────────────────────────────────
  //
  // Backend lane contract (owner-approved 2026-12-20, NOT yet merged on the
  // :3100 build — the app codes against this shape and reports honestly when
  // the route 404s):
  //   GET  /push/public-key   → VAPID application server key (base64url)
  //   POST /push/subscribe    → web push subscription {endpoint, keys}
  //   POST /push/device       → FCM token {kind:'android', token, deviceLabel}

  /// GET /push/public-key → the VAPID application server key as a base64url
  /// string. Accepts both the bare `{data:'<key>'}` / `{publicKey:…}` shapes and
  /// a plain `{"publicKey":"…"}` body. Returns '' when the backend has no key
  /// configured (honest "not enabled", never a fabricated key). Throws on
  /// non-2xx (the caller reports the missing backend lane).
  Future<String> pushPublicKey() async {
    final r = await _get('/push/public-key');
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('push/public-key ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body);
    if (j is String) return j.trim();
    if (j is Map) {
      for (final k in const ['publicKey', 'key', 'vapidPublicKey', 'public_key']) {
        final v = j[k];
        if (v is String && v.trim().isNotEmpty) return v.trim();
      }
      final d = j['data'];
      if (d is String && d.trim().isNotEmpty) return d.trim();
      if (d is Map) {
        for (final k in const ['publicKey', 'key', 'vapidPublicKey']) {
          final v = d[k];
          if (v is String && v.trim().isNotEmpty) return v.trim();
        }
      }
    }
    return '';
  }

  /// POST /push/subscribe — register a web push subscription for this browser
  /// on this device. [subscription] is the browser's PushSubscription JSON
  /// (`{endpoint, expirationTime, keys:{p256dh, auth}}`). Returns the backend
  /// body (usually `{id, active}`). Throws on non-2xx.
  Future<Map<String, dynamic>> pushSubscribe(
      Map<String, dynamic> subscription, {String? deviceLabel}) async {
    final r = await _post('/push/subscribe', {
      'subscription': subscription,
      if (deviceLabel != null && deviceLabel.isNotEmpty)
        'deviceLabel': deviceLabel,
    });
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('push/subscribe ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body);
    if (j is Map) {
      final d = j['data'];
      if (d is Map) return d.cast<String, dynamic>();
      return j.cast<String, dynamic>();
    }
    return <String, dynamic>{};
  }

  /// POST /push/device — register an FCM registration token for this device.
  /// [kind] is 'android' (or 'ios' later). Throws on non-2xx.
  Future<Map<String, dynamic>> pushRegisterDevice({
    required String token,
    String kind = 'android',
    String? deviceLabel,
  }) async {
    final r = await _post('/push/device', {
      'kind': kind,
      'token': token,
      if (deviceLabel != null && deviceLabel.isNotEmpty)
        'deviceLabel': deviceLabel,
    });
    if (r.statusCode < 200 || r.statusCode >= 300) {
      throw Exception('push/device ${r.statusCode} ${_errText(r)}');
    }
    final j = jsonDecode(r.body);
    if (j is Map) {
      final d = j['data'];
      if (d is Map) return d.cast<String, dynamic>();
      return j.cast<String, dynamic>();
    }
    return <String, dynamic>{};
  }
}

/// A non-2xx from `PATCH /school/settings` (D8 parent/student channels).
/// A malformed body is refused 400 `VALIDATION` with the server's own message
/// (the exact required shape) — the screen shows it verbatim and never flips a
/// switch on a failed write.
class SchoolSettingsException implements Exception {
  SchoolSettingsException({
    required this.statusCode,
    required this.code,
    required this.message,
  });

  final int statusCode;
  final String code;
  final String message;

  bool get isValidation => code == 'VALIDATION' || statusCode == 400;

  @override
  String toString() => message.isEmpty
      ? 'school/settings $statusCode'
      : 'school/settings $statusCode ${code.isEmpty ? '' : '$code '}$message';
}

/// A 4xx from the Design & Proof Studio routes. `code` is the server's own
/// code (`LOCK_GATE_FAILED`, `PROJECT_LOCKED`, `NOT_AUTHORISED`,
/// `INVALID_RULE_FIELD`, `CLASS_SCOPE`, `PROJECT_NOT_FOUND`, `VALIDATION`).
/// [failing] carries the lock gate's failing keys so the screen can highlight
/// exactly the row the server rejected.
class StudioApiException implements Exception {
  StudioApiException({
    required this.statusCode,
    required this.code,
    required this.message,
    this.failing = const [],
  });

  final int statusCode;
  final String code;
  final String message;
  final List<String> failing;

  bool get isLockGateFailed => code == 'LOCK_GATE_FAILED';
  bool get isProjectLocked => code == 'PROJECT_LOCKED';
  bool get isNotAuthorised => code == 'NOT_AUTHORISED' || statusCode == 403;
  bool get isClassScope => code == 'CLASS_SCOPE';

  factory StudioApiException.fromResponse(String body, int status) {
    var code = '';
    var message = '';
    var failing = <String>[];
    try {
      final j = jsonDecode(body);
      if (j is Map) {
        code = '${j['code'] ?? ''}';
        message = '${j['message'] ?? j['error'] ?? ''}';
        final raw = j['failing'];
        if (raw is List) failing = raw.map((e) => '$e').toList();
      }
    } catch (_) {
      // A non-JSON body (e.g. a PDF error page) still surfaces the status.
    }
    return StudioApiException(
        statusCode: status, code: code, message: message, failing: failing);
  }

  @override
  String toString() =>
      '${code.isEmpty ? 'HTTP $statusCode' : code}${message.isEmpty ? '' : ' — $message'}';
}

/// A 400 body from POST /school/students/:id/send-print. `code` is
/// `REQUIRED_FIELDS_MISSING` (non-authority) or `CLARIFICATION_REQUIRED`
/// (authority, unanswered fields). `fields` is `[{key,label}]` — the blank
/// required fields the screen must re-prompt for.
class SendPrintException implements Exception {
  SendPrintException({
    required this.code,
    required this.message,
    required this.fields,
    required this.statusCode,
  });

  final String code;
  final String message;
  final List<Map<String, dynamic>> fields;
  final int statusCode;

  bool get isRequiredMissing => code == 'REQUIRED_FIELDS_MISSING';
  bool get isClarificationRequired => code == 'CLARIFICATION_REQUIRED';

  factory SendPrintException.fromResponse(String body, int status) {
    var code = '';
    var message = '';
    var fields = <Map<String, dynamic>>[];
    try {
      final j = jsonDecode(body);
      if (j is Map) {
        code = '${j['code'] ?? ''}';
        message = '${j['message'] ?? ''}';
        final raw = j['fields'];
        if (raw is List) {
          fields = raw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        }
      }
    } catch (_) {
      // Fall through — a malformed body still surfaces the status.
    }
    return SendPrintException(
        code: code, message: message, fields: fields, statusCode: status);
  }

  @override
  String toString() => 'SendPrintException $code ($statusCode): $message';
}
