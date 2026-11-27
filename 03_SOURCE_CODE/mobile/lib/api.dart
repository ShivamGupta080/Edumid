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

  /// Push offline-collected records (idempotent upsert, C43/C68).
  Future<List<dynamic>> syncStudents(String clientId, List<Map<String, dynamic>> records) async {
    final r = await _post('/sync/students', {'client_id': clientId, 'records': records});
    if (r.statusCode == 200) {
      return (jsonDecode(r.body) as Map)['results'] as List<dynamic>;
    }
    throw Exception('sync ${r.statusCode}');
  }
}
