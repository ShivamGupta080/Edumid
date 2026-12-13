/// Live staff identity (GET /staff/me) + school wallet (GET /staff/wallet)
/// loader backing the staff dashboard hero, profile screen and wallet card.
///
/// Both endpoints already exist on the backend and already have [Api] client
/// methods ([Api.staffMe] / [Api.staffWallet]); this controller simply calls
/// them and exposes the REAL server values to the screens. It replaces the
/// prototype's sample identity/wallet (which used to come from `SData`).
///
/// Honesty rules (C28 · "never fabricate"):
///   • A field the endpoint returns with a real value is shown as-is.
///   • A field the endpoint returns as `null` (designation / employeeId /
///     department) — or does NOT return at all (gender, DOB, address,
///     emergency contact, campus, employment type, joining date, a friendly
///     school NAME) — renders the honest empty marker `—`, never a sample.
///   • `/staff/wallet` returns only {balance, updatedAt, ledgerEntries} — the
///     ledger COUNT, not the individual ledger rows — so the wallet card shows
///     the real balance + entry count and an honest empty ledger (no invented
///     rows). When the school has no wallet the endpoint returns
///     `{data:null, meta:{available:false}}` and the card shows the honest
///     unavailable state.
///
/// Loading + error-retry follow the existing `PrError` pattern used across the
/// principal screens. No backend file is touched; nothing is written to a DB.
library;

import 'package:flutter/material.dart';

import '../api.dart';

/// The honest empty marker for a field /staff/me or /staff/wallet does not
/// return a value for. Rendered verbatim — never replaced with sample data.
const String kStaffEmpty = '\u2014';

/// Null/blank-safe text for an endpoint value; honest empty when absent.
String staffTxt(Object? v) {
  if (v == null) return kStaffEmpty;
  final s = '$v'.trim();
  return s.isEmpty ? kStaffEmpty : s;
}

/// Loads + holds /staff/me and /staff/wallet for one staff session.
class StaffMeController extends ChangeNotifier {
  StaffMeController(this.api);
  final Api api;

  bool loading = true;
  /// Set only when the IDENTITY endpoint could not be read (the profile is the
  /// primary surface). A wallet failure degrades the wallet card only.
  String? error;
  /// Set when the WALLET read itself failed (network/HTTP) — retryable. An
  /// honest "no wallet for this school" is NOT an error ([walletReady] false,
  /// [walletReason] set) and shows the unavailable state instead.
  String? walletError;

  Map<String, dynamic> _me = const {};
  Map<String, dynamic>? _wallet; // wallet.data — null when unavailable
  bool _walletAvailable = true;
  String? _walletReason;
  String _schoolName = kStaffEmpty;
  String _schoolCode = kStaffEmpty;

  Future<void> load() async {
    loading = true;
    error = null;
    walletError = null;
    notifyListeners();

    // Identity and wallet are independent reads: a wallet problem must not
    // blank the profile, so each is caught on its own.
    Map<String, dynamic>? meData;
    try {
      // api.staffMe() is typed Map<String, dynamic> (the {data:{...}} body).
      final body = await api.staffMe();
      final d = body['data'];
      if (d is Map) meData = Map<String, dynamic>.from(d);
    } catch (_) {
      meData = null;
    }

    // School identity (GET /school/profile, client-scoped) — supplies the
    // friendly school NAME / CODE that /staff/me does not return. Non-fatal:
    // if the read fails (or returns nothing) the name honestly stays '—'.
    Map<String, dynamic>? schoolData;
    try {
      final p = await api.schoolProfile();
      schoolData = Map<String, dynamic>.from(p);
    } catch (_) {
      schoolData = null;
    }

    Map<String, dynamic>? walletData;
    bool walletOk = true;
    String? walletWhy;
    String? walletErr;
    try {
      final body = await api.staffWallet();
      final d = body['data'];
      if (d is Map) {
        walletData = Map<String, dynamic>.from(d);
      } else {
        // Honest empty: {data:null, meta:{available:false, reason}}.
        walletOk = false;
        final meta = body['meta'];
        walletWhy = meta is Map ? (meta['reason'] as String?) : null;
      }
    } catch (_) {
      walletOk = false;
      walletErr = 'Could not load the wallet. Check your connection and retry.';
    }

    _me = meData ?? const {};
    _wallet = walletData;
    _walletAvailable = walletOk;
    _walletReason = walletWhy;
    walletError = walletErr;
    _schoolName = staffTxt(schoolData?['schoolName']);
    _schoolCode = staffTxt(schoolData?['schoolCode']);
    // Only a missing IDENTITY is a hard, retryable error for these surfaces.
    error = meData == null
        ? 'Could not load your profile. Check your connection and retry.'
        : null;
    loading = false;
    notifyListeners();
  }

  // ── Identity (GET /staff/me) — honest getters ─────────────────────────────
  String get fullName => staffTxt(_me['fullName']);
  String get role => staffTxt(_me['role']);
  String get email => staffTxt(_me['email']);
  String get phone => staffTxt(_me['phone']);
  String get status => staffTxt(_me['status']);
  String get clientId => staffTxt(_me['clientId']);
  /// These three are returned as honest `null` by the backend (no such columns
  /// on `users` yet) — they render `—`, never the old sample values.
  String get designation => staffTxt(_me['designation']);
  String get employeeId => staffTxt(_me['employeeId']);
  String get department => staffTxt(_me['department']);
  /// A friendly school NAME is not returned by /staff/me (only a `clientId`),
  /// so it is read from GET /school/profile (`schoolName`); honest '—' when the
  /// school read fails or returns nothing.
  String get schoolName => _schoolName;
  /// School code from GET /school/profile (`schoolCode`); honest '—' when absent.
  String get schoolCode => _schoolCode;

  /// Initials for the avatar circle, from the REAL full name only.
  String get initials {
    final n = _me['fullName'] as String?;
    if (n == null || n.trim().isEmpty) return kStaffEmpty;
    return _initialsOf(n.trim());
  }

  static String _initialsOf(String name) {
    final parts =
        name.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return kStaffEmpty;
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return (parts.first.substring(0, 1) + parts.last.substring(0, 1))
        .toUpperCase();
  }

  // ── Wallet (GET /staff/wallet) — honest getters ───────────────────────────
  bool get walletReady => _walletAvailable && _wallet != null;
  /// Real balance, or null when the school has no wallet (honest empty).
  num? get walletBalance =>
      walletReady ? (_wallet!['balance'] as num?) : null;
  String get walletUpdated => walletReady
      ? staffTxt(_wallet!['updatedAt'] as String?)
      : kStaffEmpty;
  /// The endpoint returns the ledger ENTRY COUNT only (not the rows).
  String get walletLedgerCount => walletReady
      ? staffTxt(_wallet!['ledgerEntries'])
      : kStaffEmpty;
  String? get walletReason => _walletReason;
}
