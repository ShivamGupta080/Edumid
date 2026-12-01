import 'dart:convert';
import 'package:http/http.dart' as http;

/// EdumID mobile API client (M7). Talks to the NestJS backend /api/v1.
/// Security: role/authorization is decided server-side; the app never trusts
/// client-supplied role. The access token is held in memory; refresh token is
/// kept in secure storage in production.
class Api {
  Api({this.baseUrl = 'http://192.168.29.233:3000/api/v1'});
  final String baseUrl;
  String? _accessToken;

  void setToken(String token) => _accessToken = token;
  Map<String, String> get _auth => {
        'Content-Type': 'application/json',
        if (_accessToken != null) 'Authorization': 'Bearer $_accessToken',
      };

  Future<http.Response> _post(String path, Map<String, dynamic> body) =>
      http.post(Uri.parse('$baseUrl$path'), headers: _auth, body: jsonEncode(body));

  Future<http.Response> _get(String path) =>
      http.get(Uri.parse('$baseUrl$path'), headers: _auth);

  /// Login. The backend resolves the role; this app never sends one (§13.5).
  /// Returns the parsed response ({accessToken, refreshToken, role, userId})
  /// on success, or null on failure. The bearer token is stored internally and
  /// the caller only reads [role] for UI routing — never the reverse.
  Future<Map<String, dynamic>?> login(String email, String password) async {
    final r = await _post('/auth/login', {'email': email, 'password': password});
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      if (body is Map) {
        _accessToken = body['accessToken'] as String?;
        return Map<String, dynamic>.from(body);
      }
    }
    return null;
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

  /// Full roster of the caller's own school. Client-scoped server-side.
  /// GET /school/students -> the `data` list
  /// ({id, admissionNo, fullName, rollNo, gender, guardian, bloodGroup, status}).
  Future<List<dynamic>> schoolStudents() async {
    final r = await _get('/school/students');
    if (r.statusCode == 200) {
      final body = jsonDecode(r.body);
      final data = body is Map ? body['data'] : null;
      if (data is List) return data;
    }
    throw Exception('schoolStudents ${r.statusCode}');
  }

  /// Push offline-collected records (idempotent upsert, C43/C68).
  Future<List<dynamic>> syncStudents(String clientId, List<Map<String, dynamic>> records) async {
    final r = await _post('/sync/students', {'client_id': clientId, 'records': records});
    if (r.statusCode == 200) {
      return (jsonDecode(r.body) as Map)['results'] as List<dynamic>;
    }
    throw Exception('sync ${r.statusCode}');
  }

  Future<http.Response> _patch(String path, Map<String, dynamic> body) =>
      http.patch(Uri.parse('$baseUrl$path'), headers: _auth, body: jsonEncode(body));
  Future<http.Response> _delete(String path) =>
      http.delete(Uri.parse('$baseUrl$path'), headers: _auth);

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

  /// Classes of the caller's own school. GET /school/classes -> [{id,name,classScope}].
  Future<List<dynamic>> schoolClasses() => _schoolList('/school/classes');

  /// POST /school/classes -> {data:{id,...}}.
  Future<Map<String, dynamic>> createClass(Map<String, dynamic> body) =>
      _schoolPost('/school/classes', body);

  /// Proofs of the caller's own school. GET /school/proofs.
  Future<List<dynamic>> schoolProofs() => _schoolList('/school/proofs');

  /// Notices of the caller's own school. GET /school/notices -> [{id,title,body,createdAt}].
  Future<List<dynamic>> schoolNotices() => _schoolList('/school/notices');

  /// POST /school/notices -> {data:{id,...}}.
  Future<Map<String, dynamic>> createNotice(Map<String, dynamic> body) =>
      _schoolPost('/school/notices', body);

  /// Complaints of the caller's own school. GET /school/complaints.
  Future<List<dynamic>> schoolComplaints() => _schoolList('/school/complaints');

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
  Future<Map<String, dynamic>> updateStudent(
          String id, Map<String, dynamic> body) =>
      _schoolPatch('/school/students/$id', body);

  // ─── §6.5 OTP login ──────────────────────────────────────────────────────

  /// POST /auth/otp/login/request {identifier} — neutral on unknown identifier.
  /// Returns the parsed body (e.g. {sent, expiresIn}) or null on failure.
  Future<Map<String, dynamic>?> loginOtpRequest(String identifier) async {
    final r = await _post('/auth/otp/login/request', {'identifier': identifier});
    if (r.statusCode == 200) {
      final b = jsonDecode(r.body);
      if (b is Map) return Map<String, dynamic>.from(b);
    }
    return null;
  }

  /// POST /auth/otp/login/verify {identifier, otp} — same backend checks as
  /// password login. On success stores the access token and returns the body
  /// ({accessToken, refreshToken, role, userId}).
  Future<Map<String, dynamic>?> loginOtpVerify(
      String identifier, String otp) async {
    final r = await _post('/auth/otp/login/verify', {
      'identifier': identifier,
      'otp': otp,
    });
    if (r.statusCode == 200) {
      final b = jsonDecode(r.body);
      if (b is Map) {
        _accessToken = b['accessToken'] as String?;
        return Map<String, dynamic>.from(b);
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
}
