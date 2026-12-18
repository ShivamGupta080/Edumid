import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../api.dart';
import '../app_theme_store.dart';
import '../login_screen.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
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

/// Prototype palette for the journey status pill / stage dot (soft bg + text).
const _journeyPill = <String, (Color, Color)>{
  'received': (Color(0xFFD1FAE5), Color(0xFF065F46)),
  'delivered': (Color(0xFFEDE9FE), Color(0xFF5B21B6)),
  'printing': (Color(0xFFDBEAFE), Color(0xFF1E40AF)),
  'complete': (Color(0xFFD1FAE5), Color(0xFF065F46)),
  'nophoto': (Color(0xFFFEF3C7), Color(0xFF92400E)),
  'incomplete': (Color(0xFFFEF3C7), Color(0xFF92400E)),
};

const _brand = Color(0xFF7E22CE);
const _teal = Color(0xFF10B981);
const _blue = Color(0xFF3B82F6);
const _red = Color(0xFFEF4444);
// Prototype `--orange:#F97316` (need-action pill, warning sub-lines).
const _orange = Color(0xFFF97316);

(Color, Color) journeyPillColors(String kind) =>
    _journeyPill[kind] ?? (const Color(0xFFFEF3C7), const Color(0xFF92400E));

Color stageDotColor(CardJourney j) {
  if (j.stage == 8) return _teal;
  if (j.kind == 'delivered') return _brand;
  if (j.kind == 'printing') return _blue;
  if (j.stage >= 3) return _teal; // photo added
  return _red;
}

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
  // Prototype Form Settings (`data-top="formsettings"`): per-device choice of
  // which profile fields the detail card shows. Session-scoped (the prototype
  // keeps it in localStorage; there is no server route for it).
  final Set<String> _hiddenFields = <String>{};
  // 'detail' | 'compact'. The prototype starts in the DETAIL CARD view
  // (`tracker_mobile.html:796` `detailView:true`) — PR5 `data` and PR8
  // `student` both render this tracker, so detail is the default for both.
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

  @override
  void initState() {
    super.initState();
    _load();
    _loadShipments();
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
    setState(() { _loading = true; _error = null; });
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
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the student roster.'; _loading = false; });
    }
  }

  /// PR8 "Edit Profile" on the detail card — the prototype's edit-profile
  /// sheet (C24: admissionNo is NEVER editable). Wired to the REAL endpoint
  /// `PATCH /school/students/:id` (`api.updateStudent`); on success the roster
  /// is reloaded so the card shows the server's own values. Any non-2xx throws
  /// and surfaces the server message — never a fake "saved".
  Future<void> _editProfile(Map<String, dynamic> m) async {
    final id = (m['id'] ?? '').toString();
    if (id.isEmpty || _savingEdit.contains(id)) return;
    // One implementation of the C24 edit sheet + PATCH /school/students/:id,
    // shared with the PR8 popup footer (see `patchStudentProfile`). The
    // in-flight flag is set only once the dialog has closed.
    final updated = await patchStudentProfile(context, widget.api, m,
        onSubmitting: () {
      if (mounted) setState(() => _savingEdit.add(id));
    });
    if (!mounted) return;
    setState(() => _savingEdit.remove(id));
    if (updated != null) {
      await _load(); // re-read the server's own values — never echo local text
    }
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
    // the PR8 popup footer (see `sendStudentForPrint`).
    final ok = await sendStudentForPrint(context, widget.api, m);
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

  List<dynamic> get _filtered {
    final q = _query.trim().toLowerCase();
    final list = _items.where((raw) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      final st = s(m['status']).toLowerCase();
      if (_filter == 'active' && st != 'active') return false;
      if (_filter == 'inactive' && st == 'active') return false;
      // G4 (spec §5/prototype filters 8): stage filters map to REAL per-student
      // cardStage keys only. Printing / Printing-Done / In-Transit are omitted —
      // production & transit have no per-student source (C28, per-batch), so a
      // per-student filter for them would be fabricated.
      final csMap = (m['cardStage'] as Map?)?.cast<String, dynamic>() ?? const <String, dynamic>{};
      bool stageTrue(String k) => csMap[k] == true;
      if (_filter == 'incomplete' && (stageTrue('dataComplete') && stageTrue('photoUploaded'))) return false;
      if (_filter == 'notprinted' && stageTrue('sentForPrinting')) return false;
      if (_filter == 'delivered' && !stageTrue('deliveredToSchool')) return false;
      if (_filter == 'received' && !stageTrue('schoolReceiptConfirmed')) return false;
      // Prototype "Need action" toggle (`data-tog="need"`): only cards with an
      // unmet field stay visible.
      if (_needOnly && cardJourney(csMap).missing == 0) return false;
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
                                      ? _orange
                                      : _orange.withOpacity(.14),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  needCount == 0
                                      ? 'All caught up'
                                      : '$needCount need action',
                                  style: TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w800,
                                      color: _needOnly ? Colors.white : _orange),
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
                            Text('No students match this filter.',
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
    // G4 (spec §5/prototype filters 8): status + real-backed stage filters.
    // Printing / Printing-Done / In-Transit omitted (no per-student source, C28).
    const filters = [
      ('all', 'All'),
      ('active', 'Active'),
      ('inactive', 'Inactive'),
      ('incomplete', 'Incomplete'),
      ('notprinted', 'Not Printed'),
      ('delivered', 'Delivered'),
      ('received', 'Received'),
    ];
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (final f in filters) ...[
            ChoiceChip(
              label: Text(f.$2),
              selected: _filter == f.$1,
              onSelected: (_) => setState(() => _filter = f.$1),
            ),
            const SizedBox(width: 8),
          ],
        ],
      ),
    );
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
          label: Text(_sortLabel,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12)),
          style: OutlinedButton.styleFrom(
            visualDensity: VisualDensity.compact,
            padding: const EdgeInsets.symmetric(horizontal: 10),
            minimumSize: const Size(0, 34),
          ),
        ),
        const SizedBox(width: 8),
        // Prototype `.trk-bulk[data-top="formsettings"]` — which profile
        // fields the detail card shows (device-scoped, no server route).
        Tooltip(
          message: 'Form settings',
          child: IconButton.filledTonal(
            onPressed: _formSettingsSheet,
            icon: const Icon(Icons.view_agenda_outlined, size: 18),
          ),
        ),
        const SizedBox(width: 10),
        _viewToggle(context, cs),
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

  /// Prototype sort labels (`tracker_mobile.html` sort sheet).
  static const Map<String, String> _sorts = {
    'smart': 'Smart priority',
    'new': 'Newest first',
    'old': 'Oldest first',
    'admission': 'ADM number',
    'incomplete': 'Incomplete first',
    'name': 'Name A–Z',
  };

  String get _sortLabel => _sorts[_sort] ?? 'Sort by';

  /// Prototype stage-filter list with live counts (`countFor`).
  static const List<(String, String)> _stageFilters = [
    ('all', 'All'),
    ('incomplete', 'Profile incomplete'),
    ('notprinted', 'Not printed'),
    ('delivered', 'Delivered'),
    ('received', 'Received'),
    ('active', 'Active'),
    ('inactive', 'Inactive'),
  ];

  /// Live count for a stage filter over the current query + class scope
  /// (prototype `countFor`). Ignores the active stage filter itself.
  int _countFor(String f) {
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
      final csMap =
          (m['cardStage'] as Map?)?.cast<String, dynamic>() ?? const {};
      bool t(String k) => csMap[k] == true;
      final ok = switch (f) {
        'active' => s(m['status']).toLowerCase() == 'active',
        'inactive' => s(m['status']).toLowerCase() != 'active',
        'incomplete' => !(t('dataComplete') && t('photoUploaded')),
        'notprinted' => !t('sentForPrinting'),
        'delivered' => t('deliveredToSchool'),
        'received' => t('schoolReceiptConfirmed'),
        _ => true,
      };
      if (ok) n++;
    }
    return n;
  }

  /// Prototype "Sort & Filter" sheet: Sort by (6 options) + Filter by stage
  /// (7 options with live counts) + the Detail view toggle + Show all cards.
  /// Everything here is a client-side view over the LIVE roster.
  Future<void> _sortFilterSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 520),
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        return StatefulBuilder(builder: (ctx, setSheet) {
          void set(void Function() fn) {
            setSheet(fn);
            setState(fn);
          }

          return SafeArea(
            child: ListView(
              shrinkWrap: true,
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 18),
              children: [
                Row(
                  children: [
                    Text('Sort & Filter',
                        style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: cs.onSurface)),
                    const Spacer(),
                    IconButton(
                      tooltip: 'Close',
                      icon: const Icon(Icons.close, size: 18),
                      onPressed: () => Navigator.of(ctx).maybePop(),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text('Sort by',
                    style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: .4,
                        color: cs.onSurfaceVariant)),
                const SizedBox(height: 6),
                for (final e in _sorts.entries)
                  _sheetOption(
                    cs,
                    label: e.value,
                    selected: _sort == e.key,
                    onTap: () => set(() => _sort = e.key),
                  ),
                const SizedBox(height: 12),
                Text('Filter by stage',
                    style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: .4,
                        color: cs.onSurfaceVariant)),
                const SizedBox(height: 6),
                for (final (key, label) in _stageFilters)
                  _sheetOption(
                    cs,
                    label: '$label · ${_countFor(key)}',
                    selected: _filter == key,
                    onTap: () => set(() => _filter = key),
                  ),
                const SizedBox(height: 8),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text('Detail view: ${_view == 'detail' ? 'ON' : 'OFF'}',
                      style: const TextStyle(
                          fontSize: 13, fontWeight: FontWeight.w600)),
                  subtitle: Text('Detail card view / compact view',
                      style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
                  value: _view == 'detail',
                  onChanged: (v) => set(() => _view = v ? 'detail' : 'compact'),
                ),
                const SizedBox(height: 4),
                OutlinedButton.icon(
                  onPressed: () {
                    set(() {
                      _filter = 'all';
                      _needOnly = false;
                      _query = '';
                      _q.clear();
                    });
                    Navigator.of(ctx).maybePop();
                  },
                  icon: const Icon(Icons.clear_all, size: 18),
                  label: const Text('Show all cards'),
                  style: OutlinedButton.styleFrom(
                      minimumSize: const Size(double.infinity, 42)),
                ),
              ],
            ),
          );
        });
      },
    );
  }

  Widget _sheetOption(ColorScheme cs, {
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 4),
        child: Row(
          children: [
            Icon(selected ? Icons.radio_button_checked : Icons.radio_button_off,
                size: 18, color: selected ? cs.primary : cs.outline),
            const SizedBox(width: 10),
            Expanded(
              child: Text(label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontSize: 13,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                      color: cs.onSurface)),
            ),
          ],
        ),
      ),
    );
  }

  /// Prototype Form Settings (`data-top="formsettings"`) — which profile
  /// fields the detail card renders. Device/session scoped: the prototype
  /// stores it in localStorage and the backend has no route for it, so this is
  /// honestly session-only (not persisted, not sent to the server).
  Future<void> _formSettingsSheet() async {
    const fields = <(String, String)>[
      ('cls', 'Class / Section'),
      ('father', 'Father'),
      ('blood', 'Blood group'),
      ('dob', 'Date of birth'),
      ('mother', 'Mother'),
      ('contact', 'Contact'),
      ('address', 'Address'),
    ];
    await showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 520),
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        return StatefulBuilder(builder: (ctx, setSheet) {
          return SafeArea(
            child: ListView(
              shrinkWrap: true,
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 18),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text('Form settings',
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
                    'Fields shown on the detail card. This device only — no '
                    'server route exists, so the choice is not saved (honest).',
                    style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
                const SizedBox(height: 8),
                for (final (key, label) in fields)
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(label,
                        style: const TextStyle(
                            fontSize: 13, fontWeight: FontWeight.w600)),
                    value: !_hiddenFields.contains(key),
                    onChanged: (v) {
                      setSheet(() {
                        v ? _hiddenFields.remove(key) : _hiddenFields.add(key);
                      });
                      setState(() {});
                    },
                  ),
              ],
            ),
          );
        });
      },
    );
  }

  /// Prototype `openMenu` (3-dot). Every entry either calls a REAL endpoint or
  /// states the exact reason it cannot (no route / vendor-scope C22) — never a
  /// dead tap and never a fake success.
  Future<void> _menu(Map<String, dynamic> m) async {
    await showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 520),
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        // Close the sheet FIRST, then run the action on the next frame — a
        // `maybePop` + immediate push would pop the newly pushed route instead.
        void closeThen(VoidCallback fn) {
          Navigator.of(ctx).pop();
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) fn();
          });
        }

        Widget item(IconData icon, String label, String sub, VoidCallback? fn) {
          return ListTile(
            dense: true,
            leading: Icon(icon, size: 20, color: fn == null ? cs.outline : cs.primary),
            title: Text(label,
                style: TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: fn == null ? cs.onSurfaceVariant : cs.onSurface)),
            subtitle: sub.isEmpty
                ? null
                : Text(sub,
                    style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
            onTap: () => closeThen(fn ??
                () => showHonestBlocked(context, title: label, body: sub)),
          );
        }

        return SafeArea(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.symmetric(vertical: 8),
            children: [
              if (widget.onEditStudent != null)
                item(Icons.edit_outlined, 'Edit profile', '', () => _editProfile(m)),
              item(Icons.assignment_return_outlined, 'Request Edit', 'Tracked as SCHOOL fault',
                  () => showHonestBlocked(context,
                      title: 'Request Edit',
                      body: 'Tracked as SCHOOL fault — but there is no per-student '
                          'fault/re-edit route yet (backend ask: POST '
                          '/school/students/:id/reedit).')),
              item(Icons.replay_outlined, 'Lost & Reprint', 'Tracked as STUDENT fault',
                  () => showHonestBlocked(context,
                      title: 'Lost & Reprint',
                      body: 'Tracked as STUDENT fault — the real reprint route is '
                          'batch-level (POST /reprint, needs a QC failure reference), '
                          'so a per-student reprint cannot be requested here.')),
              item(Icons.local_shipping_outlined, 'Send in Transit',
                  'Vendor action — C22 (403 for the school app)',
                  () => showHonestBlocked(context,
                      title: 'Send in Transit',
                      body: 'BLOCKED_SCOPE: dispatch is the VENDOR action '
                          '(POST /orders/:orderId/dispatch, vendor scope — C22). '
                          'The school app cannot move a card into transit.')),
              item(Icons.ios_share, 'Share / parent links', '', () {
                CardShareSheet.show(context,
                    api: widget.api, student: m, shipment: _shipmentForStudent(m));
              }),
            ],
          ),
        );
      },
    );
  }

  /// Compact single-line student row (prototype `.crow`): photo circle + stage
  /// dot, name, ADM·class·missing sub-line, 8-segment mini progress and the
  /// derived status pill + "N/8". Tap opens the student detail.
  Widget _compactCard(BuildContext context, ColorScheme cs, Map<String, dynamic> m,
      CardJourney j) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']);
    final adm = s(m['admissionNo']);
    final cls = s(m['className']);
    final parts = <String>[
      if (adm.isNotEmpty) adm,
      if (cls.isNotEmpty) cls,
    ];
    final (_, missingTone) = journeyPillColors('incomplete');
    return GestureDetector(
      onTap: () => _openDetail(m),
      child: Container(
        padding: const EdgeInsets.all(9),
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: cs.outlineVariant),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withOpacity(.04),
                blurRadius: 3,
                offset: const Offset(0, 1)),
          ],
        ),
        child: Row(
          children: [
            _avatar(cs, name, 42, stageDotColor(j)),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name.toUpperCase(),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: cs.onSurface)),
                  const SizedBox(height: 1),
                  Text(
                    parts.join(' · ') +
                        (j.missing > 0 ? ' · ${j.missing} missing' : ''),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w600,
                        color:
                            j.missing > 0 ? missingTone : cs.onSurfaceVariant),
                  ),
                  const SizedBox(height: 6),
                  _segBar(cs, j.stage, mini: true),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                _statusPill(j),
                const SizedBox(height: 5),
                Text('${j.stage}/8',
                    style: TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        color: cs.onSurfaceVariant)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// Detailed student card (prototype `.card` — `tracker_mobile.html:1011`):
  /// photo-col + live profile fields, derived 8-stage progress + next action,
  /// honest logistics note, the derived STATUS pill, and the two actions
  /// (Edit Profile → PATCH /school/students/:id, Send for Print →
  /// POST /school/students/:id/send-print). This is the DEFAULT view
  /// (prototype `detailView:true`). A field the server DTO does not project
  /// renders an honest '—' — never invented (C28).
  Widget _detailCard(BuildContext context, ColorScheme cs, Map<String, dynamic> m,
      CardJourney j) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']);
    final adm = s(m['admissionNo']);
    final cls = s(m['className']);
    // Prototype FORM_FIELDS order (Class · Father · Blood · DOB · Mother ·
    // Contact · Address). `guardian` IS the school's father/guardian column;
    // the rest are projected only once the roster DTO carries them — until
    // then they render '—' (honest, never a sample value).
    final father = s(m['father']).isNotEmpty ? s(m['father']) : s(m['guardian']);
    final mother = s(m['mother']);
    final blood = s(m['bloodGroup']);
    final dob = s(m['dateOfBirth']);
    final contact = s(m['parentMobile']);
    final address = s(m['address']);
    final (pb, pf) = journeyPillColors(j.kind);
    // Prototype Form Settings: a field switched off there is not rendered at
    // all (the choice is device-scoped, see `_formSettingsSheet`).
    Widget fieldRow(IconData icon, String v, String key) {
      if (_hiddenFields.contains(key)) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(bottom: 5),
        child: Row(
          children: [
            Icon(icon, size: 14, color: cs.onSurfaceVariant),
            const SizedBox(width: 6),
            Expanded(
              child: Text(v.isEmpty ? '—' : v,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
          ],
        ),
      );
    }

    return GestureDetector(
      onTap: () => _openDetail(m),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: cs.outlineVariant),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withOpacity(.04),
                blurRadius: 3,
                offset: const Offset(0, 1)),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (j.missing > 0)
              Row(
                children: [
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                        color: pb, borderRadius: BorderRadius.circular(999)),
                    child: Text('${j.missing} missing',
                        style: TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                            color: pf)),
                  ),
                  // Call / More are intentionally absent: contact is C31-masked
                  // and no per-student action menu exists in the school app.
                ],
              ),
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Column(
                  children: [
                    _avatar(cs, name, 56, stageDotColor(j)),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                          color: cs.surfaceContainerHighest,
                          borderRadius: BorderRadius.circular(999)),
                      child: Text(adm.isEmpty ? 'ADM —' : 'ADM $adm',
                          style: TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                    ),
                  ],
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                              color: cs.onSurface)),
                      const SizedBox(height: 8),
                      fieldRow(Icons.school_outlined, cls, 'cls'),
                      fieldRow(Icons.person_outline, father, 'father'),
                      fieldRow(Icons.bloodtype_outlined, blood, 'blood'),
                      fieldRow(Icons.cake_outlined, dob, 'dob'),
                      fieldRow(Icons.person_outline, mother, 'mother'),
                      fieldRow(Icons.phone_outlined, contact, 'contact'),
                      fieldRow(Icons.place_outlined, address, 'address'),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Text('${j.stage} OF 8 STAGES',
                    style: TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        letterSpacing: .4,
                        color: cs.onSurfaceVariant)),
                const Spacer(),
                Flexible(
                  child: Text(
                      j.stage == 8 ? '100% · Complete' : 'Next: ${j.next}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 9, color: cs.onSurfaceVariant)),
                ),
              ],
            ),
            const SizedBox(height: 6),
            _segBar(cs, j.stage, mini: false),
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding:
                  const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
              decoration: BoxDecoration(
                  color: cs.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(10)),
              child: Row(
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
                      style: TextStyle(
                          fontSize: 9.5, color: cs.onSurfaceVariant),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Text('STATUS',
                    style: TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        letterSpacing: .4,
                        color: cs.onSurfaceVariant)),
                const SizedBox(width: 8),
                _statusPill(j),
                const Spacer(),
                // Prototype `openMenu` trigger (`data-act="menu"`): Edit /
                // Request Edit / Lost & Reprint / Send in Transit / Share.
                // Contact actions (WhatsApp / Call) are intentionally absent —
                // the phone is C31-masked and never in this DTO.
                Tooltip(
                  message: 'More actions',
                  child: InkWell(
                    onTap: () => _menu(m),
                    borderRadius: BorderRadius.circular(999),
                    child: Padding(
                      padding: const EdgeInsets.all(4),
                      child: Icon(Icons.more_vert,
                          size: 16, color: cs.onSurfaceVariant),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            // Edit Profile (REAL API): PATCH /school/students/:id (C24 —
            // admissionNo never editable). Hidden for a scope without
            // `student.edit` (teacher) so the button is never a dead control.
            if (widget.onEditStudent != null)
              OutlinedButton.icon(
                onPressed: _savingEdit.contains((m['id'] ?? '').toString())
                    ? null
                    : () => _editProfile(m),
                icon: _savingEdit.contains((m['id'] ?? '').toString())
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
            if (widget.onEditStudent != null) const SizedBox(height: 8),
            // Send for Print (REAL API): POST /school/students/:id/send-print.
            // This is the school's explicit release the vendor card-build gate
            // (cards.buildCard) requires (P1-3 §20.8 / D8). Disabled once the
            // card is already released (stage >= 4) or while in flight.
            FilledButton.icon(
              onPressed: (j.stage >= 4 ||
                      _sendingPrint.contains((m['id'] ?? '').toString()))
                  ? null
                  : () => _sendForPrinting(m),
              icon: _sendingPrint.contains((m['id'] ?? '').toString())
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
                  : (_sendingPrint.contains((m['id'] ?? '').toString())
                      ? 'Sending…'
                      : 'Send for Print')),
              style: FilledButton.styleFrom(
                minimumSize: const Size(double.infinity, 42),
              ),
            ),
            const SizedBox(height: 8),
            // Mark Received (REAL API): POST /orders/shipments/:id/receipt
            // action='distribute' level='teacher' — the teacher/staff FINAL
            // confirmation at class distribution. Enabled only once the card
            // is delivered (stage 7) and not yet received (stage < 8). Honest
            // C28: the underlying shipment is class/batch-level, so this one
            // action is the class-distribution moment (marks the class's
            // students received together); a single-student G7 shipment marks
            // just that student.
            OutlinedButton.icon(
              onPressed: (j.stage != 7 ||
                      _markingReceived.contains((m['id'] ?? '').toString()))
                  ? null
                  : () => _markReceived(m),
              icon: _markingReceived.contains((m['id'] ?? '').toString())
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : Icon(
                      j.stage >= 8
                          ? Icons.fact_check_outlined
                          : Icons.inventory_2_outlined,
                      size: 18),
              label: Text(j.stage >= 8
                  ? 'Received'
                  : (j.stage == 7
                      ? 'Mark Received'
                      : 'Awaiting delivery')),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size(double.infinity, 42),
              ),
            ),
            // Prototype "Not Received" (only while DELIVERED): the dialog is
            // titled "Send Back to Printing". That move is the VENDOR's
            // production action (C22), so it is an honest BLOCKED_SCOPE — the
            // school app never fakes a send-back.
            if (j.stage == 7) ...[
              const SizedBox(height: 6),
              TextButton.icon(
                onPressed: () => showHonestBlocked(context,
                    title: 'Send Back to Printing',
                    body: 'BLOCKED_SCOPE: sending a card back to production is '
                        'the VENDOR action (C22 — POST /orders/:orderId/mark-ready '
                        'is vendor scope). Report it instead: the real reprint '
                        'route is batch-level (POST /reprint, QC reference).'),
                icon: const Icon(Icons.undo, size: 16, color: _red),
                label: const Text('Not Received',
                    style: TextStyle(fontSize: 12.5, color: _red)),
              ),
            ],
          ],
        ),
      ),
    );
  }

  /// Initials avatar with a stage dot (prototype photo circle) — the shared
  /// `_initialsAvatar` used by both the card and the PR8 popup.
  Widget _avatar(ColorScheme cs, String name, double size, Color dot) =>
      _initialsAvatar(cs, name, size, dot);

  /// 8-segment mini/detail progress bar. Segments 1..stage are filled; 5 & 6
  /// stay empty because production/dispatch are per-batch (C28 honest).
  Widget _segBar(ColorScheme cs, int stage, {required bool mini}) {
    final h = mini ? 4.0 : 6.0;
    return Row(
      children: [
        for (var i = 0; i < 8; i++)
          Expanded(
            child: Container(
              height: h,
              margin: EdgeInsets.only(right: i == 7 ? 0 : 2),
              decoration: BoxDecoration(
                color: i < stage ? _brand : cs.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(999),
              ),
            ),
          ),
      ],
    );
  }

  /// Derived journey status pill (prototype `.status`).
  Widget _statusPill(CardJourney j) {
    final (bg, fg) = journeyPillColors(j.kind);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(j.status,
          style: TextStyle(
              fontSize: 9.5, fontWeight: FontWeight.w800, color: fg)),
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
      refreshStudent: (sid) =>
          fetchStudentRow(widget.api, sid, teacherEndpoint: widget.teacherEndpoint),
      onChanged: () {
        if (mounted) _load();
      },
    );
  }

  /// Renders a student as a compact or detailed card depending on `_view`.
  Widget _row(BuildContext context, ColorScheme cs, dynamic raw) {
    final m = (raw as Map).cast<String, dynamic>();
    final j =
        cardJourney((m['cardStage'] as Map?)?.cast<String, dynamic>());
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
    {VoidCallback? onSubmitting}) async {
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
          TextField(
              controller: bloodC,
              decoration: const InputDecoration(labelText: 'Blood group')),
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

/// `POST /school/students/:id/send-print` — the school's explicit card release
/// the vendor build gate requires (P1-3 §20.8 / D8). Returns true when the
/// server accepted it; every failure is surfaced, never swallowed.
Future<bool> sendStudentForPrint(
    BuildContext context, Api api, Map<String, dynamic> m) async {
  final id = (m['id'] ?? '').toString();
  if (id.isEmpty) return false;
  try {
    await api.sendForPrinting(id);
    if (!context.mounted) return true;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
            'Sent for print — released to vendor (${m['fullName'] ?? 'Student'})'),
        backgroundColor: Theme.of(context).colorScheme.primary));
    return true;
  } catch (e) {
    if (!context.mounted) return false;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Could not send for print '
            '(${e.toString().split(' ').first}). Check permission / connection.'),
        backgroundColor: Theme.of(context).colorScheme.error));
    return false;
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
    this.onChanged,
    this.refreshStudent,
    this.shipment,
  });

  final Api api;

  /// The roster row the popup was opened for (real server DTO fields).
  final Map<String, dynamic> student;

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
    VoidCallback? onChanged,
    Future<Map<String, dynamic>?> Function(String id)? refreshStudent,
    Map<String, dynamic>? shipment,
  }) {
    final sheet = StudentDetailPopup(
      api: api,
      student: student,
      canEdit: canEdit,
      onChanged: onChanged,
      refreshStudent: refreshStudent,
      shipment: shipment,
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
  bool _trackLoading = true;
  bool _trackFailed = false;
  bool _saving = false;
  bool _sending = false;
  // Real shipment row (courier / AWB / dates) — handed in by the tracker, or
  // resolved here for the deep-link entry (GET /client/shipments).
  Map<String, dynamic>? _ship;
  bool _receiving = false;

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
    _loadTrack();
    if (_ship == null) _resolveShipment();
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
      if (!mounted) return;
      setState(() {
        _track = t;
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

  /// PR8 footer "Edit Profile" — REAL `PATCH /school/students/:id` (C24:
  /// admissionNo is never editable), shared with the tracker card.
  Future<void> _edit() async {
    if (_saving) return;
    final updated = await patchStudentProfile(context, widget.api, _s,
        onSubmitting: () {
      if (mounted) setState(() => _saving = true);
    });
    if (!mounted) return;
    setState(() {
      if (updated != null && updated.isNotEmpty) _s = {..._s, ...updated};
      _saving = false;
    });
    if (updated != null) {
      widget.onChanged?.call();
      await _refreshFromServer();
      await _loadTrack();
    }
  }

  /// PR8 footer "Send for Print" — REAL
  /// `POST /school/students/:id/send-print`, shared with the tracker card.
  Future<void> _send() async {
    if (_sending) return;
    setState(() => _sending = true);
    final ok = await sendStudentForPrint(context, widget.api, _s);
    if (!mounted) return;
    setState(() => _sending = false);
    if (ok) {
      widget.onChanged?.call();
      await _refreshFromServer();
      await _loadTrack();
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

  /// Prototype journey tile (`.tile`): circle marker + label + state subtext.
  Widget _stageTile(ColorScheme cs, int n, String label, String state) {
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

  /// `.sheet-head` — avatar + name + class/admission + pills + `.sheet-x`.
  Widget _head(ColorScheme cs, CardJourney j) {
    final (pb, pf) = journeyPillColors(j.kind);
    final profileLabel = j.missing > 0
        ? '${j.missing} field${j.missing > 1 ? 's' : ''} incomplete'
        : 'PROFILE COMPLETE';
    final profileTone =
        j.missing > 0 ? const Color(0xFFFEF3C7) : const Color(0xFFD1FAE5);
    final profileInk =
        j.missing > 0 ? const Color(0xFF92400E) : const Color(0xFF065F46);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 14, 6, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _initialsAvatar(cs, _name, 52, stageDotColor(j)),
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
    // (C31 — nothing is invented for a masked field).
    final profileRows = <MapEntry<String, String>>[
      MapEntry('Date of Birth', or(_str('dateOfBirth'))),
      MapEntry('Class / Section', cls),
      MapEntry('Father',
          or(_str('father').isNotEmpty ? _str('father') : _str('guardian'))),
      MapEntry('Mother', or(_str('mother'))),
      MapEntry('Contact', or(_str('parentMobile'))),
      MapEntry('Admission ID', or(_str('admissionNo'))),
      MapEntry('Address', or(_str('address'))),
    ];
    final recordRows = <MapEntry<String, String>>[
      MapEntry('Roll No', or(_str('rollNo'))),
      MapEntry('Gender', or(_str('gender'))),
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
        children: [PrKvTable(rows: profileRows)],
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
                color: _brand),
          ),
          const SizedBox(height: 8),
          Text('${j.stage} / 8 · $pct%',
              style:
                  TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          for (var i = 0; i < _stages.length; i++)
            _stageTile(cs, i + 1, _stages[i], _stageState(j, i + 1)),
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
            if (widget.canEdit)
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
            if (widget.canEdit) const SizedBox(height: 8),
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
                        foregroundColor: _red,
                        side: const BorderSide(color: _red),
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
          _blockedRow(
            cs,
            Icons.link,
            'Editable Parent Profile Link',
            'No per-student parent-profile route exists yet (backend ask: '
                'POST /school/students/:id/parent-link). The school-wide link '
                'is GET/PUT /school/share-link — a different scope.',
          ),
          _blockedRow(
            cs,
            Icons.android,
            'Mobile App Download Link',
            'No published download route/asset exists, so there is no real URL '
                'to share (backend/product ask).',
          ),
          _blockedRow(
            cs,
            Icons.lock_outline,
            'Lock Profile',
            'Prevent further edits once verified — no lock route or per-student '
                'lock column exists yet (backend ask: PATCH '
                '/school/students/:id/lock).',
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
        ),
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
        ),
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
        ),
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
        ),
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
