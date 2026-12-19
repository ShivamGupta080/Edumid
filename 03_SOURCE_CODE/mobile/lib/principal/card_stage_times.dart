/// Per-stage DATE/TIME stamps for the ID-card 8-stage journey.
///
/// UI truth: `idcard_tracking/idcard_tracking_final.html` progress bar (559) —
/// every `.seg` carries a `.tip` of the form
/// `Data Received · 28-JUL-2025 09:10 AM` (dd-MMM-yyyy hh:mm AM/PM), and the
/// detail popup shows the same 8-stage rail. A stage whose event does not
/// exist renders `—` — a timestamp is NEVER invented (C28).
///
/// The stamps come from the TWO real per-student reads, nothing else:
///   GET /school/students/:id/tracking     → `timeline[{type, at}]`
///   GET /school/students/:id/card-events  → `[{stage, status, at}]`
///
/// Mapping (prototype stage → real event):
///   1 Data Received        timeline `data_recorded`
///   2 Profile Edited       card-events `correction` (status edited)
///   3 Photo Added          card-events `photo`, else timeline `photo_uploaded`
///   4 Sent for Print       timeline `sent_for_print`, else card-events `send_print`
///   5 Printing Started     timeline `printing_released` (production job release)
///   6 Dispatched by Vendor timeline `dispatched` (shipment_events)
///   7 Delivered by Vendor  timeline `delivered` (shipment_events)
///   8 Received at School   card-events `receipt`, else timeline `full_receipt` /
///                          `partial_receipt` / `distribute`
///
/// There is no per-student source for a stage the backend has not recorded, so
/// that entry stays null and the caller renders `—`.
library;

/// The prototype's 8 stage labels (final 559 `.seg .tip`).
const List<String> kCardStageLabels = <String>[
  'Data Received',
  'Profile Edited',
  'Photo Added',
  'Sent for Print',
  'Printing Started',
  'Dispatched by Vendor',
  'Delivered by Vendor',
  'Received at School',
];

const List<String> _months = <String>[
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

/// IST is a fixed +05:30 offset (no DST) — the owner's timezone rule. Applied
/// explicitly so the stamp is identical on every device/locale.
DateTime toIst(DateTime at) =>
    at.toUtc().add(const Duration(hours: 5, minutes: 30));

/// Prototype stamp format `dd-MMM-yyyy hh:mm AM/PM` (IST).
/// A null timestamp renders the honest `—`, never a made-up date.
String fmtStageStamp(DateTime? at) {
  if (at == null) return '—';
  final ist = toIst(at);
  final h24 = ist.hour;
  final h12 = h24 % 12 == 0 ? 12 : h24 % 12;
  final ap = h24 < 12 ? 'AM' : 'PM';
  String p2(int n) => n.toString().padLeft(2, '0');
  return '${p2(ist.day)}-${_months[ist.month - 1]}-${ist.year} '
      '${p2(h12)}:${p2(ist.minute)} $ap';
}

/// The `.tip` text for one segment: `Label · stamp`, `Label · —` when the
/// stage has no recorded event.
String stageTip(int index, DateTime? at) =>
    '${kCardStageLabels[index]} · ${fmtStageStamp(at)}';

DateTime? _parse(dynamic v) {
  if (v == null) return null;
  final s = v.toString();
  if (s.isEmpty) return null;
  return DateTime.tryParse(s)?.toUtc();
}

/// The 8 stage timestamps (index 0 = stage 1). Null = no event on record.
List<DateTime?> cardStageTimes({
  Map<String, dynamic>? tracking,
  List<Map<String, dynamic>> cardEvents = const <Map<String, dynamic>>[],
}) {
  // First occurrence of each timeline type = when that stage actually happened.
  final tl = <String, DateTime>{};
  final raw = tracking?['timeline'];
  if (raw is List) {
    for (final e in raw) {
      if (e is! Map) continue;
      final type = (e['type'] ?? '').toString();
      final at = _parse(e['at']);
      if (type.isEmpty || at == null) continue;
      tl.putIfAbsent(type, () => at);
    }
  }

  DateTime? ev(String stage) {
    for (final e in cardEvents) {
      if ((e['stage'] ?? '').toString() != stage) continue;
      final at = _parse(e['at']);
      if (at != null) return at;
    }
    return null;
  }

  DateTime? first(List<DateTime?> xs) {
    for (final x in xs) {
      if (x != null) return x;
    }
    return null;
  }

  return <DateTime?>[
    tl['data_recorded'],
    ev('correction'),
    first(<DateTime?>[ev('photo'), tl['photo_uploaded']]),
    first(<DateTime?>[tl['sent_for_print'], ev('send_print')]),
    tl['printing_released'],
    tl['dispatched'],
    tl['delivered'],
    first(<DateTime?>[
      ev('receipt'),
      tl['full_receipt'],
      tl['partial_receipt'],
      tl['distribute'],
    ]),
  ];
}
