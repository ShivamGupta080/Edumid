import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api.dart';
import '../app_theme_store.dart';
import '../features/settings/perf_setting_tile.dart';
import '../hm_animations.dart';
import '../login_screen.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'card_stage_times.dart';
import 'open_link_factory.dart';
import 'principal_forms.dart';
import 'principal_formsettings.dart';
import 'principal_widgets.dart';

/// DATA & DOCUMENTS (datahome): school-wide data overview — a faithful port of
/// the prototype's `screenDataHome()`: a hero (school + 3 live stats) plus the
/// four Data Section cards (Classes / Teachers / Students / Staff) carrying
/// LIVE backend counts. Counts come from GET /school/overview (students, staff),
/// GET /school/classes and GET /school/teachers — no sample numbers.
class DataHomeScreen extends StatefulWidget {
  const DataHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final ValueChanged<String> onOpen;

  @override
  State<DataHomeScreen> createState() => _DataHomeScreenState();
}

class _DataHomeScreenState extends State<DataHomeScreen> {
  bool _loading = true;
  String? _error;
  String _schoolName = '\u2014';
  int _students = 0, _teachers = 0, _classes = 0, _staff = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final o = await widget.api.schoolOverview();
      final classes = await widget.api.schoolClasses();
      final teachers = await widget.api.schoolTeachers();
      final counts = (o['counts'] is Map)
          ? (o['counts'] as Map).cast<String, dynamic>()
          : const <String, dynamic>{};
      if (!mounted) return;
      setState(() {
        _schoolName = (o['schoolName'] ?? '\u2014').toString();
        _students = (counts['students'] as num?)?.toInt() ?? 0;
        _staff = (counts['staff'] as num?)?.toInt() ?? 0;
        _classes = classes.length;
        _teachers = teachers.length;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load school data.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Data & documents',
              trailing: StatusChip('C2 · F · C64', dot: true)),
          Text('School-wide data overview · live from the backend.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          if (_loading)
            const PrSkeletonList()
          else if (_error != null)
            PrError(message: _error!, onRetry: _load)
          else ...[
            _hero(context, cs),
            const SizedBox(height: 20),
            _sectionHead(context, cs, 'Data Sections'),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 0, 'classes', Icons.menu_book_outlined,
                'Classes', _classes),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 1, 'teachers', Icons.person_outline,
                'Teachers', _teachers),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 1, 'data', Icons.school_outlined,
                'Students', _students),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 0, 'staff', Icons.badge_outlined,
                'Staff', _staff),
            const SizedBox(height: 8),
            Text(
                'School-wide data · role-scoped by permission (C23 · C28). '
                'DELETE is soft only (C6).',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ],
      ),
    );
  }

  Widget _hero(BuildContext context, ColorScheme cs) {
    return SectionCard(
      flat: true,
      padding: const EdgeInsets.all(20),
      children: [
        Row(
          children: [
            Container(
              width: 48, height: 48, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, 0),
                borderRadius: BorderRadius.circular(15)),
              child: Icon(Icons.school_outlined, color: M3Vibrant.onContainer(cs, 0)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_schoolName,
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  Text('Main Campus · Noida',
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            _stat(context, _students, 'Students'),
            _stat(context, _teachers, 'Teachers'),
            _stat(context, _classes, 'Classes'),
          ],
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, int value, String label) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('$value',
              style: TextStyle(
                  fontSize: 26, fontWeight: FontWeight.w800, color: cs.onSurface)),
          Text(label,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _sectionHead(BuildContext context, ColorScheme cs, String title) {
    return Row(
      children: [
        Container(
          width: 4, height: 18,
          decoration: BoxDecoration(color: cs.primary, borderRadius: BorderRadius.circular(2))),
        const SizedBox(width: 8),
        Text(title,
            style: TextStyle(
                fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
      ],
    );
  }

  Widget _sectionCard(BuildContext context, ColorScheme cs, int tone,
      String route, IconData icon, String title, int count) {
    return GestureDetector(
      onTap: () => widget.onOpen(route),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Container(
                width: 44, height: 44, alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, tone),
                  borderRadius: BorderRadius.circular(13)),
                child: Icon(icon, color: M3Vibrant.onContainer(cs, tone)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(title,
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, tone).withOpacity(.16),
                  borderRadius: BorderRadius.circular(999)),
                child: Text('$count',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w700,
                        color: M3Vibrant.onContainer(cs, tone))),
              ),
              const SizedBox(width: 4),
              Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
            ],
          ),
        ],
      ),
    );
  }
}

/// C28-honest derivation of the prototype's 8-stage ID-card journey from the
/// real per-student `cardStage` flags returned by GET /school/students.
///
/// Stages 5 (Printing Started) and 6 (Dispatched by Vendor) have NO
/// per-student source — production and dispatch are per-batch/per-order — so
/// they are NEVER claimed. A student therefore jumps from stage 4 (Sent for
/// Print) to stage 7 (Delivered) without a fabricated 5/6. Proof is a flag,
/// not a stage (it precedes print release). Every number here derives from a
/// real boolean; nothing is invented.
class CardJourney {
  final int stage; // 1..8, the highest PROVEN per-student stage
  final String status; // INCOMPLETE|NOPHOTO|COMPLETE|PRINTING|DELIVERED|RECEIVED
  final String kind; // incomplete|nophoto|complete|printing|delivered|received
  final int missing; // real unmet fields (data + photo), never guessed
  final bool proofApproved;
  final String next; // next expected stage label, or 'Journey complete'
  const CardJourney(this.stage, this.status, this.kind, this.missing,
      this.proofApproved, this.next);
}

CardJourney cardJourney(Map<String, dynamic>? cardStage) {
  final cs = cardStage?.cast<String, dynamic>() ?? const <String, dynamic>{};
  bool b(String k) => cs[k] == true;
  final dataDone = b('dataComplete');
  final photoDone = b('photoUploaded');
  final sentPrint = b('sentForPrinting');
  final proof = b('proofApproved');
  final delivered = b('deliveredToSchool');
  final received = b('schoolReceiptConfirmed');

  final int stage = received
      ? 8
      : delivered
          ? 7
          : sentPrint
              ? 4
              : photoDone
                  ? 3
                  : dataDone
                      ? 2
                      : 1;
  final int missing = (dataDone ? 0 : 1) + (photoDone ? 0 : 1);
  final (String status, String kind) = received
      ? ('RECEIVED', 'received')
      : delivered
          ? ('DELIVERED', 'delivered')
          : sentPrint
              ? ('PRINTING', 'printing')
              : (dataDone && photoDone)
                  ? ('COMPLETE', 'complete')
                  : dataDone
                      ? ('NOPHOTO', 'nophoto')
                      : ('INCOMPLETE', 'incomplete');
  final String next = received
      ? 'Journey complete'
      : delivered
          ? 'Received at School'
          : sentPrint
              ? 'Print / Dispatch (per-batch)'
              : photoDone
                  ? 'Sent for Print'
                  : dataDone
                      ? 'Photo Added'
                      : 'Profile Edited';
  return CardJourney(stage, status, kind, missing, proof, next);
}

// ── Brand accent ───────────────────────────────────────────────────────────
// The prototype's `--brand` purple is the app BRAND hue and the Hermes theme
// owns it: every brand dot / bar / icon now reads `cs.primary` (light #1F5BFF,
// dark #4DE3FF). Context-free helpers take the ColorScheme as a parameter.
Color prBrand(ColorScheme cs) => cs.primary;

// ── Semantic status palette — kept literal ON PURPOSE ──────────────────────
// success / info / error / warning are STATUS colours, not brand: a live green
// dot stays green and an error red stays red in both themes (Hermes 3-bucket
// rule). One named constant per role instead of scattered raw hexes.
const prOk = Color(0xFF22C55E); // success dot / pill / in-transit
const prOkDeep = Color(0xFF2E7D32); // success ink on a soft bg
const prOkSoft = Color(0xFFE8F5E9); // success soft bg
const prOkSoftAlt = Color(0xFFDCFCE7); // success soft bg (in-transit pill)
const prErr = Color(0xFFEF4444); // error / destructive
const prErrDeep = Color(0xFFD93025); // error ink on a soft bg
const prErrSoft = Color(0xFFFDE8E8); // error soft bg
const prInfo = Color(0xFF3B82F6); // info / printing
const prWarn = Color(0xFFF97316); // need-action (prototype `--orange`)
const prAmber = Color(0xFFF59E0B); // stale / in transit
const prEmerald = Color(0xFF10B981); // delivered / received
const prWhatsApp = Color(0xFF25D366); // WhatsApp brand mark
const prSms = Color(0xFF2E9E5B); // SMS channel mark
const prWarnSoft = Color(0xFFFEF3C7); // warn soft bg
const prWarnDeep = Color(0xFF92400E); // warn ink on a soft bg
const prInfoSoft = Color(0xFFDBEAFE); // info soft bg
const prInfoDeep = Color(0xFF1E40AF); // info ink on a soft bg
const prOkInk = Color(0xFF065F46); // success ink (dark pills)

/// Prototype palette for the journey status pill (soft bg + ink). Semantic
/// pairs stay literal; the BRAND pair ('delivered') follows the scheme so the
/// pill re-tints with Hermes light/dark.
const _journeyPill = <String, (Color, Color)>{
  'received': (prOkSoftAlt, prOkInk),
  'printing': (prInfoSoft, prInfoDeep),
  'complete': (prOkSoftAlt, prOkInk),
  'nophoto': (prWarnSoft, prWarnDeep),
  'incomplete': (prWarnSoft, prWarnDeep),
};

(Color, Color) journeyPillColors(String kind, ColorScheme cs) =>
    kind == 'delivered'
        ? (cs.primaryContainer, cs.onPrimaryContainer)
        : (_journeyPill[kind] ?? (prWarnSoft, prWarnDeep));

Color stageDotColor(CardJourney j, ColorScheme cs) {
  if (j.stage == 8) return prEmerald;
  if (j.kind == 'delivered') return prBrand(cs);
  if (j.kind == 'printing') return prInfo;
  if (j.stage >= 3) return prEmerald; // photo added
  return prErr;
}

// ---------------------------------------------------------------------------
// PR5 FINAL parity — UI truth: idcard_tracking/idcard_tracking_final.html
// (owner-declared truth 2026-12-18). Sections: STATUS 644-654, progressHTML
// 780-790, handoverHTML 854-863, cardHTML 864-905, compactCardHTML 906-955,
// ROLE_GRANTS 804-812, can() 815, openMenu 1099-1125, cardAction 829-842.
// ---------------------------------------------------------------------------

/// `STATUS` map (final 644-654): label + tone. The tone drives the status
/// block background (.tone-* 194-200) and the compact badge.
const Map<String, (String, String)> kCardStatus =
    <String, (String, String)>{
  'INCOMPLETE': ('PROFILE INCOMPLETE', 'orange'),
  'NOPHOTO': ('WITHOUT PHOTO', 'red'),
  'COMPLETE': ('PROFILE COMPLETE!', 'green'),
  'EDITSENT': ('EDIT SENT', 'blue'),
  'PRINTING': ('IN PRINTING', 'green'),
  'PRINTDONE': ('PRINTING DONE', 'blue'),
  'TRANSIT': ('PACKED AND IN TRANSIT', 'amber'),
  'DELIVERED': ('DELIVERED', 'emerald'),
  'RECEIVED': ('RECEIVED', 'emerald'),
};

/// Prototype `--orange/--red/--green/--blue/--amber/--emerald/--brand`
/// (tone-orange … tone-purple, final 194-200).
const Map<String, Color> kToneColor = <String, Color>{
  'orange': prWarn,
  'red': prErr,
  'green': prOk,
  'blue': prInfo,
  'amber': prAmber,
  'emerald': prEmerald,
};

/// Tone key -> the fill colour for a status block. `purple` is the prototype's
/// BRAND tone, so it reads the scheme (`secondary`: violet in light, mid violet
/// in dark — white status text stays legible on both) instead of a raw hex.
Color toneColorFor(String tone, ColorScheme cs) =>
    tone == 'purple' ? cs.secondary : (kToneColor[tone] ?? cs.secondary);

/// Compact short label (`shortLabel` final 911).
String compactStatusLabel(String label) =>
    label == 'PACKED AND IN TRANSIT' ? 'IN TRANSIT' : label;

/// STATUS icon (final 900 / 914): alert for incomplete/nophoto, truck for
/// transit, printer for printing, check-circle when the journey is complete.
IconData cardStatusIcon(CardJourney j) {
  if (j.stage >= 8) return Icons.check_circle;
  if (j.kind == 'transit') return Icons.local_shipping;
  if (j.kind == 'printing' || j.kind == 'printdone') return Icons.print;
  if (j.kind == 'delivered') return Icons.inventory_2;
  if (j.kind == 'incomplete' || j.kind == 'nophoto') return Icons.error_outline;
  return Icons.check_circle;
}

/// `statusNote(s)` (final 843-853).
String cardStatusNote(CardJourney j, {String? deliveredAt, String? receivedAt}) {
  switch (j.status) {
    case 'RECEIVED':
      return receivedAt == null || receivedAt.isEmpty
          ? 'Received at school'
          : 'Received at school on $receivedAt';
    case 'DELIVERED':
      return deliveredAt == null || deliveredAt.isEmpty
          ? 'Delivered by the vendor'
          : 'Delivered on $deliveredAt';
    case 'TRANSIT':
      return 'Packed and in transit';
    case 'PRINTDONE':
      return 'Printing completed';
    case 'PRINTING':
      return 'Printing in progress';
    case 'COMPLETE':
      return 'Please check and send print';
  }
  return j.missing > 0
      ? 'Please complete: ${j.missing} profile field(s)'
      : 'Please check and send print';
}

/// ROLE_GRANTS (final 804-812) — granted card actions per role.
///
/// OWNER RULING (PR5 R2, 2026-12-19): till the card is sent for print
/// (stage < 4) the school side may Edit **and** Delete (soft delete, C24)
/// freely — so `principal` carries `delete` too. The prototype's own map left
/// `delete` to the Super Principal only, which silently hid the item from the
/// principal's 3-dot menu. Stage >= 4 still drops Delete (`cardMenuItems`).
const Map<String, List<String>> kRoleGrants = <String, List<String>>{
  'principal': [
    'edit',
    'delete',
    'sendprint',
    'markreceived',
    'requestedit',
    'reprint',
    // OWNER RULE 7 (PR5 R3): the avatar camera uploads a real photo
    // (`student.photo.upload`).
    'student.photo.upload',
  ],
  'vice_principal': [
    'edit',
    'sendprint',
    'markreceived',
    'requestedit',
    'student.photo.upload'
  ],
  'school_coordinator': [
    'edit',
    'sendprint',
    'markreceived',
    'requestedit',
    'student.photo.upload'
  ],
  'super_principal': [
    'delete',
    'sendprint',
    'markreceived',
    'requestedit',
    'student.photo.upload'
  ],
  'teacher': [
    'edit',
    'sendprint',
    'markreceived',
    'requestedit',
    'student.photo.upload'
  ],
  'staff': ['edit', 'markreceived', 'requestedit'],
  'vendor': ['sendtransit', 'markdelivered'],
  'student': <String>[],
  'parent': <String>[],
};

/// `can(action)` (final 815): no role (null) = standalone demo → full access.
bool canCard(String? role, String action) {
  if (role == null) return true;
  // The backend's campus-head key is `school_admin`; the prototype names the
  // same role `principal`. One grant set, two keys.
  final key = role == 'school_admin' ? 'principal' : role;
  return (kRoleGrants[key] ?? const <String>[]).contains(action);
}

/// One 3-dot menu item (final `openMenu` 1103-1105).
class CardMenuItem {
  final String label;
  final String action; // edit | delete | requestedit | reprint
  final IconData icon;
  final bool danger;
  const CardMenuItem(this.label, this.action, this.icon, {this.danger = false});
}

/// OWNER GATING RULING (2026-12-18) — the 3-dot menu, stage-gated then
/// role-filtered. `printing = stage >= 4` (send print done):
///   stage < 4  → Edit + Delete      (till send print is not performed)
///   stage == 4 → Request Edit only  (sent for print, not printed yet)
///   stage >= 5 → Lost & Reprint     (printed / transit / delivered / received)
/// An item whose action is not granted is dropped; no items → no menu.
List<CardMenuItem> cardMenuItems(int stage, String? role) {
  final List<CardMenuItem> items;
  if (stage < 4) {
    items = <CardMenuItem>[
      const CardMenuItem('Edit', 'edit', Icons.edit_outlined),
      const CardMenuItem('Delete', 'delete', Icons.delete_outline,
          danger: true),
    ];
  } else if (stage == 4) {
    // Sent for print, not printed yet (vendor / PM / admin) → request-edit only.
    items = <CardMenuItem>[
      const CardMenuItem('Request Edit', 'requestedit', Icons.edit_outlined),
    ];
  } else {
    items = <CardMenuItem>[
      const CardMenuItem('Request Edit', 'requestedit', Icons.edit_outlined),
      const CardMenuItem('Lost & Reprint', 'reprint', Icons.refresh),
    ];
  }
  return items.where((it) => canCard(role, it.action)).toList();
}

/// `nextLabel(s)` (final 775-779) — NO "Next: " prefix (owner rule).
String nextStageLabel(CardJourney j) {
  if (j.stage >= 8) return 'Journey complete';
  return const <int, String>{
        1: 'Profile Edited',
        2: 'Photo Added',
        3: 'Sent for Print',
        4: 'Dispatched by Vendor',
        5: 'Delivered by Vendor',
        6: 'Received at School',
        7: 'Received at School',
      }[j.stage] ??
      j.next;
}

/// "View settings" (owner rename of the prototype's Form Settings button) —
/// the profile fields the ID-card surfaces render, mapped to the SHARED
/// Form-Settings document (`fields.student[].on`, the same document the Add /
/// Edit student forms read).
///
///   (tracker key the card/popup checks, FormSettings student key, label)
///
/// `contact` is the tracker's word for the document's `pphone` (Parent phone).
const List<(String, String, String)> kViewSettingsFields = <(String, String, String)>[
  ('cls', 'cls', 'Class / Section'),
  ('father', 'father', 'Father'),
  ('blood', 'blood', 'Blood group'),
  ('dob', 'dob', 'Date of birth'),
  ('mother', 'mother', 'Mother'),
  ('contact', 'pphone', 'Contact'),
  ('address', 'address', 'Address'),
];

/// Is this Form-Settings student field ON (shown)? A key the document does not
/// carry is shown — the document's own default.
bool fsFieldOn(FormSettings? doc, String key) {
  for (final f in doc?.student ?? const <FsField>[]) {
    if (f.k == key) return f.on;
  }
  return true;
}

/// The tracker-side hidden set derived from a Form-Settings document.
Set<String> viewHiddenFields(FormSettings? doc) => <String>{
      for (final f in doc?.student ?? const <FsField>[])
        if (!f.on) f.k,
    };

/// Prototype photo lightbox — `openPhoto(id)` (final 1140-1160) + `.lightbox`
/// CSS (361-368): `position:fixed;inset:0;background:rgba(12,10,20,.92)`,
/// `.lb-av` `min(72vw,300px)` circle, `.lb-nm` 18px/700 white, `.lb-id` 13px
/// white 60%, `.lb-x` 40×40 circle at top:20 right:20. Closes on ✕, on the
/// scrim and on Esc — the prototype binds all three.
class CardPhotoLightbox extends StatelessWidget {
  const CardPhotoLightbox({
    super.key,
    required this.name,
    required this.adm,
    required this.className,
    this.photoUrl = '',
  });

  final String name;
  final String adm;
  final String className;
  final String photoUrl;

  static Future<void> show(
    BuildContext context, {
    required String name,
    required String adm,
    required String className,
    String photoUrl = '',
  }) {
    return showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Close',
      barrierColor: const Color(0xEB0C0A14), // rgba(12,10,20,.92)
      transitionDuration: const Duration(milliseconds: 200),
      pageBuilder: (_, __, ___) => CardPhotoLightbox(
          name: name, adm: adm, className: className, photoUrl: photoUrl),
      transitionBuilder: (_, a, __, child) =>
          FadeTransition(opacity: a, child: child),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final vw = MediaQuery.sizeOf(context).width * .72;
    final size = vw > 300 ? 300.0 : vw;
    final initials = name.isEmpty
        ? '?'
        : name
            .split(' ')
            .where((w) => w.isNotEmpty)
            .take(2)
            .map((w) => w[0])
            .join()
            .toUpperCase();
    final idLine = <String>[
      if (adm.isNotEmpty) adm,
      if (className.isNotEmpty) className,
    ].join(' · ');
    final fallback = Center(
      child: Text(initials,
          style: TextStyle(
              fontSize: 64, fontWeight: FontWeight.w700, color: cs.primary)),
    );
    return CallbackShortcuts(
      bindings: <ShortcutActivator, VoidCallback>{
        const SingleActivator(LogicalKeyboardKey.escape): () =>
            Navigator.of(context).maybePop(),
      },
      child: Focus(
        autofocus: true,
        child: GestureDetector(
          onTap: () => Navigator.of(context).maybePop(),
          behavior: HitTestBehavior.opaque,
          child: Stack(
            children: [
              Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: size,
                      height: size,
                      alignment: Alignment.center,
                      clipBehavior: Clip.antiAlias,
                      decoration: BoxDecoration(
                        // Lightbox is a fixed dark scrim (rgba(12,10,20,.92)),
                        // so this photo plate stays a light surface by design.
                        color: cs.primaryContainer, // photo plate
                        shape: BoxShape.circle,
                        border: Border.all(
                            color: const Color(0x26FFFFFF), width: 5),
                      ),
                      child: photoUrl.isEmpty
                          ? fallback
                          : Image.network(photoUrl,
                              fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => fallback),
                    ),
                    const SizedBox(height: 20),
                    Text(name.isEmpty ? '—' : name,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w700,
                            color: Colors.white)),
                    const SizedBox(height: 4),
                    Text(idLine.isEmpty ? '—' : idLine,
                        style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: Color(0x99FFFFFF))),
                  ],
                ),
              ),
              Positioned(
                top: 20,
                right: 20,
                child: GestureDetector(
                  onTap: () => Navigator.of(context).maybePop(),
                  child: Container(
                    width: 40,
                    height: 40,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      color: Color(0x1FFFFFFF), // rgba(255,255,255,.12)
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.close,
                        size: 20, color: Colors.white),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// T5 card / popup "small" fields — rendered compact, two per line.
const kSmallCardFields = <String>{
  'admno', 'dob', 'cls', 'blood', 'gender', 'religion', 'caste', 'subcaste',
  'session', 'board', 'transport', 'house', 'busRoute', 'busNo', 'vehicle',
  'rfid',
};

/// T5 card: the small fields that sit under the photo in the ~100px column.
const kPhotoColFields = <String>['admno', 'dob', 'cls', 'blood'];

/// Roster-row value for a Form-Settings field key (shared by the tracker card
/// and the Student Detail popup so both read the same row the same way).
String fsValueOf(Map<String, dynamic> full, String key) {
  String s(dynamic v) => v == null ? '' : v.toString();
  final dtoKey = kStudentDtoKey[key];
  final v = switch (key) {
    'admno' => full['admissionNo'],
    'name' => full['fullName'],
    'cls' => full['className'],
    'pphone' => s(full['parentMobile']).isNotEmpty
        ? full['parentMobile']
        : full['fatherWhatsapp'],
    'dob' => s(full['dateOfBirth']).isNotEmpty
        ? full['dateOfBirth']
        : full['dob'],
    'blood' => s(full['bloodGroup']).isNotEmpty
        ? full['bloodGroup']
        : full['blood'],
    'father' => s(full['fatherName']).isNotEmpty
        ? full['fatherName']
        : (s(full['father']).isNotEmpty ? full['father'] : full['guardian']),
    'mother' => s(full['motherName']).isNotEmpty
        ? full['motherName']
        : full['mother'],
    'board' => full['boarding'],
    _ => dtoKey != null ? full[dtoKey] : full[key],
  };
  return s(v);
}

/// Icon for a Form-Settings field key.
IconData fsIconOf(String key) => switch (key) {
      'dob' => Icons.event,
      'blood' => Icons.bloodtype,
      'cls' => Icons.school_outlined,
      'father' => Icons.person_outline,
      'mother' => Icons.sentiment_satisfied_alt,
      'pphone' ||
      'father_wa' ||
      'mother_mobile' ||
      'mother_wa' =>
        Icons.phone_outlined,
      'address' => Icons.place_outlined,
      'gender' => Icons.wc_outlined,
      'email' => Icons.mail_outline,
      'aadhaar' => Icons.badge_outlined,
      'house' => Icons.home_outlined,
      'busRoute' || 'busNo' => Icons.directions_bus_outlined,
      'transport' => Icons.commute_outlined,
      'vehicle' => Icons.directions_car_outlined,
      'session' => Icons.calendar_month_outlined,
      'religion' => Icons.self_improvement_outlined,
      'caste' || 'subcaste' => Icons.groups_outlined,
      'rfid' => Icons.nfc_outlined,
      _ => Icons.info_outline,
    };

/// ID CARD TRACKER (data · T4/T5): the prototype embeds
/// `idcard_tracking/tracker_mobile.html`; the native port shows the LIVE
/// student roster (GET /school/students) with a search box, All/Active/Inactive
/// filter chips and a per-student status pill. Card-production stages are
/// portal-managed (C21-C29) — the roster here is the school's real student list.
class IdCardTrackerScreen extends StatefulWidget {
  const IdCardTrackerScreen({super.key, required this.api,
      this.onEditStudent, this.teacherEndpoint = false,
      this.classFilter, this.className, this.embedded = true, this.title = 'ID Card Tracker'});
  final Api api;

  /// Opens the student's editable record (PR8 / "Edit Profile"). When null the
  /// detail card hides the Edit Profile action (a teacher scope has no
  /// `student.edit` grant, so the button must not be a dead control).
  final void Function(Map<String, dynamic> student)? onEditStudent;

  /// Role → endpoint. This ONE tracker screen is shared by every role
  /// (prototype: `tracker_mobile.html` embedded with `?role=<role>`):
  ///   principal / owner / SP / VP / coordinator → GET /school/students
  ///   teacher                                  → GET /teacher/students
  /// Both methods already exist in `lib/api.dart`; nothing is invented here.
  final bool teacherEndpoint;

  /// When set, only students of this class are shown (class-scoped roster).
  final String? classFilter;

  /// Display name for the scoped header (e.g. 'Grade 6 - A').
  final String? className;

  /// When false the screen renders its own Scaffold + AppBar (pushed as a
  /// route from the filter screen). When true it is embedded in a role app
  /// shell that already provides the app bar (default).
  final bool embedded;

  /// AppBar title when `embedded == false`.
  final String title;

  @override
  State<IdCardTrackerScreen> createState() => _IdCardTrackerScreenState();
}

class _IdCardTrackerScreenState extends State<IdCardTrackerScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _query = '';
  String _filter = 'all';
  // Prototype `sort:'smart'` (tracker_mobile.html `sortList`): incomplete cards
  // float on top (fewest missing first), then A–Z. The other five options are
  // the prototype's own sort list.
  String _sort = 'smart';
  // Prototype "Need action" pill (`data-tog="need"`) — honest derivation: a
  // student needs action while fields are still missing (no separate flag).
  bool _needOnly = false;
  // "View settings" (owner rename; the prototype's `data-top="formsettings"`
  // button): which profile fields the detail card, the detail popup and the
  // Add/Edit forms render. Driven by the SHARED Form-Settings document
  // (`fields.student[].on`) — the same document `NewStudentScreen` and
  // `patchStudentProfile` read, so a toggle here really changes those forms.
  // Source of truth: GET /school/forms/students — LIVE on :3110 (probe
  // 2026-12-19: 200, `data.fields[]` flat key/show + `data.settings` nested
  // k/on). The write is `PUT /school/forms/students` with
  // `{settings:{fields:[flat]}}` (the nested document is rejected 400
  // INVALID_SETTINGS). Only if that read fails does the sheet fall back to the
  // device document — and it SAYS SO in its subtitle, never a fake "saved".
  final Set<String> _hiddenFields = <String>{};
  FormSettings? _fsDoc;
  bool _fsServer = false;
  String? _fsNote;
  // The server's FLAT projection (`{key,label,type,show,required,locked,options}`)
  // kept verbatim so a toggle PUTs the whole campus field list back without
  // dropping the keys this sheet does not show. `custom`/`admn` round-trip too.
  List<Map<String, dynamic>> _fsFlat = const <Map<String, dynamic>>[];
  List<dynamic>? _fsCustom;
  String? _fsAdmn;
  // 'detail' | 'compact'. OWNER RULING 2026-12-18: the DEFAULT view is the
  // COMPACT LIST (`idcard_tracking_final.html` opens on the list; the detail
  // card is reached by a row tap, a `?student=` deep-link or the "Detailed
  // card" toggle).
  /// OWNER RULING (PR5 R3, 2026-12-20): the tracker OPENS on the DETAILED
  /// card (supersedes the 2026-12-18 compact-default ruling). The toggle
  /// still flips to the compact list.
  String _view = 'detail';
  String? _classFilter;
  // Per-student "Send for Print" in-flight flags (student id -> true). The
  // release is POST /school/students/:id/send-print (P1-3 §20.8 / D8) — the
  // explicit school-side release the vendor card build gate requires.
  final Set<String> _sendingPrint = <String>{};
  // Per-student "Edit Profile" PATCH in-flight flags (student id -> true).
  final Set<String> _savingEdit = <String>{};
  // Mark-Received (per student) and Mark-Delivered (bulk) in-flight flags.
  // Mark Received = POST /orders/shipments/:id/receipt (action 'distribute',
  // level teacher) — the teacher/staff FINAL confirmation at class distribution.
  // Mark Delivered (bulk) = same endpoint (action 'confirm_full', level
  // principal) for each pending shipment — the vendor/shipment-company delivery.
  final Set<String> _markingReceived = <String>{};
  final Set<String> _markingShipments = <String>{};
  // The school's own deliveries (GET /client/shipments) — the real shipment
  // source that per-student deliveredToSchool / schoolReceiptConfirmed derive
  // from. Used to resolve a student's shipment before marking received.
  List<dynamic> _shipments = const [];
  final TextEditingController _q = TextEditingController();

  /// Per-student 8-stage DATE/TIME stamps (see `card_stage_times.dart`),
  /// loaded lazily for the cards actually built: both reads are per-student
  /// routes (GET /school/students/:id/tracking + /card-events), so a card is
  /// stamped the first time it renders and the result is cached. A stage with
  /// no recorded event stays null → the tip renders `—` (never a fake date).
  final Map<String, List<DateTime?>> _stageTimes = <String, List<DateTime?>>{};
  final Set<String> _stageTimesLoading = <String>{};

  /// Load one student's stage stamps once. Best-effort: a failed read caches an
  /// all-null list, so the tips stay honest (`—`) and never re-fire per rebuild.
  Future<void> _loadStageTimes(String id) async {
    if (id.isEmpty ||
        _stageTimes.containsKey(id) ||
        _stageTimesLoading.contains(id)) {
      return;
    }
    _stageTimesLoading.add(id);
    Map<String, dynamic>? track;
    List<Map<String, dynamic>> events = const <Map<String, dynamic>>[];
    try {
      track = await widget.api.studentTracking(id);
    } catch (_) {}
    try {
      events = await widget.api.studentCardEvents(id);
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _stageTimesLoading.remove(id);
      _stageTimes[id] = cardStageTimes(tracking: track, cardEvents: events);
    });
  }

  /// Called from build: kicks the (once-per-card) stamp load after the frame.
  void _ensureStageTimes(String id) {
    if (id.isEmpty ||
        _stageTimes.containsKey(id) ||
        _stageTimesLoading.contains(id)) {
      return;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _loadStageTimes(id);
    });
  }

  /// Load the "View settings" document once: the SERVER copy
  /// (`GET /school/forms/students`) when the route exists, else the device
  /// document the Add/Edit forms already use. `_hiddenFields` is derived from
  /// `fields.student[].on`; `_fsNote` keeps the real failure text so the sheet
  /// subtitle can state the truth instead of pretending it saved.
  Future<void> _loadViewSettings() async {
    FormSettings? doc;
    var server = false;
    String? note;
    var flat = <Map<String, dynamic>>[];
    List<dynamic>? custom;
    String? admn;
    try {
      final raw = await widget.api.schoolFormSettings('students');
      final settings =
          (raw['settings'] as Map?)?.cast<String, dynamic>() ?? raw;
      doc = FormSettings.fromJson(settings);
      // Keep the server's FLAT projection verbatim — it is the write contract,
      // and it carries keys this sheet does not render (photo/aadhaar/…).
      flat = ((raw['fields'] as List?) ?? const [])
          .map((e) => (e as Map).cast<String, dynamic>())
          .toList();
      custom = raw['custom'] as List?;
      // `admn` (admission mode) lives inside the settings document.
      admn = (settings['admn'] ?? raw['admn']) as String?;
      server = true;
    } catch (e) {
      note = e.toString().replaceFirst('Exception: ', '');
      doc = await FormSettingsStore.load();
    }
    if (!mounted) return;
    final localHidden =
        widget.teacherEndpoint ? await TrackerViewStore.load() : <String>{};
    setState(() {
      _fsDoc = doc;
      _fsServer = server;
      _fsNote = note;
      _fsFlat = flat;
      _fsCustom = custom;
      _fsAdmn = admn;
      _hiddenFields.clear();
      if (flat.isNotEmpty) {
        // The server's flat projection is the live truth (key + show).
        for (final f in flat) {
          if (f['show'] == false) {
            _hiddenFields.add((f['key'] ?? '').toString());
          }
        }
      } else {
        _hiddenFields.addAll(viewHiddenFields(doc));
      }
      if (localHidden.isNotEmpty) {
        // Teacher's device view preference wins over the read-only doc.
        _hiddenFields
          ..clear()
          ..addAll(localHidden);
      }
    });
  }

  /// One "View settings" toggle: flips `fields.student[].on` in the shared
  /// document, persists the device copy (so Add/Edit follow immediately) and
  /// PUTs `PUT /school/forms/students` when the server copy is the live source.
  /// A failed PUT is surfaced and the sheet switches back to the honest
  /// device-only state — the toggle is never reported as server-saved.
  Future<void> _setViewField(String trackerKey, String fsKey, String label,
      bool show) async {
    final doc = _fsDoc ?? FormSettings.defaults();
    var found = false;
    for (final f in doc.student) {
      if (f.k == fsKey) {
        f.on = show;
        found = true;
      }
    }
    if (!found) doc.student.add(FsField(k: fsKey, label: label, on: show));
    setState(() {
      _fsDoc = doc;
      show ? _hiddenFields.remove(trackerKey) : _hiddenFields.add(trackerKey);
    });
    await FormSettingsStore.save(doc);
    if (widget.teacherEndpoint) {
      // Teacher Form Settings is read-only (owner ruling 2026-12-19) — the
      // toggle customises this device's tracker view only, no PUT.
      await TrackerViewStore.save(_hiddenFields);
      return;
    }
    if (!_fsServer) return;
    // The server's write contract is the FLAT projection: flip `show` on the
    // matching key and PUT the whole list back (keys this sheet never shows are
    // preserved, so nothing else on the campus form changes).
    final flat = _fsFlat
        .map((f) => Map<String, dynamic>.from(f))
        .toList(growable: true);
    var hit = false;
    for (final f in flat) {
      if (f['key'] == fsKey) {
        f['show'] = show;
        hit = true;
      }
    }
    if (!hit) {
      flat.add({
        'key': fsKey,
        'label': label,
        'type': 'text',
        'show': show,
        'required': false,
        'locked': false,
        'options': <dynamic>[],
      });
    }
    try {
      await widget.api.saveSchoolFormFields('students', flat,
          custom: _fsCustom, admn: _fsAdmn);
      if (!mounted) return;
      setState(() {
        _fsFlat = flat;
        _fsNote = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _fsServer = false;
        _fsNote = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  @override
  void initState() {
    super.initState();
    _load();
    _loadShipments();
    _restoreFilter();
    _loadViewSettings();
  }

  /// GET /client/shipments — the school's own deliveries (real shipment source
  /// for deliveredToSchool / schoolReceiptConfirmed). Best-effort: a failure
  /// only disables the delivery actions; the roster still loads.
  Future<void> _loadShipments() async {
    try {
      final r = await widget.api.clientShipments();
      if (!mounted) return;
      setState(() => _shipments = r);
    } catch (_) {
      if (!mounted) return;
      setState(() => _shipments = const []);
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
      // A fresh roster read re-tries the per-student detail reads too.
      _fullFailed.clear();
      _fullLoading.clear();
    });
    try {
      // Role → endpoint (no invented route): the teacher app's roster is
      // GET /teacher/students (assigned classes only, server-scoped); every
      // school-authority role reads the full GET /school/students roster.
      final r = widget.teacherEndpoint
          ? await widget.api.teacherStudents()
          : await widget.api.schoolStudents();
      if (!mounted) return;
      setState(() {
        _items = r;
        _classFilter = widget.classFilter;
        _loading = false;
      });
      // Owner rule 1 (PR5 R3) — reprinted-chip fallback on an older backend.
      _loadReprintFallback();
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the student roster.'; _loading = false; });
    }
  }

  /// PR8 "Edit Profile" on the detail card — OWNER RULE 4 (PR5 R3): opens the
  /// SAME Add Student form in EDIT mode (one shared builder, PATCH
  /// `/school/students/:id` on save; C24 — admissionNo stays read-only). On
  /// success the roster is reloaded so the card shows the server's own values.
  Future<void> _editProfile(Map<String, dynamic> m) async {
    final id = (m['id'] ?? '').toString();
    if (id.isEmpty || _savingEdit.contains(id)) return;
    setState(() => _savingEdit.add(id));
    await openStudentEditForm(context, widget.api, m, onDone: () {
      if (mounted) {
        setState(() => _savingEdit.remove(id));
        _load(); // re-read the server's own values — never echo local text
      }
    });
    if (mounted) setState(() => _savingEdit.remove(id));
  }

  /// Wires the school-side "Send for Print" release to the REAL backend:
  /// POST /school/students/:id/send-print (permission `student.card.send_print`,
  /// scope 'client' — Principal + class-scoped Teacher, matrix §6). On success
  /// the student's `sentForPrinting` cardStage flips server-side, so we reload
  /// the roster to reflect the new stage. Honest feedback on any failure.
  Future<void> _sendForPrinting(Map<String, dynamic> m) async {
    final id = (m['id'] ?? '').toString();
    if (id.isEmpty || _sendingPrint.contains(id)) return;
    setState(() => _sendingPrint.add(id));
    // One implementation of POST /school/students/:id/send-print, shared with
    // the PR8 popup footer (see `sendStudentForPrint`), carrying the caller's
    // role so the owner's required-field / clarification gate applies.
    final ok = await sendStudentForPrint(context, widget.api, m,
        role: _role, onSuccess: () {
      if (mounted) setState(() => _sendingPrint.remove(id));
    });
    if (!mounted) return;
    setState(() => _sendingPrint.remove(id));
    if (ok) {
      await _load(); // refresh cardStage -> stage advances past "Sent for Print"
    }
  }

  /// Resolve a student's shipment from the school's delivery list. A
  /// single-student shipment (G7, `student_id` set) wins; otherwise the batch
  /// (class/project) shipment covering the student's project. null -> no
  /// shipment yet (vendor hasn't dispatched) -> Mark Received is not possible.
  Map<String, dynamic>? _shipmentForStudent(Map<String, dynamic> m) {
    final sid = (m['id'] ?? '').toString();
    final pid = (m['projectId'] ?? '').toString();
    if (sid.isEmpty) return null;
    for (final raw in _shipments) {
      final s = (raw as Map).cast<String, dynamic>();
      if ((s['studentId'] ?? '').toString() == sid) return s;
    }
    if (pid.isEmpty) return null;
    for (final raw in _shipments) {
      final s = (raw as Map).cast<String, dynamic>();
      final shStudent = (s['studentId'] ?? '').toString();
      if (shStudent.isEmpty && (s['projectId'] ?? '').toString() == pid) return s;
    }
    return null;
  }

  /// Mark Received (per student) — the teacher/staff FINAL confirmation at
  /// class distribution. POST /orders/shipments/:id/receipt action='distribute'
  /// level='teacher'. Needs the shipment to be delivered first (received_qty >
  /// 0). Honest C28: a batch shipment distributes to the whole class together —
  /// this is exactly the class-distribution moment, so one action marks the
  /// class's students received (the per-student card then reflects it).
  Future<void> _markReceived(Map<String, dynamic> m) async {
    final sid = (m['id'] ?? '').toString();
    if (sid.isEmpty || _markingReceived.contains(sid)) return;
    final ship = _shipmentForStudent(m);
    if (ship == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('No shipment for this student yet — wait for vendor dispatch.'),
          backgroundColor: Colors.orange));
      return;
    }
    final shipmentId = (ship['id'] ?? '').toString();
    if (shipmentId.isEmpty) return;
    final receivedQty = (ship['receivedQty'] as num?)?.toInt() ?? 0;
    final distributedQty = (ship['distributedQty'] as num?)?.toInt() ?? 0;
    final remaining = receivedQty - distributedQty;
    if (remaining <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Already received / nothing left to distribute.'),
          backgroundColor: Colors.orange));
      return;
    }
    setState(() => _markingReceived.add(sid));
    // Prototype `markReceived` dialog — its OK button is "Confirm Received".
    // Returns the recipient + note the school typed, or null on cancel.
    final rc = await showReceiptConfirmDialog(context,
        student: m, shipment: ship);
    if (!mounted) return;
    if (rc == null) {
      setState(() => _markingReceived.remove(sid));
      return;
    }
    try {
      await widget.api.confirmShipmentReceipt(shipmentId, {
        'action': 'distribute',
        'level': 'teacher',
        'qty': remaining,
        'recipient_name': rc['recipient_name'],
        'recipient_role': rc['recipient_role'],
        'note': rc['note'],
      });
      if (!mounted) return;
      setState(() => _markingReceived.remove(sid));
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Marked received — ${m['fullName']} (class distribution)'),
          backgroundColor: Theme.of(context).colorScheme.primary));
      await _load();
      await _loadShipments();
    } catch (e) {
      if (!mounted) return;
      setState(() => _markingReceived.remove(sid));
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(
              'Could not mark received (${e.toString().split(' ').first}). Check permission / shipment state.'),
          backgroundColor: Theme.of(context).colorScheme.error));
    }
  }

  /// Mark Delivered (bulk) — the vendor / sub-vendor / shipment-company delivery
  /// acknowledgement. POST /orders/shipments/:id/receipt action='confirm_full'
  /// for EVERY pending shipment of the school (status != delivered/closed).
  Future<void> _bulkMarkDelivered() async {
    if (_markingShipments.isNotEmpty) return;
    final targets = _shipments.where((raw) {
      final s = (raw as Map).cast<String, dynamic>();
      final st = (s['status'] ?? '').toString();
      return st != 'delivered' && st != 'closed';
    }).toList();
    if (targets.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('No pending deliveries — all shipments delivered.'),
          backgroundColor: Colors.orange));
      return;
    }
    final go = await showDialog<bool>(
      context: context,
      builder: (dctx) => AlertDialog(
        title: const Text('Mark Delivered (bulk)'),
        content: Text(
            'Confirm delivery of ${targets.length} pending shipment(s)? '
            'This records the vendor/shipment-company delivery for all of them.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(dctx).pop(false),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.of(dctx).pop(true),
              child: const Text('Confirm')),
        ],
      ),
    );
    if (go != true) return;
    for (final raw in targets) {
      final s = (raw as Map).cast<String, dynamic>();
      final shipmentId = (s['id'] ?? '').toString();
      if (shipmentId.isNotEmpty) setState(() => _markingShipments.add(shipmentId));
    }
    var ok = 0, fail = 0;
    for (final raw in targets) {
      final s = (raw as Map).cast<String, dynamic>();
      final shipmentId = (s['id'] ?? '').toString();
      if (shipmentId.isEmpty) continue;
      try {
        await widget.api.confirmShipmentReceipt(shipmentId, {
          'action': 'confirm_full',
          'level': 'principal',
          'recipient_name': 'School Staff',
          'recipient_role': 'School Staff',
          'note': 'Bulk mark delivered (shipment company)',
        });
        ok++;
      } catch (_) {
        fail++;
      }
      if (mounted) setState(() => _markingShipments.remove(shipmentId));
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Marked delivered: $ok · failed: $fail'),
          backgroundColor: fail > 0 ? Theme.of(context).colorScheme.error : Theme.of(context).colorScheme.primary));
      await _load();
      await _loadShipments();
    }
  }

  // ── PR5 FINAL parity helpers (UI truth: idcard_tracking_final.html) ────────

  /// The tracker's ROLE_GRANTS key. The school app is the Principal scope
  /// (prototype `?role=principal`); a teacher-scoped embed gets `teacher`
  /// (no permanent delete, C24).
  String get _role => widget.teacherEndpoint ? 'teacher' : 'principal';

  /// Per-student full record (GET /school/students/:id) — the DETAIL card's
  /// contact fields (DOB / phone / address) are deliberately NOT on the roster
  /// projection (C28 §15.4), so the detail view reads them here once per
  /// student and caches the result. A failure leaves the card's honest
  /// "D.O.B. not set" state and hides the contact actions (never a fake number).
  final Map<String, Map<String, dynamic>> _fullRows = <String, Map<String, dynamic>>{};
  final Set<String> _fullLoading = <String>{};
  final Set<String> _fullFailed = <String>{};

  void _ensureFull(String id) {
    if (id.isEmpty ||
        _fullRows.containsKey(id) ||
        _fullLoading.contains(id) ||
        _fullFailed.contains(id)) {
      return;
    }
    _fullLoading.add(id);
    widget.api.schoolStudent(id).then((row) {
      if (!mounted) return;
      setState(() {
        _fullRows[id] = row;
        _fullLoading.remove(id);
      });
    }).catchError((Object _) {
      if (!mounted) return;
      // One failed read is not retried from the build loop (that would spin
      // forever); the card keeps its honest unset state until the next _load.
      setState(() {
        _fullFailed.add(id);
        _fullLoading.remove(id);
      });
    });
  }

  /// The roster row merged with the full record (full record wins on a key it
  /// actually carries a value for) — one map the detail card renders from.
  Map<String, dynamic> _merged(Map<String, dynamic> m) {
    final full = _fullRows[(m['id'] ?? '').toString()];
    if (full == null) return m;
    final out = <String, dynamic>{...m};
    full.forEach((k, v) {
      if (v == null) return;
      if (v is String && v.isEmpty) return;
      out[k] = v;
    });
    return out;
  }

  /// The student's shipment (GET /client/shipments) — the handover strip.
  Map<String, dynamic>? _ship(Map<String, dynamic> m) => _shipmentForStudent(m);

  /// Real external launch: `tel:` / `https://wa.me/<digits>` / `sms:` — the
  /// prototype's toast was a mockup; the owner asked for the REAL intent
  /// (open_link_web). The native stub reports failure → honest note, never a
  /// fake "sent".
  Future<void> _launch(String url, String label) async {
    final ok = await openExternal(url);
    if (!mounted) return;
    if (!ok) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('$label could not open on this device — open it on '
              'your phone browser.'),
          backgroundColor: Colors.orange));
    }
  }

  Future<void> _call(String phone) =>
      _launch('tel:${phone.replaceAll(RegExp(r'[^0-9+]'), '')}', 'Call');
  Future<void> _whatsapp(String phone) {
    var d = phone.replaceAll(RegExp(r'[^0-9]'), '');
    if (d.length == 10) d = '91$d'; // India default when no country code
    return _launch('https://wa.me/$d', 'WhatsApp');
  }

  Future<void> _sms(String phone) =>
      _launch('sms:${phone.replaceAll(RegExp(r'[^0-9+]'), '')}', 'Message');

  /// Honest note when a contact action has no number on file. The icon stays
  /// visible (prototype action column) but disabled — never a dead tap and
  /// never a fake "Opening WhatsApp".
  void _noPhone() {
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('No phone number on file for this student.'),
        backgroundColor: Colors.orange));
  }

  /// Photo tap → full-screen lightbox (prototype `openPhoto`, final 1140-1160):
  /// `rgba(12,10,20,.92)` scrim, big photo, name + `ADM · class`, and ✕ /
  /// scrim / Esc to close. The school roster/detail contract carries no photo
  /// URL, so the honest image is the initials avatar (the prototype's own
  /// no-photo fallback), never an unrelated picture.
  void _openPhoto(Map<String, dynamic> m) {
    CardPhotoLightbox.show(
      context,
      name: (m['fullName'] ?? '').toString(),
      adm: (m['admissionNo'] ?? '').toString(),
      className: (m['className'] ?? '').toString(),
      photoUrl: (m['photoUrl'] ?? m['photo_url'] ?? '').toString(),
    );
  }

  /// 3-dot menu (final `openMenu` 1099-1125) — stage-gated + role-filtered;
  /// NO granted item → the menu does not open at all (line 1107).
  Future<void> _menu(Map<String, dynamic> m) async {
    final j = cardJourney((m['cardStage'] as Map?)?.cast<String, dynamic>());
    final items = cardMenuItems(j.stage, _role);
    if (items.isEmpty) return;
    await showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 520),
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        void closeThen(VoidCallback fn) {
          Navigator.of(ctx).pop();
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) fn();
          });
        }

        return SafeArea(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.symmetric(vertical: 8),
            children: [
              for (final it in items)
                ListTile(
                  dense: true,
                  leading: Icon(it.icon,
                      size: 20, color: it.danger ? cs.error : cs.primary),
                  title: Text(it.label,
                      style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: it.danger ? cs.error : cs.onSurface)),
                  subtitle: Text(
                      switch (it.action) {
                        'requestedit' => 'Tracked as SCHOOL fault',
                        'reprint' => 'Tracked as STUDENT fault',
                        _ => '',
                      },
                      style:
                          TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
                  onTap: () => closeThen(() {
                    switch (it.action) {
                      case 'edit':
                        _editProfile(m);
                      case 'delete':
                        _deleteStudent(m);
                      case 'requestedit':
                        _requestEdit(m);
                      case 'reprint':
                        _lostReprint(m);
                    }
                  }),
                ),
            ],
          ),
        );
      },
    );
  }

  /// DELETE (stage < 4 only, `student.soft_delete`) — DELETE
  /// /school/students/:id (school-data.controller.ts:173, soft delete +
  /// audited). The confirm dialog is the prototype's "Delete student?".
  Future<void> _deleteStudent(Map<String, dynamic> m) async {
    final id = (m['id'] ?? '').toString();
    if (id.isEmpty) return;
    final go = await showDialog<bool>(
      context: context,
      builder: (dctx) => AlertDialog(
        title: const Text('Delete student?'),
        content: Text('${m['fullName'] ?? 'Student'} '
            '(${m['admissionNo'] ?? id}) will be removed from the list. '
            'This is a soft delete on the server.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(dctx).pop(false),
              child: const Text('Cancel')),
          FilledButton(
              style: FilledButton.styleFrom(backgroundColor: prErr),
              onPressed: () => Navigator.of(dctx).pop(true),
              child: const Text('Delete')),
        ],
      ),
    );
    if (go != true || !mounted) return;
    try {
      await widget.api.deleteStudent(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Student deleted — ${m['fullName'] ?? ''}'),
          backgroundColor: Theme.of(context).colorScheme.primary));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Could not delete: '
              '${e.toString().replaceFirst('Exception: ', '')}'),
          backgroundColor: Theme.of(context).colorScheme.error));
    }
  }

  /// REQUEST EDIT (stage >= 4) — POST /corrections (corrections.controller.ts
  /// `@Post()`), `fault_party:'school'` = "tracked as SCHOOL fault" (final
  /// 1121). The school-office raiser sends NO `raised_by_role` (the DTO only
  /// accepts student|parent|teacher; the backend derives the raiser from the
  /// token) — the server's own message is surfaced on any failure.
  Future<void> _requestEdit(Map<String, dynamic> m) async {
    final id = (m['id'] ?? '').toString();
    if (id.isEmpty) return;
    const fields = <(String, String)>[
      ('full_name', 'Full name'),
      ('date_of_birth', 'Date of birth'),
      ('class_section', 'Class / section'),
      ('guardian_name', 'Guardian / father name'),
      ('blood_group', 'Blood group'),
      ('address', 'Address'),
      ('other', 'Other (see note)'),
    ];
    var field = fields.first.$1;
    final noteC = TextEditingController();
    final go = await showDialog<bool>(
      context: context,
      builder: (dctx) => StatefulBuilder(builder: (dctx, setD) {
        return AlertDialog(
          title: const Text('Request Edit'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${m['fullName'] ?? 'Student'} · tracked as SCHOOL fault',
                  style: TextStyle(
                      fontSize: 11.5,
                      color: Theme.of(dctx).colorScheme.onSurfaceVariant)),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                value: field,
                decoration: const InputDecoration(labelText: 'Field to correct'),
                items: [
                  for (final f in fields)
                    DropdownMenuItem(value: f.$1, child: Text(f.$2)),
                ],
                onChanged: (v) => setD(() => field = v ?? field),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: noteC,
                maxLines: 2,
                decoration: const InputDecoration(
                    labelText: 'What is wrong? (note)',
                    hintText: 'e.g. father name spelling'),
              ),
            ],
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.of(dctx).pop(false),
                child: const Text('Cancel')),
            FilledButton(
                onPressed: () => Navigator.of(dctx).pop(true),
                child: const Text('Send request')),
          ],
        );
      }),
    );
    if (go != true || !mounted) return;
    try {
      await widget.api.raiseCorrection(
        studentId: id,
        field: field,
        note: noteC.text.trim(),
        raisedByRole: null, // school-office raiser — derived from the token
        faultParty: 'school',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Edit requested — tracked as SCHOOL fault '
              '(${m['fullName'] ?? ''})'),
          backgroundColor: Theme.of(context).colorScheme.primary));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Request Edit failed: '
              '${e.toString().replaceFirst('Exception: ', '')}'),
          backgroundColor: Theme.of(context).colorScheme.error));
    }
  }

  /// LOST & REPRINT (stage >= 5) — POST /reprint (reprint.controller.ts:80,
  /// school office is a SCHOOL_REQUESTER_ROLE). The DTO needs the student's
  /// print order, resolved from GET /client/orders by `projectId`; no order →
  /// an honest block naming the missing link (never a fake request).
  Future<void> _lostReprint(Map<String, dynamic> m) async {
    final id = (m['id'] ?? '').toString();
    if (id.isEmpty) return;
    const reasons = <(String, String)>[
      ('lost_damaged', 'Lost / damaged'),
      ('changed_photo', 'Changed photo'),
      ('production_defect', 'Production defect'),
      ('school_data_error', 'School data error'),
      ('other', 'Other'),
    ];
    var reason = reasons.first.$1;
    final noteC = TextEditingController();
    final go = await showDialog<bool>(
      context: context,
      builder: (dctx) => StatefulBuilder(builder: (dctx, setD) {
        return AlertDialog(
          title: const Text('Lost & Reprint'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${m['fullName'] ?? 'Student'} · tracked as STUDENT fault',
                  style: TextStyle(
                      fontSize: 11.5,
                      color: Theme.of(dctx).colorScheme.onSurfaceVariant)),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                value: reason,
                decoration: const InputDecoration(labelText: 'Reason'),
                items: [
                  for (final r in reasons)
                    DropdownMenuItem(value: r.$1, child: Text(r.$2)),
                ],
                onChanged: (v) => setD(() => reason = v ?? reason),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: noteC,
                maxLines: 2,
                decoration: const InputDecoration(
                    labelText: 'Note (evidence / remark)'),
              ),
            ],
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.of(dctx).pop(false),
                child: const Text('Cancel')),
            FilledButton(
                onPressed: () => Navigator.of(dctx).pop(true),
                child: const Text('Raise reprint')),
          ],
        );
      }),
    );
    if (go != true || !mounted) return;
    final pid = (m['projectId'] ?? '').toString();
    String? orderId;
    try {
      final orders = await widget.api.clientOrders();
      for (final raw in orders) {
        final o = (raw as Map).cast<String, dynamic>();
        if ((o['projectId'] ?? '').toString() == pid) {
          orderId = (o['id'] ?? '').toString();
          break;
        }
      }
    } catch (_) {
      orderId = null;
    }
    if (orderId == null || orderId.isEmpty) {
      if (!mounted) return;
      showHonestBlocked(context,
          title: 'Lost & Reprint',
          body: 'No print order is linked to this student\'s project yet, so '
              'a reprint cannot reference it (POST /reprint needs order_id). '
              'Backend ask: expose the student→order link on the roster.');
      return;
    }
    try {
      await widget.api.createReprint(
        orderId: orderId,
        studentId: id,
        reason: reason,
        note: noteC.text.trim(),
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Reprint raised (pending school approval) — '
              '${m['fullName'] ?? ''}'),
          backgroundColor: Theme.of(context).colorScheme.primary));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Lost & Reprint failed: '
              '${e.toString().replaceFirst('Exception: ', '')}'),
          backgroundColor: Theme.of(context).colorScheme.error));
    }
  }

  List<dynamic> get _filtered {
    final q = _query.trim().toLowerCase();
    final list = _items.where((raw) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      // FINAL 8-key stage filter set (idcard_data.js:90-99) — one predicate
      // shared by the chips, the sheet and the empty state.
      if (!_stagePredicate(_filter, m)) return false;
      // Prototype "Need action" toggle (`data-tog="need"`): only cards with an
      // unmet field stay visible.
      if (_needOnly &&
          cardJourney((m['cardStage'] as Map?)?.cast<String, dynamic>())
                  .missing ==
              0) return false;
      final cf = _classFilter ?? widget.classFilter;
      if (cf != null && cf.isNotEmpty && s(m['classId']) != cf) return false;
      if (q.isEmpty) return true;
      final name = s(m['fullName']).toLowerCase();
      final adm = s(m['admissionNo']).toLowerCase();
      final roll = s(m['rollNo']).toLowerCase();
      return name.contains(q) || adm.contains(q) || roll.contains(q);
    }).toList();

    String s2(dynamic raw, String k) {
      final m = (raw as Map).cast<String, dynamic>();
      final v = m[k];
      return (v == null) ? '' : v.toString();
    }

    String key(dynamic raw) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      switch (_sort) {
        case 'admission':
          return s(m['admissionNo']);
        case 'roll':
          return s(m['rollNo']);
        case 'status':
          return s(m['status']);
        case 'new':
        case 'old':
          return s(m['createdAt']);
        default:
          return s(m['fullName']).toLowerCase();
      }
    }

    // Prototype `sortList`: 'smart' (and the explicit 'incomplete') float the
    // incomplete cards to the top — fewest missing first, then A–Z. 'new'/'old'
    // reverse by the roster's own createdAt when the DTO projects it.
    if (_sort == 'smart' || _sort == 'incomplete') {
      list.sort((a, b) {
        final ja = cardJourney(((a as Map)['cardStage'] as Map?)?.cast<String, dynamic>());
        final jb = cardJourney(((b as Map)['cardStage'] as Map?)?.cast<String, dynamic>());
        if ((ja.missing > 0) != (jb.missing > 0)) return ja.missing > 0 ? -1 : 1;
        if (ja.missing != jb.missing) return ja.missing.compareTo(jb.missing);
        return s2(a, 'fullName').toLowerCase().compareTo(s2(b, 'fullName').toLowerCase());
      });
    } else if (_sort == 'old') {
      list.sort((a, b) => key(b).compareTo(key(a)));
    } else {
      list.sort((a, b) => key(a).compareTo(key(b)));
    }
    return list;
  }

  /// Distinct class options (id, display name) derived from the live roster,
  /// used by the class filter dropdown when the view is school-wide.
  List<(String, String)> get _classOptions {
    final seen = <String, String>{};
    for (final raw in _items) {
      final m = (raw as Map).cast<String, dynamic>();
      final id = (m['classId'] ?? '').toString();
      if (id.isEmpty) continue;
      final name = (m['className'] ?? id).toString();
      seen[id] = name;
    }
    final list = seen.entries.map((e) => (e.key, e.value)).toList();
    list.sort((a, b) => a.$2.compareTo(b.$2));
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final shown = _filtered;
    // Prototype `needActionCount` — honest derivation: a card still needs
    // action while profile fields are missing (no separate server flag).
    final needCount = _items
        .where((r) => cardJourney(
                    ((r as Map)['cardStage'] as Map?)?.cast<String, dynamic>())
                .missing >
            0)
        .length;
    final content = Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: CustomScrollView(
              slivers: [
                SliverToBoxAdapter(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
                        child: SectionHead(
                            widget.classFilter != null &&
                                    widget.classFilter!.isNotEmpty
                                ? '${widget.className ?? 'Class'} · Students'
                                : 'ID Card Tracker',
                            trailing:
                                StatusChip('${shown.length} students', dot: true)),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                        child: Text(
                            widget.classFilter != null &&
                                    widget.classFilter!.isNotEmpty
                                ? 'Class roster · scoped to ${widget.className ?? 'this class'} (live).'
                                : 'Student ID-card tracking (T4/T5) · live roster.',
                            style: TextStyle(
                                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                        child: _search(context, cs),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                        child: _chips(context, cs),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                        child: _toolbar(context, cs),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                        child: Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 9),
                          decoration: BoxDecoration(
                            color: cs.surfaceContainerHighest,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            'Stages derive from real per-student cardStage flags '
                            '(Data/Photo/Print/Delivered/Received — C28 honest). '
                            'Printing & Dispatch are per-batch (no per-student stage). '
                            'Delivered ≠ Received (G2). Proof is a flag.',
                            style:
                                TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant),
                          ),
                        ),
                      ),
                      // Prototype `.fbar` — the "need action" pill (tap toggles
                      // the need-only view) + the smart-float hint line.
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                        child: Row(
                          children: [
                            InkWell(
                              onTap: () =>
                                  setState(() => _needOnly = !_needOnly),
                              borderRadius: BorderRadius.circular(999),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 10, vertical: 5),
                                decoration: BoxDecoration(
                                  color: _needOnly
                                      ? prWarn
                                      : prWarn.withOpacity(.14),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  needCount == 0
                                      ? 'All caught up'
                                      : '$needCount need action',
                                  style: TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w800,
                                      color: _needOnly ? Colors.white : prWarn),
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                '${shown.where((r) => cardJourney(((r as Map)['cardStage'] as Map?)?.cast<String, dynamic>()).missing > 0).length}'
                                ' incomplete cards float on top · fewest missing '
                                'fields first, then A–Z',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                    fontSize: 9.5, color: cs.onSurfaceVariant),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],
                  ),
                ),
                if (_loading)
                  const SliverToBoxAdapter(
                    child: Padding(
                        padding: EdgeInsets.fromLTRB(16, 0, 16, 24),
                        child: PrSkeletonList()))
                else if (_error != null)
                  SliverToBoxAdapter(
                    child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                        child: PrError(message: _error!, onRetry: _load)))
                else if (shown.isEmpty)
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                      // Prototype `.empty`: the message + "Show all cards".
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          color: cs.surface,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: cs.outlineVariant),
                        ),
                        child: Column(
                          children: [
                            Text('No cards match this filter.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                    fontSize: 12.5, color: cs.onSurfaceVariant)),
                            const SizedBox(height: 10),
                            OutlinedButton.icon(
                              onPressed: () => setState(() {
                                _filter = 'all';
                                _needOnly = false;
                                _query = '';
                                _q.clear();
                              }),
                              icon: const Icon(Icons.clear_all, size: 18),
                              label: const Text('Show all cards'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  )
                else
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                    sliver: SliverList.builder(
                      itemCount: shown.length,
                      itemBuilder: (context, i) => Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: _row(context, cs, shown[i]),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
    if (widget.embedded) return content;
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
        leading: BackButton(onPressed: () => Navigator.of(context).maybePop()),
      ),
      body: content,
    );
  }

  Widget _search(BuildContext context, ColorScheme cs) {
    return TextField(
      controller: _q,
      onChanged: (v) => setState(() => _query = v),
      decoration: InputDecoration(
        hintText: 'Search by name / admission no / roll no',
        prefixIcon: const Icon(Icons.search),
        isDense: true,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      ),
    );
  }

  Widget _chips(BuildContext context, ColorScheme cs) {
    // The FINAL 8-key stage filter set (idcard_data.js:90-99) — the same list
    // the Sort & Filter sheet and the empty state use. Owner rule 1 (PR5 R3):
    // every chip carries a LIVE count from `_countFor` (same predicate + scope
    // as the filtered list), so a chip number never disagrees with the rows
    // it shows. 'Printing Done' has no per-student source → an honest '—'.
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (final f in _stageFilters) ...[
            ChoiceChip(
              label: Text(_chipLabel(f.$1, f.$2)),
              selected: _filter == f.$1,
              onSelected: (_) => _pickFilter(f.$1),
            ),
            const SizedBox(width: 8),
          ],
        ],
      ),
    );
  }

  /// Chip label with its live count: `'Incomplete · 3'`; 'Printing Done'
  /// renders `'Printing Done · —'` (no per-student source, C28 honest).
  String _chipLabel(String key, String name) {
    final n = _countFor(key);
    return n == null ? '$name · —' : '$name · $n';
  }

  /// Sort control + class dropdown (school-wide view only), so the tracking
  /// prototype can be re-ordered and scoped on top of the live roster.
  Widget _toolbar(BuildContext context, ColorScheme cs) {
    final schoolWide = widget.classFilter == null || widget.classFilter!.isEmpty;
    return Row(
      children: [
        if (schoolWide) ...[
          Expanded(
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                isExpanded: true,
                value: _classFilter,
                hint: const Text('All classes'),
                icon: const Icon(Icons.filter_alt_outlined, size: 18),
                style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface),
                items: [
                  const DropdownMenuItem<String>(value: null, child: Text('All classes')),
                  for (final (id, name) in _classOptions)
                    DropdownMenuItem<String>(value: id, child: Text(name, overflow: TextOverflow.ellipsis)),
                ],
                onChanged: (v) => setState(() => _classFilter = v),
              ),
            ),
          ),
          const SizedBox(width: 10),
        ],
        // Prototype `.trk-select` → the "Sort & Filter" sheet (Sort by /
        // Filter by stage / Detail view). Replaces the bare sort dropdown so
        // every prototype sort + stage filter is reachable in one sheet.
        OutlinedButton.icon(
          onPressed: _sortFilterSheet,
          icon: const Icon(Icons.tune, size: 16),
          // Prototype `.pill-btn[data-top="sortfilter"]` label (final header):
          // "Sort & Filter" — the sheet holds the sort + stage filters.
          label: const Text('Sort & Filter',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12)),
          style: OutlinedButton.styleFrom(
            visualDensity: VisualDensity.compact,
            padding: const EdgeInsets.symmetric(horizontal: 10),
            minimumSize: const Size(0, 34),
          ),
        ),
        const SizedBox(width: 8),
        // Prototype `.trk-bulk[data-top="formsettings"]` → "View settings" —
        // which profile fields the card, popup and Add/Edit forms render.
        Tooltip(
          message: 'View settings',
          child: IconButton.filledTonal(
            onPressed: _formSettingsSheet,
            icon: const Icon(Icons.view_agenda_outlined, size: 18),
          ),
        ),
        const SizedBox(width: 10),
        _viewToggle(context, cs),
        const SizedBox(width: 8),
        // Prototype top bar "Compact list" / "Detailed card" — an explicit
        // labelled switch next to the icon toggle (final header 979-980).
        TextButton(
          onPressed: () => setState(
              () => _view = _view == 'detail' ? 'compact' : 'detail'),
          style: TextButton.styleFrom(
            visualDensity: VisualDensity.compact,
            padding: const EdgeInsets.symmetric(horizontal: 8),
            minimumSize: const Size(0, 34),
          ),
          child: Text(_view == 'detail' ? 'Compact list' : 'Detailed card',
              style: const TextStyle(fontSize: 11.5)),
        ),
        const SizedBox(width: 8),
        // Bulk Mark Delivered (REAL API): records the vendor / shipment-company
        // delivery acknowledgement for every pending shipment via
        // POST /orders/shipments/:id/receipt action='confirm_full'. Disabled
        // while any bulk mark is in flight.
        Tooltip(
          message: 'Mark Delivered (bulk) — vendor / shipment-company delivery',
          child: IconButton.filledTonal(
            onPressed:
                _markingShipments.isNotEmpty ? null : _bulkMarkDelivered,
            icon: _markingShipments.isNotEmpty
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.local_shipping_outlined, size: 18),
            tooltip: 'Mark Delivered (bulk)',
          ),
        ),
      ],
    );
  }

  /// Prototype sort labels (`tracker_mobile.html:1786-1800`).
  static const Map<String, String> _sorts = {
    'smart': 'Smart priority',
    'new': 'Newest first',
    'old': 'Oldest first',
    'admission': 'ADM number',
    'incomplete': 'Incomplete first',
    'name': 'Name (A–Z)',
  };

  /// `FILTERS` (idcard_data.js:90-99) — the owner-declared FINAL stage-filter
  /// set: 8 keys with live counts (`countFor`). `Active` / `Inactive` /
  /// `Delivered` come from the SUPERSEDED tracker_mobile.html:756-764 and are
  /// not in the final file.
  static const List<(String, String)> _stageFilters = [
    ('all', 'All'),
    ('incomplete', 'Incomplete'),
    ('notprinted', 'Not Printed'),
    ('printing', 'Printing'),
    ('printdone', 'Printing Done'),
    ('transit', 'In Transit'),
    ('notreceived', 'Not Received'),
    ('received', 'Received'),
    // Owner rule 1 (PR5 R3, 2026-12-20) — a REAL reprint request or a
    // reprint/correction card event for the student (see `_stagePredicate`).
    ('reprinted', 'Reprinted'),
  ];

  /// Prototype `FILTERS[].test` over one live roster row, derived ONLY from the
  /// honest `cardStage` flags (cardJourney stage/kind) — never fabricated:
  ///   incomplete  INCOMPLETE | NOPHOTO | missing>0 → missing > 0
  ///   notprinted  stage < 4 · printing PRINTING · printdone PRINTDONE
  ///   transit     TRANSIT | DELIVERED · notreceived stage < 8
  ///   received    stage == 8
  /// PRINTDONE has no per-student source (C28 — production is per-batch), so the
  /// row stays (prototype) and its count renders an honest '—'.
  /// Owner rule 1 (PR5 R3) — is this roster row a REPRINT? The row's own
  /// `isReprinted` / `reprintCount` (GET /school/students projects both from
  /// real reprint_requests + card_events) is authoritative; when the backend
  /// does not project them (an older server), the fallback set from
  /// `_loadReprintFallback` (per-student card-events) decides. Never fabricated.
  bool _rowReprinted(Map<String, dynamic> m) {
    if (m['isReprinted'] == true) return true;
    if (((m['reprintCount'] as num?)?.toInt() ?? 0) > 0) return true;
    final id = (m['id'] ?? '').toString();
    return id.isNotEmpty && _reprintedIds.contains(id);
  }

  /// `card-events` fallback set (owner rule 1): only fetched when the roster
  /// rows carry no `isReprinted`/`reprintCount` key at all (older backend).
  final Set<String> _reprintedIds = <String>{};

  /// Fetch card-events for students whose row did not carry `isReprinted`,
  /// and mark those with a reprint / correction event. Best-effort and cached;
  /// a failure leaves the set empty (honest — no invented reprint).
  Future<void> _loadReprintFallback() async {
    if (_reprintFallbackDone) return;
    _reprintFallbackDone = true;
    var any = false;
    for (final raw in _items) {
      final m = (raw as Map).cast<String, dynamic>();
      if (m.containsKey('isReprinted') || m.containsKey('reprintCount')) {
        any = true;
        break;
      }
    }
    if (any) return; // the roster source is authoritative — no fallback needed
    final ids = <String>{
      for (final raw in _items)
        ((raw as Map)['id'] ?? '').toString(),
    }..remove('');
    for (final id in ids) {
      try {
        final events = await widget.api.studentCardEvents(id);
        for (final e in events) {
          final stage = '${e['stage'] ?? ''}';
          if (stage == 'reprint') {
            _reprintedIds.add(id);
            break;
          }
        }
      } catch (_) {
        // No events / older server — leave unmarked.
      }
    }
    if (mounted) setState(() {});
  }

  bool _reprintFallbackDone = false;

  bool _stagePredicate(String f, Map<String, dynamic> m) {
    final j = cardJourney((m['cardStage'] as Map?)?.cast<String, dynamic>());
    return switch (f) {
      'incomplete' => j.missing > 0,
      'notprinted' => j.stage < 4,
      'printing' => j.kind == 'printing',
      'printdone' => false,
      'transit' => j.kind == 'delivered',
      'notreceived' => j.stage < 8,
      'received' => j.stage == 8,
      'reprinted' => _rowReprinted(m),
      _ => true,
    };
  }

  /// Live count for a stage filter over the current query + class scope
  /// (prototype `countFor`). Ignores the active stage filter itself.
  /// null → no per-student source (Printing Done) → the caller renders '—'.
  /// Uses the SAME predicate + the SAME scope (`_needOnly`, query, class) as
  /// `_filtered`, so a chip count always equals the visible result count for
  /// that filter (owner rule 1 — never a mismatch).
  int? _countFor(String f) {
    if (f == 'printdone') return null;
    final q = _query.trim().toLowerCase();
    final cf = _classFilter ?? widget.classFilter;
    var n = 0;
    for (final raw in _items) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      if (cf != null && cf.isNotEmpty && s(m['classId']) != cf) continue;
      if (q.isNotEmpty) {
        final hit = s(m['fullName']).toLowerCase().contains(q) ||
            s(m['admissionNo']).toLowerCase().contains(q) ||
            s(m['rollNo']).toLowerCase().contains(q);
        if (!hit) continue;
      }
      if (_needOnly &&
          cardJourney((m['cardStage'] as Map?)?.cast<String, dynamic>())
                  .missing ==
              0) {
        continue;
      }
      if (_stagePredicate(f, m)) n++;
    }
    return n;
  }

  /// Remembered stage filter — the prototype persists it in
  /// `localStorage['edumid.stage']` (idcard_tracking_final.html:1477).
  static const String _stagePrefsKey = 'edumid.stage';

  void _pickFilter(String f) {
    setState(() => _filter = f);
    _rememberFilter(f);
  }

  Future<void> _rememberFilter(String f) async {
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(_stagePrefsKey, f);
    } catch (_) {/* storage unavailable — the view still filters */}
  }

  /// Restore the remembered filter, dropping a stale key that is no longer in
  /// the final 8-key set (prototype idcard_list.js:17 → falls back to All).
  Future<void> _restoreFilter() async {
    try {
      final p = await SharedPreferences.getInstance();
      final saved = p.getString(_stagePrefsKey);
      if (!mounted || saved == null || saved == _filter) return;
      if (!_stageFilters.any((f) => f.$1 == saved)) return;
      setState(() => _filter = saved);
    } catch (_) {}
  }

  /// Prototype "Sort & Filter" (final 1549-1568): a centred `.dialog` card —
  /// h3 "Sort & Filter" + p "Organise the student list." · `.sect` "SORT BY" +
  /// the 6 `.quick .mini-btn` chips (selected = brand container, check icon) ·
  /// `.sect` "FILTER BY STAGE" + the 8 `.jump-grid` buttons with the live `.jc`
  /// count · the "Detail view: ON/OFF" mini-btn · a full-width soft "Close".
  /// Everything here is a client-side view over the LIVE roster.
  Future<void> _sortFilterSheet() async {
    await showDialog<void>(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(builder: (ctx, setSheet) {
          void set(void Function() fn) {
            setSheet(fn);
            setState(fn);
          }

          final cs = Theme.of(ctx).colorScheme;

          // `.sect` (final 271): 11px/800, .07em, uppercase, text-soft.
          Widget sect(String label) => Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Text(label.toUpperCase(),
                    style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: .7,
                        color: cs.onSurfaceVariant)),
              );

          // `.mini-btn` (final 337) — 11.5px/700, radius 9, 7×12 padding;
          // `.on` (358) = brand container + brand border + brand text.
          Widget mini(String label,
              {required bool selected,
              IconData? icon,
              required VoidCallback onTap}) {
            return GestureDetector(
              onTap: onTap,
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                decoration: BoxDecoration(
                  color: selected ? cs.primaryContainer : cs.surface,
                  border: Border.all(
                      color: selected ? cs.primary : cs.outlineVariant),
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  if (icon != null) ...[
                    Icon(icon,
                        size: 13,
                        color: selected ? cs.onPrimaryContainer : cs.primary),
                    const SizedBox(width: 5),
                  ],
                  Text(label,
                      style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color:
                              selected ? cs.onPrimaryContainer : cs.primary)),
                ]),
              ),
            );
          }

          // `.jump-btn` (121-125) — label left, `.jc` count right (margin-left
          // auto, 11px/700, text-soft); `.on` = brand border + container.
          Widget jump((String, String) f) {
            final sel = _filter == f.$1;
            final c = _countFor(f.$1);
            return GestureDetector(
              onTap: () {
                set(() => _filter = f.$1);
                _rememberFilter(f.$1);
              },
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
                decoration: BoxDecoration(
                  color: sel ? cs.primaryContainer : cs.surface,
                  border:
                      Border.all(color: sel ? cs.primary : cs.outlineVariant),
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Row(children: [
                  Flexible(
                    child: Text(f.$2,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            color:
                                sel ? cs.onPrimaryContainer : cs.onSurface)),
                  ),
                  const SizedBox(width: 6),
                  Text(c == null ? '\u2014' : '$c',
                      // Stable hook: the count is its own text node
                      // (prototype `<span class="jc">`).
                      key: ValueKey('jc-${f.$1}'),
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: sel ? cs.onPrimaryContainer : cs.outline)),
                ]),
              ),
            );
          }

          // `.jump-grid` (120): 1fr 1fr, gap 7.
          final filterRows = <Widget>[];
          for (var i = 0; i < _stageFilters.length; i += 2) {
            final a = _stageFilters[i];
            final b =
                i + 1 < _stageFilters.length ? _stageFilters[i + 1] : null;
            if (i > 0) filterRows.add(const SizedBox(height: 7));
            filterRows.add(Row(children: [
              Expanded(child: jump(a)),
              const SizedBox(width: 7),
              Expanded(child: b == null ? const SizedBox.shrink() : jump(b)),
            ]));
          }

          // `.dialog` (354): card bg, radius 18, max-width 380, padding 20.
          return Dialog(
            backgroundColor: cs.surface,
            insetPadding:
                const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 380),
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('Sort & Filter',
                        style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface)),
                    const SizedBox(height: 6),
                    Text('Organise the student list.',
                        style: TextStyle(
                            fontSize: 13, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 16),
                    sect('Sort by'),
                    Wrap(
                      spacing: 7,
                      runSpacing: 7,
                      children: [
                        for (final e in _sorts.entries)
                          // `.mini-btn` (final 337) + `.mini-btn.on` (358): the
                          // selected chip only changes container/border/text —
                          // the prototype adds NO check glyph here.
                          mini(e.value,
                              selected: _sort == e.key,
                              onTap: () => set(() => _sort = e.key)),
                      ],
                    ),
                    const SizedBox(height: 18),
                    sect('Filter by stage'),
                    ...filterRows,
                    const SizedBox(height: 14),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: mini(
                          'Detail view: ${_view == 'detail' ? 'ON' : 'OFF'}',
                          selected: _view == 'detail',
                          icon: _view == 'detail'
                              ? Icons.view_list_outlined
                              : Icons.grid_view_outlined,
                          onTap: () => set(() =>
                              _view = _view == 'detail' ? 'compact' : 'detail')),
                    ),
                    const SizedBox(height: 8),
                    // `.btn.btn-soft` (219/224) — full width, brand container.
                    OutlinedButton(
                      onPressed: () => Navigator.of(ctx).maybePop(),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(double.infinity, 44),
                        backgroundColor: cs.primaryContainer,
                        foregroundColor: cs.onPrimaryContainer,
                        side: BorderSide(color: cs.primaryContainer),
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10)),
                      ),
                      child: const Text('Close',
                          style: TextStyle(
                              fontSize: 13, fontWeight: FontWeight.w700)),
                    ),
                  ],
                ),
              ),
            ),
          );
        });
      },
    );
  }

  /// T5 "View settings" rows — mirrors the shared Form-Settings student
  /// document: every field the school enabled there is listed here, and a
  /// toggle customises what the tracker card shows.
  List<(String key, String label, bool on)> _viewSettingRows() {
    final out = <(String, String, bool)>[];
    for (final f in _fsFlat) {
      final k = (f['key'] ?? '').toString();
      if (k.isEmpty) continue;
      out.add((k, (f['label'] ?? k).toString(), f['show'] != false));
    }
    if (out.isEmpty) {
      for (final f in (_fsDoc?.student ?? const <FsField>[])) {
        out.add((f.k, f.label, f.on));
      }
    }
    if (out.isEmpty) {
      // No document loaded yet — the prototype's fixed card rows.
      for (final (_, fsKey, label) in kViewSettingsFields) {
        out.add((fsKey, label, true));
      }
    }
    return out;
  }

  /// Roster-row value for a Form-Settings field key.
  String _fsValue(Map<String, dynamic> full, String key) =>
      fsValueOf(full, key);

  /// Icon for a Form-Settings field key.
  IconData _fsIcon(String key) => fsIconOf(key);

  /// "View settings" — which profile fields the ID-card surfaces render.
  ///
  /// Bound to the SHARED Form-Settings document (`fields.student[].on`), the
  /// same document `NewStudentScreen` (Add student) and `patchStudentProfile`
  /// (Edit) read — so a toggle here really changes those forms too.
  ///
  /// Truth in the subtitle: `GET /school/forms/students` is LIVE on the backend
  /// lane (probe :3110 2026-12-19 → 200 with `data.fields[]` flat key/show +
  /// `data.settings` nested k/on) and every toggle is a real
  /// `PUT /school/forms/students {settings:{fields:[flat]}}` → 200 (probed:
  /// blood/dob `show:false` persisted, `updatedAt` bumped, restored). If the
  /// read fails the sheet falls back to the device document and says so, naming
  /// the server's own error.
  Future<void> _formSettingsSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 520),
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        return StatefulBuilder(builder: (ctx, setSheet) {
          final note = _fsNote ?? '';
          return SafeArea(
            child: ListView(
              shrinkWrap: true,
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 18),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text('View settings',
                          style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: cs.onSurface)),
                    ),
                    IconButton(
                      tooltip: 'Close',
                      icon: const Icon(Icons.close, size: 18),
                      onPressed: () => Navigator.of(ctx).maybePop(),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                    _fsServer
                        ? (widget.teacherEndpoint
                            ? 'Read from the campus Form Settings '
                                '(GET /school/forms/students). Toggles '
                                'customise your tracker view on this device '
                                '(Form Settings is read-only for teachers).'
                            : 'Saved for this campus (GET / PUT '
                                '/school/forms/students). The Add and Edit '
                                'student forms read the same document.')
                        : 'Could not read the campus copy '
                            '(GET /school/forms/students)'
                            '${note.isEmpty ? '' : ' — $note'}. Showing this '
                            'device\'s copy; the Add and Edit student forms here '
                            'use the same local document.',
                    style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
                const SizedBox(height: 8),
                for (final (fsKey, label, on) in _viewSettingRows())
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(label,
                        style: const TextStyle(
                            fontSize: 13, fontWeight: FontWeight.w600)),
                    value: on && !_hiddenFields.contains(fsKey),
                    onChanged: (v) {
                      setSheet(() {});
                      _setViewField(fsKey, fsKey, label, v)
                          .then((_) => setSheet(() {}));
                    },
                  ),
              ],
            ),
          );
        });
      },
    );
  }

  /// COMPACT LIST card — UI truth `idcard_tracking_final.html`
  /// `compactCardHTML` (906-955) + the responsive CSS (449-496):
  ///   row 1: `.wav` 64×64 gradient avatar (tap → lightbox) | `.wcol-info`
  ///          (name · ADM|Class · Father · status badge)
  ///   row 2: `.wact-row` (quick icons call/msg/wa/share + green progress box
  ///          "N OF 8 STAGES" / next label / 8-seg bar) then the status badge
  ///   row 3: `.wbtn-row` Edit (blue outline) + Delete (red, only when granted)
  ///          + the per-status primary action (.wbtn.send #4CAF50).
  /// This is the DEFAULT view (owner ruling 2026-12-18).
  Widget _compactCard(BuildContext context, ColorScheme cs, Map<String, dynamic> m,
      CardJourney j) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']);
    final adm = s(m['admissionNo']);
    final cls = s(m['className']);
    final father = s(m['father']).isNotEmpty ? s(m['father']) : s(m['guardian']);
    final phone = s(m['parentMobile']).isNotEmpty
        ? s(m['parentMobile'])
        : s(m['fatherWhatsapp']);
    final photoUrl = s(m['photoUrl']).isNotEmpty
        ? s(m['photoUrl'])
        : s(m['photo_url']);
    final (label, tone) = kCardStatus[j.status] ?? ('PROFILE COMPLETE!', 'green');
    final times = _stageTimes[(m['id'] ?? '').toString()];

    /// `.wcol-icons` (final 944-949): Call · Message · WhatsApp · Share —
    /// always all four. A missing phone keeps them visible but disabled: the
    /// tap names the honest reason instead of doing nothing.
    Widget quick(IconData icon, String action, Color color) => GestureDetector(
          onTap: () {
            if (action != 'share' && phone.isEmpty) {
              _noPhone();
              return;
            }
            switch (action) {
              case 'call':
                _call(phone);
              case 'message':
                _sms(phone);
              case 'whatsapp':
                _whatsapp(phone);
              default:
                CardShareSheet.show(context,
                    api: widget.api, student: m, shipment: _ship(m));
            }
          },
          // `.wav-icon` (final 415-419): 24×24 circle, 1px border, 12px glyph.
          child: Container(
            width: 24,
            height: 24,
            decoration: BoxDecoration(
              color: cs.surface,
              shape: BoxShape.circle,
              border: Border.all(color: cs.outlineVariant),
            ),
            child: Icon(icon, size: 12, color: color),
          ),
        );

    return GestureDetector(
      onTap: () => _openDetail(m),
      child: Container(
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: cs.outlineVariant),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(10, 10, 11, 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  GestureDetector(
                    onTap: () => _openPhoto(m),
                    child: Container(
                      width: 64,
                      height: 64,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        // Fixed deep-brand plate for the photo placeholder: it
                        // carries a white person glyph, so it stays dark in
                        // both themes (same rule as the teacher CR80 card ink).
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [Color(0xFF1E90FF), Color(0xFF0A2A66)],
                        ),
                        borderRadius: BorderRadius.all(Radius.circular(8)),
                      ),
                      child: photoUrl.isEmpty
                          ? const Icon(Icons.person,
                              size: 32, color: Colors.white)
                          : ClipRRect(
                              borderRadius: BorderRadius.circular(8),
                              child: Image.network(photoUrl,
                                  width: 64,
                                  height: 64,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, __, ___) => const Icon(
                                      Icons.person,
                                      size: 32,
                                      color: Colors.white)),
                            ),
                    ),
                  ),
                  const SizedBox(width: 11),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(name,
                            maxLines: 2,
                            softWrap: true,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                                fontSize: 15, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 3),
                        _wrow(cs, Icons.event, adm.isEmpty ? 'ADM —' : adm),
                        _wrow(cs, Icons.school_outlined,
                            '${cls.isEmpty ? '—' : cls}'),
                        _wrow(cs, Icons.person_outline,
                            'Father: ${father.isEmpty ? '—' : father}'),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.fromLTRB(10, 9, 10, 10),
              decoration: BoxDecoration(
                color: cs.surfaceContainerLowest,
                border: Border(top: BorderSide(color: cs.outlineVariant)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      quick(Icons.phone, 'call',
                          phone.isEmpty ? cs.outline : cs.primary),
                      const SizedBox(width: 6),
                      quick(Icons.sms_outlined, 'message',
                          phone.isEmpty ? cs.outline : prSms),
                      const SizedBox(width: 6),
                      quick(Icons.chat, 'whatsapp',
                          phone.isEmpty ? cs.outline : prWhatsApp),
                      const SizedBox(width: 6),
                      quick(Icons.share_outlined, 'share', cs.primary),
                      const SizedBox(width: 10),
                      // Prototype `.wprog-box` (414-422): green box, count
                      // line + next label, 8-seg bar.
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 5),
                          decoration: BoxDecoration(
                            color: prOkSoft,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('${j.stage} OF 8 STAGES',
                                  style: const TextStyle(
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w800,
                                      color: prOkDeep)),
                              Text(nextStageLabel(j),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontSize: 9,
                                      color: prOkDeep)),
                              const SizedBox(height: 3),
                              _segBar(cs, j.stage, mini: true, times: times),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 7),
                  _compactStatusBadge(cs, label, tone, j),
                  const SizedBox(height: 7),
                  _compactActionRow(cs, m, j),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// `.wrow` (final 391-393): 12px icon + one ellipsised line.
  Widget _wrow(ColorScheme cs, IconData icon, String text) => Padding(
        padding: const EdgeInsets.only(bottom: 3),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 14, color: cs.primary),
            const SizedBox(width: 5),
            Expanded(
              child: Text(text,
                  maxLines: 2,
                  softWrap: true,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontSize: 12,
                      height: 1.2,
                      fontWeight: FontWeight.w500,
                      color: cs.onSurface)),
            ),
          ],
        ),
      );

  /// `.wstatus-badge` (428-433): warn "Incomplete • N missing" / ok label.
  Widget _compactStatusBadge(ColorScheme cs, String label, String tone,
      CardJourney j) {
    final warn = j.missing > 0;
    final bg = warn ? prErrSoft : prOkSoft;
    final fg = warn ? prErrDeep : prOkDeep;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration:
          BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(warn ? Icons.error_outline : cardStatusIcon(j),
              size: 12, color: fg),
          const SizedBox(width: 4),
          Text(warn ? 'Incomplete • ${j.missing} missing'
              : compactStatusLabel(label),
              style: TextStyle(
                  fontSize: 11, fontWeight: FontWeight.w700, color: fg)),
        ],
      ),
    );
  }

  /// `.wbtn-row` / `.wbtn-col` (434-444): OWNER stage gating (2026-12-18) —
  ///   stage < 4  → Edit + Delete (granted only) + Send Print
  ///   stage == 4 → Request Edit (sent for print, not printed yet)
  ///   stage >= 5 → the per-status primary (Mark Done / Send Transit /
  ///                Mark Delivered / Mark Received)
  ///   stage == 8 → Request Edit + Lost & Reprint (RECEIVED)
  Widget _compactActionRow(
      ColorScheme cs, Map<String, dynamic> m, CardJourney j) {
    final items = <Widget>[
      // RECEIVED (stage 8) → Request Edit + Lost & Reprint (final 934).
      if (j.stage >= 8) ...[
        if (canCard(_role, 'requestedit'))
          _wbtn(cs, 'Request Edit', Icons.edit_outlined,
              prOk,
              onTap: () => _requestEdit(m)),
        if (canCard(_role, 'reprint'))
          _wbtn(cs, 'Lost & Reprint', Icons.refresh,
              prOk,
              onTap: () => _lostReprint(m)),
      ] else if (j.stage >= 5) ...[
        // Printed / transit / delivered → the per-status primary (cardAction).
        // F5: Mark Done (PRINTING) / Send Transit (PRINTDONE) / Mark Delivered
        // (TRANSIT) are VENDOR-only in the prototype (ROLE_GRANTS: vendor =
        // sendtransit + markdelivered, final 804-812) and their real routes are
        // vendor/order-scoped (POST /orders/:orderId/dispatch, delivery). No
        // school role holds those grants, so the un-wired buttons are REMOVED
        // instead of shipping a dead control. Only Mark Received stays.
        if (j.status == 'DELIVERED' && canCard(_role, 'markreceived'))
          _wbtn(cs, 'Mark Received', Icons.check, prOk,
              onTap: () => _markReceived(m)),
      ] else if (j.stage == 4) ...[
        // Sent for print, not printed yet → Request Edit only (owner A.2).
        if (canCard(_role, 'requestedit'))
          _wbtn(cs, 'Request Edit', Icons.edit_outlined,
              prOk,
              onTap: () => _requestEdit(m)),
      ] else ...[
        // Before send print → Edit + Delete (granted only) + Send Print.
        if (canCard(_role, 'edit'))
          _wbtn(cs, 'Edit', Icons.edit_outlined, prInfo,
              outline: true, onTap: () => _editProfile(m)),
        if (canCard(_role, 'delete'))
          _wbtn(cs, null, Icons.delete_outline, prErr,
              outline: true, onTap: () => _deleteStudent(m)),
        if (canCard(_role, 'sendprint'))
          _wbtn(cs, 'Send Print', Icons.send, prOk,
              onTap: () => _sendForPrinting(m)),
      ],
    ];
    if (items.isEmpty) {
      return Text('View-only for this role (C28)',
          style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant));
    }
    return Row(
      children: [
        for (var i = 0; i < items.length; i++) ...[
          if (i > 0) const SizedBox(width: 5),
          if (i == items.length - 1)
            Expanded(child: items[i])
          else
            Flexible(fit: FlexFit.loose, child: items[i]),
        ],
      ],
    );
  }

  /// `.wbtn` (437-444): radius 8, 9.5px/700; `.edit` = white + #1976D2,
  /// `.del` = white + #D32F2F, `.send` = #4CAF50 white text.
  Widget _wbtn(ColorScheme cs, String? label, IconData icon, Color fg,
      {bool outline = false, VoidCallback? onTap}) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 30,
        padding: EdgeInsets.symmetric(horizontal: label == null ? 8 : 6),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: outline ? cs.surface : fg,
          borderRadius: BorderRadius.circular(8),
          border: outline ? Border.all(color: fg) : null,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 13, color: outline ? fg : Colors.white),
            if (label != null) ...[
              const SizedBox(width: 4),
              Flexible(
                child: Text(label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w700,
                        color: outline ? fg : Colors.white)),
              ),
            ],
          ],
        ),
      ),
    );
  }

  /// DETAIL CARD — UI truth `cardHTML` (final 864-905):
  ///   `.card-grid` 96px 1fr 34px, gap 10, padding 12
  ///   `.photo-col` 96×96 photo (tap → lightbox) + `.adm-pill` + `.miss-pill`
  ///   `.fields`    name-box + 3-dot · D.O.B. · class · father · mother ·
  ///                phone (tel: link) · address
  ///   `.action-col` Call · WhatsApp · Message · Share (32×32, radius 8;
  ///                WhatsApp #25D366; contact ones only when a phone exists)
  ///   `progressHTML` "N OF 8 STAGES" + next label + 8-seg bar (stage tooltip)
  ///   `handoverHTML` track · vendor + live dot + Dispatched/Delivered/Received
  ///   `.status`     tone block "STATUS" + label · note · per-status actions
  Widget _detailCard(BuildContext context, ColorScheme cs, Map<String, dynamic> m,
      CardJourney j) {
    // The contact fields (DOB/phone/address) are NOT on the roster projection —
    // read them once from GET /school/students/:id (cached in `_fullRows`).
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _ensureFull((m['id'] ?? '').toString());
    });
    final full = _merged(m);
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(full['fullName']);
    final adm = s(full['admissionNo']);
    final cls = s(full['className']);
    final dob = s(full['dateOfBirth']).isNotEmpty
        ? s(full['dateOfBirth'])
        : s(full['dob']);
    final father = s(full['fatherName']).isNotEmpty
        ? s(full['fatherName'])
        : (s(full['father']).isNotEmpty ? s(full['father']) : s(full['guardian']));
    final mother = s(full['motherName']).isNotEmpty
        ? s(full['motherName'])
        : s(full['mother']);
    final phone = s(full['parentMobile']).isNotEmpty
        ? s(full['parentMobile'])
        : (s(full['fatherWhatsapp']).isNotEmpty
            ? s(full['fatherWhatsapp'])
            : s(full['motherMobile']));
    final address = s(full['address']);
    final photoUrl = s(full['photoUrl']).isNotEmpty
        ? s(full['photoUrl'])
        : s(full['photo_url']);
    final initials = name.isEmpty
        ? '?'
        : name
            .split(' ')
            .where((w) => w.isNotEmpty)
            .take(2)
            .map((w) => w[0])
            .join()
            .toUpperCase();
    // Blood group — the "View settings" toggle owns whether it renders.
    final blood = s(full['bloodGroup']).isNotEmpty
        ? s(full['bloodGroup'])
        : s(full['blood']);
    final ship = _ship(m);
    final times = _stageTimes[(full['id'] ?? '').toString()];
    final (label, tone) = kCardStatus[j.status] ?? ('PROFILE COMPLETE!', 'green');

    Widget field(IconData icon, String value, {bool unset = false, bool wrap = false}) =>
        Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, size: 15, color: cs.onSurfaceVariant),
              const SizedBox(width: 6),
              Expanded(
                child: Text(value.isEmpty ? '—' : value,
                    maxLines: 3,
                    softWrap: true,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: 13,
                        height: 1.25,
                        fontWeight: FontWeight.w500,
                        fontStyle: unset ? FontStyle.italic : FontStyle.normal,
                        color: unset ? prWarn : cs.onSurface)),
              ),
            ],
          ),
        );

    Widget caBtn(IconData icon, Color color, VoidCallback? onTap,
            {String? tip}) =>
        Tooltip(
          message: tip ?? '',
          child: GestureDetector(
            onTap: onTap,
            child: Container(
              width: 32,
              height: 32,
              margin: const EdgeInsets.only(bottom: 6),
              decoration: BoxDecoration(
                color: cs.surface,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: cs.outlineVariant),
              ),
              child: Icon(icon, size: 16, color: color),
            ),
          ),
        );

    // `.status` footer (final 899-904).
    final actions = _detailStatusActions(cs, full, j);

    // View-settings rows (enabled + not hidden) split into:
    //  · photoColRows — small fields under the photo (adm, dob, class, blood)
    //  · gridRows     — the rest of the small fields, two per line
    //  · bigRows      — father, mother, phone, address … (wrap, bigger font)
    final viewRows = <(String, String, String)>[];
    for (final (fsKey, label, on) in _viewSettingRows()) {
      if (!on || _hiddenFields.contains(fsKey)) continue;
      viewRows.add((fsKey, label, fsValueOf(full, fsKey)));
    }
    final photoColRows = <(String, String, String)>[];
    for (final r in viewRows) {
      if (kPhotoColFields.contains(r.$1) && photoColRows.length < 4) {
        photoColRows.add(r);
      }
    }
    final photoColKeys = photoColRows.map((r) => r.$1).toSet();
    final gridRows = viewRows
        .where((r) =>
            kSmallCardFields.contains(r.$1) && !photoColKeys.contains(r.$1))
        .toList();
    final bigRows =
        viewRows.where((r) => !kSmallCardFields.contains(r.$1)).toList();

    Widget miniField(String key, String value) => Padding(
          padding: const EdgeInsets.only(bottom: 3),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(fsIconOf(key), size: 11, color: cs.onSurfaceVariant),
              const SizedBox(width: 4),
              Expanded(
                child: Text(value.isEmpty ? '—' : value,
                    softWrap: true,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: 11,
                        height: 1.2,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ),
            ],
          ),
        );

    Widget gridField(String key, String label, String value) => Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(fsIconOf(key), size: 13, color: cs.onSurfaceVariant),
            const SizedBox(width: 5),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label,
                      style: TextStyle(
                          fontSize: 10.5, color: cs.onSurfaceVariant)),
                  Text(value.isEmpty ? '—' : value,
                      softWrap: true,
                      style: TextStyle(
                          fontSize: 12.5,
                          height: 1.2,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ],
              ),
            ),
          ],
        );

    return GestureDetector(
      onTap: () => _openDetail(m),
      child: Container(
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: cs.outlineVariant),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // `.photo-col`
                  SizedBox(
                    width: 96,
                    child: Column(
                      children: [
                        GestureDetector(
                          onTap: () => _openPhoto(full),
                          child: Container(
                            width: 96,
                            height: 96,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: cs.primaryContainer,
                              shape: BoxShape.circle,
                              border: Border.all(color: cs.outlineVariant, width: 2),
                            ),
                            child: Stack(
                              children: [
                                Center(
                                  child: photoUrl.isEmpty
                                      ? Text(
                                          initials,
                                          style: TextStyle(
                                              fontSize: 26,
                                              fontWeight: FontWeight.w700,
                                              color: cs.primary),
                                        )
                                      : ClipOval(
                                          child: SizedBox(
                                            width: 96,
                                            height: 96,
                                            child: Image.network(
                                              photoUrl,
                                              fit: BoxFit.cover,
                                              errorBuilder: (_, __, ___) =>
                                                  Text(
                                                initials,
                                                style: TextStyle(
                                                    fontSize: 26,
                                                    fontWeight: FontWeight.w700,
                                                    color: cs.primary),
                                              ),
                                            ),
                                          ),
                                        ),
                                ),
                                Positioned(
                                  top: 2,
                                  right: 2,
                                  child: Container(
                                    width: 18,
                                    height: 18,
                                    decoration: BoxDecoration(
                                      color: stageDotColor(j, cs),
                                      shape: BoxShape.circle,
                                      border:
                                          Border.all(color: cs.surface, width: 3),
                                    ),
                                  ),
                                ),
                                // OWNER RULE 7 (PR5 R3): camera on the avatar's
                                // bottom-right edge — a REAL photo upload
                                // (POST /school/students/:id/photo). Gated by
                                // the `student.photo.upload` grant; view-only
                                // roles never see a dead control.
                                if (canCard(_role, 'student.photo.upload') &&
                                    s(full['id']).isNotEmpty)
                                  Positioned(
                                    bottom: 0,
                                    right: 0,
                                    child: GestureDetector(
                                      onTap: () =>
                                          pickAndUploadStudentPhoto(context,
                                              widget.api, s(full['id']),
                                              onDone: () {
                                            if (mounted) _load();
                                          }),
                                      child: Container(
                                        width: 28,
                                        height: 28,
                                        decoration: BoxDecoration(
                                          color: cs.primary,
                                          shape: BoxShape.circle,
                                          border: Border.all(
                                              color: cs.surface, width: 2.5),
                                        ),
                                        child: Icon(Icons.photo_camera,
                                            size: 14, color: cs.onPrimary),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 6),
                        for (final r in photoColRows) miniField(r.$1, r.$3),
                        if (j.missing > 0) ...[
                          const SizedBox(height: 5),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                                color: prWarnSoft,
                                borderRadius: BorderRadius.circular(999)),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.error_outline,
                                    size: 10, color: prWarnDeep),
                                const SizedBox(width: 3),
                                Flexible(
                                  child: Text('${j.missing} missing',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w700,
                                          color: prWarnDeep)),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  // `.fields`
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 10, vertical: 6),
                                decoration: BoxDecoration(
                                  color: cs.surface,
                                  borderRadius: BorderRadius.circular(8),
                                  border:
                                      Border.all(color: cs.outlineVariant),
                                ),
                                child: Text(name,
                                    textAlign: TextAlign.center,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700,
                                        color: cs.onSurface)),
                              ),
                            ),
                            const SizedBox(width: 4),
                            _menuBtn(cs, m, j),
                          ],
                        ),
                        const SizedBox(height: 4),
                        for (final r in bigRows)
                          r.$1 == 'pphone'
                              ? GestureDetector(
                                  onTap: phone.isEmpty
                                      ? null
                                      : () => _call(phone),
                                  child: field(Icons.phone_outlined, phone,
                                      unset: phone.isEmpty),
                                )
                              : field(
                                  _fsIcon(r.$1),
                                  r.$3.isEmpty ? '—' : r.$3,
                                  unset: r.$3.isEmpty,
                                  wrap: r.$1 == 'address',
                                ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  // `.action-col` (final 559): Call · WhatsApp · Message ·
                  // Share — always all four, 32×32. Share is the 4th button
                  // here (its only prototype position). With no phone on file
                  // the contact three render disabled (muted) and the tap
                  // states the honest reason instead of doing nothing.
                  Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      caBtn(Icons.phone, phone.isEmpty ? cs.outline : cs.primary,
                          phone.isEmpty ? _noPhone : () => _call(phone),
                          tip: 'Call'),
                      caBtn(
                          Icons.chat,
                          phone.isEmpty ? cs.outline : prWhatsApp,
                          phone.isEmpty ? _noPhone : () => _whatsapp(phone),
                          tip: 'WhatsApp'),
                      caBtn(Icons.sms_outlined,
                          phone.isEmpty ? cs.outline : prSms,
                          phone.isEmpty ? _noPhone : () => _sms(phone),
                          tip: 'Message'),
                      caBtn(Icons.share_outlined, cs.primary, () {
                        CardShareSheet.show(context,
                            api: widget.api,
                            student: full,
                            shipment: ship);
                      }, tip: 'Share'),
                    ],
                  ),
                ],
              ),
            ),
            // Small fields (gender, religion, caste, session, boarding,
            // transport, house, bus, route, vehicle …) — two per line, full
            // width so the text wraps instead of being cut.
            if (gridRows.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
                child: LayoutBuilder(
                  builder: (ctx, c) {
                    final w = (c.maxWidth - 10) / 2;
                    return Wrap(
                      spacing: 10,
                      runSpacing: 8,
                      children: [
                        for (final r in gridRows)
                          SizedBox(
                              width: w, child: gridField(r.$1, r.$2, r.$3)),
                      ],
                    );
                  },
                ),
              ),
            // `progressHTML` (780-790)
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
              child: Column(
                children: [
                  Row(
                    children: [
                      Text('${j.stage} OF 8 STAGES',
                          style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                      const Spacer(),
                      Flexible(
                        child: Text(nextStageLabel(j),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.right,
                            style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: cs.primary)),
                      ),
                    ],
                  ),
                  const SizedBox(height: 7),
                  _stageSegs(cs, j, times),
                ],
              ),
            ),
            // `handoverHTML` (854-863)
            if (ship != null) _handover(cs, ship, j),
            // `.status` (188-209)
            Container(
              decoration: BoxDecoration(
                border: Border(top: BorderSide(color: cs.outlineVariant)),
              ),
              child: IntrinsicHeight(
                child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    constraints: const BoxConstraints(minWidth: 118),
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                    color: toneColorFor(tone, cs),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(cardStatusIcon(j), size: 18, color: Colors.white),
                        const SizedBox(width: 7),
                        Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('STATUS',
                                style: TextStyle(
                                    fontSize: 9,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: .8,
                                    color: Colors.white)),
                            Text(label,
                                style: const TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white)),
                          ],
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Padding(
                      padding:
                          const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                      child: Text(
                          cardStatusNote(j,
                              deliveredAt: _fmtDate(s(ship?['deliveredAt'])),
                              receivedAt: null),
                          style: TextStyle(
                              fontSize: 11.5,
                              color: cs.onSurfaceVariant,
                              height: 1.4)),
                    ),
                  ),
                  Container(
                    decoration: BoxDecoration(
                      border: Border(left: BorderSide(color: cs.outlineVariant)),
                    ),
                    child: actions,
                  ),
                ],
              ),
            ),
            ),
          ],
        ),
      ),
    );
  }

  String _fmtDate(String iso) {
    if (iso.isEmpty) return '';
    final dt = DateTime.tryParse(iso)?.toLocal();
    if (dt == null) return iso;
    const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP',
      'OCT', 'NOV', 'DEC'];
    String p2(int n) => n.toString().padLeft(2, '0');
    return '${p2(dt.day)}-${m[dt.month - 1]}-${dt.year} ${p2(dt.hour)}:${p2(dt.minute)}';
  }

  /// The 3-dot trigger (`name-row .ca-btn` 28×28, final 158). No granted menu
  /// item for this stage → the trigger is NOT rendered at all (openMenu 1107).
  Widget _menuBtn(ColorScheme cs, Map<String, dynamic> m, CardJourney j) {
    if (cardMenuItems(j.stage, _role).isEmpty) return const SizedBox.shrink();
    return Tooltip(
      message: 'More actions',
      child: GestureDetector(
        onTap: () => _menu(m),
        child: SizedBox(
          width: 28,
          height: 28,
          child: Icon(Icons.more_vert, size: 16, color: cs.onSurfaceVariant),
        ),
      ),
    );
  }

  /// 8-segment `.bar` (final 171-177): done = brand, cur = pulsing light,
  /// each segment carries its prototype tip — `Stage · dd-MMM-yyyy hh:mm AM/PM`
  /// from the real tracking/card-events reads, `Stage · —` when the stage has
  /// no recorded event (never an invented date).
  Widget _stageSegs(ColorScheme cs, CardJourney j, List<DateTime?>? times) {
    return Row(
      children: [
        for (var i = 0; i < 8; i++)
          Expanded(
            child: Tooltip(
              message: times == null
                  ? kCardStageLabels[i]
                  : stageTip(i, times[i]),
              child: Container(
                height: 6,
                margin: EdgeInsets.only(right: i == 7 ? 0 : 3),
                decoration: BoxDecoration(
                  color: i < j.stage
                      ? cs.primary
                      : (i == j.stage && j.stage < 8
                          ? cs.primary.withOpacity(.45)
                          : cs.outlineVariant),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
          ),
      ],
    );
  }

  /// `.handover` (180-185 + 854-863): track · vendor + live dot + status,
  /// then "Dispatched by" / "Delivered by" / "Received by" (only when known).
  Widget _handover(ColorScheme cs, Map<String, dynamic> ship, CardJourney j) {
    String s(String k) => (ship[k] ?? '').toString();
    final track = s('trackingNo').isNotEmpty ? s('trackingNo') : s('orderNo');
    final vendor = s('carrierName').isNotEmpty ? s('carrierName') : s('channelCode');
    final rows = <Widget>[
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.inventory_2_outlined, size: 14, color: cs.primary),
          const SizedBox(width: 7),
          Expanded(
            child: Text.rich(TextSpan(children: [
              TextSpan(
                  text: track.isEmpty ? '—' : track,
                  style: TextStyle(
                      fontWeight: FontWeight.w700, color: cs.onSurface)),
              TextSpan(text: ' · $vendor'),
            ]), style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
          ),
        ],
      ),
    ];
    if (s('status') == 'in_transit' || s('status') == 'dispatched') {
      rows.add(Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(
            color: prOkSoftAlt,
            borderRadius: BorderRadius.circular(999)),
        child: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.circle, size: 6, color: prOk),
            SizedBox(width: 5),
            Text('In transit',
                style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color: prOk)),
          ],
        ),
      ));
    }
    Widget who(IconData icon, String label, String value) => Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 14, color: cs.primary),
            const SizedBox(width: 7),
            Expanded(
              child: Text.rich(TextSpan(children: [
                TextSpan(text: '$label '),
                TextSpan(
                    text: value,
                    style: TextStyle(
                        fontWeight: FontWeight.w700, color: cs.onSurface)),
              ]), style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
            ),
          ],
        );
    if (s('dispatchedAt').isNotEmpty || s('dispatchDate').isNotEmpty) {
      rows.add(who(Icons.local_shipping_outlined, 'Dispatched by',
          _fmtDate(s('dispatchDate').isNotEmpty ? s('dispatchDate') : s('dispatchedAt'))));
    }
    if (s('deliveredAt').isNotEmpty) {
      rows.add(who(Icons.check_circle_outline, 'Delivered by',
          _fmtDate(s('deliveredAt'))));
    }
    if (j.stage >= 8) {
      rows.add(who(Icons.person_outline, 'Received by', 'School office'));
    }
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        border: Border(top: BorderSide(color: cs.outlineVariant)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (var i = 0; i < rows.length; i++) ...[
            if (i > 0) const SizedBox(height: 6),
            rows[i],
          ],
        ],
      ),
    );
  }

  /// `.status-actions` — the per-status workflow button (final `cardAction`
  /// 829-842 + compact `primaryBtn` 915-922), role-gated; a granted-less role
  /// sees the honest "View only (C28)" note instead of a dead button.
  Widget _detailStatusActions(
      ColorScheme cs, Map<String, dynamic> m, CardJourney j) {
    final received = j.stage >= 8;
    if (received) {
      // final cardAction 920-922: RECEIVED → Request Edit + Lost & Reprint
      // (role-gated); never a dead/duplicate chip.
      final items = <Widget>[
        if (canCard(_role, 'requestedit'))
          _wbtn(cs, 'Request Edit', Icons.edit_outlined,
              prOk,
              onTap: () => _requestEdit(m)),
        if (canCard(_role, 'reprint'))
          _wbtn(cs, 'Lost & Reprint', Icons.refresh, prOk,
              onTap: () => _lostReprint(m)),
      ];
      if (items.isEmpty) {
        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          child: Text('View-only (C28)',
              style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
        );
      }
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        child: Row(
          // Shrink-wrap: this Row is measured inside the card's IntrinsicHeight
          // (unbounded width), so a flex child must never be an Expanded there.
          mainAxisSize: MainAxisSize.min,
          children: [
            for (var i = 0; i < items.length; i++) ...[
              if (i > 0) const SizedBox(width: 5),
              Flexible(fit: FlexFit.loose, child: items[i]),
            ],
          ],
        ),
      );
    }
    // F5 — only the reachable, wired primaries remain. Mark Done / Send Transit
    // / Mark Delivered are vendor-only (ROLE_GRANTS final 804-812) with
    // vendor/order-scoped routes, so no school role can reach them; shipping an
    // unreachable button + a blocked dialog for it was dead code.
    if (j.stage == 4) {
      // Sent for print, not printed → owner ruling: Request Edit only (the ⋮
      // menu carries it), no primary action here.
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        child: Text('View-only (C28)',
            style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
      );
    }
    final (act, label, icon, granted) = switch (j.status) {
      'DELIVERED' => ('markreceived', 'MARK RECEIVED', Icons.check, canCard(_role, 'markreceived')),
      _ => ('sendprint', 'SEND PRINT', Icons.send, canCard(_role, 'sendprint')),
    };
    if (!granted) {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        child: Text('View-only (C28)',
            style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
      );
    }
    final id = (m['id'] ?? '').toString();
    final busy = _sendingPrint.contains(id) ||
        _markingReceived.contains(id) ||
        _savingEdit.contains(id);
    return GestureDetector(
      onTap: busy
          ? null
          : () {
              switch (act) {
                case 'sendprint':
                  _sendForPrinting(m);
                case 'markreceived':
                  _markReceived(m);
              }
            },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        color: act == 'sendprint' ? cs.secondary : prOk,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (busy)
              const SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(
                      strokeWidth: 2, color: Colors.white))
            else
              Icon(icon, size: 16, color: Colors.white),
            const SizedBox(width: 7),
            Text(label,
                style: const TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color: Colors.white)),
          ],
        ),
      ),
    );
  }

  /// 8-segment progress bar (prototype `.bar` final 171-177): segments
  /// 1..stage filled (brand), the current one light (brand-200), the rest the
  /// border colour. Production/dispatch (5/6) are per-batch (C28 honest), so a
  /// student jumps 4 → 7 and those two segments stay unfilled.
  Widget _segBar(ColorScheme cs, int stage,
      {required bool mini, List<DateTime?>? times}) {
    final h = mini ? 4.0 : 6.0;
    return Row(
      children: [
        for (var i = 0; i < 8; i++)
          Expanded(
            child: Tooltip(
              message:
                  times == null ? kCardStageLabels[i] : stageTip(i, times[i]),
              child: Container(
                height: h,
                margin: EdgeInsets.only(right: i == 7 ? 0 : 2),
                decoration: BoxDecoration(
                  color: i < stage
                      ? cs.primary
                      : (i == stage && stage < 8
                          ? cs.primary.withOpacity(.45)
                          : cs.surfaceContainerHighest),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
          ),
      ],
    );
  }

  /// Prototype detail⇄compact view toggle.
  Widget _viewToggle(BuildContext context, ColorScheme cs) {
    Widget seg(String view, IconData icon, String tip) {
      final active = _view == view;
      return Tooltip(
        message: tip,
        child: InkWell(
          onTap: () => setState(() => _view = view),
          borderRadius: BorderRadius.circular(999),
          child: Container(
            width: 34,
            height: 30,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: active ? cs.primary : Colors.transparent,
              borderRadius: BorderRadius.circular(999),
            ),
            child: Icon(icon,
                size: 17, color: active ? cs.onPrimary : cs.onSurfaceVariant),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: cs.surface,
        border: Border.all(color: cs.outlineVariant),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          seg('compact', Icons.view_list_outlined, 'Compact list'),
          seg('detail', Icons.grid_view_outlined, 'Detailed card'),
        ],
      ),
    );
  }

  /// PR8: a card tap opens the student DETAIL POPUP (prototype
  /// `openDetail()` → `.sheet`), never a full page. This is the ONE opener:
  /// it also hands the popup the roster-refresh hook and the reload callback,
  /// so a write made inside the popup is reflected on the card behind it.
  void _openDetail(Map<String, dynamic> m) {
    StudentDetailPopup.show(
      context,
      api: widget.api,
      student: m,
      // The student's real shipment (GET /client/shipments) so the sheet's
      // logistics block shows live courier/AWB and Confirm Received can fire.
      shipment: _shipmentForStudent(m),
      // Edit Profile exists only where the scope carries `student.edit`
      // (C24) — same gate as the card's own button.
      canEdit: widget.onEditStudent != null,
      // OWNER RULE 3: at stage >= 4 the popup footer shows Request Edit (never
      // Edit); `requestedit` is role-gated like the 3-dot menu.
      canRequestEdit: canCard(_role, 'requestedit'),
      role: _role,
      refreshStudent: (sid) =>
          fetchStudentRow(widget.api, sid, teacherEndpoint: widget.teacherEndpoint),
      onChanged: () {
        if (mounted) _load();
      },
      hiddenFields: _hiddenFields,
      viewFields: _viewSettingRows(),
    );
  }

  /// Renders a student as a compact or detailed card depending on `_view`.
  Widget _row(BuildContext context, ColorScheme cs, dynamic raw) {
    final m = (raw as Map).cast<String, dynamic>();
    final j =
        cardJourney((m['cardStage'] as Map?)?.cast<String, dynamic>());
    // Stage tips carry the REAL event stamp; fetched once per card.
    _ensureStageTimes((m['id'] ?? '').toString());
    return _view == 'compact'
        ? _compactCard(context, cs, m, j)
        : _detailCard(context, cs, m, j);
  }
}

/// Initials avatar with a stage dot (prototype photo circle). Shared by the
/// tracker card and the PR8 popup — one implementation, two surfaces.
Widget _initialsAvatar(ColorScheme cs, String name, double size, Color dot) {
  final initials = name.isEmpty
      ? '?'
      : name
          .split(' ')
          .where((w) => w.isNotEmpty)
          .take(2)
          .map((w) => w[0])
          .join()
          .toUpperCase();
  return Stack(
    clipBehavior: Clip.none,
    children: [
      Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: M3Vibrant.container(cs, 0),
          shape: BoxShape.circle,
        ),
        child: Text(initials,
            style: TextStyle(
                fontSize: size * 0.3,
                fontWeight: FontWeight.w700,
                color: M3Vibrant.onContainer(cs, 0))),
      ),
      Positioned(
        top: -1,
        right: -1,
        child: Container(
          width: 12,
          height: 12,
          decoration: BoxDecoration(
            color: dot,
            shape: BoxShape.circle,
            border: Border.all(color: cs.surface, width: 2),
          ),
        ),
      ),
    ],
  );
}

// ---------------------------------------------------------------------------
// Shared real actions — the tracker's detail card and the PR8 popup call the
// SAME functions, so each endpoint is wired exactly once.
// ---------------------------------------------------------------------------

/// `PATCH /school/students/:id` — the prototype's "Edit Profile" sheet
/// (`tracker_mobile.html:1390`). C24: admissionNo is NEVER editable, so it is
/// never sent. Returns the server's own updated record, or null when the user
/// cancelled or the call failed (a failure is surfaced — never a fake "saved").
Future<Map<String, dynamic>?> patchStudentProfile(
    BuildContext context, Api api, Map<String, dynamic> m,
    {VoidCallback? onSubmitting, Set<String> hidden = const <String>{}}) async {
  String s(String k) => (m[k] ?? '').toString();
  final nameC = TextEditingController(text: s('fullName'));
  final rollC = TextEditingController(text: s('rollNo'));
  final guardC = TextEditingController(text: s('guardian'));
  final bloodC = TextEditingController(text: s('bloodGroup'));
  final saved = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('Edit profile'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
              controller: nameC,
              decoration: const InputDecoration(labelText: 'Full name')),
          const SizedBox(height: 8),
          TextField(
              controller: rollC,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Roll no')),
          const SizedBox(height: 8),
          TextField(
              controller: guardC,
              decoration: const InputDecoration(labelText: 'Guardian name')),
          const SizedBox(height: 8),
          if (!hidden.contains('blood')) ...[
            TextField(
                controller: bloodC,
                decoration: const InputDecoration(labelText: 'Blood group')),
            const SizedBox(height: 8),
          ],
          const SizedBox(height: 10),
          Text('ADM ${s('admissionNo')} — admission no is never editable (C24)',
              style: const TextStyle(fontSize: 11)),
        ],
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel')),
        FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Save')),
      ],
    ),
  );
  if (saved != true || !context.mounted) return null;
  final id = s('id');
  if (id.isEmpty) return null;
  // The dialog is closed; the PATCH starts here. `onSubmitting` lets the
  // caller show its in-flight spinner only around the network call (a spinner
  // under the modal dialog would never settle).
  onSubmitting?.call();
  try {
    final r = await api.updateStudent(id, {
      'fullName': nameC.text.trim(),
      'rollNo': int.tryParse(rollC.text.trim()) ?? 0,
      'guardian': guardC.text.trim(),
      'bloodGroup': bloodC.text.trim(),
    });
    if (!context.mounted) return null;
    ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Student profile updated.')));
    return (r['data'] is Map)
        ? Map<String, dynamic>.from(r['data'] as Map)
        : const <String, dynamic>{};
  } catch (e) {
    if (!context.mounted) return null;
    ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not update the student. $e')));
    return null;
  }
}

/// Re-reads ONE student from the role-aware roster endpoint
/// (`GET /school/students` for a school-authority scope,
/// `GET /teacher/students` for a teacher scope) so the PR8 popup can show the
/// server's own post-write state — never an optimistic local guess.
Future<Map<String, dynamic>?> fetchStudentRow(Api api, String id,
    {bool teacherEndpoint = false}) async {
  if (id.isEmpty) return null;
  try {
    final rows = teacherEndpoint
        ? await api.teacherStudents()
        : await api.schoolStudents();
    for (final raw in rows) {
      final m = (raw as Map).cast<String, dynamic>();
      if ((m['id'] ?? '').toString() == id) return m;
    }
  } catch (_) {
    // Caller keeps the record it already has — no invented values.
  }
  return null;
}

/// Authority roles that may release an incomplete record WITH clarifications
/// (owner rule 2, 2026-12-20). Teacher / staff (and any other role) cannot —
/// the server refuses them regardless (400 REQUIRED_FIELDS_MISSING, no bypass).
const Set<String> kPrintClarificationAuthority = <String>{
  'principal',
  'school_admin',
  'super_principal',
  'vice_principal',
  'school_coordinator',
  'coordinator',
  'owner',
  'super_admin',
};

bool _isPrintAuthority(String? role) =>
    role == null || kPrintClarificationAuthority.contains(role);

/// `POST /school/students/:id/send-print` — the school's explicit card release
/// the vendor build gate requires (P1-3 §20.8 / D8), with the OWNER's
/// send-to-print validation (PR5 R3):
///   • the BLANK required fields come from the server's own card-payload
///     `missingRequired` (Form Settings `show:true && required:true`) — never
///     a client guess;
///   • a NON-authority role (teacher / staff) with any blank required field is
///     BLOCKED with a sheet naming the fields ("Ye fields required hain: …"),
///     no bypass;
///   • an AUTHORITY role (Principal / VP / Co-ordinator) must supply one
///     clarification reason per blank field (textarea with a prototype-style
///     placeholder), submitted as `{clarifications:[{fieldKey,reason}]}`; a
///     400 CLARIFICATION_REQUIRED re-prompts for exactly the unanswered fields.
/// Returns true when the server accepted it; every failure is surfaced.
Future<bool> sendStudentForPrint(BuildContext context, Api api,
    Map<String, dynamic> m,
    {String? role, VoidCallback? onSuccess}) async {
  final id = (m['id'] ?? '').toString();
  if (id.isEmpty) return false;

  // The server's own blank-required list (Form Settings show+required), from
  // GET /school/students/:id/card-payload. A read failure degrades to no
  // pre-check — the server still enforces it (never a client bypass).
  List<Map<String, dynamic>> missing = const [];
  try {
    final cp = await api.studentCardPayload(id);
    final rawKeys = cp['missingRequired'];
    final rawFields = cp['fields'];
    if (rawKeys is List) {
      final labels = <String, String>{
        for (final f in (rawFields is List ? rawFields : const []))
          if (f is Map) '${f['key'] ?? ''}': '${f['label'] ?? ''}',
      };
      missing = [
        for (final k in rawKeys)
          <String, dynamic>{'key': '$k', 'label': labels['$k'] ?? '$k'},
      ];
    }
  } catch (_) {
    // Server read failed — proceed; the server enforces the gate itself.
  }

  final name = '${m['fullName'] ?? 'Student'}';
  if (!context.mounted) return false;
  if (missing.isNotEmpty && !_isPrintAuthority(role)) {
    // OWNER RULE 1: teacher / staff cannot release an incomplete record.
    await showRequiredFieldsSheet(context, missing, name);
    return false;
  }

  // Authority (or a complete record): gather clarifications for the blanks.
  var clarifications = <Map<String, dynamic>>[];
  var unanswered = missing;
  if (unanswered.isNotEmpty) {
    final got = await showClarificationDialog(context, unanswered, name);
    if (got == null) return false; // cancelled
    clarifications = got;
  }
  if (!context.mounted) return false;

  try {
    if (clarifications.isEmpty) {
      await api.sendForPrinting(id);
    } else {
      await api.sendForPrintingClarified(id, clarifications);
    }
    if (!context.mounted) return true;
    final n = clarifications.length;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(n == 0
            ? 'Sent for print — released to vendor ($name)'
            : 'Sent for print — $n clarification(s) recorded ($name)'),
        backgroundColor: Theme.of(context).colorScheme.primary));
    onSuccess?.call();
    return true;
  } on SendPrintException catch (e) {
    if (!context.mounted) return false;
    if (e.isClarificationRequired && e.fields.isNotEmpty) {
      // Re-prompt ONLY for the fields the server still finds unanswered.
      final got = await showClarificationDialog(context, e.fields, name);
      if (got == null) return false;
      try {
        await api.sendForPrintingClarified(id, got);
        if (!context.mounted) return true;
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text('Sent for print — ${got.length} clarification(s) '
                'recorded ($name)'),
            backgroundColor: Theme.of(context).colorScheme.primary));
        onSuccess?.call();
        return true;
      } on SendPrintException catch (e2) {
        if (!context.mounted) return false;
        if (e2.isClarificationRequired) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
              content: Text('Still missing clarifications: '
                  '${e2.fields.map((f) => f['label'] ?? f['key']).join(', ')}'),
              backgroundColor: Theme.of(context).colorScheme.error));
        } else {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
              content: Text('Could not send for print: '
                  '${e2.toString().replaceFirst('Exception: ', '')}'),
              backgroundColor: Theme.of(context).colorScheme.error));
        }
        return false;
      }
    }
    if (e.isRequiredMissing) {
      await showRequiredFieldsSheet(context, e.fields, name);
      return false;
    }
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Could not send for print: '
            '${e.toString().replaceFirst('Exception: ', '')}'),
        backgroundColor: Theme.of(context).colorScheme.error));
    return false;
  } catch (e) {
    if (!context.mounted) return false;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Could not send for print '
            '(${e.toString().split(' ').first}). Check permission / connection.'),
        backgroundColor: Theme.of(context).colorScheme.error));
    return false;
  }
}

/// Sheet naming the blank required fields (owner rule 1 — no bypass):
/// "Ye fields required hain: …".
Future<void> showRequiredFieldsSheet(BuildContext context,
    List<Map<String, dynamic>> missing, String name) {
  return showDialog<void>(
    context: context,
    builder: (ctx) {
      final cs = Theme.of(ctx).colorScheme;
      return AlertDialog(
        title: const Text('Required fields missing'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
                'Ye fields required hain: '
                '${missing.map((f) => f['label'] ?? f['key']).join(', ')}.',
                style: TextStyle(fontSize: 13, color: cs.onSurface)),
            const SizedBox(height: 8),
            Text(
                '$name ko print par bhejne ke liye pehle ye fields bharna hoga. '
                'Sirf Principal / Vice Principal / Co-ordinator clarifications ke '
                'saath bhej sakte hain.',
                style:
                    TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Close')),
        ],
      );
    },
  );
}

/// The authority clarification dialog — one textarea per blank required field,
/// with prototype-style placeholders. Returns `[{fieldKey, reason}]`, or null
/// when cancelled.
Future<List<Map<String, dynamic>>?> showClarificationDialog(
    BuildContext context, List<Map<String, dynamic>> missing, String name) {
  final ctrls = <String, TextEditingController>{
    for (final f in missing)
      '${f['key'] ?? ''}': TextEditingController(),
  };
  return showDialog<List<Map<String, dynamic>>>(
    context: context,
    builder: (ctx) {
      final cs = Theme.of(ctx).colorScheme;
      return AlertDialog(
        title: const Text('Clarifications required'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                  'Har blank required field ke liye ek clarification likhna zaroori hai:',
                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
              const SizedBox(height: 10),
              for (final f in missing) ...[
                Text('${f['label'] ?? f['key']}',
                    style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                const SizedBox(height: 4),
                TextField(
                  controller: ctrls['${f['key'] ?? ''}'],
                  maxLines: 2,
                  decoration: InputDecoration(
                    isDense: true,
                    border: const OutlineInputBorder(),
                    hintText: _clarificationHint('${f['key'] ?? ''}'),
                  ),
                ),
                const SizedBox(height: 10),
              ],
            ],
          ),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              final out = <Map<String, dynamic>>[];
              for (final f in missing) {
                final k = '${f['key'] ?? ''}';
                final r = (ctrls[k]?.text.trim() ?? '');
                if (r.isNotEmpty) {
                  out.add(<String, dynamic>{'fieldKey': k, 'reason': r});
                }
              }
              Navigator.of(ctx).pop(out);
            },
            child: const Text('Submit clarifications'),
          ),
        ],
      );
    },
  );
}

/// Prototype-style placeholder per field (owner examples).
String _clarificationHint(String key) => switch (key) {
      'father' => 'father name not printed because divorce case',
      'dob' => 'dob not printed, not provided by parents',
      'mother' => 'mother not printed, not provided by parents',
      'pphone' => 'parent phone not shared by the family',
      'email' => 'email not provided by parents',
      'address' => 'address not provided by parents',
      'blood' => 'blood group not provided by parents',
      'cls' => 'class & section being updated',
      _ => 'reason for leaving this field blank',
    };

/// OWNER RULE 7 (PR5 R3): the camera on the avatar — a real photo upload to
/// `POST /school/students/:id/photo` (`student.photo.upload`). Picks an image
/// (camera or gallery via image_picker — web uses a file input), sends the
/// base64, then refreshes the card via `onDone`. Never a fake "uploaded".
Future<void> pickAndUploadStudentPhoto(
    BuildContext context, Api api, String studentId,
    {VoidCallback? onDone}) async {
  if (studentId.isEmpty) return;
  final source = await showModalBottomSheet<ImageSource>(
    context: context,
    builder: (ctx) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const Icon(Icons.photo_camera_outlined),
            title: const Text('Take a photo'),
            onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
          ),
          ListTile(
            leading: const Icon(Icons.photo_library_outlined),
            title: const Text('Choose from gallery'),
            onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
          ),
        ],
      ),
    ),
  );
  if (source == null) return;
  Uint8List? bytes;
  String? mime;
  String ext = 'jpg';
  try {
    final picked =
        await ImagePicker().pickImage(source: source, maxWidth: 800);
    if (picked == null) return;
    bytes = await picked.readAsBytes();
    final parts = picked.name.split('.');
    ext = (parts.length > 1 ? parts.last : 'jpg').toLowerCase();
    mime = ext == 'png'
        ? 'image/png'
        : ext == 'webp'
            ? 'image/webp'
            : 'image/jpeg';
  } catch (_) {
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Could not read the selected photo'),
        backgroundColor: Colors.redAccent));
    return;
  }
  if (bytes.isEmpty) return;
  if (!context.mounted) return;
  final m = ScaffoldMessenger.of(context);
  m.showSnackBar(const SnackBar(
      content: Text('Uploading photo…'),
      duration: Duration(seconds: 30)));
  try {
    await api.uploadStudentPhoto(studentId,
        base64: base64Encode(bytes),
        mime: mime,
        filename: 'avatar_$studentId.$ext');
    if (!context.mounted) return;
    m.hideCurrentSnackBar();
    m.showSnackBar(const SnackBar(
        content: Text('Photo uploaded'),
        backgroundColor: Colors.green));
    onDone?.call();
  } catch (e) {
    if (!context.mounted) return;
    m.hideCurrentSnackBar();
    m.showSnackBar(SnackBar(
        content: Text('Photo upload failed: '
            '${e.toString().replaceFirst('Exception: ', '')}'),
        backgroundColor: Theme.of(context).colorScheme.error));
  }
}

// ---------------------------------------------------------------------------
// PR8 — STUDENT DETAIL POPUP (the ONE implementation)
// ---------------------------------------------------------------------------
// Prototype: `idcard_tracking/tracker_mobile.html` — `openDetail()` (`:1336`)
// builds a `.sheet` (`:1369`) over a `.scrim`; the principal prototype embeds
// it as `data-screen="student"` (`principal_app_prototype.html:4123`) with the
// `?student=<id>` deep link (`tracker_mobile.html:1877`).
//
// Two triggers open this single popup:
//   • a tracker card tap (`IdCardTrackerScreen` — `onOpenStudent`, or the
//     built-in fallback when no external handler is threaded),
//   • the `student` deep-link route (`PrincipalApp._go('student')`).
// The old full page (`StudentDetailScreen`) is deleted: this content lives
// exactly once in the tree.
//
// Popup behaviour is copied from the prototype, nothing is invented:
//   • scrim tap closes (`:1241`)                  → `barrierDismissible`
//   • `.sheet-x` close button (`:1373`)           → header IconButton
//   • Escape closes (web/desktop)                 → CallbackShortcuts
//   • focus trapped in the sheet, starts inside   → modal route + Focus
//   • background inert, body scrolls internally   → `:351 overflow-y:auto`
//   • `.sheet{max-width:520px;max-height:90vh}` (`:330`) and
//     `@media(min-width:700px){max-height:86vh;border-radius:20px}` (`:345`)
// ---------------------------------------------------------------------------

/// The prototype's scrim: `rgba(20,18,30,.45)` (`tracker_mobile.html:328`).
const _scrimColor = Color(0x7314121E);

/// The PR8 student detail popup. Open it with [StudentDetailPopup.show].
class StudentDetailPopup extends StatefulWidget {
  const StudentDetailPopup({
    super.key,
    required this.api,
    required this.student,
    this.canEdit = false,
    this.canRequestEdit = false,
    this.role = 'principal',
    this.onChanged,
    this.refreshStudent,
    this.shipment,
    this.hiddenFields = const <String>{},
    this.viewFields = const <(String, String, bool)>[],
  });

  final Api api;

  /// The roster row the popup was opened for (real server DTO fields).
  final Map<String, dynamic> student;

  /// "View settings" — profile keys the campus chose to hide (`dob`, `cls`,
  /// `father`, `mother`, `contact`, `address`, `blood`). Same set the tracker
  /// card and the Add/Edit forms honour, so one toggle changes all of them.
  final Set<String> hiddenFields;

  /// Form-Settings field list (key, label, on) — the same list the tracker
  /// card renders, so the popup shows exactly the fields the campus enabled
  /// (father WhatsApp, mother mobile, mother WhatsApp, etc.).
  final List<(String, String, bool)> viewFields;

  /// This student's real shipment row from `GET /client/shipments` (the tracker
  /// resolves it, single-student first then the batch covering the student's
  /// project). Drives the logistics block (courier / AWB / dates) and the
  /// Confirm Received action. null → the sheet states honestly that no
  /// shipment covers this student yet.
  final Map<String, dynamic>? shipment;

  /// True when this scope carries `student.edit` (the tracker passes
  /// `onEditStudent != null`). When false the Edit Profile action is hidden —
  /// the sheet never shows a dead control.
  final bool canEdit;

  /// True when this scope carries `requestedit` (school-authority roles). Drives
  /// the "Request Edit" action in the footer once the card is sent for print
  /// (owner rule 3 — Edit never appears at stage >= 4).
  final bool canRequestEdit;

  /// The caller's role key (`principal` / `teacher` / …). Drives the send-to-
  /// print authority gate (owner rule 2 — teacher/staff cannot release an
  /// incomplete record, even with clarifications).
  final String role;

  /// Fired after a successful server write so the roster behind the sheet
  /// re-reads the server's own values.
  final VoidCallback? onChanged;

  /// Re-reads this one student from the caller's role-aware roster endpoint
  /// (`GET /school/students` or `GET /teacher/students`). The sheet then shows
  /// the server's post-write state — never an optimistic local guess.
  final Future<Map<String, dynamic>?> Function(String id)? refreshStudent;

  /// Opens the popup over the current screen (prototype `openOverlay`).
  static Future<void> show(
    BuildContext context, {
    required Api api,
    required Map<String, dynamic> student,
    bool canEdit = false,
    bool canRequestEdit = false,
    String role = 'principal',
    VoidCallback? onChanged,
    Future<Map<String, dynamic>?> Function(String id)? refreshStudent,
    Map<String, dynamic>? shipment,
    Set<String> hiddenFields = const <String>{},
    List<(String, String, bool)> viewFields = const <(String, String, bool)>[],
  }) {
    final sheet = StudentDetailPopup(
      api: api,
      student: student,
      canEdit: canEdit,
      canRequestEdit: canRequestEdit,
      role: role,
      onChanged: onChanged,
      refreshStudent: refreshStudent,
      shipment: shipment,
      hiddenFields: hiddenFields,
      viewFields: viewFields,
    );
    // Prototype `@media(min-width:700px)`:
    //   `.scrim{align-items:center;padding:24px}` + `.sheet{border-radius:20px;
    //   max-height:86vh}` — a CENTERED modal on desktop.
    if (MediaQuery.sizeOf(context).width >= 700) {
      return showDialog<void>(
        context: context,
        barrierDismissible: true,
        barrierColor: _scrimColor,
        builder: (_) => Center(
          child: Padding(padding: const EdgeInsets.all(24), child: sheet),
        ),
      );
    }
    // Mobile: bottom sheet (`.scrim{align-items:flex-end}`).
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      // Scrim tap closes — prototype `tracker_mobile.html:1241`.
      isDismissible: true,
      enableDrag: true,
      barrierColor: _scrimColor,
      backgroundColor: Colors.transparent,
      elevation: 0,
      // `.sheet{max-width:520px}` — `tracker_mobile.html:330`.
      constraints: const BoxConstraints(maxWidth: 520),
      builder: (_) => sheet,
    );
  }

  @override
  State<StudentDetailPopup> createState() => _StudentDetailPopupState();
}

class _StudentDetailPopupState extends State<StudentDetailPopup> {
  late Map<String, dynamic> _s = Map<String, dynamic>.of(widget.student);
  Map<String, dynamic>? _track;
  /// The 8 stage stamps (card_stage_times.dart) — index 0 = stage 1. A null
  /// entry means no event is on record → the rail renders `—`.
  List<DateTime?> _times = List<DateTime?>.filled(8, null);
  bool _trackLoading = true;
  bool _trackFailed = false;
  bool _saving = false;
  bool _sending = false;
  // Real shipment row (courier / AWB / dates) — handed in by the tracker, or
  // resolved here for the deep-link entry (GET /client/shipments).
  Map<String, dynamic>? _ship;
  bool _receiving = false;
  /// "View settings" hidden profile keys (see [_loadHidden]).
  Set<String> _hidden = <String>{};

  /// The prototype's 8-stage ID-card production journey (C25 · C26), shown as
  /// structure. Stages 5 & 6 are per-batch, so they never claim done/current
  /// (C28 honest — no per-student source).
  static const List<String> _stages = [
    'Data Received',
    'Profile Edited',
    'Photo Added',
    'Sent for Print',
    'Printing Started',
    'Dispatched by Vendor',
    'Delivered by Vendor',
    'Received at School',
  ];

  static const Map<String, String> _tlLabels = {
    'data_recorded': 'Data recorded',
    'photo_uploaded': 'Photo uploaded',
    'sent_for_print': 'Sent for print',
    'proof_locked': 'Proof locked',
    'printing_released': 'Printing released',
    'dispatched': 'Dispatched by vendor',
    'delivered': 'Delivered by vendor',
    'confirm_full': 'Full receipt confirmed',
    'confirm_partial': 'Partial receipt confirmed',
    'distribute': 'Distributed to students',
    'report_issue': 'Issue reported',
    'reprint_requested': 'Reprint requested',
    'reprint_approved': 'Reprint approved',
    'reprint_cancelled': 'Reprint cancelled',
    'reprint_completed': 'Reprint completed',
  };

  @override
  void initState() {
    super.initState();
    _ship = widget.shipment;
    _hidden = {...widget.hiddenFields};
    _loadHidden();
    _loadTrack();
    if (_ship == null) _resolveShipment();
  }

  /// "View settings" hidden keys. The tracker hands its live set in; the
  /// deep-link entry has none, so the popup reads the SAME shared Form-Settings
  /// document (device copy) itself — one document, every surface.
  Future<void> _loadHidden() async {
    final doc = await FormSettingsStore.load();
    if (!mounted) return;
    setState(() => _hidden = {..._hidden, ...viewHiddenFields(doc)});
  }

  /// Deep-link entry (`StudentDetailPopup.show` from the `student` route) has no
  /// shipment handed in: resolve it from the school's own deliveries
  /// (GET /client/shipments) — single-student row first, else the batch that
  /// covers this student's project. Best-effort: a failure leaves `_ship` null
  /// and the sheet states that honestly.
  Future<void> _resolveShipment() async {
    try {
      final rows = await widget.api.clientShipments();
      if (!mounted) return;
      final sid = _str('id');
      final pid = _str('projectId');
      Map<String, dynamic>? hit;
      for (final raw in rows) {
        final s = (raw as Map).cast<String, dynamic>();
        if ((s['studentId'] ?? '').toString() == sid && sid.isNotEmpty) {
          hit = s;
          break;
        }
      }
      if (hit == null && pid.isNotEmpty) {
        for (final raw in rows) {
          final s = (raw as Map).cast<String, dynamic>();
          final shStudent = (s['studentId'] ?? '').toString();
          if (shStudent.isEmpty && (s['projectId'] ?? '').toString() == pid) {
            hit = s;
            break;
          }
        }
      }
      if (hit != null) setState(() => _ship = hit);
    } catch (_) {
      // stays null — the block already says no shipment covers this student.
    }
  }

  String _str(String k) => (_s[k] ?? '').toString();

  String get _name => _str('fullName').isEmpty ? 'Student' : _str('fullName');
  String get _cls =>
      _str('className').isEmpty ? 'Unassigned' : _str('className');

  /// G3: real per-student tracking summary + chronological audit timeline
  /// (`GET /school/students/:id/tracking`).
  Future<void> _loadTrack() async {
    final id = _str('id');
    if (id.isEmpty) {
      setState(() {
        _trackLoading = false;
        _trackFailed = true;
      });
      return;
    }
    setState(() {
      _trackLoading = true;
      _trackFailed = false;
    });
    try {
      final t = await widget.api.studentTracking(id);
      // BW3: the per-student card history (append-only) — the second real
      // source for the 8-stage stamps. A failure leaves it empty; the stamps
      // then fall back to the tracking timeline / `—`.
      List<Map<String, dynamic>> ev = const <Map<String, dynamic>>[];
      try {
        ev = await widget.api.studentCardEvents(id);
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _track = t;
        _times = cardStageTimes(tracking: t, cardEvents: ev);
        _trackLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _trackFailed = true;
        _trackLoading = false;
      });
    }
  }

  /// Pull the server's own post-write record (role-aware endpoint handed in by
  /// the caller) so the sheet never shows an optimistic local value.
  Future<void> _refreshFromServer() async {
    final id = _str('id');
    final fn = widget.refreshStudent;
    if (id.isEmpty || fn == null) return;
    final fresh = await fn(id);
    if (!mounted || fresh == null) return;
    setState(() => _s = Map<String, dynamic>.of(fresh));
  }

  void _close() {
    if (!mounted) return;
    Navigator.of(context).maybePop();
  }

  /// PR8 footer "Edit Profile" — OWNER RULE 4 (PR5 R3): the SAME Add Student
  /// form in EDIT mode (one shared builder, PATCH /school/students/:id).
  Future<void> _edit() async {
    if (_saving) return;
    setState(() => _saving = true);
    await openStudentEditForm(context, widget.api, _s, onDone: () {
      if (mounted) {
        setState(() => _saving = false);
        widget.onChanged?.call();
        _refreshFromServer();
        _loadTrack();
      }
    });
    if (mounted) setState(() => _saving = false);
  }

  /// PR8 footer "Send for Print" — REAL
  /// `POST /school/students/:id/send-print`, shared with the tracker card,
  /// with the owner's required-field / clarification gate (role-aware).
  Future<void> _send() async {
    if (_sending) return;
    setState(() => _sending = true);
    final ok = await sendStudentForPrint(context, widget.api, _s,
        role: widget.role, onSuccess: () {
      if (mounted) setState(() => _sending = false);
    });
    if (!mounted) return;
    setState(() => _sending = false);
    if (ok) {
      widget.onChanged?.call();
      await _refreshFromServer();
      await _loadTrack();
    }
  }

  /// OWNER RULE 3 (PR5 R3): at stage >= 4 the popup's footer action is
  /// REQUEST EDIT (tracked as SCHOOL fault) — POST /corrections, the same
  /// dialog the tracker's 3-dot menu uses. Edit Profile is never shown here.
  Future<void> _requestEdit() async {
    if (_sending) return;
    final id = _str('id');
    if (id.isEmpty) return;
    const fields = <(String, String)>[
      ('full_name', 'Full name'),
      ('date_of_birth', 'Date of birth'),
      ('class_section', 'Class / section'),
      ('guardian_name', 'Guardian / father name'),
      ('blood_group', 'Blood group'),
      ('address', 'Address'),
      ('other', 'Other (see note)'),
    ];
    var field = fields.first.$1;
    final noteC = TextEditingController();
    final go = await showDialog<bool>(
      context: context,
      builder: (dctx) => StatefulBuilder(builder: (dctx, setD) {
        return AlertDialog(
          title: const Text('Request Edit'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${_str('fullName')} · tracked as SCHOOL fault',
                  style: TextStyle(
                      fontSize: 11.5,
                      color: Theme.of(dctx).colorScheme.onSurfaceVariant)),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                value: field,
                decoration: const InputDecoration(labelText: 'Field to correct'),
                items: [
                  for (final f in fields)
                    DropdownMenuItem(value: f.$1, child: Text(f.$2)),
                ],
                onChanged: (v) => setD(() => field = v ?? field),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: noteC,
                maxLines: 2,
                decoration: const InputDecoration(
                    labelText: 'What is wrong? (note)',
                    hintText: 'e.g. father name spelling'),
              ),
            ],
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.of(dctx).pop(false),
                child: const Text('Cancel')),
            FilledButton(
                onPressed: () => Navigator.of(dctx).pop(true),
                child: const Text('Send request')),
          ],
        );
      }),
    );
    if (go != true || !mounted) return;
    setState(() => _sending = true);
    try {
      await widget.api.raiseCorrection(
        studentId: id,
        field: field,
        note: noteC.text.trim(),
        raisedByRole: null,
        faultParty: 'school',
      );
      if (!mounted) return;
      setState(() => _sending = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Edit requested — tracked as SCHOOL fault '
              '(${_str('fullName')})'),
          backgroundColor: Theme.of(context).colorScheme.primary));
    } catch (e) {
      if (!mounted) return;
      setState(() => _sending = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Request Edit failed: '
              '${e.toString().replaceFirst('Exception: ', '')}'),
          backgroundColor: Theme.of(context).colorScheme.error));
    }
  }

  /// Prototype "Mark Received" → the sheet's dialog whose OK is "Confirm
  /// Received" → REAL `POST /orders/shipments/:id/receipt` (action
  /// 'distribute', level 'teacher' — the C26 principal-authorized receipt).
  Future<void> _receive(CardJourney j) async {
    final ship = _ship;
    if (ship == null || _receiving) return;
    final shipmentId = (ship['id'] ?? '').toString();
    if (shipmentId.isEmpty) return;
    final received = (ship['receivedQty'] as num?)?.toInt() ?? 0;
    final distributed = (ship['distributedQty'] as num?)?.toInt() ?? 0;
    final remaining = received - distributed;
    if (remaining <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Already received / nothing left to distribute.'),
          backgroundColor: Colors.orange));
      return;
    }
    final rc =
        await showReceiptConfirmDialog(context, student: _s, shipment: ship);
    if (!mounted || rc == null) return;
    setState(() => _receiving = true);
    try {
      await widget.api.confirmShipmentReceipt(shipmentId, {
        'action': 'distribute',
        'level': 'teacher',
        'qty': remaining,
        'recipient_name': rc['recipient_name'],
        'recipient_role': rc['recipient_role'],
        'note': rc['note'],
      });
      if (!mounted) return;
      setState(() => _receiving = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Received confirmed — $_name (class distribution)'),
          backgroundColor: Theme.of(context).colorScheme.primary));
      widget.onChanged?.call();
      await _refreshFromServer();
      await _loadTrack();
    } catch (e) {
      if (!mounted) return;
      setState(() => _receiving = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Could not confirm the receipt: $e'),
          backgroundColor: Theme.of(context).colorScheme.error));
    }
  }

  /// Per-student stage state from the honest journey (see [CardJourney]).
  /// Stages 5/6 are per-batch → 'na'; a real stage is 'done' once passed,
  /// 'current' when it is the next real step, else 'pending'.
  String _stageState(CardJourney j, int n) {
    if (n == 5 || n == 6) return 'na';
    if (j.stage >= n) return 'done';
    if (j.stage < 8 && _nextRealStage(j.stage) == n) return 'current';
    return 'pending';
  }

  /// First real (non-batch) stage after `stage` — skips 5/6 (per-batch).
  int _nextRealStage(int stage) {
    if (stage < 2) return 2;
    if (stage < 3) return 3;
    if (stage < 4) return 4;
    if (stage < 7) return 7;
    if (stage < 8) return 8;
    return 8;
  }

  /// Prototype journey tile (`.tile`): circle marker + label + state subtext,
  /// plus the stage's REAL event stamp on the right (`—` when the backend has
  /// no event for that stage — never an invented date).
  Widget _stageTile(ColorScheme cs, int n, String label, String state,
      String stamp) {
    final (bg, fg, border, marker, sub) = switch (state) {
      'done' => (
          cs.primaryContainer,
          cs.onPrimaryContainer,
          cs.primaryContainer,
          '\u2713',
          'Done'
        ),
      'current' => (
          cs.tertiaryContainer,
          cs.onTertiaryContainer,
          cs.tertiaryContainer,
          '\u2026',
          'In progress'
        ),
      'na' => (
          cs.surfaceContainerHighest,
          cs.onSurfaceVariant,
          cs.outlineVariant,
          '\u2014',
          'Per-batch — no per-student source (C28)'
        ),
      _ => (
          cs.surface,
          cs.onSurfaceVariant,
          cs.outlineVariant,
          '$n',
          'Pending'
        ),
    };
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: bg,
              border: Border.all(color: border),
            ),
            child: Text(marker,
                style: TextStyle(
                    fontSize: 12, fontWeight: FontWeight.w700, color: fg)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          // Stage DATE/TIME — prototype `dd-MMM-yyyy hh:mm AM/PM` (IST).
          Text(stamp,
              style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: FontWeight.w600,
                  color: stamp == '\u2014'
                      ? cs.onSurfaceVariant
                      : cs.onSurface)),
        ],
      ),
    );
  }

  /// Prototype `.kv` row — label left, value right, '—' when the server has no
  /// value (never a sample).
  Widget _kv(ColorScheme cs, String k, String v) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(k,
              style: TextStyle(
                  fontSize: 11.5, color: cs.onSurfaceVariant)),
          const SizedBox(width: 10),
          Expanded(
            child: Text(v.isEmpty ? '\u2014' : v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }

  /// A shipment field from the REAL row (`GET /client/shipments`), ISO dates
  /// formatted like the prototype (`DD-MON-YYYY HH:MM`).
  String _shipStr(String k) {
    final v = (_ship?[k] ?? '').toString();
    if (v.isEmpty) return '';
    if (k.endsWith('At') || k.endsWith('Date')) {
      final f = _fmtTime(v);
      return f.isEmpty ? v : f;
    }
    return v;
  }

  String _shipQty(String k) {
    final v = _ship?[k];
    return v == null ? '\u2014' : v.toString();
  }

  /// Prototype summary cell (Current / Print Vendor / Received By).
  Widget _summaryCell(ColorScheme cs, String k, String v) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(k,
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          const SizedBox(height: 4),
          Text(v,
              style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
        ],
      ),
    );
  }

  /// Real chronological tracking events (G3) — honest, from the endpoint.
  List<dynamic> get _timeline =>
      (_track?['timeline'] as List?) ?? const <dynamic>[];

  /// OWNER RULE 5 (PR5 R3): the send-print clarifications the backend echoes
  /// in tracking / card-payload — `[{fieldKey, fieldLabel, reason, …}]`.
  List<Map<String, dynamic>> get _clarifications {
    final raw = _track?['clarifications'];
    if (raw is List) {
      return raw
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const <Map<String, dynamic>>[];
  }

  String _fmtTime(String? iso) {
    if (iso == null || iso.isEmpty) return '';
    final dt = DateTime.tryParse(iso);
    if (dt == null) return '';
    const months = [
      'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
      'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
    ];
    String p2(int n) => n.toString().padLeft(2, '0');
    return '${p2(dt.day)}-${months[dt.month - 1]}-${dt.year} '
        '${p2(dt.hour)}:${p2(dt.minute)}';
  }

  Widget _timelineRow(ColorScheme cs, dynamic ev) {
    final e = (ev as Map).cast<String, dynamic>();
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final type = s(e['type']);
    final label = _tlLabels[type] ?? type.replaceAll('_', ' ');
    final qty = e['qty'];
    final extra = <String>[
      if (qty != null) 'qty $qty',
      if (s(e['note']).isNotEmpty) s(e['note']),
    ].join(' · ');
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: Icon(Icons.circle, size: 8, color: cs.primary),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                if (extra.isNotEmpty)
                  Text(extra,
                      style: TextStyle(
                          fontSize: M3Type.small,
                          color: cs.onSurfaceVariant)),
                Text(_fmtTime(s(e['at'])),
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Prototype `.mini-pill` — soft background + strong text.
  Widget _pill(String text, Color bg, Color fg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(text,
          style: TextStyle(
              fontSize: 9.5, fontWeight: FontWeight.w800, color: fg)),
    );
  }

  /// OWNER RULES 6+7 (PR5 R3): the popup avatar is BIGGER (72px) and carries a
  /// camera button on its bottom-right edge. The camera uploads a real photo
  /// (`POST /school/students/:id/photo`); `canEdit` gates it (same `student.edit`
  /// rule as Edit Profile — a view-only scope never shows a dead control).
  Widget _avatar(ColorScheme cs, Color dot) {
    final id = _str('id');
    final photo = _str('photoUrl').isNotEmpty
        ? _str('photoUrl')
        : _str('photo_url');
    final canUpload =
        canCard(widget.role, 'student.photo.upload') && id.isNotEmpty;
    Widget circle;
    if (photo.isNotEmpty) {
      circle = ClipOval(
        child: SizedBox(
          width: 72,
          height: 72,
          child: Image.network(photo,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) =>
                  _initialsAvatar(cs, _name, 72, dot)),
        ),
      );
    } else {
      circle = _initialsAvatar(cs, _name, 72, dot);
    }
    return Stack(
      clipBehavior: Clip.none,
      children: [
        circle,
        if (canUpload)
          Positioned(
            right: -2,
            bottom: -2,
            child: Material(
              color: cs.primary,
              shape: const CircleBorder(),
              elevation: 2,
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: () => pickAndUploadStudentPhoto(
                    context, widget.api, id,
                    onDone: () {
                  if (mounted) {
                    widget.onChanged?.call();
                    _refreshFromServer();
                    _loadTrack();
                  }
                }),
                child: Padding(
                  padding: const EdgeInsets.all(5),
                  child: Icon(Icons.photo_camera,
                      size: 15, color: cs.onPrimary),
                ),
              ),
            ),
          ),
      ],
    );
  }

  /// `.sheet-head` — avatar + name + class/admission + pills + `.sheet-x`.
  Widget _head(ColorScheme cs, CardJourney j) {
    final (pb, pf) = journeyPillColors(j.kind, cs);
    final profileLabel = j.missing > 0
        ? '${j.missing} field${j.missing > 1 ? 's' : ''} incomplete'
        : 'PROFILE COMPLETE';
    final profileTone =
        j.missing > 0 ? prWarnSoft : prOkSoftAlt;
    final profileInk =
        j.missing > 0 ? prWarnDeep : prOkInk;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 14, 6, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _avatar(cs, stageDotColor(j, cs)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        color: cs.onSurface)),
                const SizedBox(height: 2),
                Text('$_cls · ${_str('admissionNo').isEmpty ? 'ADM —' : _str('admissionNo')}',
                    style: TextStyle(
                        fontSize: 12, color: cs.onSurfaceVariant)),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    _pill(profileLabel, profileTone, profileInk),
                    _pill(j.status, pb, pf),
                  ],
                ),
              ],
            ),
          ),
          // `.sheet-x` — tracker_mobile.html:1373.
          IconButton(
            tooltip: 'Close',
            icon: const Icon(Icons.close, size: 18),
            onPressed: _close,
          ),
        ],
      ),
    );
  }

  /// `.sheet-body` — profile first, then the Full Status Bar (prototype order,
  /// `tracker_mobile.html:1348-1368`).
  List<Widget> _body(ColorScheme cs, CardJourney j) {
    final cls = _cls;
    String or(String v) => v.isEmpty ? '\u2014' : v;
    // Real roster fields where the DTO projects them, honest '—' otherwise
    // (C31 — nothing is invented for a masked field). Rows the campus turned
    // OFF in "View settings" are dropped here too (same document as the card).
    final hidden = _hidden;
    final profileRows = <(String, String, String)>[];
    if (widget.viewFields.isNotEmpty) {
      // Same list as the tracker card (Form Settings doc, enabled fields only).
      for (final (k, label, on) in widget.viewFields) {
        if (!on || hidden.contains(k)) continue;
        profileRows.add((k, label, or(fsValueOf(_s, k))));
      }
    } else {
      profileRows.addAll([
        if (!hidden.contains('dob'))
          ('dob', 'Date of Birth', or(_str('dateOfBirth'))),
        if (!hidden.contains('cls')) ('cls', 'Class / Section', cls),
        if (!hidden.contains('father'))
          ('father', 'Father',
              or(_str('father').isNotEmpty ? _str('father') : _str('guardian'))),
        if (!hidden.contains('mother')) ('mother', 'Mother', or(_str('mother'))),
        if (!hidden.contains('contact'))
          ('pphone', 'Contact', or(_str('parentMobile'))),
        ('admno', 'Admission ID', or(_str('admissionNo'))),
        if (!hidden.contains('address')) ('address', 'Address', or(_str('address'))),
      ]);
    }
    final smallRows =
        profileRows.where((r) => kSmallCardFields.contains(r.$1)).toList();
    final bigRows =
        profileRows.where((r) => !kSmallCardFields.contains(r.$1)).toList();

    // Bigger font, wrap instead of ellipsis (owner: text that does not fit on
    // one line moves to the next line).
    Widget kvRow((String, String, String) r) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 7),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(r.$2,
                    style: TextStyle(
                        fontSize: 12.5, color: cs.onSurfaceVariant)),
              ),
              const SizedBox(width: 12),
              Flexible(
                child: Text(r.$3,
                    textAlign: TextAlign.right,
                    softWrap: true,
                    style: TextStyle(
                        fontSize: 13.5,
                        height: 1.25,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ),
            ],
          ),
        );

    Widget gridCell((String, String, String) r) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(r.$2,
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
            const SizedBox(height: 2),
            Text(r.$3,
                softWrap: true,
                style: TextStyle(
                    fontSize: 13,
                    height: 1.2,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
          ],
        );
    final recordRows = <MapEntry<String, String>>[
      MapEntry('Roll No', or(_str('rollNo'))),
      MapEntry('Gender', or(_str('gender'))),
      if (!hidden.contains('blood'))
        MapEntry('Blood group', or(_str('bloodGroup'))),
      MapEntry('Guardian', or(_str('guardian'))),
      MapEntry('Status', or(_str('status'))),
    ];
    final pct = (j.stage / 8 * 100).round();
    return [
      SectionHead('Profile Details'),
      SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          if (smallRows.isNotEmpty)
            LayoutBuilder(
              builder: (ctx, c) {
                final w = (c.maxWidth - 12) / 2;
                return Wrap(
                  spacing: 12,
                  runSpacing: 10,
                  children: [
                    for (final r in smallRows)
                      SizedBox(width: w, child: gridCell(r)),
                  ],
                );
              },
            ),
          if (smallRows.isNotEmpty && bigRows.isNotEmpty)
            const SizedBox(height: 8),
          for (final r in bigRows) kvRow(r),
        ],
      ),
      const SizedBox(height: 14),
      SectionHead('Student record (C30 · C31)'),
      SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [PrKvTable(rows: recordRows)],
      ),
      const SizedBox(height: 14),
      SectionHead('Full Status Bar'),
      SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
                value: j.stage / 8,
                minHeight: 8,
                backgroundColor: cs.surfaceContainerHighest,
                color: cs.primary),
          ),
          const SizedBox(height: 8),
          Text('${j.stage} / 8 · $pct%',
              style:
                  TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          for (var i = 0; i < _stages.length; i++)
            _stageTile(cs, i + 1, _stages[i], _stageState(j, i + 1),
                fmtStageStamp(_times[i])),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(child: _summaryCell(cs, 'Current', j.status)),
            const SizedBox(width: 8),
            Expanded(
                child: _summaryCell(
                    cs,
                    'Print Vendor',
                    or(_str('printVendor').isNotEmpty
                        ? _str('printVendor')
                        : _str('vendor')))),
            const SizedBox(width: 8),
            Expanded(
                child: _summaryCell(cs, 'Received By',
                    j.stage == 8 ? 'Confirmed' : 'Awaiting')),
          ]),
          const SizedBox(height: 12),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'Stages derive from the real per-student cardStage flags '
              '(Data / Photo / Sent-for-Print / Delivered / Received — C28 '
              'honest). Printing & Dispatch (5, 6) are per-batch, so they '
              'show N/A — never a fabricated step. Delivered \u2260 Received (G2).',
            ),
          ),
        ],
      ),
      const SizedBox(height: 14),
      SectionHead('Logistics & handover'),
      SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          if (_ship == null)
            Row(
              children: [
                Icon(Icons.local_shipping_outlined,
                    size: 14, color: cs.onSurfaceVariant),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    j.stage >= 7
                        ? 'Delivered — shipment tracking is per-batch, not on '
                            'this student record (C28).'
                        : 'No shipment tracking on this student record yet (C28).',
                    style:
                        TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                  ),
                ),
              ],
            )
          else ...[
            // REAL rows from GET /client/shipments (carrier + AWB + dates).
            // The person names the prototype shows for "Dispatched by" /
            // "Delivered by" / "Handed over by" are NOT projected by that
            // route, so they render '—' with the reason — never a sample name.
            _kv(cs, 'Courier / Company', _shipStr('carrierName')),
            _kv(cs, 'Tracking ID / AWB', _shipStr('trackingNo')),
            _kv(cs, 'Dispatched by', _shipStr('dispatchDate')),
            _kv(cs, 'Delivered by', _shipStr('deliveredAt')),
            _kv(cs, 'Handed over by', '\\u2014'),
            _kv(cs, 'Received by',
                j.stage == 8 ? 'Confirmed' : 'Not confirmed yet'),
            _kv(cs, 'Quantity',
                '${_shipQty('dispatchedQty')} dispatched · '
                '${_shipQty('receivedQty')} received · '
                '${_shipQty('distributedQty')} distributed'),
            const SizedBox(height: 8),
            PrBanner(
              icon: Icons.info_outline,
              child: Text(
                'Courier, AWB and dates are live from GET /client/shipments. '
                'Dispatched-by / delivered-by / handed-over-by NAMES are not '
                'projected by that route, so they show \\u2014 (honest, C28).',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant),
              ),
            ),
          ],
        ],
      ),
      const SizedBox(height: 14),
      SectionHead('Journey timeline (G3)'),
      SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          if (_trackLoading)
            Text('Loading real tracking events…',
                style:
                    TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
          else if (_trackFailed)
            Text('Could not load this student\'s tracking events.',
                style:
                    TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
          else if (_timeline.isEmpty)
            Text('No tracking events recorded for this student yet.',
                style:
                    TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
          else
            for (final ev in _timeline) _timelineRow(cs, ev),
        ],
      ),
      // OWNER RULE 5 (PR5 R3): the persisted send-print clarifications, echoed
      // by the backend in tracking / card-payload (`clarifications[]`). Shown
      // in the rail so the school sees WHY a blank field was released.
      if (_clarifications.isNotEmpty) ...[
        const SizedBox(height: 12),
        SectionHead('Print clarifications'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            for (final c in _clarifications) ...[
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.notes_outlined,
                      size: 16, color: cs.onSurfaceVariant),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${c['fieldLabel'] ?? c['fieldKey'] ?? 'Field'}',
                          style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface),
                        ),
                        Text('${c['reason'] ?? '—'}',
                            style: TextStyle(
                                fontSize: 12, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
            ],
          ],
        ),
      ],
      const SizedBox(height: 12),
      PrBanner(
        icon: Icons.privacy_tip_outlined,
        child: const Text(
          'C31: Parent phone, address and date of birth are masked from the '
          'school app; a field the server does not project renders \u2014.',
        ),
      ),
    ];
  }

  /// `.sheet-foot` — the card actions (Edit Profile / Send for Print), each one
  /// wired to its REAL endpoint and disabled/hidden exactly like the card.
  Widget _foot(ColorScheme cs, CardJourney j) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      decoration: BoxDecoration(
        color: cs.surface,
        border: Border(top: BorderSide(color: cs.outlineVariant)),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // OWNER RULE 3 (PR5 R3): Edit Profile exists ONLY before send print
            // (stage < 4). At stage >= 4 the school side may only REQUEST EDIT
            // (tracked as SCHOOL fault) — Edit never appears after send print.
            if (j.stage < 4 && widget.canEdit) ...[
              OutlinedButton.icon(
                onPressed: _saving ? null : _edit,
                icon: _saving
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.edit_outlined, size: 18),
                label: const Text('Edit Profile'),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 42),
                ),
              ),
              const SizedBox(height: 8),
            ],
            if (j.stage >= 4 && widget.canRequestEdit) ...[
              OutlinedButton.icon(
                onPressed: _sending ? null : _requestEdit,
                icon: const Icon(Icons.edit_outlined, size: 18),
                label: const Text('Request Edit'),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 42),
                ),
              ),
              const SizedBox(height: 8),
            ],
            FilledButton.icon(
              onPressed: (j.stage >= 4 || _sending) ? null : _send,
              icon: _sending
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : Icon(
                      j.stage >= 4
                          ? Icons.check_circle_outline
                          : Icons.local_print_shop_outlined,
                      size: 18),
              label: Text(j.stage >= 4
                  ? 'Sent for print'
                  : (_sending ? 'Sending…' : 'Send for Print')),
              style: FilledButton.styleFrom(
                minimumSize: const Size(double.infinity, 42),
              ),
            ),
            // Prototype "Mark Received" (DELIVERED → not yet received). Its
            // dialog OK is "Confirm Received" → REAL
            // POST /orders/shipments/:id/receipt (action 'distribute').
            // "Not Received" sits beside it, exactly like the prototype's
            // btn-row, and honestly BLOCKED_SCOPE (vendor production action).
            if (j.stage == 7) ...[
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: FilledButton.tonalIcon(
                      onPressed: _receiving ? null : () => _receive(j),
                      icon: _receiving
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2))
                          : const Icon(Icons.inventory_2_outlined, size: 18),
                      label: Text(_receiving ? 'Confirming…' : 'Mark Received'),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(0, 42),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => showHonestBlocked(context,
                          title: 'Send Back to Printing',
                          body: 'BLOCKED_SCOPE: sending a card back to '
                              'production is the VENDOR action (C22). The real '
                              'reprint route is batch-level (POST /reprint with '
                              'a QC reference).'),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 42),
                        foregroundColor: prErr,
                        side: const BorderSide(color: prErr),
                      ),
                      child: const Text('Not Received'),
                    ),
                  ),
                ],
              ),
            ],
            // Prototype "Send in Transit" — a vendor action (C22). Shown while
            // the card is in production / awaiting dispatch, honestly blocked.
            if (j.stage >= 4 && j.stage < 7)
              TextButton.icon(
                onPressed: () => showHonestBlocked(context,
                    title: 'Send in Transit',
                    body: 'BLOCKED_SCOPE: dispatch belongs to the VENDOR '
                        '(POST /orders/:orderId/dispatch, vendor scope — C22). '
                        'The school app cannot move a card into transit.'),
                icon: const Icon(Icons.local_shipping_outlined, size: 16),
                label: const Text('Send in Transit',
                    style: TextStyle(fontSize: 12.5)),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mq = MediaQuery.of(context);
    // `@media(min-width:700px)` — tracker_mobile.html:345.
    final wide = mq.size.width >= 700;
    // `.sheet{max-height:90vh}` / `86vh` on desktop — tracker_mobile.html:330.
    final maxHeight = mq.size.height * (wide ? 0.86 : 0.90);
    final j = cardJourney((_s['cardStage'] as Map?)?.cast<String, dynamic>());

    return CallbackShortcuts(
      bindings: <ShortcutActivator, VoidCallback>{
        const SingleActivator(LogicalKeyboardKey.escape): _close,
      },
      child: FocusTraversalGroup(
        policy: OrderedTraversalPolicy(),
        child: Focus(
          autofocus: true,
          child: ConstrainedBox(
            constraints: BoxConstraints(
              // `.sheet{max-width:520px}` — `tracker_mobile.html:330`.
              maxWidth: wide ? 520 : double.infinity,
              maxHeight: maxHeight,
            ),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: cs.surface,
                borderRadius: BorderRadius.vertical(
                  top: const Radius.circular(20),
                  bottom: Radius.circular(wide ? 20 : 0),
                ),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _head(cs, j),
                  Divider(height: 1, color: cs.outlineVariant),
                  Flexible(
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(16, 14, 16, 18),
                      children: _body(cs, j),
                    ),
                  ),
                  _foot(cs, j),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Honest BLOCKED state for a prototype control the backend cannot serve yet —
/// either no route exists, or the action belongs to another role's scope
/// (C22 vendor). It names the exact reason; it never fakes a success.
Future<void> showHonestBlocked(
  BuildContext context, {
  required String title,
  required String body,
}) {
  return showDialog<void>(
    context: context,
    builder: (ctx) {
      final cs = Theme.of(ctx).colorScheme;
      return AlertDialog(
        title: Row(
          children: [
            Icon(Icons.lock_outline, size: 18, color: cs.onSurfaceVariant),
            const SizedBox(width: 8),
            Expanded(
              child: Text(title,
                  style: const TextStyle(
                      fontSize: 16, fontWeight: FontWeight.w800)),
            ),
          ],
        ),
        content: Text(body,
            style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant)),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).maybePop(),
            child: const Text('Close'),
          ),
        ],
      );
    },
  );
}

/// Prototype "Mark Received" dialog (tracker_mobile.html `markReceived`): who
/// received the cards + a note. The OK button is the prototype's
/// "Confirm Received". Returns the payload for the REAL receipt call, or null.
Future<Map<String, dynamic>?> showReceiptConfirmDialog(
  BuildContext context, {
  required Map<String, dynamic> student,
  required Map<String, dynamic> shipment,
}) {
  final name = TextEditingController(
      text: (student['fullName'] ?? '').toString());
  final note = TextEditingController(
      text: 'Received at class distribution — ${student['fullName'] ?? ''}');
  return showDialog<Map<String, dynamic>>(
    context: context,
    builder: (ctx) {
      final cs = Theme.of(ctx).colorScheme;
      return AlertDialog(
        title: const Text('Mark Received',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Shipment ${shipment['orderNo'] ?? shipment['id'] ?? ''} · '
              'AWB ${(shipment['trackingNo'] ?? '').toString().isEmpty ? '\u2014' : shipment['trackingNo']}',
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: name,
              decoration: const InputDecoration(
                labelText: 'Received by (name)',
                isDense: true,
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: note,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Note',
                isDense: true,
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Recorded as a receipt action (level teacher, C26). A batch '
              'shipment distributes to the whole class — C28 honest.',
              style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              final who = name.text.trim();
              Navigator.of(ctx).pop(<String, dynamic>{
                'recipient_name': who.isEmpty
                    ? (student['fullName'] ?? '').toString()
                    : who,
                'recipient_role': 'Class Teacher / Staff',
                'note': note.text.trim(),
              });
            },
            child: const Text('Confirm Received'),
          ),
        ],
      );
    },
  );
}

/// Prototype share sheet (`openShare`, tracker_mobile.html:1610-1635): the
/// parent profile link, the mobile-app download link, Lock Profile and the
/// card status history parents can see.
///
/// Honest split: Card Status History is REAL (the per-student tracking
/// timeline). The parent link, the app download link and Lock Profile have no
/// backend route — each states that, with the exact backend ask.
class CardShareSheet extends StatefulWidget {
  const CardShareSheet({
    super.key,
    required this.api,
    required this.student,
    this.shipment,
  });

  final Api api;
  final Map<String, dynamic> student;
  final Map<String, dynamic>? shipment;

  static Future<void> show(
    BuildContext context, {
    required Api api,
    required Map<String, dynamic> student,
    Map<String, dynamic>? shipment,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 520),
      builder: (_) =>
          CardShareSheet(api: api, student: student, shipment: shipment),
    );
  }

  @override
  State<CardShareSheet> createState() => _CardShareSheetState();
}

class _CardShareSheetState extends State<CardShareSheet> {
  Map<String, dynamic>? _track;
  bool _loading = true;
  bool _failed = false;

  // F2 — Editable Parent Profile Link (BW3 LIVE: POST /school/students/:id/
  // parent-link). `_linkUrl` is the REAL minted url from the server response.
  final TextEditingController _linkCtl = TextEditingController();
  String? _linkUrl;
  String? _linkErr;
  bool _linkBusy = false;
  bool _linkEditing = false;

  // F3 — Lock Profile (BW3 LIVE: PATCH /school/students/:id/lock). Seeded from
  // the roster row's own `locked` flag (backend service :571).
  late bool _locked = widget.student['locked'] == true;
  bool _lockBusy = false;

  @override
  void dispose() {
    _linkCtl.dispose();
    super.dispose();
  }

  /// Stage number for a tracking event type (only real per-student events).
  static const Map<String, int> _stageOf = {
    'data_recorded': 1,
    'proof_locked': 2,
    'photo_uploaded': 3,
    'sent_for_print': 4,
    'printing_released': 5,
    'dispatched': 6,
    'delivered': 7,
    'confirm_full': 7,
    'distribute': 8,
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final id = (widget.student['id'] ?? '').toString();
    if (id.isEmpty) {
      setState(() {
        _loading = false;
        _failed = true;
      });
      return;
    }
    try {
      final t = await widget.api.studentTracking(id);
      if (!mounted) return;
      setState(() {
        _track = t;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  static const List<String> _stages = [
    'Data Received',
    'Profile Edited',
    'Photo Added',
    'Sent for Print',
    'Printing Started',
    'Dispatched by Vendor',
    'Delivered by Vendor',
    'Received at School',
  ];

  String _fmt(String? iso) {
    if (iso == null || iso.isEmpty) return '';
    final dt = DateTime.tryParse(iso);
    if (dt == null) return '';
    const months = [
      'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
      'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
    ];
    String p2(int n) => n.toString().padLeft(2, '0');
    return '${p2(dt.day)}-${months[dt.month - 1]}-${dt.year} '
        '${p2(dt.hour)}:${p2(dt.minute)}';
  }

  /// Earliest real stamp per stage, from the tracking timeline.
  List<String> get _stamps {
    final out = List<String>.filled(8, '');
    final tl = (_track?['timeline'] as List?) ?? const <dynamic>[];
    for (final raw in tl) {
      final e = (raw as Map).cast<String, dynamic>();
      final n = _stageOf[(e['type'] ?? '').toString()];
      if (n == null || n < 1 || n > 8) continue;
      final at = (e['at'] ?? '').toString();
      if (out[n - 1].isEmpty || at.compareTo(out[n - 1]) < 0) {
        out[n - 1] = at;
      }
    }
    return out;
  }

  // ── F2 · Editable Parent Profile Link (BW3 LIVE) ─────────────────────────

  /// Absolute share url for the minted token: the server answers the relative
  /// `/api/v1/public/parent-profile/<token>`, so it is rebased on the API origin.
  String _absLink(Map<String, dynamic> r) {
    final rel = (r['url'] ?? '').toString();
    final token = (r['token'] ?? '').toString();
    final base = widget.api.baseUrl;
    if (rel.isEmpty) {
      return token.isEmpty ? '' : '$base/public/parent-profile/$token';
    }
    if (rel.startsWith('http')) return rel;
    final origin = Uri.tryParse(base)?.origin ?? base;
    return '$origin$rel';
  }

  Future<void> _mintLink() async {
    final id = (widget.student['id'] ?? '').toString();
    if (id.isEmpty || _linkBusy) return;
    setState(() {
      _linkBusy = true;
      _linkErr = null;
    });
    try {
      final r = await widget.api.studentParentLink(id);
      final url = _absLink(r);
      if (!mounted) return;
      setState(() {
        _linkBusy = false;
        _linkUrl = url.isEmpty ? null : url;
        _linkCtl.text = url;
        _linkErr = url.isEmpty ? 'The server returned no link.' : null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _linkBusy = false;
        _linkErr = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _copyLink() async {
    final text = _linkCtl.text.trim();
    if (text.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('Link copied')));
  }

  Future<void> _waLink() async {
    final text = _linkCtl.text.trim();
    if (text.isEmpty) return;
    final ok = await openExternal(
        'https://wa.me/?text=${Uri.encodeComponent(text)}');
    if (!mounted || ok) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('WhatsApp could not open on this device — copy the link '
            'and share it from your phone.'),
        backgroundColor: Colors.orange));
  }

  /// The token url is minted server-side (HMAC, 7-day TTL) — a locally edited
  /// string is NOT saved as a new link. Save keeps the typed value on the
  /// clipboard so it can be shared; the honest note says so.
  Future<void> _saveLink() async {
    final text = _linkCtl.text.trim();
    if (text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('The link is empty — generate it first.'),
          backgroundColor: Colors.orange));
      return;
    }
    await Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    setState(() => _linkEditing = false);
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Link saved to clipboard — share it with the parent.')));
  }

  // ── F3 · Lock Profile (BW3 LIVE) ─────────────────────────────────────────

  Future<void> _toggleLock() async {
    final id = (widget.student['id'] ?? '').toString();
    if (id.isEmpty || _lockBusy) return;
    final next = !_locked;
    setState(() => _lockBusy = true);
    try {
      final r = await widget.api.setStudentProfileLock(id, next);
      if (!mounted) return;
      setState(() {
        _lockBusy = false;
        _locked = r['locked'] is bool ? r['locked'] as bool : next;
      });
      final msg = (r['message'] ?? '').toString();
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(msg.isEmpty
              ? (_locked ? 'Profile locked — edits disabled' : 'Profile unlocked')
              : msg)));
    } catch (e) {
      if (!mounted) return;
      setState(() => _lockBusy = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Could not ${next ? 'lock' : 'unlock'} the profile: '
              '${e.toString().replaceFirst('Exception: ', '')}'),
          backgroundColor: Theme.of(context).colorScheme.error));
    }
  }

  Widget _blockedRow(ColorScheme cs, IconData icon, String title, String body) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      dense: true,
      leading: Icon(icon, size: 20, color: cs.onSurfaceVariant),
      title: Text(title,
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
      subtitle: Text(body,
          style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
      trailing: Icon(Icons.lock_outline, size: 15, color: cs.outline),
      onTap: () => showHonestBlocked(context, title: title, body: body),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final stamps = _stamps;
    return SafeArea(
      child: ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 18),
        children: [
          Row(
            children: [
              Expanded(
                child: Text('Share & profile',
                    style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: cs.onSurface)),
              ),
              IconButton(
                tooltip: 'Close',
                icon: const Icon(Icons.close, size: 18),
                onPressed: () => Navigator.of(context).maybePop(),
              ),
            ],
          ),
          const SizedBox(height: 4),
          // Editable Parent Profile Link (final 1434-1436) — BW3 LIVE:
          // POST /school/students/:id/parent-link → real signed url.
          Text('Editable Parent Profile Link',
              style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w800,
                  letterSpacing: .4,
                  color: cs.onSurfaceVariant)),
          const SizedBox(height: 6),
          if (_linkUrl == null) ...[
            Row(
              children: [
                Expanded(
                  child: Text(
                    _linkErr ??
                        'Generate the parent-profile link for this student.',
                    style: TextStyle(
                        fontSize: 10.5,
                        color: _linkErr == null
                            ? cs.onSurfaceVariant
                            : cs.error),
                  ),
                ),
                const SizedBox(width: 8),
                FilledButton.icon(
                  onPressed: _linkBusy ? null : _mintLink,
                  icon: _linkBusy
                      ? const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.link, size: 16),
                  label: Text(_linkBusy ? 'Creating…' : 'Create link'),
                ),
              ],
            ),
          ] else ...[
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _linkCtl,
                    readOnly: !_linkEditing,
                    style: const TextStyle(fontSize: 11.5),
                    decoration: InputDecoration(
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 10),
                      border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10)),
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                IconButton(
                  tooltip: 'Copy',
                  onPressed: _copyLink,
                  icon: const Icon(Icons.copy, size: 18),
                ),
                IconButton(
                  tooltip: 'WhatsApp',
                  color: prWhatsApp,
                  onPressed: _waLink,
                  icon: const Icon(Icons.chat, size: 18),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () {
                      setState(() => _linkEditing = true);
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
                          content: Text('Edit the link, then Save')));
                    },
                    icon: const Icon(Icons.edit, size: 16),
                    label: const Text('Edit Link'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton.icon(
                    onPressed: _saveLink,
                    icon: const Icon(Icons.check, size: 16),
                    label: const Text('Save'),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 4),
          _blockedRow(
            cs,
            Icons.android,
            'Mobile App Download Link',
            'No published download route/asset exists, so there is no real URL '
                'to share (backend/product ask).',
          ),
          // Lock Profile (final 1439) — BW3 LIVE:
          // PATCH /school/students/:id/lock {locked}; locked → edit answers
          // 409 PROFILE_LOCKED.
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            dense: true,
            value: _locked,
            onChanged: _lockBusy ? null : (_) => _toggleLock(),
            secondary: Icon(Icons.lock_outline, size: 20,
                color: cs.onSurfaceVariant),
            title: Text('Lock Profile',
                style: const TextStyle(
                    fontSize: 13, fontWeight: FontWeight.w700)),
            subtitle: Text('Prevent further edits once verified',
                style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
          ),
          const SizedBox(height: 6),
          Text('Card Status History (visible to parents)',
              style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w800,
                  letterSpacing: .4,
                  color: cs.onSurfaceVariant)),
          const SizedBox(height: 6),
          if (_loading)
            Text('Loading real card history…',
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant))
          else if (_failed)
            Text('Could not load this student\'s card history.',
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant))
          else
            for (var i = 0; i < 8; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    Container(
                      width: 18,
                      height: 18,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: stamps[i].isEmpty
                            ? cs.surfaceContainerHighest
                            : cs.primaryContainer,
                      ),
                      child: Text('${i + 1}',
                          style: TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                              color: stamps[i].isEmpty
                                  ? cs.onSurfaceVariant
                                  : cs.onPrimaryContainer)),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(_stages[i],
                          style: TextStyle(
                              fontSize: 11.5, color: cs.onSurface)),
                    ),
                    Text(
                      stamps[i].isEmpty ? '\u2014' : _fmt(stamps[i]),
                      style: TextStyle(
                          fontSize: 10.5, color: cs.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
          const SizedBox(height: 6),
          PrBanner(
            icon: Icons.info_outline,
            child: Text(
              'Stamps are the real per-student tracking timeline '
              '(GET /school/students/:id/tracking). A stage with no event shows '
              '\u2014 — stages 5/6 are per-batch, so they may never have a '
              'per-student stamp (C28).',
              style: TextStyle(
                  fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }

}

/// MY PROFILE (profile): admin's own profile (C4 · C5 · C58). Name/phone/email/
/// status/school are LIVE from GET /school/profile; DOB/address/designation have
/// no DB column and stay sample (honest — never fabricated).
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, required this.api});
  final Api api;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Map<String, dynamic>? _p;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final p = await widget.api.schoolProfile();
      if (mounted) setState(() => _p = p);
    } catch (_) {}
  }

  /// Real sign-out (P-171): revoke the refresh token server-side
  /// (`POST /auth/logout`, C61) and return to the login screen.
  Future<void> _signOut() async {
    await widget.api.logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => LoginScreen(api: widget.api)),
      (r) => false,
    );
  }

  /// Real "Share app link": the school's public share URL comes from the live
  /// `GET /school/share-link` (`{url, expiryDays, expiryEnabled, expiresAt}`),
  /// then the platform share sheet opens. No invented link, no fake success.
  Future<void> _shareApp() async {
    String url = '';
    try {
      final l = await widget.api.schoolShareLink();
      url = '${l['url'] ?? ''}'.trim();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not read the school share link (GET /school/share-link).')));
      return;
    }
    if (url.isEmpty) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('The school has no share link yet — set it from School Profile & V-Card.')));
      return;
    }
    if (!mounted) return;
    try {
      await Share.share(url, subject: 'EdumID app link');
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not open the share sheet. Link: $url')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _p;
    // C28: the profile endpoint (GET /school/profile) returns exactly
    // id/fullName/email/phone/status/schoolName/schoolCode. Rows are built
    // ONLY from live values — there is NO sample profile map /
    // profileEmployment sample fallback (DOB/address/designation have no
    // column server-side and are not shown at all, never fabricated).
    final personal = <String, dynamic>{};
    final employment = <String, dynamic>{};
    if (p != null) {
      if (p['fullName'] != null) personal['Full name'] = p['fullName'];
      if (p['phone'] != null) personal['Mobile'] = p['phone'];
      if (p['email'] != null) personal['Email'] = p['email'];
      if (p['schoolName'] != null) employment['School'] = p['schoolName'];
      if (p['status'] != null) employment['Status'] = p['status'];
      if (p['id'] != null)
        employment['Principal ID'] = '${p['id']}'.split('-').first.toUpperCase();
    }
    final personalRows = personal.entries
        .where((e) => e.key != 'Profile photo')
        .map((e) => MapEntry(e.key, '${e.value}'))
        .toList();
    final employmentRows = employment.entries
        .map((e) => MapEntry(e.key, '${e.value}'))
        .toList();
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('My profile', trailing: PrActionChip('Edit', icon: Icons.edit_outlined,
            onTap: () async {
              final changed = await showDialog<bool>(
                context: context,
                builder: (_) => EditProfileDialog(
                  api: widget.api,
                  initialName: (p?['fullName'] as String?) ?? '',
                ),
              );
              if (changed == true) await _load();
            })),
        Text('C58: Your profile and password are managed from here.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        HeroCard(
          name: (p?['fullName'] as String?) ?? '—',
          subtitle: 'Principal',
          academicYear: (p?['academicYear'] as String?) ?? '—',
          tag: (p?['schoolCode'] as String?) ?? '—',
        ).hmRise(0),
        const SizedBox(height: 16),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Personal details',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 12),
            if (personalRows.isEmpty)
              Text('No personal details returned by the school server yet.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              PrKvTable(rows: personalRows),
          ],
        ).hmRise(1),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Employment details',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 12),
            if (employmentRows.isEmpty)
              Text('No employment details returned by the school server yet.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              PrKvTable(rows: employmentRows),
          ],
        ).hmRise(2),
        const SizedBox(height: 12),
        // ── Security & password (prototype `screenProfile()` block) ──
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Security & password',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 12),
            PrKvTable(rows: [
              const MapEntry('Password', '••••••••'),
            ]),
            const SizedBox(height: 6),
            Text('Your registered email is shown under Personal details.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: () => showDialog<void>(
                context: context,
                builder: (_) => ChangePasswordDialog(api: widget.api),
              ),
              icon: const Icon(Icons.lock_reset, size: 18),
              label: const Text('Change password'),
            ),
          ],
        ).hmRise(3),
        const SizedBox(height: 12),
        // ── Signatures printed on ID cards ──
        // The prototype renders the Principal's authorised signature + the
        // Manager's signature here (upload + remove). No signature read/write
        // route exists in the backend (no `principal_signature` column, no
        // upload endpoint), so both render `—` with an honest note — never a
        // placeholder image that looks uploaded.
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Signatures printed on ID cards',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 8),
            const PrKvTable(rows: [
              MapEntry('Principal\'s signature', '—'),
              MapEntry('Manager\'s signature', '—'),
            ]),
            const SizedBox(height: 8),
            Text(
              'Signature upload is not available on mobile yet — the backend exposes no signature '
              'read/write route (backend ask: GET/PUT /school/signatures). Nothing is printed from here.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Account actions',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: [
              PrActionChip('Share app link', icon: Icons.ios_share,
                  onTap: _shareApp),
              PrActionChip('Notification settings', icon: Icons.notifications_outlined,
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => NotificationPrefsScreen(api: widget.api),
                  ))),
              PrActionChip('Sign out', icon: Icons.logout, onTap: _signOut),
            ]),
          ],
        ),
        PrBanner(
          icon: Icons.verified_user_outlined,
          child: const Text(
            'C5: Only the Super Admin can transfer a school. Your role, permissions and school_code are shown here. '
            'B · Profile: personal details save to your account; the prototype\'s device-local profile lock / '
            'correction-request flow is not tracked on mobile.',
          ),
        ),
      ],
    );
  }
}

/// SETTINGS (settings): notification prefs as School Admin (C59). Live from
/// GET /settings/client ({key,value} rows); toggling persists via PUT
/// /settings/client. Defaults are the C59 on-by-default set; empty server rows
/// fall back to those defaults (honest — not fabricated).
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({
    super.key,
    required this.api,
    required this.onNavigate,
    required this.onSignOut,
  });
  final Api api;

  /// Navigate to another Principal route (e.g. `formset`, `access`).
  final void Function(String id) onNavigate;

  /// Sign out: clear the session and return to the login screen.
  final VoidCallback onSignOut;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  /// Notification channels — LIVE keys of `GET/PUT /settings/client`. The first
  /// three labels are the prototype's own rows (Correction request alerts /
  /// Delivery alerts / Complaint SLA); the remaining three are the live server
  /// keys the school already stores (C25/C70/notices). Defaults = the C59
  /// on-by-default set; a key the server has not stored keeps its default.
  static const _prefs = [
    ('notify.new_proofs', 'Correction request alerts', 'C36 · approval reminders', true),
    ('notify.delivery_receipts', 'Delivery alerts', 'C26 · receipt confirmations', false),
    ('notify.complaints', 'Complaint SLA', 'C44 · deadline reminders', true),
    ('notify.notices', 'Notices', 'School announcements', true),
    ('notify.order_updates', 'Order updates', 'C70 · production & dispatch', true),
    ('notify.reprint_requests', 'Reprint requests', 'C25 · approval needed', true),
  ];
  final Map<String, bool> _values = {};
  bool _notifyError = false;

  /// D8 parent/student channels — LIVE `GET/PATCH /school/settings`
  /// (`{parents|students} × {photo_upload|correction}`). A value the server has
  /// not returned stays `null` → the row renders an honest `—` and its switch
  /// stays disabled (never an invented ON/OFF).
  Map<String, dynamic>? _channels;
  bool _channelsLoading = true;
  String? _channelsError;
  String? _channelBusyKey;

  /// R-2 delegation ledger (GET /school/delegations) — null until loaded.
  List<dynamic>? _delegations;
  String? _delegError;

  /// School V-card profile (GET /school/vcard-profile) — the fee/payment block
  /// the prototype renders inline in Settings (`VCF_settingsCard()`).
  Map<String, dynamic>? _vcard;
  String? _vcardError;

  @override
  void initState() {
    super.initState();
    for (final p in _prefs) {
      _values[p.$1] = p.$4;
    }
    _load();
    _loadDelegations();
    _loadVcard();
    _loadChannels();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.settingsGet('client');
      if (!mounted) return;
      setState(() {
        _notifyError = false;
        for (final r in rows) {
          if (r is Map && r['key'] is String) {
            _values[r['key']] = r['value'] is bool ? r['value'] as bool : _values[r['key']] ?? false;
          }
        }
      });
    } catch (_) {
      if (mounted) setState(() => _notifyError = true);
    }
  }

  Future<void> _toggle(String key, bool v) async {
    setState(() => _values[key] = v);
    try {
      await widget.api.settingsPut('client', key, v);
    } catch (_) {
      if (mounted) setState(() => _values[key] = !v);
    }
  }

  /// D8 — read the live parent/student channels (`GET /school/settings`).
  Future<void> _loadChannels() async {
    setState(() {
      _channelsLoading = true;
      _channelsError = null;
    });
    try {
      final data = await widget.api.schoolChannelSettings();
      if (!mounted) return;
      setState(() {
        _channels = data;
        _channelsLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _channelsLoading = false;
        _channelsError = 'Could not read the school channel settings '
            '(GET /school/settings) — nothing is shown as ON or OFF until the read succeeds.';
      });
    }
  }

  /// Live value of one channel; `null` = the server did not return it (renders
  /// an honest `—`, never an invented ON/OFF).
  bool? _channelValue(String group, String setting) {
    final g = _channels?[group];
    if (g is! Map) return null;
    final v = g[setting];
    return v is bool ? v : null;
  }

  /// D8 — `PATCH /school/settings` with the EXACT body
  /// `{group, setting, enabled}`. Optimistic switch + server re-read on success;
  /// on 400 VALIDATION the switch flips BACK to the server truth and the
  /// server's own message is shown (no fake flip, no invented success).
  Future<void> _toggleChannel(String group, String setting, bool v) async {
    final key = '$group.$setting';
    final prev = _channelValue(group, setting);
    setState(() {
      _channelBusyKey = key;
      final g = Map<String, dynamic>.from(
          (_channels?[group] is Map) ? _channels![group] as Map : const {});
      g[setting] = v;
      _channels = {...?_channels, group: g};
    });
    try {
      await widget.api.schoolChannelSettingsUpdate(
          group: group, setting: setting, enabled: v);
      if (!mounted) return;
      await _loadChannels(); // confirm with the server's own state
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Saved · $group ${setting.replaceAll('_', ' ')} '
              '${v ? 'allowed' : 'blocked'} (PATCH /school/settings).')));
    } catch (e) {
      if (!mounted) return;
      final msg = e is SchoolSettingsException
          ? (e.message.isEmpty ? 'HTTP ${e.statusCode}' : e.message)
          : _errText(e);
      setState(() {
        _channelBusyKey = null;
        final g = Map<String, dynamic>.from(
            (_channels?[group] is Map) ? _channels![group] as Map : const {});
        g[setting] = prev; // server truth — the switch never keeps a fake flip
        _channels = {...?_channels, group: g};
      });
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Not saved — server refused: $msg')));
    } finally {
      if (mounted) setState(() => _channelBusyKey = null);
    }
  }

  /// Strip the `Exception: ` prefix the Api throws (`_errText` style).
  static String _errText(Object e) {
    final t = e.toString();
    return t.startsWith('Exception: ') ? t.substring('Exception: '.length) : t;
  }

  /// One D8 toggle row: the prototype's `.toggle-row` (title + sub + switch).
  Widget _channelRow(BuildContext context, String group, String setting,
      String title, String sub) {
    final cs = Theme.of(context).colorScheme;
    final value = _channelValue(group, setting);
    final busy = _channelBusyKey == '$group.$setting';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          if (value == null)
            Text('—',
                style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant))
          else if (busy)
            const SizedBox(
                width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2))
          else
            Switch(
              value: value,
              activeColor: cs.primary,
              onChanged:
                  _channelsLoading ? null : (v) => _toggleChannel(group, setting, v),
            ),
        ],
      ),
    );
  }

  Future<void> _loadDelegations() async {
    try {
      final rows = await widget.api.schoolDelegations();
      if (!mounted) return;
      setState(() {
        _delegations = rows.whereType<Map>().toList(growable: false);
        _delegError = null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _delegError = 'Could not read the delegation ledger (GET /school/delegations).');
    }
  }

  Future<void> _loadVcard() async {
    try {
      final p = await widget.api.schoolVcardProfile();
      if (!mounted) return;
      setState(() {
        _vcard = p;
        _vcardError = null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _vcardError = 'Could not read the school V-card profile.');
    }
  }

  /// Active delegations only (is_active AND not expired) — the prototype's
  /// "Default final approver" line is the current delegation state.
  List<Map> get _activeDelegations {
    final now = DateTime.now();
    return (_delegations ?? const [])
        .whereType<Map>()
        .where((d) {
          if (d['is_active'] != true) return false;
          final exp = d['expires_at'];
          if (exp is String && exp.isNotEmpty) {
            final dt = DateTime.tryParse(exp);
            if (dt != null && dt.isBefore(now)) return false;
          }
          return true;
        })
        .toList(growable: false);
  }

  /// Real R-2 delegation sheet (prototype `PR_openDelegations()`): the live
  /// ledger + Revoke, and a Grant form (campus VP/Coordinator picker from
  /// `GET /school/access`, one of the four delegable C88 authorities).
  Future<void> _openDelegations() async {
    List<dynamic> users;
    try {
      users = await widget.api.listAccess();
    } catch (_) {
      users = const [];
    }
    if (!mounted) return;
    final candidates = users
        .whereType<Map>()
        .where((u) {
          final r = '${u['role_key'] ?? ''}';
          return r == 'vice_principal' || r == 'school_coordinator';
        })
        .toList(growable: false);
    const authorities = [
      ('proof.approve', 'proof.approve · final sign-off'),
      ('attendance.override', 'attendance.override'),
      ('complaint.close', 'complaint.close'),
      ('delivery.coordinate', 'delivery.coordinate'),
    ];
    String? delegateId = candidates.isEmpty ? null : '${candidates.first['user_id']}';
    String authority = authorities.first.$1;
    String? busyError;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) {
          final cs = Theme.of(ctx).colorScheme;
          final rows = (_delegations ?? const []).whereType<Map>().toList();
          return AlertDialog(
            title: const Text('Delegations (C36)'),
            content: SizedBox(
              width: double.maxFinite,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Grant proof.approve / attendance.override to a Vice Principal or Coordinator of your own campus. Every grant and revoke is audited.',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                    ),
                    const SizedBox(height: 10),
                    if (rows.isEmpty)
                      Text(
                        'No delegation granted — the Principal remains the native final approver (C36).',
                        style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                      )
                    else
                      for (final d in rows)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  '${d['delegate_name'] ?? '—'} · ${d['authority'] ?? '—'}'
                                  '${d['is_active'] == true ? '' : ' · revoked'}',
                                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurface),
                                ),
                              ),
                              if (d['is_active'] == true)
                                TextButton(
                                  onPressed: () async {
                                    try {
                                      await widget.api.revokeSchoolDelegation('${d['id']}');
                                      await _loadDelegations();
                                      if (ctx.mounted) setDlg(() {});
                                    } catch (_) {
                                      setDlg(() => busyError = 'Revoke failed (server refused).');
                                    }
                                  },
                                  child: const Text('Revoke'),
                                ),
                            ],
                          ),
                        ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      value: delegateId,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Vice Principal / Coordinator (own campus)'),
                      items: [
                        for (final u in candidates)
                          DropdownMenuItem(
                            value: '${u['user_id']}',
                            child: Text('${u['full_name'] ?? '—'} · ${u['role_key'] ?? '—'}',
                                overflow: TextOverflow.ellipsis),
                          ),
                      ],
                      onChanged: (v) => setDlg(() => delegateId = v),
                    ),
                    if (candidates.isEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Text(
                          'No Vice Principal or Coordinator on this campus yet — invite one from User Access first.',
                          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
                        ),
                      ),
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      value: authority,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Authority'),
                      items: [
                        for (final a in authorities)
                          DropdownMenuItem(value: a.$1, child: Text(a.$2)),
                      ],
                      onChanged: (v) => setDlg(() => authority = v ?? authority),
                    ),
                    if (busyError != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(busyError!, style: TextStyle(color: cs.error, fontSize: M3Type.small)),
                      ),
                  ],
                ),
              ),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
              FilledButton(
                onPressed: delegateId == null
                    ? null
                    : () async {
                        try {
                          await widget.api.grantSchoolDelegation(
                              delegateId: delegateId!, authority: authority);
                          await _loadDelegations();
                          if (ctx.mounted) Navigator.pop(ctx);
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text('Delegated $authority — audited (delegation.granted).')));
                          }
                        } catch (_) {
                          setDlg(() => busyError =
                              'Grant refused by the server (C22 campus scope / C88 authority / non-native delegate).');
                        }
                      },
                child: const Text('Grant'),
              ),
            ],
          );
        },
      ),
    );
  }


  Widget _card(BuildContext context, String title, List<Widget> children) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Text(title,
            style: TextStyle(
                fontSize: M3Type.listSub, color: cs.primary, fontWeight: FontWeight.w600)),
        const SizedBox(height: 4),
        ...children,
      ],
    );
  }

  Widget _row(BuildContext context, String title, String sub, {Widget? trailing}) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          if (trailing != null) trailing,
        ],
      ),
    );
  }

  Widget _pill(BuildContext context, String text) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
      decoration: BoxDecoration(
        color: cs.secondaryContainer,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(text,
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSecondaryContainer)),
    );
  }

  /// One live V-card fee/payment value, `—` when the school has not set it
  /// (C28: an absent field is never invented).
  String _vcardText(String key) {
    final v = _vcard?[key];
    final s = (v == null) ? '' : '$v'.trim();
    return s.isEmpty ? '—' : s;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('Settings', trailing: StatusChip('C59', dot: true)),
        Text('Theme persists on this device; notification channels are school settings '
            'stored through GET/PUT /settings/client (PRS §15.1).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),

        // ── Preferences (device-local — prototype `state.theme`, PRS §15.1) ──
        _card(context, 'Preferences', [
          _row(context, 'Dark theme',
              'Saved on this device and applied by the app (light is the approved default)',
              trailing: ValueListenableBuilder<ThemeMode>(
                valueListenable: AppThemeStore.mode,
                builder: (_, mode, __) => Switch(
                  value: mode == ThemeMode.dark,
                  onChanged: (v) => AppThemeStore.setDark(v),
                  activeColor: cs.primary,
                ),
              )),
          // Auto / Full / Low / Ultra motion tier (same control as student,
          // parent, teacher and driver). Hidden by itself when no PerfScope is
          // mounted, so a bare widget test still renders.
          const PerfSettingTile(),
          _row(context, 'Biometric unlock',
              'Not available in this build — no biometric package is bundled (device-local)',
              trailing: Text('—',
                  style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          _row(context, 'Default language',
              'App ships English-only; language sync through the profile is not exposed on mobile',
              trailing: _pill(context, 'English')),
        ]),
        const SizedBox(height: 12),

        // ── Notifications (live, C59 — GET/PUT /settings/client) ──
        _card(context, 'Notifications', [
          for (final p in _prefs)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(p.$2,
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurface)),
                        Text(p.$3,
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  Switch(
                    value: _values[p.$1] ?? p.$4,
                    onChanged: (v) => _toggle(p.$1, v),
                    activeColor: cs.primary,
                  ),
                ],
              ),
            ),
          if (_notifyError)
            Text('Could not read the school notification settings (GET /settings/client) — the switches show the C59 defaults until the read succeeds.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.error)),
        ]),
        const PrBanner(
          icon: Icons.notifications_none_outlined,
          child: Text(
            'In-app + email are on by default; SMS is optional. Changes apply to your School Admin account only.',
          ),
        ),
        const SizedBox(height: 12),

        // ── Parent & student self-service (D8) — LIVE GET/PATCH /school/settings
        _card(context, 'Parent & student self-service', [
          _row(
            context,
            'Parents',
            'D8 · what a parent may do themselves in the app (default ON)',
          ),
          _channelRow(context, 'parents', 'photo_upload', 'Photo upload',
              'Parent may upload the student photo themselves'),
          _channelRow(context, 'parents', 'correction', 'Correction request',
              'Parent may raise a data correction (C23 · C29)'),
          const Divider(height: 18),
          _row(
            context,
            'Students',
            'D8 · what a student may do themselves in the app (default ON)',
          ),
          _channelRow(context, 'students', 'photo_upload', 'Photo upload',
              'Student may upload their own photo'),
          _channelRow(context, 'students', 'correction', 'Correction request',
              'Student may raise a data correction'),
          if (_channelsLoading)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text('Reading the live channels (GET /school/settings)…',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ),
          if (_channelsError != null)
            Text(_channelsError!,
                style: TextStyle(fontSize: M3Type.tiny, color: cs.error)),
          const SizedBox(height: 6),
          Text(
            'Switching a channel OFF blocks that self-service on the server '
            '(PHOTO_UPLOAD_DISABLED / CORRECTION_DISABLED); school-side work is '
            'never gated. Every change is audited (settings.school_updated).',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
          ),
        ]),
        const SizedBox(height: 12),

        // ── Approval delegation (C36) — live R-2 ledger ──
        _card(context, 'Approval delegation (C36)', [
          _row(
            context,
            'Default final approver',
            _delegError ??
                (_delegations == null
                    ? 'Loading the delegation ledger…'
                    : _activeDelegations.isEmpty
                        ? 'You (Principal) — no active delegation'
                        : _activeDelegations
                            .map((d) => '${d['delegate_name'] ?? '—'} · ${d['authority'] ?? '—'}')
                            .join('\n')),
          ),
          const SizedBox(height: 6),
          OutlinedButton.icon(
            onPressed: _openDelegations,
            icon: const Icon(Icons.person_add_outlined, size: 18),
            label: const Text('Manage delegates'),
          ),
        ]),
        const SizedBox(height: 12),

        // ── Student data ──
        _card(context, 'Student data', [
          M3ListItem(
            icon: Icons.settings_outlined,
            title: 'ID card form settings',
            subtitle: 'Fields shown & mandatory · admission number mode',
            onTap: () => widget.onNavigate('formset'),
            trailing: const Icon(Icons.chevron_right, size: 20),
          ),
        ]),
        const SizedBox(height: 12),

        // ── V-card Fee / Payment (prototype `VCF_settingsCard()`) ──
        _card(context, 'V-card Fee / Payment', [
          if (_vcardError != null)
            Text(_vcardError!,
                style: TextStyle(fontSize: M3Type.tiny, color: cs.error))
          else if (_vcard == null)
            Text('Loading the school V-card profile…',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant))
          else ...[
            _row(context, 'UPI ID', 'Fee QR is generated from this ID on the student V-card',
                trailing: Text(_vcardText('upiId'),
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface))),
            _row(context, 'Fee amount (₹)', 'Shown on the V-card payment block',
                trailing: Text(_vcardText('feeAmount'),
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface))),
            _row(context, 'Payment link', 'Pay Online button on the V-card',
                trailing: Text(_vcardText('paymentLink'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface))),
            _row(context, 'YouTube channel', 'Linked from the V-card',
                trailing: Text(_vcardText('youtube'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface))),
          ],
          const SizedBox(height: 6),
          OutlinedButton.icon(
            onPressed: () => widget.onNavigate('vcard'),
            icon: const Icon(Icons.payments_outlined, size: 18),
            label: const Text('Edit V-card fee & payment'),
          ),
        ]),
        const SizedBox(height: 16),

        // ── Sign out ──
        FilledButton.icon(
          onPressed: widget.onSignOut,
          style: FilledButton.styleFrom(
            backgroundColor: cs.errorContainer,
            foregroundColor: cs.onErrorContainer,
          ),
          icon: const Icon(Icons.logout, size: 18),
          label: const Text('Sign out'),
        ),
      ],
    );
  }
}
