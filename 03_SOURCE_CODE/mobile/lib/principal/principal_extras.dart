import 'package:flutter/material.dart';

import '../api.dart';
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
  const IdCardTrackerScreen({super.key, required this.api, this.onOpenStudent,
      this.onEditStudent, this.teacherEndpoint = false,
      this.classFilter, this.className, this.embedded = true, this.title = 'ID Card Tracker'});
  final Api api;
  final void Function(Map<String, dynamic> student)? onOpenStudent;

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
  String _sort = 'name';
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
    if (saved != true || !mounted) return;
    final id = s('id');
    if (id.isEmpty) return;
    setState(() => _savingEdit.add(id));
    try {
      await widget.api.updateStudent(id, {
        'fullName': nameC.text.trim(),
        'rollNo': int.tryParse(rollC.text.trim()) ?? 0,
        'guardian': guardC.text.trim(),
        'bloodGroup': bloodC.text.trim(),
      });
      if (!mounted) return;
      setState(() => _savingEdit.remove(id));
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Student profile updated.')));
      await _load(); // re-read the server's own values — never echo local text
    } catch (e) {
      if (!mounted) return;
      setState(() => _savingEdit.remove(id));
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not update the student. $e')));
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
    try {
      await widget.api.sendForPrinting(id);
      if (!mounted) return;
      setState(() => _sendingPrint.remove(id));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text(
                'Sent for print — released to vendor (${(m['fullName'] ?? 'Student')})'),
            backgroundColor: Theme.of(context).colorScheme.primary));
      }
      await _load(); // refresh cardStage -> stage advances past "Sent for Print"
    } catch (e) {
      if (!mounted) return;
      setState(() => _sendingPrint.remove(id));
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Could not send for print '
              '(${e.toString().split(' ').first}). Check permission / connection.'),
          backgroundColor: Theme.of(context).colorScheme.error));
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
    try {
      await widget.api.confirmShipmentReceipt(shipmentId, {
        'action': 'distribute',
        'level': 'teacher',
        'qty': remaining,
        'recipient_name': m['fullName'],
        'recipient_role': 'Class Teacher / Staff',
        'note': 'Mark received — class distribution (${m['fullName']})',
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
      final cf = _classFilter ?? widget.classFilter;
      if (cf != null && cf.isNotEmpty && s(m['classId']) != cf) return false;
      if (q.isEmpty) return true;
      final name = s(m['fullName']).toLowerCase();
      final adm = s(m['admissionNo']).toLowerCase();
      final roll = s(m['rollNo']).toLowerCase();
      return name.contains(q) || adm.contains(q) || roll.contains(q);
    }).toList();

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
        default:
          return s(m['fullName']).toLowerCase();
      }
    }
    list.sort((a, b) => key(a).compareTo(key(b)));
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
                        child: PrError(
                            message: 'No students match this filter.',
                            onRetry: _load)))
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
        Expanded(
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              isExpanded: true,
              value: _sort,
              icon: const Icon(Icons.sort, size: 18),
              style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface),
              items: const [
                DropdownMenuItem<String>(value: 'name', child: Text('Sort: Name A–Z')),
                DropdownMenuItem<String>(value: 'admission', child: Text('Sort: Admission no')),
                DropdownMenuItem<String>(value: 'roll', child: Text('Sort: Roll no')),
                DropdownMenuItem<String>(value: 'status', child: Text('Sort: Status')),
              ],
              onChanged: (v) => setState(() => _sort = v ?? 'name'),
            ),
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
      onTap: () => widget.onOpenStudent?.call(m),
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
    Widget fieldRow(IconData icon, String v) {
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
      onTap: () => widget.onOpenStudent?.call(m),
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
                      fieldRow(Icons.school_outlined, cls),
                      fieldRow(Icons.person_outline, father),
                      fieldRow(Icons.bloodtype_outlined, blood),
                      fieldRow(Icons.cake_outlined, dob),
                      fieldRow(Icons.person_outline, mother),
                      fieldRow(Icons.phone_outlined, contact),
                      fieldRow(Icons.place_outlined, address),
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
          ],
        ),
      ),
    );
  }

  /// Initials avatar with a stage dot (prototype photo circle).
  Widget _avatar(ColorScheme cs, String name, double size, Color dot) {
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

/// STUDENT RECORD (student): C30/C31 student detail view — LIVE student from the
/// roster (P-121). Edit is wired to `PATCH /school/students/:id` (updateStudent);
/// admissionNo is never editable (C24).
class StudentDetailScreen extends StatefulWidget {
  const StudentDetailScreen(
      {super.key, required this.api, required this.onBack, required this.student});
  final Api api;
  final VoidCallback onBack;
  final Map<String, dynamic> student;

  @override
  State<StudentDetailScreen> createState() => _StudentDetailScreenState();
}

class _StudentDetailScreenState extends State<StudentDetailScreen> {
  late Map<String, dynamic> _s = Map.of(widget.student);
  bool _saving = false;
  Map<String, dynamic>? _track;
  bool _trackLoading = false;

  @override
  void initState() {
    super.initState();
    _loadTrack();
  }

  /// G3: real per-student tracking summary + chronological audit timeline.
  Future<void> _loadTrack() async {
    final id = _str('id');
    if (id.isEmpty) return;
    setState(() => _trackLoading = true);
    try {
      final t = await widget.api.studentTracking(id);
      if (!mounted) return;
      setState(() {
        _track = t;
        _trackLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _trackLoading = false);
    }
  }

  String _str(String k) => (_s[k] ?? '').toString();

  /// The prototype's 8-stage ID-card production journey (C25 · C26), shown
  /// as structure. Completion is C28-unknown: no read endpoint exposes the
  /// per-student pipeline, so no stage may claim done/pending.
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

  /// Prototype journey tile: circle with stage number (done ✓ / current … /
  /// pending) + label + subtext. Stages 5 & 6 are per-batch — they render
  /// '—' and are never done/current (C28 honest, no per-student source).
  Widget _stageTile(ColorScheme cs, int n, String label, String state) {
    final (bg, fg, border, marker, sub) = switch (state) {
      'done' => (
          cs.primaryContainer,
          cs.onPrimaryContainer,
          cs.primaryContainer,
          '✓',
          'Done'
        ),
      'current' => (
          cs.tertiaryContainer,
          cs.onTertiaryContainer,
          cs.tertiaryContainer,
          '…',
          'In progress'
        ),
      'na' => (
          cs.surfaceContainerHighest,
          cs.onSurfaceVariant,
          cs.outlineVariant,
          '—',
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

  /// Per-student stage state from the honest journey (see CardJourney).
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

  /// Prototype summary card (Current / Print Vendor / Received By).
  Widget _summaryCard(ColorScheme cs, String k, String v) {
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

  Future<void> _editStudent() async {
    final nameC = TextEditingController(text: _str('fullName'));
    final rollC = TextEditingController(text: _str('rollNo'));
    final guardC = TextEditingController(text: _str('guardian'));
    final bloodC = TextEditingController(text: _str('bloodGroup'));

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit student'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameC,
                decoration: const InputDecoration(labelText: 'Full name')),
            const SizedBox(height: 8),
            TextField(controller: rollC, keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Roll no')),
            const SizedBox(height: 8),
            TextField(controller: guardC,
                decoration: const InputDecoration(labelText: 'Guardian name')),
            const SizedBox(height: 8),
            TextField(controller: bloodC,
                decoration: const InputDecoration(labelText: 'Blood group')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save')),
        ],
      ),
    );
    if (saved != true) return;
    final id = _str('id');
    if (id.isEmpty) return;

    setState(() => _saving = true);
    try {
      final r = await widget.api.updateStudent(id, {
        'fullName': nameC.text.trim(),
        'rollNo': int.tryParse(rollC.text.trim()) ?? 0,
        'guardian': guardC.text.trim(),
        'bloodGroup': bloodC.text.trim(),
      });
      if (!mounted) return;
      final d = (r['data'] is Map)
          ? Map<String, dynamic>.from(r['data'] as Map)
          : const <String, dynamic>{};
      setState(() {
        _s = {..._s, ...d};
        _saving = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Student details updated.')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not update the student. $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final cls = _str('className').isEmpty ? 'Unassigned' : _str('className');
    // Honest per-student journey derived from the real cardStage flags (C28).
    final j = cardJourney((_s['cardStage'] as Map?)?.cast<String, dynamic>());
    // Prototype "Profile Details" kv — C31 masks DOB/father/mother/contact/
    // address from the school app, so those render honest '—' (never invented).
    final profileFields = <MapEntry<String, String>>[
      MapEntry('Date of Birth', '—'),
      MapEntry('Class / Section', cls),
      MapEntry('Father', '—'),
      MapEntry('Mother', '—'),
      MapEntry('Contact', '—'),
      MapEntry('Admission ID', _str('admissionNo')),
      MapEntry('Address', '—'),
    ];
    // C30 · C31 live school-visible record (prototype recordBlock parity).
    final fields = <MapEntry<String, String>>[
      MapEntry('Roll No', _str('rollNo')),
      MapEntry('Gender', _str('gender')),
      MapEntry('Blood group', _str('bloodGroup')),
      MapEntry('Guardian', _str('guardian')),
      MapEntry('Status', _str('status')),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back', icon: Icons.arrow_back, onTap: widget.onBack),
        const SizedBox(height: 12),
        HeroCard(
          name: _str('fullName').isEmpty ? 'Student' : _str('fullName'),
          subtitle: '$cls · Roll ${_str('rollNo')}',
          tag: _str('admissionNo'),
        ),
        const SizedBox(height: 16),
        SectionHead('Profile Details'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            PrKvTable(rows: profileFields),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('Student record (C30 · C31)'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            PrKvTable(rows: fields),
          ],
        ),
        const SizedBox(height: 16),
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
            Text('${j.stage} / 8 · ${(j.stage / 8 * 100).round()}%',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            for (var i = 0; i < _stages.length; i++)
              _stageTile(cs, i + 1, _stages[i], _stageState(j, i + 1)),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(child: _summaryCard(cs, 'Current', j.status)),
              const SizedBox(width: 8),
              Expanded(
                  child: _summaryCard(cs, 'Print Vendor', 'Not assigned')),
              const SizedBox(width: 8),
              Expanded(
                  child: _summaryCard(
                      cs, 'Received By', j.stage == 8 ? 'Confirmed' : 'Awaiting')),
            ]),
            const SizedBox(height: 12),
            PrBanner(
              icon: Icons.info_outline,
              child: const Text(
                'Stages derive from the real per-student cardStage flags '
                '(Data / Photo / Sent-for-Print / Delivered / Received — C28 '
                'honest). Printing & Dispatch (5, 6) are per-batch, so they '
                'show N/A — never a fabricated step. Delivered ≠ Received (G2).',
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('Journey timeline (G3)'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            if (_trackLoading)
              Text('Loading real tracking events…',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else if (_timeline.isEmpty)
              Text('No tracking events recorded for this student yet.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              for (final ev in _timeline) _timelineRow(cs, ev),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('Quick links'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Wrap(spacing: 8, runSpacing: 8, children: [
              PrActionChip('Attendance', icon: Icons.event_available_outlined),
              PrActionChip('Proofs', icon: Icons.fact_check_outlined),
              PrActionChip('Photo', icon: Icons.photo_outlined,
                  onTap: () => showBlockedDialog(context, 'Change photo',
                      'Photo capture runs through the vendor/client flow (clients/:clientId/photos/*). The school app has no photo upload for the principal, so no photo is changed.')),
              PrActionChip('Edit',
                  icon: Icons.edit_outlined,
                  onTap: _saving ? null : _editStudent),
            ]),
          ],
        ),
        PrBanner(
          icon: Icons.privacy_tip_outlined,
          child: const Text(
            'C31: Parent phone, address and date of birth are masked from the school app; only school_code is visible.',
          ),
        ),
      ],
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

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _p;
    // C28: the profile endpoint (GET /school/profile) returns exactly
    // id/fullName/email/phone/status/schoolName/schoolCode. Rows are built
    // ONLY from live values — there is NO PrData.profilePersonal /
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
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Account actions',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: [
              PrActionChip('Change password', icon: Icons.lock_outline,
                  onTap: () => showDialog<void>(
                    context: context,
                    builder: (_) => ChangePasswordDialog(api: widget.api),
                  )),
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
            'C5: Only the Super Admin can transfer a school. Your role, permissions and school_code are shown here.',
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
  static const _prefs = [
    ('notify.new_proofs', 'New proofs (C36)', true),
    ('notify.complaints', 'Complaints (C37)', true),
    ('notify.notices', 'Notices', true),
    ('notify.order_updates', 'Order updates (C70)', true),
    ('notify.delivery_receipts', 'Delivery receipts (C26)', false),
    ('notify.reprint_requests', 'Reprint requests (C25)', true),
  ];
  final Map<String, bool> _values = {};

  @override
  void initState() {
    super.initState();
    for (final p in _prefs) {
      _values[p.$1] = p.$3;
    }
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.settingsGet('client');
      if (!mounted) return;
      setState(() {
        for (final r in rows) {
          if (r is Map && r['key'] is String) {
            _values[r['key']] = r['value'] is bool ? r['value'] as bool : _values[r['key']] ?? false;
          }
        }
      });
    } catch (_) {
      if (mounted) setState(() {});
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

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('Settings', trailing: StatusChip('C59', dot: true)),
        Text('Theme, biometric and notification channels persist on device; '
            'channels + language sync through your profile (PRS §15.1).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),

        // ── Preferences ──
        _card(context, 'Preferences', [
          _row(context, 'Dark theme', 'Light and dark mode (app is light-only today)',
              trailing: Switch(
                value: false,
                onChanged: null,
                activeColor: cs.primary,
              )),
          _row(context, 'Biometric unlock', 'Sign in with fingerprint / face',
              trailing: Switch(
                value: false,
                onChanged: null,
                activeColor: cs.primary,
              )),
          _row(context, 'Default language', 'Syncs via your profile (PRS §15.1)',
              trailing: _pill(context, 'English')),
        ]),
        const SizedBox(height: 12),

        // ── Notifications (live, C59) ──
        _card(context, 'Notifications', [
          for (final p in _prefs)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  Expanded(
                    child: Text(p.$2,
                        style: TextStyle(
                            fontSize: M3Type.listSub, color: cs.onSurface)),
                  ),
                  Switch(
                    value: _values[p.$1] ?? p.$3,
                    onChanged: (v) => _toggle(p.$1, v),
                    activeColor: cs.primary,
                  ),
                ],
              ),
            ),
        ]),
        const PrBanner(
          icon: Icons.notifications_none_outlined,
          child: Text(
            'In-app + email are on by default; SMS is optional. Changes apply to your School Admin account only.',
          ),
        ),
        const SizedBox(height: 12),

        // ── Approval delegation (C36) ──
        _card(context, 'Approval delegation (C36)', [
          _row(context, 'Default final approver',
              'Delegation lifecycle is live server-side (grant/revoke/list). The mobile grant picker is pending wiring; this stays read-only.'),
          const SizedBox(height: 6),
          OutlinedButton.icon(
            onPressed: () => widget.onNavigate('access'),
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
