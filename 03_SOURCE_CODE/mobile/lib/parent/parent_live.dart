/// Live parent console — loads the REAL parent endpoints (which already exist
/// on the backend and already have [Api] client methods) and exposes the
/// server values to the parent screens, replacing the prototype's sample
/// content (`parParent` / `parWards` / `parCorrections` / `parSocialCards`).
///
/// Wired endpoints (all client-only reads; no backend file touched, no DB):
///   GET /parent/profile       → profile (real `users`)
///   GET /parent/wards         → the parent's wards, resolved by phone
///   GET /parent/attendance    → wards' attendance records
///   GET /parent/id-card-status→ wards' photo/card availability
///   GET /parent/proofs        → wards' proofs (via class→project)
///   GET /parent/notices       → the school's notices
///   GET /parent/corrections   → wards' correction requests
///   GET /parent/transport     → honest-empty (no student-route table)
///   GET /parent/social-cards  → honest-empty (no social-cards table)
///   GET /parent/calendar      → honest-empty (no calendar table)
///   GET /parent/fees          → honest-empty (no parent-fees table)
///   GET /notifications        → the parent's own in-app notifications
///
/// Honesty rules (C28 · "never fabricate"):
///   • A field the endpoint returns with a real value is shown verbatim.
///   • A field the endpoint returns as `null` — or does NOT return at all
///     (relation, school name, DOB, blood group, gender, guardians, bus live
///     feed, workflow timeline, activity, etc.) — renders the honest empty
///     marker `—`, never a prototype sample.
///   • An endpoint that returns an empty list / `{data:null}` shows the honest
///     empty state, never invented rows.
///
/// Loading + error-retry follow the existing `PrAsync`/`PrError` pattern.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import 'parent_data.dart';

/// The honest empty marker for a field a parent endpoint does not return a
/// value for. Rendered verbatim — never replaced with sample data.
const String kParEmpty = '\u2014';

/// Null/blank-safe text for an endpoint value; honest empty when absent.
String parTxt(Object? v) {
  if (v == null) return kParEmpty;
  final s = '$v'.trim();
  return s.isEmpty ? kParEmpty : s;
}

const List<String> _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/// `2026-11-22T14:32:00.000Z` → `22 Nov 2026 · 14:32`; honest `—` if unparsable.
String parDate(Object? v) {
  if (v == null) return kParEmpty;
  final s = '$v'.trim();
  if (s.isEmpty) return kParEmpty;
  final d = DateTime.tryParse(s);
  if (d == null) return s.length > 10 ? s.substring(0, 10) : s;
  final two = (int n) => n.toString().padLeft(2, '0');
  return '${d.day} ${_months[d.month - 1]} ${d.year} · '
      '${two(d.hour)}:${two(d.minute)}';
}

/// `2026-11-22T14:32:00.000Z` → `22 Nov 2026`; honest `—` if unparsable.
String parDay(Object? v) {
  if (v == null) return kParEmpty;
  final s = '$v'.trim();
  if (s.isEmpty) return kParEmpty;
  final d = DateTime.tryParse(s);
  if (d == null) return s.length > 10 ? s.substring(0, 10) : s;
  return '${d.day} ${_months[d.month - 1]} ${d.year}';
}

/// Loads + holds every real parent endpoint for one parent session.
///
/// Each read is independent and caught on its own, so one failing endpoint
/// never blanks the surfaces backed by the others. Only a missing PROFILE
/// (the identity that titles the whole app) is a hard, retryable error.
class ParLiveController extends ChangeNotifier {
  ParLiveController(this.api);
  final Api api;

  bool loading = true;
  /// Set only when the PROFILE read failed (primary identity surface).
  String? error;

  Map<String, dynamic> _profile = const {};
  /// Real school name for the incoming-call screen (GET /school/profile →
  /// `schoolName`, which answers 200 for a parent token). Honest `—` until read.
  String _schoolName = kParEmpty;
  List<Map<String, dynamic>> _wards = const [];
  List<Map<String, dynamic>> _attendance = const [];
  List<Map<String, dynamic>> _idCardStatus = const [];
  List<Map<String, dynamic>> _proofs = const [];
  List<Map<String, dynamic>> _notices = const [];
  List<Map<String, dynamic>> _corrections = const [];
  List<Map<String, dynamic>> _notifs = const [];
  // Real own-child bus rows (P1-5 safeguard 3, GET /parent/transport).
  List<Map<String, dynamic>> _transportRows = const [];

  // Per-ward detail (GET /parent/wards/:id/profile) — child-detail table.
  final Map<String, Map<String, dynamic>> _wardProfiles = {};

  // Per-ward ID-card payload (GET /parent/wards/:id/card-payload) — the
  // honest `—` card until the backend route answers 200.
  final Map<String, Map<String, dynamic>> _cardPayloads = {};
  // The honest-empty reason per ward when the card-payload route is not live.
  final Map<String, String> _cardPayloadReasons = {};
  final Set<String> _cardPayloadLoading = {};

  // Honest-empty sections (endpoint returns {data:[], meta:{available:false}}).
  String? _transportReason;
  String? _socialReason;
  String? _calendarReason;
  String? _feesReason;

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();

    // ── identity (hard error only here) ───────────────────────────────────
    Map<String, dynamic>? prof;
    try {
      final body = await api.parentProfile();
      final d = body['data'];
      if (d is Map) prof = Map<String, dynamic>.from(d);
    } catch (_) {
      prof = null;
    }

    // ── independent best-effort reads ─────────────────────────────────────
    final wards = await _safeList(() => api.parentWards());
    // Child detail: the real per-ward profile (DOB, gender, blood, guardians,
    // address, valid-till) for the child-detail table — never a sample value.
    final profiles = <String, Map<String, dynamic>>{};
    for (final w in wards) {
      final id = '${w['id'] ?? ''}';
      if (id.isEmpty) continue;
      final p = await _safeBody(() => api.parentWardProfile(id));
      final data = p['data'];
      if (data is Map) {
        profiles[id] = Map<String, dynamic>.from(data);
      }
    }
    final att = await _safeList(() => api.parentAttendance());
    final idc = await _safeList(() => api.parentIdCardStatus());
    final proofs = await _safeList(() => api.parentProofs());
    final notices = await _safeList(() => api.parentNotices());
    final corrections = await _safeList(() => api.parentCorrections());
    final notifs = await _safeNotifs();

    final transportData = await _safeBody(() => api.parentTransport());
    // School identity (GET /school/profile) — the call screen's "Incoming call"
    // name. A parent token gets 200 with `schoolName` (verified on :3100).
    final schoolBody = await _safeBody(() => api.schoolProfile());
    final schoolData = schoolBody['data'];
    _schoolName = schoolData is Map
        ? parTxt(schoolData['schoolName'])
        : kParEmpty;
    _transportRows = _rowsFrom(transportData);
    final transportReason = _reasonFrom(transportData);
    final socialReason = await _safeReason(() => api.parentSocialCards());
    final calendarReason = await _safeReason(() => api.parentCalendar());
    final feesReason = await _safeReason(() => api.parentFees());

    _profile = prof ?? const {};
    _wards = wards;
    _wardProfiles
      ..clear()
      ..addAll(profiles);
    // A fresh load re-derives card payloads on demand (ensureWardCard).
    _cardPayloads.clear();
    _cardPayloadReasons.clear();
    _cardPayloadLoading.clear();
    _attendance = att;
    _idCardStatus = idc;
    _proofs = proofs;
    _notices = notices;
    _corrections = corrections;
    _notifs = notifs;
    _transportReason = transportReason;
    _socialReason = socialReason;
    _calendarReason = calendarReason;
    _feesReason = feesReason;
    // Only a missing identity is a hard, retryable error for these surfaces.
    error = prof == null
        ? 'Could not load your profile. Check your connection and retry.'
        : null;
    loading = false;
    notifyListeners();
  }

  Future<List<Map<String, dynamic>>> _safeList(
      Future<List<dynamic>> Function() fn) async {
    try {
      final r = await fn();
      return r.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    } catch (_) {
      return const [];
    }
  }

  /// Fetches a `{data:...}` envelope, returning the raw decoded body, or an
  /// empty map on failure (callers degrade to the honest-unavailable state).
  Future<Map<String, dynamic>> _safeBody(
      Future<Map<String, dynamic>> Function() fn) async {
    try {
      return await fn();
    } catch (_) {
      return const {};
    }
  }

  /// Rows from a `{data:[...]}` body — the parent's own-child bus rows.
  List<Map<String, dynamic>> _rowsFrom(Map<String, dynamic> body) {
    final data = body['data'];
    if (data is List) {
      return data
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  /// The honest-empty `meta.reason` for a section whose endpoint reports
  /// `{data:[], meta:{available:false}}` (no backing table), else null.
  String? _reasonFrom(Map<String, dynamic> body) {
    final data = body['data'];
    if (data is List && data.isEmpty) {
      final meta = body['meta'];
      if (meta is Map && meta['available'] == false) {
        return parTxt(meta['reason']);
      }
    }
    return null;
  }

  /// Returns the honest-empty `meta.reason` when the endpoint is available
  /// but has no backing table, or null when it returned real data. A failed
  /// read returns 'read failed' (non-null) so the section degrades to the
  /// honest unavailable state rather than rendering an empty live layout.
  Future<String?> _safeReason(
      Future<Map<String, dynamic>> Function() fn) async {
    try {
      final body = await fn();
      final data = body['data'];
      if (data is List && data.isEmpty) {
        final meta = body['meta'];
        if (meta is Map && meta['available'] == false) {
          return parTxt(meta['reason']);
        }
      }
      return null;
    } catch (_) {
      return 'read failed';
    }
  }

  Future<List<Map<String, dynamic>>> _safeNotifs() async {
    try {
      final body = await api.notifications();
      final raw = body['notifications'];
      if (raw is List) {
        return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
    } catch (_) {}
    return const [];
  }

  // ── identity (GET /parent/profile) ───────────────────────────────────────
  String get fullName => parTxt(_profile['fullName']);
  String get firstName => fullName == kParEmpty
      ? kParEmpty
      : fullName.split(' ').first;
  String get email => parTxt(_profile['email']);
  String get phone => parTxt(_profile['phone']);
  String get status => parTxt(_profile['status']);
  String get role => parTxt(_profile['role']);
  /// The parent's relation to their ward — `GET /parent/profile` → `relation`
  /// (backend `wardRelation()`: "Father / Guardian 1" / "Mother / Guardian 2",
  /// null when the ward record carries no guardian slot) → honest `—` when the
  /// record does not say. Never guessed from the name.
  String get relation => parTxt(_profile['relation']);
  String get clientId => parTxt(_profile['clientId']);
  String get createdAt => parDate(_profile['createdAt']);

  /// Real school name (GET /school/profile `schoolName`) — the incoming-call
  /// screen's caller identity. Honest `—` when the read did not answer.
  String get schoolName => _schoolName;

  // ── wards (GET /parent/wards) ────────────────────────────────────────────
  List<Map<String, dynamic>> get wards => _wards;

  Map<String, dynamic>? wardAt(int i) =>
      i >= 0 && i < _wards.length ? _wards[i] : null;

  String wardName(Map<String, dynamic> w) => parTxt(w['full_name']);
  String wardClassName(Map<String, dynamic> w) => parTxt(w['class_name']);
  String wardAdmission(Map<String, dynamic> w) => parTxt(w['admission_no']);
  String wardRoll(Map<String, dynamic> w) => parTxt(w['roll_no']);
  String wardId(Map<String, dynamic> w) => '${w['id'] ?? ''}';

  /// Real ward id for the ID-card PDF download (empty when not phone-matched).
  String wardLiveId(int i) {
    final w = wardAt(i);
    return w == null ? '' : '${w['id'] ?? ''}';
  }

  /// The ward's REAL detail record (`GET /parent/wards/:id/profile`), or null
  /// when the endpoint did not return one (honest `—`, never a sample).
  Map<String, dynamic>? wardProfileFor(String wardId) => _wardProfiles[wardId];

  /// A detail value for the ward (from `/parent/wards/:id/profile`); honest
  /// empty when the endpoint did not return it.
  String wardDetail(String wardId, String key) {
    final p = _wardProfiles[wardId];
    if (p == null) return kParEmpty;
    return parTxt(p[key]);
  }

  /// Fetches the ward's ID-card payload (`GET /parent/wards/:id/card-payload`)
  /// exactly once per ward. The route is live (`parent.controller.ts:34`); when
  /// it returns no `data` (or fails for a non-ward id) the screen degrades to
  /// the honest `—` card ([cardPayloadFor] null + [cardPayloadReasonFor]).
  /// Never throws; the reason string is the honest empty marker, never a fake
  /// field value.
  Future<void> ensureWardCard(String wardId) async {
    if (wardId.isEmpty) return;
    if (_cardPayloads.containsKey(wardId) ||
        _cardPayloadReasons.containsKey(wardId) ||
        _cardPayloadLoading.contains(wardId)) {
      return;
    }
    _cardPayloadLoading.add(wardId);
    try {
      final body = await api.parentWardCardPayload(wardId);
      final data = body['data'];
      if (data is Map) {
        _cardPayloads[wardId] = Map<String, dynamic>.from(data);
      } else {
        _cardPayloadReasons[wardId] =
            'the card payload returned no data (GET /parent/wards/$wardId/card-payload)';
      }
    } catch (e) {
      _cardPayloadReasons[wardId] =
          'the card payload could not be loaded (GET /parent/wards/$wardId/card-payload): $e';
    } finally {
      _cardPayloadLoading.remove(wardId);
      notifyListeners();
    }
  }

  /// The ward's real card payload, or null when not loaded / not live.
  Map<String, dynamic>? cardPayloadFor(String wardId) => _cardPayloads[wardId];

  /// True once the card-payload route answered for this ward (either a real
  /// payload or the honest-empty reason — never "loading").
  bool cardPayloadResolved(String wardId) =>
      _cardPayloads.containsKey(wardId) ||
      _cardPayloadReasons.containsKey(wardId);

  /// The honest-empty reason when the card-payload route is not live; `—` if
  /// a real payload was loaded.
  String cardPayloadReasonFor(String wardId) =>
      _cardPayloadReasons[wardId] ?? kParEmpty;

  /// A card-payload field value for the ward by key; honest `—` when the
  /// route is not live or the field is absent/blank (C28).
  String cardField(String wardId, String key) {
    final payload = _cardPayloads[wardId];
    if (payload == null) return kParEmpty;
    final fields = payload['fields'];
    if (fields is List) {
      for (final f in fields) {
        if (f is Map && '${f['key']}' == key) {
          final v = f['value'];
          return parTxt(v);
        }
      }
    }
    return kParEmpty;
  }

  /// The first non-blank field value among [keys] (the card endpoint may key
  /// a value by either the form key or its display alias); honest `—` when
  /// none has a value.
  String cardFieldAny(String wardId, List<String> keys) {
    for (final k in keys) {
      final v = cardField(wardId, k);
      if (v != kParEmpty) return v;
    }
    return kParEmpty;
  }

  /// The design name from the payload (`design.designName`; legacy
  /// `template.name` fallback), honest `—` when absent.
  String cardDesignName(String wardId) {
    final payload = _cardPayloads[wardId];
    if (payload == null) return kParEmpty;
    final d = payload['design'];
    if (d is Map) {
      final n = d['designName'];
      if (n is String && n.trim().isNotEmpty) return n.trim();
    }
    final t = payload['template'];
    if (t is Map) {
      final n = t['name'];
      if (n is String && n.trim().isNotEmpty) return n.trim();
    }
    return kParEmpty;
  }

  /// The design colour band from the payload (`design.color`; legacy
  /// `card.background` fallback), null when absent (caller falls back to the
  /// theme primary).
  Color? cardDesignColor(String wardId) {
    final payload = _cardPayloads[wardId];
    if (payload == null) return null;
    final d = payload['design'];
    if (d is Map) {
      final raw = d['color'];
      if (raw is String && raw.trim().isNotEmpty) {
        final c = _parseHexColor(raw);
        if (c != null) return c;
      }
    }
    final card = payload['card'];
    if (card is Map) {
      final raw = card['background'];
      if (raw is String && raw.trim().isNotEmpty) {
        final c = _parseHexColor(raw);
        if (c != null) return c;
      }
    }
    return null;
  }

  static Color? _parseHexColor(String raw) {
    final v = raw.trim().replaceFirst('#', '');
    final parsed = int.tryParse(v, radix: 16);
    if (parsed == null) return null;
    return Color(v.length <= 6 ? 0xFF000000 | parsed : parsed);
  }

  /// The ward's print-payload fields as `(label, value)` pairs (Form Settings
  /// `show:true` only); a blank value renders the honest `—`. Empty when the
  /// route is not live or no fields exist.
  List<MapEntry<String, String>> cardFields(String wardId) {
    final payload = _cardPayloads[wardId];
    if (payload == null) return const [];
    final fields = payload['fields'];
    if (fields is List) {
      return [
        for (final f in fields.whereType<Map>())
          MapEntry(
            '${f['label'] ?? f['key'] ?? ''}',
            parTxt(f['value']).trim().isEmpty ? kParEmpty : parTxt(f['value']).trim(),
          ),
      ];
    }
    return const [];
  }

  /// The real card photo URL (http(s)) from the payload, or null → the card
  /// renders the honest "PHOTO MISSING" marker. `local://`/absent = no photo.
  String? cardPhotoUrl(String wardId) {
    final payload = _cardPayloads[wardId];
    if (payload == null) return null;
    String? url;
    final direct = payload['photo_url'];
    if (direct is String && direct.isNotEmpty) url = direct;
    final card = payload['card'];
    if (card is Map) {
      final nested = card['photo'];
      if (nested is Map && (url == null || url.isEmpty)) {
        url = '${nested['url'] ?? ''}';
      }
    }
    if (url != null && (url.startsWith('http://') || url.startsWith('https://'))) {
      return url;
    }
    return null;
  }

  // ── per-ward id-card status (GET /parent/id-card-status) ─────────────────
  Map<String, dynamic>? idCardFor(String wardId) {
    for (final r in _idCardStatus) {
      if ('${r['id'] ?? ''}' == wardId) return r;
    }
    return null;
  }

  /// The ward's real photo state as the prototype label: 'Captured' when the
  /// backend has a photo, 'Pending' when it does not (honest, not invented).
  String photoStatusFor(String wardId) {
    final c = idCardFor(wardId);
    if (c == null) return kParEmpty;
    final has = c['hasPhoto'];
    return has == true ? 'Captured' : 'Pending';
  }

  // ── per-ward proofs (GET /parent/proofs) ─────────────────────────────────
  List<Map<String, dynamic>> proofsFor(String wardId) =>
      _proofs.where((p) => '${p['studentId'] ?? ''}' == wardId).toList();

  /// The ward's real proof record (latest version) or null.
  Map<String, dynamic>? proofFor(String wardId) {
    final list = proofsFor(wardId);
    if (list.isEmpty) return null;
    return list.first; // backend orders by created_at DESC
  }

  // ── per-ward attendance (GET /parent/attendance) ─────────────────────────
  List<Map<String, dynamic>> attendanceFor(String wardId) =>
      _attendance.where((a) => '${a['studentId'] ?? ''}' == wardId).toList();

  // ── school-wide notices (GET /parent/notices) ────────────────────────────
  List<Map<String, dynamic>> get notices => _notices;

  // ── corrections (GET /parent/corrections) ────────────────────────────────
  List<Map<String, dynamic>> get corrections => _corrections;

  /// Re-reads just the corrections list (used after a parent raises a new
  /// correction request so the screen's "Previous requests" block reflects
  /// it without a full [load]).
  Future<void> refreshCorrections() async {
    _corrections = await _safeList(() => api.parentCorrections());
    notifyListeners();
  }

  // ── notifications (GET /notifications) ───────────────────────────────────
  List<Map<String, dynamic>> get notifs => _notifs;

  /// Unread count for the shell bell badge (honest 0 on any failure).
  int get unreadCount {
    var n = 0;
    for (final x in _notifs) {
      final readAt = x['read_at'] ?? x['readAt'];
      final status = '${x['status'] ?? ''}';
      if (readAt == null && status != 'read') n++;
    }
    return n;
  }

  // ── honest-empty sections ────────────────────────────────────────────────
  bool get transportAvailable => _transportReason == null;
  String get transportReason => _transportReason ?? kParEmpty;

  /// The real own-child bus row for a ward (matched by studentId), or null
  /// when the ward has no active transport assignment (honest empty, C28).
  Map<String, dynamic>? transportFor(String wardId) {
    for (final r in _transportRows) {
      if ('${r['studentId'] ?? ''}' == wardId) return r;
    }
    return null;
  }

  bool get socialAvailable => _socialReason == null;
  String get socialReason => _socialReason ?? kParEmpty;
  bool get calendarAvailable => _calendarReason == null;
  String get calendarReason => _calendarReason ?? kParEmpty;
  bool get feesAvailable => _feesReason == null;
  String get feesReason => _feesReason ?? kParEmpty;
}

/// Builds the prototype-model [ParWard] a screen renders, from the REAL
/// backend data. Every field the endpoints do not return carries the honest
/// empty value (`kParEmpty` / empty list) — never a prototype sample.
ParWard liveParWard(
  ParLiveController c,
  Map<String, dynamic> raw, {
  List<Map<String, dynamic>>? notices,
}) {
  final id = '${raw['id'] ?? ''}';
  final name = c.wardName(raw);
  final className = c.wardClassName(raw);
  final admission = c.wardAdmission(raw);
  final roll = c.wardRoll(raw);

  // Real child detail (GET /parent/wards/:id/profile) — DOB, gender, blood
    // group, guardians, address, valid-till, class, section, school, phone.
    // Absent → honest `—` (C28).
    final prof = c.wardProfileFor(id);
    final profNested = prof != null && prof['profile'] is Map
        ? Map<String, dynamic>.from(prof['profile'] as Map)
        : const <String, dynamic>{};
    String pick(List<String> keys) {
      for (final k in keys) {
        final v = prof?[k] ?? profNested[k];
        if (v != null) {
          final s = '$v'.trim();
          if (s.isNotEmpty && s != 'null') return s;
        }
      }
      return kParEmpty;
    }

    final dob = pick(['dob', 'dateOfBirth', 'date_of_birth']);
    final gender = pick(['gender', 'sex']);
    final blood = pick(['bloodGroup', 'blood_group', 'blood']);
    final father = pick(['father', 'fatherName', 'father_name']);
    final mother = pick(['mother', 'motherName', 'mother_name']);
    final address = pick(['address', 'homeAddress']);
    final validTill = pick(['validTill', 'valid_till']);
    final wardClass = pick(['className', 'class_name', 'class']);
    final wardSection = pick(['section', 'sectionName']);
    final wardPhone = pick(['phone', 'mobile', 'fatherPhone', 'guardianPhone']);
    final wardSchool = pick(['school', 'schoolName']);
    final wardSession = pick(['session', 'academicYear', 'academic_year']);

  // Real id-card status + proof record for this ward.
  //
  // `GET /parent/id-card-status` returns the whole prototype status projection
  // per ward (backend `ward-status.ts`, owner ruling 2026-12-21): `relation`,
  // `photoStatus`, `studentDataStatus`, `proofStatus`, `idCardStatus` — every
  // value derived from real rows. Absent → honest `—` (C28), never a sample.
  final proof = c.proofFor(id);
  final idc = c.idCardFor(id);
  String idcTxt(String key) {
    final v = idc?[key];
    if (v == null) return kParEmpty;
    final s = '$v'.trim();
    return s.isEmpty ? kParEmpty : s;
  }

  final photoStatus = idc?['photoStatus'] != null
      ? idcTxt('photoStatus')
      : c.photoStatusFor(id);
  final proofStatus = idc?['proofStatus'] != null
      ? idcTxt('proofStatus')
      : (proof == null ? kParEmpty : parTxt(proof['status']));
  final proofVersion = proof == null
      ? (idc?['proofVersion'] is int ? idc!['proofVersion'] as int : 0)
      : (proof['version'] is int ? proof['version'] as int : 0);
  final proofCreated = proof == null
      ? parDate(idc?['proofUpdatedAt'])
      : parDate(proof['createdAt']);
  final studentDataStatus = idcTxt('studentDataStatus');
  final idStatus = idcTxt('idCardStatus');

  // Real attendance → month stats + trend (honest empty when no records).
  final att = c.attendanceFor(id);
  final attMonths = _monthsFrom(att);
  final attTrend = _trendFrom(att);

  // School-wide notices → the ward's notice list (same for every ward).
  final wardNotices = <ParNotice>[
    for (final n in (notices ?? c.notices))
      ParNotice(
        kParEmpty,
        kParEmpty,
        parTxt(n['title']),
        parTxt(n['body']),
        parDay(n['createdAt']),
      ),
  ];

  // Transport: real own-child bus identity from GET /parent/transport
  // (P1-5 safeguard 3) when the ward has an active assignment; absent fields
  // stay honest-empty (C28). The backend returns route/driver/vehicle/trip
  // status ONLY — never ETA, speed, next-stop, capacity, pickup/drop times,
  // stops, or GPS coordinates (§20.4 D4 b) — so none of those are fabricated.
  final busRow = c.transportFor(id);
  final bus = busRow == null
      ? const ParBus(
          route: kParEmpty, no: kParEmpty, stop: kParEmpty, time: kParEmpty,
          speed: kParEmpty, eta: kParEmpty, nextStop: kParEmpty, status: kParEmpty,
          driver: kParEmpty, driverPhone: kParEmpty, capacity: kParEmpty,
          pickupTime: kParEmpty, dropTime: kParEmpty, liveStops: [],
        )
      : ParBus(
          route: parTxt(busRow['route']),
          // `no` carries the vehicle (the only vehicle field the backend returns).
          no: parTxt(busRow['vehicle']),
          stop: kParEmpty,
          time: kParEmpty,
          speed: kParEmpty,
          eta: kParEmpty,
          nextStop: kParEmpty,
          // Trip-status pill: the backend joins active-trip existence.
          status: (busRow['tripActive'] is bool && busRow['tripActive'] as bool)
              ? 'On trip'
              : 'Off trip',
          driver: parTxt(busRow['driverName']),
          driverPhone: kParEmpty, // never returned (C28) — not fabricated
          capacity: kParEmpty,
          pickupTime: kParEmpty,
          dropTime: kParEmpty,
          liveStops: const [], // no per-stop data returned — not invented
        );

  return ParWard(
    id: id.isEmpty ? kParEmpty : id,
    name: name,
    className: wardClass != kParEmpty ? '$wardClass · $wardSection' : className,
    section: wardSection,
    roll: roll,
    admission: admission,
    blood: blood,
    validTill: validTill,
    dob: dob,
    father: father,
    mother: mother,
    phone: wardPhone,
    gender: gender,
    school: wardSchool != kParEmpty ? wardSchool : kParEmpty,
    schoolCode: kParEmpty,
    session: wardSession,
    address: address,
    idStatus: idStatus,
    proof: ParProof(
      version: proofVersion,
      status: proofStatus,
      photoStatus: photoStatus,
      studentDataStatus: studentDataStatus,
      idStatus: idStatus,
      lastUpdated: proofCreated,
      front: photoStatus == 'Captured',
      back: photoStatus == 'Captured',
    ),
    bus: bus,
    qrToken: kParEmpty,
    attMonths: attMonths,
    attWeek: _weekFrom(att),
    calendar: _calendarFrom(att),
    notices: wardNotices,
    timeline: const [],
    activity: const [],
    attTrend: attTrend,
  );
}

/// Groups the ward's REAL attendance records into per-month stats, ordered
/// newest-first. Honest empty when the ward has no records.
List<ParAttMonth> _monthsFrom(List<Map<String, dynamic>> att) {
  final byMonth = <String, List<Map<String, dynamic>>>{};
  for (final a in att) {
    final d = DateTime.tryParse('${a['date'] ?? ''}');
    if (d == null) continue;
    final key = '${d.year}-${d.month.toString().padLeft(2, '0')}';
    byMonth.putIfAbsent(key, () => []).add(a);
  }
  final keys = byMonth.keys.toList()..sort((x, y) => y.compareTo(x));
  return [
    for (final key in keys)
      _monthStat(key, byMonth[key]!),
  ];
}

ParAttMonth _monthStat(String key, List<Map<String, dynamic>> rows) {
  final parts = key.split('-');
  final m = '${_months[int.parse(parts[1]) - 1]} ${parts[0]}';
  var present = 0, absent = 0, leave = 0, late = 0;
  for (final r in rows) {
    final s = '${r['status'] ?? ''}'.toLowerCase();
    if (s == 'present') present++;
    if (s == 'absent') absent++;
    if (s == 'leave') leave++;
    if (s == 'late') late++;
  }
  final working = rows.length;
  final pct = working == 0 ? 0 : (present / working * 100).round();
  return ParAttMonth(m, working, present, absent, leave, late, pct);
}

/// Monthly attendance-percent trend from the REAL records (newest-first).
List<ParTrend> _trendFrom(List<Map<String, dynamic>> att) {
  final months = _monthsFrom(att);
  return [
    for (final m in months.take(6))
      ParTrend(m.m, m.percent),
  ];
}

/// The ward's REAL per-day attendance marks for the newest month that has
/// records → the prototype's month calendar (`.cal-grid`,
/// `parent_app_hermes.html:3720-3725`). `dayTypes[day-1]` is the server's own
/// `status` (present|absent|leave|late); a Saturday/Sunday the school did not
/// mark renders `weekend` (`.cal-cell.weekend`). Never an invented mark: a day
/// with no record stays blank, exactly like the prototype's missing cells.
ParCalendar _calendarFrom(List<Map<String, dynamic>> att) {
  DateTime? newest;
  for (final a in att) {
    final d = DateTime.tryParse('${a['date'] ?? ''}');
    if (d == null) continue;
    if (newest == null || d.isAfter(newest)) newest = d;
  }
  if (newest == null) return ParCalendar(kParEmpty, 0, const []);
  final y = newest.year, m = newest.month;
  final days = DateTime(y, m + 1, 0).day;
  final types = List<String>.filled(days, '');
  for (final a in att) {
    final d = DateTime.tryParse('${a['date'] ?? ''}');
    if (d == null || d.year != y || d.month != m) continue;
    types[d.day - 1] = '${a['status'] ?? ''}'.toLowerCase();
  }
  for (var day = 1; day <= days; day++) {
    if (types[day - 1].isNotEmpty) continue;
    final wd = DateTime(y, m, day).weekday; // 1=Mon … 7=Sun
    if (wd == DateTime.saturday || wd == DateTime.sunday) {
      types[day - 1] = 'weekend';
    }
  }
  // Prototype `cal.startWeekday` counts from Sunday (dow = S,M,T,W,T,F,S).
  final startWeekday = DateTime(y, m, 1).weekday % 7;
  return ParCalendar('${_months[m - 1]} $y', startWeekday, types);
}

/// The last 7 REAL attendance days (oldest → newest) → the prototype's week
/// bars (`weekBars`, :3703-3710): 100% when the school marked present/late,
/// 0% with `miss` when absent/leave. Empty when the ward has no records.
List<ParAttWeek> _weekFrom(List<Map<String, dynamic>> att) {
  final rows = <(DateTime, String)>[];
  for (final a in att) {
    final d = DateTime.tryParse('${a['date'] ?? ''}');
    if (d == null) continue;
    rows.add((d, '${a['status'] ?? ''}'.toLowerCase()));
  }
  rows.sort((x, y) => x.$1.compareTo(y.$1));
  final last = rows.length > 7 ? rows.sublist(rows.length - 7) : rows;
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return [
    for (final r in last)
      ParAttWeek(
        dow[r.$1.weekday - 1],
        r.$2 == 'present' || r.$2 == 'late' ? 100 : 0,
        r.$2 == 'absent' || r.$2 == 'leave',
      ),
  ];
}
