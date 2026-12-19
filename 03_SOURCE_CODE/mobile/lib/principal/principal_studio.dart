import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'pdf_open_factory.dart';
import 'principal_widgets.dart';

/// DESIGN & PROOF STUDIO (PR3 · C21-C29) — a 1:1 port of the prototype's
/// `PR_screenStudio()` (`principal_app_prototype.html:2035`), the 8-step
/// progress indicator (`PR_stuSteps`, :1987) and the 10-step sub-nav
/// (`PR_stuSubNav`, :1995), with EVERY step wired to its real school route
/// (`backend/src/modules/school/school-design.controller.ts`):
///
///  1 projects    GET  /school/design-projects            (cards + locked badge)
///  2 designs     GET  /school/designs + GET/PUT /school/design-selection
///  3 instances   derived from the project's selection + rules + allocation
///  4 rules       GET/POST/DELETE /school/design-rules    (field list = Form Settings)
///  5 allocation  GET  /school/design-allocation?class=
///  6 validation  POST /school/design-projects/:id/validate
///  7 proofs      GET  /school/proofs + POST …/sign-off + proof-reading PDF
///  8 approval    POST /school/design-projects/:id/lock   (400 LOCK_GATE_FAILED)
///  9 changes     GET/POST /school/design-change-requests + …/decide
/// 10 history     GET  /school/design-history?projectId=
///
/// Business rules kept 1:1 (prototype :1916-1922): no default design; >1 rule
/// match = Conflict (never silently prioritized); 0 match = Unassigned (the
/// project's tenant-wide selection is the fallback the server applies); the
/// lock gate = objective pre-conditions AND the three Principal confirmations;
/// a locked project is immutable → change request.
///
/// The owner's two additions: a LIVE variable-data card preview (real
/// `GET /school/students/:id/card-payload`, Student / Parent toggle, `—` for a
/// missing value, PHOTO MISSING placeholder) and the real proof-reading PDF
/// (`GET /school/proof-reading/:projectId/pdf?class=`).
class StudioScreen extends StatefulWidget {
  const StudioScreen({super.key, required this.api});
  final Api api;

  @override
  State<StudioScreen> createState() => _StudioScreenState();
}

class _StudioScreenState extends State<StudioScreen> {
  int _step = 0;
  int _selectedProject = 0;

  // ── 1 · projects ───────────────────────────────────────────────────────
  List<Map<String, dynamic>>? _projects;
  bool _projectsLoading = true;
  String? _projectsError;

  // ── 2 · designs + the tenant-wide selection ────────────────────────────
  List<Map<String, dynamic>>? _designs;
  bool _designsLoading = false;
  String? _designsError;
  String? _selectedDesignId; // this project's selection (one per project)
  String? _selectingId;

  // ── 4 · rules (+ the Form Settings students document) ──────────────────
  List<Map<String, dynamic>>? _rules;
  bool _rulesLoading = false;
  String? _rulesError;
  List<Map<String, dynamic>> _fsFields = const [];
  String _draftDesign = '';
  String _draftField = '';
  String _draftOp = 'in';
  final List<String> _draftValues = [];
  final TextEditingController _valueCtl = TextEditingController();
  bool _savingRule = false;

  // ── 5 · allocation ─────────────────────────────────────────────────────
  List<Map<String, dynamic>>? _alloc;
  bool _allocLoading = false;
  String? _allocError;
  String _allocClass = ''; // '' = all classes

  // ── 6/8 · validation + lock gate ───────────────────────────────────────
  Map<String, dynamic>? _validation;
  bool _validating = false;
  String? _validationError;
  final Set<String> _confirm = <String>{};
  bool _locking = false;
  List<String> _gateFailing = const [];
  String? _gateError;
  int? _lockedVersion;

  // ── 7 · proofs + proof-reading PDF ─────────────────────────────────────
  List<Map<String, dynamic>>? _proofs;
  bool _proofsLoading = false;
  String? _proofsError;
  String? _signingId;
  String _pdfClass = '';
  bool _pdfBusy = false;
  String? _pdfError;

  // ── 9 · change requests ────────────────────────────────────────────────
  List<Map<String, dynamic>>? _changes;
  bool _changesLoading = false;
  String? _changesError;
  String _crType = 'Design layout or artwork';
  final TextEditingController _crReason = TextEditingController();
  bool _raisingChange = false;
  String? _decidingId;

  // ── 10 · history ───────────────────────────────────────────────────────
  List<Map<String, dynamic>>? _history;
  bool _historyLoading = false;
  String? _historyError;

  // ── preview (variable data) ────────────────────────────────────────────
  Map<String, dynamic>? _payload;
  String? _payloadStudentId;
  String? _payloadError;
  bool _payloadLoading = false;
  String _previewKind = 'student'; // student | parent

  /// The prototype's 10 sub-nav steps (`PR_stuSubNav`).
  static const _steps = [
    ('projects', 'Project', Icons.assignment_outlined),
    ('designs', 'Design library', Icons.palette_outlined),
    ('instances', 'Instances (W-06)', Icons.grid_view_outlined),
    ('rules', 'Assignments', Icons.rule_outlined),
    ('allocation', 'Allocation', Icons.account_tree_outlined),
    ('validation', 'Validation', Icons.fact_check_outlined),
    ('proofs', 'Proofs', Icons.visibility_outlined),
    ('approval', 'Approve & lock', Icons.verified_outlined),
    ('changes', 'Change requests', Icons.change_circle_outlined),
    ('history', 'Version history', Icons.history_outlined),
  ];

  /// Prototype 8-step progress indicator (`PR_stuSteps`, :1987).
  static const _progress = [
    ('Project', 'projects'),
    ('Designs', 'designs'),
    ('Instances', 'instances'),
    ('Assign', 'rules'),
    ('Allocate', 'allocation'),
    ('Validate', 'validation'),
    ('Proofs', 'proofs'),
    ('Approve', 'approval'),
  ];

  static const _ops = [
    ('in', 'Is one of'),
    ('eq', 'Is equal to'),
    ('neq', 'Is not equal to'),
    ('has', 'Has any value'),
    ('empty', 'Is empty'),
  ];

  static const _crTypes = [
    'Design layout or artwork',
    'Student field mapping',
    'Student allocation rule',
    'Card text or data correction',
  ];

  @override
  void initState() {
    super.initState();
    _loadProjects();
  }

  @override
  void dispose() {
    _valueCtl.dispose();
    _crReason.dispose();
    super.dispose();
  }

  Map<String, dynamic>? get _project {
    final list = _projects;
    if (list == null || list.isEmpty) return null;
    final i = _selectedProject.clamp(0, list.length - 1);
    return list[i];
  }

  String get _projectId => '${_project?['id'] ?? ''}';

  bool get _locked {
    if (_lockedVersion != null) return true;
    final v = _project?['locked'];
    return v == true;
  }

  int? get _lockedVersionOf {
    if (_lockedVersion != null) return _lockedVersion;
    final v = _project?['lockedVersion'];
    return v is num ? v.toInt() : null;
  }

  // ── helpers ────────────────────────────────────────────────────────────
  static String _s(Object? v) {
    final t = '${v ?? ''}'.trim();
    return t.isEmpty || t == 'null' ? '—' : t;
  }

  static String _date(Object? iso) {
    final s = '${iso ?? ''}';
    if (s.isEmpty || s == 'null') return '—';
    return s.split('T').first;
  }

  static Color _hex(String? hex, Color fallback) {
    final h = '${hex ?? ''}'.replaceAll('#', '').trim();
    if (h.length != 6) return fallback;
    final v = int.tryParse(h, radix: 16);
    if (v == null) return fallback;
    return Color(0xFF000000 | v);
  }

  static String _opLabel(String op) {
    for (final o in _ops) {
      if (o.$1 == op) return o.$2;
    }
    return op;
  }

  static bool _isPending(Object? status) {
    final s = '${status ?? ''}'.toLowerCase();
    return s == 'pending' || s == 'sent' || s == 'draft' || s == 'in_review';
  }

  static bool _isApproved(Object? status) {
    final s = '${status ?? ''}'.toLowerCase();
    return s == 'approved' || s == 'signed_off' || s == 'locked';
  }

  /// The decide endpoint stores the decision verbatim (`approve` / `reject`),
  /// while older rows carry `approved` / `rejected` — both are decided.
  static bool _changeDecided(Object? status) {
    final s = '${status ?? ''}'.toLowerCase();
    return s.startsWith('approve') || s.startsWith('reject');
  }

  static PillTone _changeTone(Object? status) {
    final s = '${status ?? ''}'.toLowerCase();
    if (s.startsWith('approve')) return PillTone.ok;
    if (s.startsWith('reject')) return PillTone.err;
    return PillTone.warn;
  }

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg), duration: const Duration(seconds: 4)));
  }

  // ── loads ──────────────────────────────────────────────────────────────
  Future<void> _loadProjects() async {
    setState(() {
      _projectsLoading = true;
      _projectsError = null;
    });
    try {
      final rows = await widget.api.schoolDesignProjects();
      if (!mounted) return;
      setState(() {
        _projects = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        if (_selectedProject >= _projects!.length) _selectedProject = 0;
        _projectsLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _projectsError = 'Could not load design projects (GET /school/design-projects). $e';
        _projectsLoading = false;
      });
    }
  }

  /// Everything that belongs to the SELECTED project is cleared here, so a
  /// project switch can never show the previous project's rules/allocation.
  void _pickProject(int i) {
    setState(() {
      _selectedProject = i;
      _rules = null;
      _alloc = null;
      _validation = null;
      _proofs = null;
      _changes = null;
      _history = null;
      _selectedDesignId = null;
      _draftDesign = '';
      _draftValues.clear();
      _confirm.clear();
      _gateFailing = const [];
      _gateError = null;
      _payload = null;
      _payloadStudentId = null;
      _pdfError = null;
      _allocClass = '';
    });
    _go(1);
  }

  Future<void> _loadDesigns() async {
    setState(() {
      _designsLoading = true;
      _designsError = null;
    });
    try {
      final rows = await widget.api.schoolDesigns();
      final sel = await widget.api.schoolDesignSelection(projectId: _projectId);
      if (!mounted) return;
      var selectedId = _selectedDesignId;
      for (final r in sel) {
        if (r is Map && '${r['projectId']}' == _projectId) {
          selectedId = '${r['designId']}';
        }
      }
      setState(() {
        _designs = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _selectedDesignId = selectedId;
        if (_draftDesign.isEmpty && selectedId != null) _draftDesign = selectedId;
        _designsLoading = false;
      });
      _loadAllocation(); // the preview needs a real student
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _designsError = 'Could not load the design library (GET /school/designs). $e';
        _designsLoading = false;
      });
    }
  }

  Future<void> _loadRules() async {
    if (_projectId.isEmpty) return;
    setState(() {
      _rulesLoading = true;
      _rulesError = null;
    });
    try {
      final rows = await widget.api.schoolDesignRules(_projectId);
      final doc = await widget.api.schoolFormFields('students');
      if (!mounted) return;
      final fields = <Map<String, dynamic>>[
        for (final f in (doc['fields'] as List? ?? const []))
          if (f is Map)
            {
              'key': '${f['key']}',
              'label': '${f['label'] ?? f['key']}',
              'show': f['show'] != false,
              'options': [
                for (final o in (f['options'] as List? ?? const [])) '$o',
              ],
            },
        for (final c in (doc['custom'] as List? ?? const []))
          if (c is Map)
            {
              'key': '${c['id'] ?? c['key']}',
              'label': '${c['label'] ?? c['id'] ?? c['key']}',
              'show': c['show'] != false,
              'options': [
                for (final o in (c['options'] as List? ?? const [])) '$o',
              ],
            },
      ];
      setState(() {
        _rules = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _fsFields = fields;
        if (_draftField.isEmpty && fields.isNotEmpty) _draftField = fields.first['key'] as String;
        _rulesLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _rulesError = 'Could not load the assignment rules (GET /school/design-rules). $e';
        _rulesLoading = false;
      });
    }
  }

  Future<void> _loadAllocation() async {
    if (_projectId.isEmpty) return;
    setState(() {
      _allocLoading = true;
      _allocError = null;
    });
    try {
      final rows = await widget.api.schoolDesignAllocation(projectId: _projectId);
      if (!mounted) return;
      setState(() {
        _alloc = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _allocLoading = false;
      });
      _pickPreviewStudent();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _allocError = 'Could not load the allocation register (GET /school/design-allocation). $e';
        _allocLoading = false;
      });
    }
  }

  /// The preview always shows a REAL student of this project's roster.
  void _pickPreviewStudent() {
    final rows = _alloc;
    if (rows == null || rows.isEmpty) return;
    final first = rows.firstWhere(
      (r) => _allocClass.isEmpty || '${r['class']}' == _allocClass,
      orElse: () => rows.first,
    );
    final id = '${first['studentId'] ?? ''}';
    if (id.isEmpty || id == 'null') return;
    if (id == _payloadStudentId && _payload != null) return;
    _payloadStudentId = id;
    _loadPayload(id);
  }

  Future<void> _loadPayload(String studentId) async {
    setState(() {
      _payloadLoading = true;
      _payloadError = null;
    });
    try {
      final data = await widget.api.studentCardPayload(studentId);
      if (!mounted) return;
      setState(() {
        _payload = data;
        _payloadLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _payloadError = 'Could not load the card payload (GET /school/students/:id/card-payload). $e';
        _payloadLoading = false;
      });
    }
  }

  Future<void> _loadProofs() async {
    setState(() {
      _proofsLoading = true;
      _proofsError = null;
    });
    try {
      final rows = await widget.api.schoolProofs();
      if (!mounted) return;
      setState(() {
        _proofs = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _proofsLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _proofsError = 'Could not load proofs (GET /school/proofs). $e';
        _proofsLoading = false;
      });
    }
  }

  Future<void> _loadValidation() async {
    if (_projectId.isEmpty) return;
    setState(() {
      _validating = true;
      _validationError = null;
    });
    try {
      final data = await widget.api.validateDesignProject(_projectId);
      if (!mounted) return;
      setState(() {
        _validation = data;
        _validating = false;
      });
    } on StudioApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _validationError = 'Could not validate this project: $e';
        _validating = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _validationError = 'Could not validate this project (POST …/validate). $e';
        _validating = false;
      });
    }
  }

  Future<void> _loadChanges() async {
    setState(() {
      _changesLoading = true;
      _changesError = null;
    });
    try {
      final rows = await widget.api.schoolDesignChanges(projectId: _projectId);
      if (!mounted) return;
      setState(() {
        _changes = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _changesLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _changesError = 'Could not load change requests (GET /school/design-change-requests). $e';
        _changesLoading = false;
      });
    }
  }

  Future<void> _loadHistory() async {
    setState(() {
      _historyLoading = true;
      _historyError = null;
    });
    try {
      final rows = await widget.api.schoolDesignHistory(projectId: _projectId);
      if (!mounted) return;
      setState(() {
        _history = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _historyLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _historyError = 'Could not load the version history (GET /school/design-history). $e';
        _historyLoading = false;
      });
    }
  }

  void _go(int i) {
    setState(() => _step = i);
    _loadForStep(_steps[i].$1);
  }

  void _loadForStep(String id) {
    switch (id) {
      case 'projects':
        if (_projects == null) _loadProjects();
        break;
      case 'designs':
        if (_designs == null) _loadDesigns();
        if (_alloc == null) _loadAllocation();
        break;
      case 'rules':
        if (_designs == null) _loadDesigns();
        if (_rules == null) _loadRules();
        if (_alloc == null) _loadAllocation();
        break;
      case 'allocation':
      case 'instances':
        if (_alloc == null) _loadAllocation();
        if (_rules == null) _loadRules();
        if (id == 'allocation' && _designs == null) _loadDesigns();
        break;
      case 'validation':
        if (_validation == null && !_validating) _loadValidation();
        break;
      case 'proofs':
        if (_alloc == null) _loadAllocation();
        if (_proofs == null && !_proofsLoading) _loadProofs();
        break;
      case 'approval':
        if (_validation == null && !_validating) _loadValidation();
        break;
      case 'changes':
        if (_changes == null && !_changesLoading) _loadChanges();
        break;
      case 'history':
        if (_history == null && !_historyLoading) _loadHistory();
        break;
    }
  }

  // ── actions ────────────────────────────────────────────────────────────
  Future<void> _selectDesign(Map<String, dynamic> d) async {
    final pid = _projectId;
    final did = '${d['id']}';
    if (pid.isEmpty || did.isEmpty || did == 'null') return;
    setState(() => _selectingId = did);
    try {
      await widget.api.setSchoolDesignSelection(projectId: pid, designId: did);
      if (!mounted) return;
      setState(() {
        _selectedDesignId = did;
        _draftDesign = did;
      });
      _toast('Design selected — applies to the whole school (tenant)');
    } on StudioApiException catch (e) {
      _toast(e.isProjectLocked
          ? 'This project is locked — raise a change request'
          : 'Could not select the design: $e');
    } catch (e) {
      _toast('Could not select the design: $e');
    } finally {
      if (mounted) setState(() => _selectingId = null);
    }
  }

  Future<void> _saveRule() async {
    final pid = _projectId;
    if (pid.isEmpty) return;
    final needsValues = _draftOp == 'in' || _draftOp == 'eq' || _draftOp == 'neq';
    if (_draftDesign.isEmpty) {
      _toast('Select the project design first');
      return;
    }
    if (_draftField.isEmpty) {
      _toast('Pick a Form Setting field');
      return;
    }
    if (needsValues && _draftValues.isEmpty) {
      _toast('Add at least one value');
      return;
    }
    if ((_draftOp == 'eq' || _draftOp == 'neq') && _draftValues.length != 1) {
      _toast('This operator needs exactly one value');
      return;
    }
    setState(() => _savingRule = true);
    try {
      await widget.api.createDesignRule(
        projectId: pid,
        designId: _draftDesign,
        field: _draftField,
        op: _draftOp,
        values: needsValues ? List<String>.from(_draftValues) : const [],
      );
      if (!mounted) return;
      _toast('Assignment saved');
      setState(() => _draftValues.clear());
      await _loadRules();
      await _loadAllocation();
    } on StudioApiException catch (e) {
      _toast(e.isProjectLocked
          ? 'This project is locked — raise a change request'
          : 'Could not save the assignment: $e');
    } catch (e) {
      _toast('Could not save the assignment: $e');
    } finally {
      if (mounted) setState(() => _savingRule = false);
    }
  }

  Future<void> _deleteRule(Map<String, dynamic> r) async {
    final id = '${r['id']}';
    if (id.isEmpty || id == 'null') return;
    try {
      await widget.api.deleteDesignRule(id);
      if (!mounted) return;
      _toast('Assignment removed');
      await _loadRules();
      await _loadAllocation();
    } on StudioApiException catch (e) {
      _toast(e.isProjectLocked
          ? 'This project is locked — raise a change request'
          : 'Could not remove the assignment: $e');
    } catch (e) {
      _toast('Could not remove the assignment: $e');
    }
  }

  Future<void> _signOff(Map<String, dynamic> p) async {
    final id = '${p['id']}';
    setState(() => _signingId = id);
    try {
      await widget.api.signOffProof(id);
      if (!mounted) return;
      _toast('Proof signed off — the project version is locked.');
      await _loadProofs();
    } catch (e) {
      _toast('Could not sign off the proof: $e');
    } finally {
      if (mounted) setState(() => _signingId = null);
    }
  }

  Future<void> _downloadPdf() async {
    final pid = _projectId;
    if (pid.isEmpty) return;
    setState(() {
      _pdfBusy = true;
      _pdfError = null;
    });
    try {
      final bytes = await widget.api.proofReadingPdf(pid, cls: _pdfClass);
      if (!mounted) return;
      final name = 'proof-reading'
          '${_pdfClass.isEmpty ? '' : '-${_pdfClass.replaceAll(RegExp(r'[^A-Za-z0-9._-]'), '-')}'}.pdf';
      final opened = await openPdfBytes(bytes, name);
      if (!mounted) return;
      setState(() => _pdfBusy = false);
      _toast(opened
          ? 'Proof reading PDF opened · ${(bytes.length / 1024).toStringAsFixed(1)} KB'
          : 'PDF fetched (${(bytes.length / 1024).toStringAsFixed(1)} KB) but this build has no PDF viewer — open it on the web app');
    } on StudioApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _pdfError = e.isClassScope
            ? 'This class is not in your scope ($e)'
            : 'Could not build the proof reading PDF: $e';
        _pdfBusy = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _pdfError = 'Could not build the proof reading PDF (GET /school/proof-reading/:id/pdf). $e';
        _pdfBusy = false;
      });
    }
  }

  Future<void> _lock() async {
    final pid = _projectId;
    if (pid.isEmpty) return;
    setState(() {
      _locking = true;
      _gateFailing = const [];
      _gateError = null;
    });
    try {
      final res = await widget.api.lockDesignProject(
        pid,
        source: _confirm.contains('source'),
        photos: _confirm.contains('photos'),
        layout: _confirm.contains('layout'),
      );
      if (!mounted) return;
      final v = res['version'];
      setState(() {
        _lockedVersion = v is num ? v.toInt() : 1;
        _locking = false;
      });
      _toast('Project proof locked · v${_lockedVersion ?? 1}');
      await _loadProjects();
      await _loadHistory();
    } on StudioApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _gateFailing = e.isLockGateFailed ? e.failing : const [];
        _gateError = e.toString();
        _locking = false;
      });
      if (e.isLockGateFailed) {
        await _loadValidation();
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _gateError = 'Could not lock the project (POST /school/design-projects/:id/lock). $e';
        _locking = false;
      });
    }
  }

  Future<void> _raiseChange() async {
    final pid = _projectId;
    final reason = _crReason.text.trim();
    if (pid.isEmpty) return;
    if (reason.length < 3) {
      _toast('Describe the change (min 3 characters)');
      return;
    }
    setState(() => _raisingChange = true);
    try {
      await widget.api.raiseDesignChange(
        projectId: pid,
        designId: _selectedDesignId,
        reason: '$_crType · $reason',
      );
      if (!mounted) return;
      _crReason.clear();
      _toast('Change request submitted');
      await _loadChanges();
      await _loadHistory();
    } on StudioApiException catch (e) {
      _toast('Could not submit the change request: $e');
    } catch (e) {
      _toast('Could not submit the change request: $e');
    } finally {
      if (mounted) setState(() => _raisingChange = false);
    }
  }

  Future<void> _decideChange(Map<String, dynamic> c, String decision) async {
    final id = '${c['id']}';
    if (id.isEmpty || id == 'null') return;
    setState(() => _decidingId = id);
    try {
      await widget.api.decideDesignChange(id, decision);
      if (!mounted) return;
      _toast(decision == 'approve' ? 'Change approved' : 'Change rejected');
      await _loadChanges();
      await _loadHistory();
      await _loadDesigns();
    } on StudioApiException catch (e) {
      _toast('Could not decide this change: $e');
    } catch (e) {
      _toast('Could not decide this change: $e');
    } finally {
      if (mounted) setState(() => _decidingId = null);
    }
  }

  // ── build ──────────────────────────────────────────────────────────────
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead(
          'Design & Proof Studio',
          marginTop: 0,
          trailing: StatusChip(
            _locked ? 'Locked · v${_lockedVersionOf ?? 1}.0' : 'Draft',
            tone: _locked ? PillTone.ok : PillTone.neutral,
            dot: true,
          ),
        ),
        Text(
          'Configure ID-card designs, assign them by Form Setting data, review '
          'proofs and approve one authoritative project version.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 12),
        _progressBar(cs),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < _steps.length; i++) ...[
                ChoiceChip(
                  avatar: Icon(_steps[i].$3, size: 18),
                  label: Text(_steps[i].$2),
                  selected: _step == i,
                  onSelected: (_) => _go(i),
                ),
                const SizedBox(width: 8),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_project != null && _step > 0) _projectBanner(cs),
        switch (_steps[_step].$1) {
          'projects' => _projectsStep(cs),
          'designs' => _designsStep(cs),
          'instances' => _instancesStep(cs),
          'rules' => _rulesStep(cs),
          'allocation' => _allocationStep(cs),
          'validation' => _validationStep(cs),
          'proofs' => _proofsStep(cs),
          'approval' => _approvalStep(cs),
          'changes' => _changesStep(cs),
          'history' => _historyStep(cs),
          _ => const SizedBox.shrink(),
        },
      ],
    );
  }

  Widget _projectBanner(ColorScheme cs) {
    final p = _project!;
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: cs.secondaryContainer,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          Icon(Icons.folder_open_outlined, size: 16, color: cs.onSecondaryContainer),
          const SizedBox(width: 8),
          Expanded(
            child: Text('Project · ${_s(p['name'])}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    fontWeight: FontWeight.w700,
                    color: cs.onSecondaryContainer)),
          ),
          if (_locked) const PrPill('Locked', tone: PillTone.ok),
        ],
      ),
    );
  }

  /// Prototype `PR_stuSteps()`: numbered 8-step indicator, done / current / todo.
  Widget _progressBar(ColorScheme cs) {
    final curId = _steps[_step].$1;
    final idx = _progress.indexWhere((p) => p.$2 == curId);
    final chips = <Widget>[];
    for (var i = 0; i < _progress.length; i++) {
      final done = idx >= 0 && i < idx;
      final cur = idx >= 0 && i == idx;
      if (i > 0) chips.add(Container(width: 12, height: 1, color: cs.outlineVariant));
      chips.add(Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: cur
              ? cs.primaryContainer
              : done
                  ? cs.secondaryContainer
                  : cs.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          children: [
            Text('${i + 1}',
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    fontWeight: FontWeight.w700,
                    color: cur ? cs.onPrimaryContainer : cs.onSurfaceVariant)),
            const SizedBox(width: 6),
            Text(_progress[i].$1,
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    fontWeight: cur ? FontWeight.w700 : FontWeight.w500,
                    color: cur ? cs.onPrimaryContainer : cs.onSurfaceVariant)),
          ],
        ),
      ));
    }
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(children: chips),
    );
  }

  // ── 1 · PROJECT (prototype :2059) ──────────────────────────────────────
  Widget _projectsStep(ColorScheme cs) {
    if (_projectsLoading) return const PrSkeletonList();
    if (_projectsError != null) {
      return PrError(message: _projectsError!, onRetry: _loadProjects);
    }
    final list = _projects ?? const <Map<String, dynamic>>[];
    if (list.isEmpty) {
      return const PrEmpty(
        icon: Icons.assignment_outlined,
        title: 'No design projects yet',
        sub: 'A design project appears here once a card project is created for '
            'your school.',
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < list.length; i++) ...[
          _projectCard(cs, list[i], i),
          const SizedBox(height: 10),
        ],
        Text(
          'Select the project you want to design, assign and approve. Each '
          'project keeps its own designs, assignment rules and locked versions.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
        ),
      ],
    );
  }

  Widget _projectCard(ColorScheme cs, Map<String, dynamic> p, int i) {
    final selected = i == _selectedProject.clamp(0, (_projects?.length ?? 1) - 1);
    final locked = p['locked'] == true;
    return Container(
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
            color: selected ? cs.primary : cs.outlineVariant,
            width: selected ? 2 : 1),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                    color: M3Vibrant.container(cs, i),
                    borderRadius: BorderRadius.circular(13)),
                child: Icon(Icons.assignment_outlined,
                    color: M3Vibrant.onContainer(cs, i)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(_s(p['name']),
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
              ),
              if (selected) const PrPill('Selected', tone: PillTone.ok),
            ],
          ),
          const SizedBox(height: 6),
          Text(_s(p['scope']),
              style:
                  TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              PrPill('${_s(p['designCount'])} designs'),
              PrPill(_s(p['status'])),
              PrPill('Due ${_date(p['due'])}'),
              if (locked) const PrPill('Locked', tone: PillTone.ok),
            ],
          ),
          const SizedBox(height: 10),
          Text('Estimated volume · ${_s(p['stat'])}',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          PrActionChip(
            selected ? 'Continue to designs →' : 'Select project',
            icon: Icons.arrow_forward_outlined,
            filled: selected,
            onTap: () => _pickProject(i),
          ),
        ],
      ),
    );
  }

  // ── 2 · DESIGN LIBRARY (prototype :2079) + LIVE PREVIEW ────────────────
  Widget _designsStep(ColorScheme cs) {
    if (_designsLoading) return const PrSkeletonList();
    if (_designsError != null) {
      return PrError(message: _designsError!, onRetry: _loadDesigns);
    }
    final list = _designs ?? const <Map<String, dynamic>>[];
    final sel = list.where((d) => '${d['id']}' == _selectedDesignId).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.palette_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Design library',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill('${sel.length} selected',
                    tone: sel.isEmpty ? PillTone.warn : PillTone.ok),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'There is no default design. One design is selected per project and '
              'applies to the whole school (tenant); a student who does not match '
              'exactly one assignment keeps the selection, and a student matching '
              'two rules is a conflict.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ],
        ),
        const SizedBox(height: 10),
        _previewCard(cs, sel.isEmpty ? null : sel.first),
        const SizedBox(height: 10),
        if (list.isEmpty)
          const PrEmpty(
            icon: Icons.palette_outlined,
            title: 'No designs in the catalog',
            sub: 'The school design catalog (GET /school/designs) returned no '
                'design.',
          ),
        for (final d in list) ...[
          _designTile(cs, d),
          const SizedBox(height: 10),
        ],
        Text(
          'Selection is tenant-wide (PUT /school/design-selection) and audited. A '
          'locked project is immutable — raise a change request instead.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
        ),
      ],
    );
  }

  Widget _designTile(ColorScheme cs, Map<String, dynamic> d) {
    final isSel = '${d['id']}' == _selectedDesignId;
    final color = _hex('${d['color'] ?? ''}', cs.primary);
    return Container(
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
            color: isSel ? cs.primary : cs.outlineVariant,
            width: isSel ? 2 : 1),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _cardMock(cs,
                  designName: _s(d['name']),
                  band: color,
                  payload: isSel ? _payload : null),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(_s(d['name']),
                              style: TextStyle(
                                  fontSize: M3Type.listTitle,
                                  fontWeight: FontWeight.w700,
                                  color: cs.onSurface)),
                        ),
                        const SizedBox(width: 6),
                        PrPill(_s(d['cat'])),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(_s(d['desc']),
                        style: TextStyle(
                            fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 8),
                    PrPill('Colour ${_s(d['color'])}'),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          PrActionChip(
            _selectingId == '${d['id']}'
                ? 'Selecting…'
                : (isSel ? '✓ Selected' : 'Select'),
            icon: isSel ? Icons.check_circle_outline : Icons.touch_app_outlined,
            filled: !isSel,
            onTap: _selectingId != null || _locked ? null : () => _selectDesign(d),
          ),
          if (isSel) ...[
            const SizedBox(height: 6),
            Text(
              'Applies to the whole school (tenant) — not one class. Rules below '
              'refine it per student.',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
            ),
          ],
        ],
      ),
    );
  }

  /// The owner's variable-data preview: a real `card-payload` for a real
  /// student, Student / Parent toggle, `—` for a missing value and a
  /// PHOTO MISSING placeholder.
  Widget _previewCard(ColorScheme cs, Map<String, dynamic>? design) {
    final band = design == null
        ? cs.outlineVariant
        : _hex('${design['color'] ?? ''}', cs.primary);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Icon(Icons.badge_outlined, size: 20, color: cs.primary),
            const SizedBox(width: 8),
            Expanded(
              child: Text('Live card preview',
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
          ],
        ),
        const SizedBox(height: 8),
        PrSegTabs(
          tabs: const ['Student card', 'Parent card'],
          selected: _previewKind == 'student' ? 0 : 1,
          onSelect: (i) =>
              setState(() => _previewKind = i == 0 ? 'student' : 'parent'),
        ),
        const SizedBox(height: 6),
        Text(
          'Variable data from GET /school/students/:id/card-payload — only the '
          'fields your Form Settings show. A missing value renders —.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 12),
        if (_payloadLoading)
          const PrSkeletonList(rows: 1)
        else if (_payloadError != null)
          PrError(message: _payloadError!, onRetry: () {
            final id = _payloadStudentId;
            if (id != null) _loadPayload(id);
          })
        else if (_payload == null)
          Text(
            'No student on this project yet, so there is no variable data to '
            'preview.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          )
        else
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _cardMock(cs,
                  designName: _s(design?['name'] ?? '—'),
                  band: band,
                  payload: _payload,
                  parent: _previewKind == 'parent'),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final f in _previewFields())
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text('${f.$1}',
                                  style: TextStyle(
                                      fontSize: M3Type.tiny,
                                      color: cs.onSurfaceVariant)),
                            ),
                            Expanded(
                              child: Text('${f.$2}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                      fontSize: M3Type.tiny,
                                      fontWeight: FontWeight.w600,
                                      color: cs.onSurface)),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
      ],
    );
  }

  /// The (label, value) pairs the preview lists: the student identity fields,
  /// or the guardian fields for the Parent card. Only `show:true` fields are in
  /// the payload at all (the server filters), so nothing hidden leaks here.
  List<(String, String)> _previewFields() {
    final p = _payload;
    if (p == null) return const [];
    final fields = <Map<String, dynamic>>[
      for (final f in (p['fields'] as List? ?? const []))
        if (f is Map) Map<String, dynamic>.from(f),
    ];
    String val(String key) {
      for (final f in fields) {
        if ('${f['key']}' == key) return _s(f['value']);
      }
      return '—';
    }

    if (_previewKind == 'parent') {
      const guardian = [
        'father',
        'mother',
        'guardian',
        'guardian_name',
        'pphone',
        'parent_phone',
        'father_wa',
      ];
      final out = <(String, String)>[];
      for (final f in fields) {
        final k = '${f['key']}';
        if (guardian.contains(k)) out.add(('${f['label'] ?? k}', _s(f['value'])));
      }
      if (out.isEmpty) out.add(('Guardian fields', '—'));
      return out;
    }
    return [
      ('Student', val('name')),
      ('Admission No', val('admno')),
      ('Class & section', val('cls')),
      ('Roll No', val('rollNo')),
      ('Gender', val('gender')),
      ('Blood group', val('blood')),
      ('Photo', val('photo') == '—' ? 'PHOTO MISSING' : 'Present'),
    ];
  }

  /// The prototype's `.id-mock` (:1651): 104 × 158, radius 10, a 22px colour
  /// band carrying the design name, a 34 × 40 photo tile and value lines.
  Widget _cardMock(
    ColorScheme cs, {
    required String designName,
    required Color band,
    Map<String, dynamic>? payload,
    bool parent = false,
  }) {
    final fields = <Map<String, dynamic>>[
      for (final f in (payload?['fields'] as List? ?? const []))
        if (f is Map) Map<String, dynamic>.from(f),
    ];
    String val(String key) {
      for (final f in fields) {
        if ('${f['key']}' == key) return _s(f['value']);
      }
      return '—';
    }

    final photo = val('photo');
    final hasPhoto = photo != '—';
    final name = parent
        ? (() {
            for (final k in const ['father', 'mother', 'guardian', 'guardian_name']) {
              final v = val(k);
              if (v != '—') return v;
            }
            return '—';
          })()
        : val('name');
    final line2 = parent ? 'Guardian' : val('cls');
    final line3 = parent ? val('pphone') : 'Adm ${val('admno')}';
    return Container(
      width: 104,
      constraints: const BoxConstraints(minHeight: 158),
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            height: 22,
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: 3),
            decoration: BoxDecoration(
                color: band, borderRadius: BorderRadius.circular(5)),
            child: Text(designName.toUpperCase(),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: const TextStyle(
                    fontSize: 7,
                    fontWeight: FontWeight.w900,
                    color: Colors.white)),
          ),
          const SizedBox(height: 6),
          Center(
            child: Container(
              width: 34,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                  color: cs.surfaceContainerHigh,
                  borderRadius: BorderRadius.circular(4)),
              child: Text(hasPhoto ? 'PHOTO' : 'PHOTO\nMISSING',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      fontSize: 5.5,
                      height: 1.1,
                      fontWeight: FontWeight.w700,
                      color: hasPhoto ? cs.onSurfaceVariant : cs.error)),
            ),
          ),
          const SizedBox(height: 6),
          Text(name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: 8,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface)),
          const SizedBox(height: 3),
          Text(line2,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 6.5, color: cs.onSurfaceVariant)),
          Text(line3,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 6.5, color: cs.onSurfaceVariant)),
          const SizedBox(height: 6),
          Container(
            height: 4,
            decoration: BoxDecoration(
                color: cs.surfaceContainerHigh,
                borderRadius: BorderRadius.circular(3)),
          ),
        ],
      ),
    );
  }

  // ── 3 · INSTANCES (prototype :2153) ────────────────────────────────────
  Widget _instancesStep(ColorScheme cs) {
    if (_allocLoading && _alloc == null) return const PrSkeletonList();
    if (_allocError != null) {
      return PrError(message: _allocError!, onRetry: _loadAllocation);
    }
    final alloc = _alloc ?? const <Map<String, dynamic>>[];
    final rules = _rules ?? const <Map<String, dynamic>>[];
    final designs = _designs ?? const <Map<String, dynamic>>[];
    // An instance exists for every design this project actually uses: the
    // tenant-wide selection plus any design a rule points at.
    final used = <String>{
      if ((_selectedDesignId ?? '').isNotEmpty) _selectedDesignId!,
      for (final r in rules)
        if ('${r['designId']}' != 'null') '${r['designId']}',
    };
    if (used.isEmpty) {
      return const PrEmpty(
        icon: Icons.grid_view_outlined,
        title: 'No instances yet',
        sub: 'Select a design in the Design library to create a W-06 project '
            'instance.',
      );
    }
    String designName(String id) {
      for (final d in designs) {
        if ('${d['id']}' == id) return _s(d['name']);
      }
      return '—';
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.grid_view_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('W-06 · Project instances',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill('${used.length} instances'),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Each instance is an independent snapshot of a master revision. The '
              'counts below are computed from this project\'s real allocation '
              '(GET /school/design-allocation) and its saved rules — the school '
              'API does not expose a per-instance read yet.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ],
        ),
        const SizedBox(height: 10),
        for (var i = 0; i < used.length; i++) ...[
          () {
            final id = used.elementAt(i);
            final mine = alloc.where((a) => '${a['designId']}' == id).toList();
            final conflicts = alloc.where((a) => '${a['source']}' == 'Conflict').length;
            final unassigned =
                alloc.where((a) => '${a['designId']}' == 'null' || '${a['designId']}'.isEmpty).length;
            final myRules = rules.where((r) => '${r['designId']}' == id).length;
            return SectionCard(
              flat: false,
              padding: const EdgeInsets.all(16),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text('INST-0${i + 1} · ${designName(id)}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                    ),
                    PrPill(_locked ? 'Locked' : (myRules > 0 ? 'Proof Pending' : 'Draft'),
                        tone: _locked
                            ? PillTone.ok
                            : (myRules > 0 ? PillTone.warn : PillTone.neutral)),
                  ],
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    PrPill('Master · ${designName(id)} · rev —'),
                    PrPill('→ Instance INST-0${i + 1} · rev —'),
                    PrPill('${_fsFields.isEmpty ? '—' : _fsFields.length} mapped fields'),
                    PrPill('$myRules rules'),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: _stat(cs, '${mine.length}', 'Assigned')),
                    Expanded(child: _stat(cs, '$unassigned', 'Unassigned')),
                    Expanded(child: _stat(cs, '$conflicts', 'Conflicts')),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  'Independent snapshot — master edits never change this instance. '
                  'A proof locks only when the rule set is complete and there are '
                  'zero conflicts (PRS).',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
                ),
              ],
            );
          }(),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _stat(ColorScheme cs, String value, String label) {
    return Container(
      margin: const EdgeInsets.only(right: 8),
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 12),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(value,
              style: TextStyle(
                  fontSize: 20, fontWeight: FontWeight.w600, color: cs.onSurface)),
          Text(label,
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  // ── 4 · ASSIGNMENTS (prototype :2218) ──────────────────────────────────
  Widget _rulesStep(ColorScheme cs) {
    if (_rulesLoading && _rules == null) return const PrSkeletonList();
    if (_rulesError != null) {
      return PrError(message: _rulesError!, onRetry: _loadRules);
    }
    final rules = _rules ?? const <Map<String, dynamic>>[];
    final designs = _designs ?? const <Map<String, dynamic>>[];
    final selDesign = designs.where((d) => '${d['id']}' == _selectedDesignId).toList();
    String designName(String id) {
      for (final d in designs) {
        if ('${d['id']}' == id) return _s(d['name']);
      }
      return '—';
    }

    final field = _fsFields.where((f) => '${f['key']}' == _draftField).toList();
    final options = field.isEmpty ? const <String>[] : (field.first['options'] as List);
    final needsValues = _draftOp == 'in' || _draftOp == 'eq' || _draftOp == 'neq';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.rule_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Create a design assignment',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                const PrPill('Single-field', tone: PillTone.ok),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'One condition controls one design outcome. No priority; overlapping '
              'rules are conflicts, never silently resolved.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 12),
            if (selDesign.isEmpty)
              Text(
                'Select a design in the Design library first.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
              )
            else ...[
              _fieldLabel(cs, '1 · Design'),
              DropdownButtonFormField<String>(
                key: const Key('rule-design'),
                value: _draftDesign.isEmpty ? '${selDesign.first['id']}' : _draftDesign,
                decoration: _dec(cs),
                items: [
                  for (final d in selDesign)
                    DropdownMenuItem(
                        value: '${d['id']}', child: Text(_s(d['name']))),
                ],
                onChanged: (v) => setState(() => _draftDesign = v ?? ''),
              ),
              const SizedBox(height: 10),
              _fieldLabel(cs, '2 · Form Setting field'),
              DropdownButtonFormField<String>(
                key: const Key('rule-field'),
                value: _draftField.isEmpty ? null : _draftField,
                decoration: _dec(cs),
                items: [
                  for (final f in _fsFields)
                    DropdownMenuItem(
                      value: '${f['key']}',
                      child: Text(
                          '${f['label']}${f['show'] == true ? '' : ' (hidden)'}',
                          overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (v) => setState(() {
                  _draftField = v ?? '';
                  _draftValues.clear();
                }),
              ),
              const SizedBox(height: 10),
              _fieldLabel(cs, '3 · Operator'),
              DropdownButtonFormField<String>(
                key: const Key('rule-op'),
                value: _draftOp,
                decoration: _dec(cs),
                items: [
                  for (final o in _ops)
                    DropdownMenuItem(value: o.$1, child: Text(o.$2)),
                ],
                onChanged: (v) => setState(() {
                  _draftOp = v ?? 'in';
                  if (_draftOp == 'eq' || _draftOp == 'neq') {
                    if (_draftValues.length > 1) {
                      _draftValues.removeRange(1, _draftValues.length);
                    }
                  }
                }),
              ),
              const SizedBox(height: 10),
              _fieldLabel(cs, '4 · Values'),
              if (!needsValues)
                Text('No value needed for this operator.',
                    style:
                        TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
              else ...[
                if (options.isEmpty)
                  Text(
                    'This field has no fixed option list in Form Settings — type '
                    'the exact value.',
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
                  ),
                const SizedBox(height: 4),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    for (final o in options)
                      ChoiceChip(
                        label: Text(o),
                        selected: _draftValues.contains(o),
                        onSelected: (_) => setState(() {
                          if (_draftOp == 'eq' || _draftOp == 'neq') {
                            _draftValues
                              ..clear()
                              ..add(o);
                          } else if (_draftValues.contains(o)) {
                            _draftValues.remove(o);
                          } else {
                            _draftValues.add(o);
                          }
                        }),
                      ),
                    for (final v in _draftValues.where((v) => !options.contains(v)))
                      ChoiceChip(
                        label: Text(v),
                        selected: true,
                        onSelected: (_) => setState(() => _draftValues.remove(v)),
                      ),
                  ],
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        key: const Key('rule-value-input'),
                        controller: _valueCtl,
                        decoration: _dec(cs).copyWith(hintText: 'Value (e.g. 10-A)'),
                        onSubmitted: (v) => _addDraftValue(v),
                      ),
                    ),
                    const SizedBox(width: 8),
                    PrActionChip('Add', onTap: () => _addDraftValue(_valueCtl.text)),
                  ],
                ),
              ],
              const SizedBox(height: 12),
              PrActionChip(
                _savingRule ? 'Saving…' : 'Save assignment',
                icon: Icons.save_outlined,
                filled: true,
                onTap: _savingRule || _locked ? null : _saveRule,
              ),
            ],
          ],
        ),
        const SizedBox(height: 10),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.list_alt_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Saved assignments',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill('${rules.length} rules'),
              ],
            ),
            const SizedBox(height: 6),
            if (rules.isEmpty)
              Text('No assignments saved yet.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              for (final r in rules)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Icon(Icons.assignment_outlined, size: 18, color: cs.primary),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(designName('${r['designId']}'),
                                style: TextStyle(
                                    fontSize: M3Type.listSub,
                                    fontWeight: FontWeight.w600,
                                    color: cs.onSurface)),
                            Text(
                              '${_s(r['field'])} · ${_opLabel('${r['op']}')} · '
                              '${(r['values'] as List? ?? const []).isEmpty ? '—' : (r['values'] as List).join(', ')}',
                              style: TextStyle(
                                  fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: 'Remove rule',
                        icon: const Icon(Icons.delete_outline, size: 18),
                        onPressed: _locked ? null : () => _deleteRule(r),
                      ),
                    ],
                  ),
                ),
          ],
        ),
      ],
    );
  }

  void _addDraftValue(String raw) {
    final v = raw.trim();
    if (v.isEmpty) return;
    setState(() {
      if (_draftOp == 'eq' || _draftOp == 'neq') {
        _draftValues
          ..clear()
          ..add(v);
      } else if (!_draftValues.contains(v)) {
        _draftValues.add(v);
      }
      _valueCtl.clear();
    });
  }

  Widget _fieldLabel(ColorScheme cs, String text) => Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: Text(text,
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      );

  InputDecoration _dec(ColorScheme cs) => InputDecoration(
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      );

  // ── 5 · ALLOCATION (prototype :2254) ───────────────────────────────────
  Widget _allocationStep(ColorScheme cs) {
    if (_allocLoading && _alloc == null) return const PrSkeletonList();
    if (_allocError != null) {
      return PrError(message: _allocError!, onRetry: _loadAllocation);
    }
    final all = _alloc ?? const <Map<String, dynamic>>[];
    final classes = <String>{
      for (final a in all)
        if ('${a['class']}' != 'null' && '${a['class']}'.trim().isNotEmpty) '${a['class']}',
    }.toList()
      ..sort();
    final rows = _allocClass.isEmpty
        ? all
        : all.where((a) => '${a['class']}' == _allocClass).toList();
    final rules = _rules ?? const <Map<String, dynamic>>[];
    final matched = rows.where((a) => '${a['source']}' == 'Rule').length;
    final conflicts = rows.where((a) => '${a['source']}' == 'Conflict').length;
    final unassigned = rows
        .where((a) =>
            '${a['source']}' != 'Conflict' &&
            ('${a['designId']}' == 'null' || '${a['designId']}'.isEmpty))
        .length;

    String ruleText(String id) {
      for (final r in rules) {
        if ('${r['id']}' == id) {
          final vals = (r['values'] as List? ?? const []);
          return '${_s(r['field'])} ${_opLabel('${r['op']}')} '
              '${vals.isEmpty ? '' : vals.join(', ')}'.trim();
        }
      }
      return 'rule $id';
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Expanded(child: _stat(cs, '$matched', 'Rule matched')),
                Expanded(child: _stat(cs, '$conflicts', 'Conflicts')),
                Expanded(child: _stat(cs, '$unassigned', 'Unassigned')),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              'Every student gets exactly one design: a single matching rule, '
              'otherwise the project\'s tenant-wide selection. Two rules = Conflict '
              '(both shown). Live from GET /school/design-allocation.',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            ChoiceChip(
              label: const Text('All'),
              selected: _allocClass.isEmpty,
              onSelected: (_) => setState(() => _allocClass = ''),
            ),
            for (final c in classes)
              ChoiceChip(
                label: Text(c),
                selected: _allocClass == c,
                onSelected: (_) => setState(() => _allocClass = c),
              ),
          ],
        ),
        const SizedBox(height: 10),
        if (rows.isEmpty)
          const PrEmpty(
            icon: Icons.account_tree_outlined,
            title: 'No allocation rows',
            sub: 'The allocation register returned no student for this project.',
          ),
        for (final a in rows) ...[
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: cs.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: cs.outlineVariant),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(_s(a['name']),
                              style: TextStyle(
                                  fontSize: M3Type.listSub,
                                  fontWeight: FontWeight.w600,
                                  color: cs.onSurface)),
                          Text('${_s(a['admno'])} · ${_s(a['class'])}',
                              style: TextStyle(
                                  fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                    PrPill(_allocationLabel(a),
                        tone: _allocationTone(a)),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  '${a['source']}' == 'Conflict'
                      ? 'Multiple designs'
                      : _s(a['designName']),
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurface),
                ),
                if ('${a['source']}' == 'Conflict' &&
                    (a['conflictWith'] as List? ?? const []).isNotEmpty) ...[
                  const SizedBox(height: 4),
                  for (final id in (a['conflictWith'] as List))
                    Text('• ${ruleText('$id')}',
                        style: TextStyle(fontSize: M3Type.tiny, color: cs.error)),
                ],
                if ('${a['source']}' != 'Conflict')
                  Text('source: ${_s(a['source'])}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ],
    );
  }

  static String _allocationLabel(Map<String, dynamic> a) {
    final s = '${a['source']}';
    if (s == 'Conflict') return 'Conflict';
    final id = '${a['designId']}';
    if (id == 'null' || id.isEmpty) return 'Unassigned';
    return s == 'Rule' ? 'Rule' : 'Allocated';
  }

  static PillTone _allocationTone(Map<String, dynamic> a) {
    final s = '${a['source']}';
    if (s == 'Conflict') return PillTone.err;
    final id = '${a['designId']}';
    if (id == 'null' || id.isEmpty) return PillTone.warn;
    return PillTone.ok;
  }

  // ── 6 · VALIDATION (prototype :2281) ───────────────────────────────────
  Widget _validationStep(ColorScheme cs) {
    if (_validating) return const PrSkeletonList();
    if (_validationError != null) {
      return PrError(message: _validationError!, onRetry: _loadValidation);
    }
    final checks = <Map<String, dynamic>>[
      for (final c in (_validation?['checks'] as List? ?? const []))
        if (c is Map) Map<String, dynamic>.from(c),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.fact_check_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Validation checklist',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill(
                  _validation == null
                      ? 'Not run'
                      : (_validation!['allPass'] == true ? 'All passed' : 'Pending'),
                  tone: _validation == null
                      ? PillTone.neutral
                      : (_validation!['allPass'] == true ? PillTone.ok : PillTone.err),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Computed server-side by POST /school/design-projects/:id/validate from '
              'the real roster, the rules and the Form Settings fields.',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 10),
            PrActionChip(_validating ? 'Running…' : 'Run validation',
                icon: Icons.play_arrow_outlined, onTap: _validating ? null : _loadValidation),
          ],
        ),
        const SizedBox(height: 10),
        if (checks.isEmpty)
          const PrEmpty(
            icon: Icons.fact_check_outlined,
            title: 'No validation result yet',
            sub: 'Run the validation to get the server checklist.',
          ),
        for (final c in checks) ...[
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: cs.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                  color: _gateFailing.contains('${c['key']}')
                      ? cs.error
                      : cs.outlineVariant,
                  width: _gateFailing.contains('${c['key']}') ? 2 : 1),
            ),
            child: Row(
              children: [
                Icon(c['pass'] == true ? Icons.check_circle : Icons.error_outline,
                    size: 20,
                    color: c['pass'] == true ? cs.primary : cs.error),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${c['label'] ?? c['key']}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      if (_s(c['detail']) != '—')
                        Text(_s(c['detail']),
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                PrPill(c['pass'] == true ? 'Passed' : 'Pending',
                    tone: c['pass'] == true ? PillTone.ok : PillTone.err),
              ],
            ),
          ),
        ],
      ],
    );
  }

  // ── 7 · PROOFS (prototype :2309) ───────────────────────────────────────
  Widget _proofsStep(ColorScheme cs) {
    final rows = _proofs ?? const <Map<String, dynamic>>[];
    final pending = rows.where((p) => _isPending(p['status'])).length;
    final classes = <String>{
      for (final a in (_alloc ?? const <Map<String, dynamic>>[]))
        if ('${a['class']}' != 'null' && '${a['class']}'.trim().isNotEmpty) '${a['class']}',
    }.toList()
      ..sort();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.picture_as_pdf_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Proof reading PDF',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Generated on demand from the real roster: one page per student with '
              'the design band, the photo and the Form Settings values. '
              'GET /school/proof-reading/:projectId/pdf?class=',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                ChoiceChip(
                  label: const Text('All classes'),
                  selected: _pdfClass.isEmpty,
                  onSelected: (_) => setState(() => _pdfClass = ''),
                ),
                for (final c in classes)
                  ChoiceChip(
                    label: Text(c),
                    selected: _pdfClass == c,
                    onSelected: (_) => setState(() => _pdfClass = c),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            PrActionChip(
              _pdfBusy ? 'Building PDF…' : 'Download proof reading PDF',
              icon: Icons.download_outlined,
              filled: true,
              onTap: _pdfBusy || _projectId.isEmpty ? null : _downloadPdf,
            ),
            if (_pdfError != null) ...[
              const SizedBox(height: 8),
              Text(_pdfError!,
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.error)),
            ],
          ],
        ),
        const SizedBox(height: 10),
        if (_proofsLoading && _proofs == null)
          const PrSkeletonList()
        else if (_proofsError != null)
          PrError(message: _proofsError!, onRetry: _loadProofs)
        else if (rows.isEmpty)
          const PrEmpty(
            icon: Icons.visibility_outlined,
            title: 'No proofs yet',
            sub: 'A proof appears here once the vendor generates one for a project '
                'instance. Sign-off is what locks the project version.',
          )
        else ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Icon(Icons.fact_check_outlined, size: 18, color: cs.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text('Proof queue',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ),
                  PrPill('${rows.length} total'),
                  const SizedBox(width: 6),
                  PrPill('$pending pending',
                      tone: pending == 0 ? PillTone.ok : PillTone.warn),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                'GET /school/proofs returns id, status, version and created date; the '
                'per-student proof sheet is the PDF above. Reviewing every individual '
                'proof is optional and does not block locking.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
              ),
            ],
          ),
          const SizedBox(height: 10),
          for (final p in rows) ...[
            SectionCard(
              flat: true,
              padding: const EdgeInsets.all(16),
              children: [
                Row(
                  children: [
                    Icon(Icons.description_outlined, size: 18, color: cs.primary),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text('Proof · ${_s(p['id']).split('-').first}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                    ),
                    PrPill(_s(p['status']),
                        tone: _isPending(p['status'])
                            ? PillTone.warn
                            : (_isApproved(p['status']) ? PillTone.ok : PillTone.neutral)),
                  ],
                ),
                const SizedBox(height: 8),
                PrKvTable(rows: [
                  MapEntry('Version', _s(p['version'])),
                  MapEntry('Created', _date(p['createdAt'] ?? p['created_at'])),
                  MapEntry('Student', '—'),
                  MapEntry('Design', '—'),
                ]),
                const SizedBox(height: 10),
                PrActionChip(
                  _signingId == '${p['id']}'
                      ? 'Signing off…'
                      : (_isPending(p['status']) ? 'Sign off & lock' : 'Sign off'),
                  icon: Icons.verified_outlined,
                  onTap: _signingId == null ? () => _signOff(p) : null,
                ),
              ],
            ),
            const SizedBox(height: 10),
          ],
        ],
        Text(
          'Sign-off is audited per proof (C36/C89). A project version locks only '
          'when its rule set is complete and it has zero conflicts (PRS).',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
        ),
      ],
    );
  }

  // ── 8 · APPROVE & LOCK (prototype :2339) ───────────────────────────────
  Widget _approvalStep(ColorScheme cs) {
    final checks = <Map<String, dynamic>>[
      for (final c in (_validation?['checks'] as List? ?? const []))
        if (c is Map) Map<String, dynamic>.from(c),
    ];
    final allChecksPass = checks.isNotEmpty && checks.every((c) => c['pass'] == true);
    final allConfirmed = _confirm.containsAll(const ['source', 'photos', 'layout']);
    final canLock = allChecksPass && allConfirmed && !_locked && !_locking;
    final unmet = [
      for (final c in checks)
        if (c['pass'] != true) '${c['label'] ?? c['key']}',
      if (!_confirm.contains('source')) 'Confirm source data & Form Settings',
      if (!_confirm.contains('photos')) 'Confirm student photos',
      if (!_confirm.contains('layout')) 'Confirm front/back layout',
    ];

    Widget row(String key, String label, bool pass, String detail) => Container(
          margin: const EdgeInsets.only(bottom: 6),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: _gateFailing.contains(key) ? cs.errorContainer : cs.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
                color: _gateFailing.contains(key) ? cs.error : cs.outlineVariant),
          ),
          child: Row(
            children: [
              Icon(pass ? Icons.check_circle : Icons.radio_button_unchecked,
                  size: 18, color: pass ? cs.primary : cs.onSurfaceVariant),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label,
                        style: TextStyle(
                            fontSize: M3Type.small,
                            fontWeight: FontWeight.w600,
                            color: _gateFailing.contains(key)
                                ? cs.onErrorContainer
                                : cs.onSurface)),
                    if (detail != '—')
                      Text(detail,
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              if (_gateFailing.contains(key))
                PrPill('Failed', tone: PillTone.err),
            ],
          ),
        );

    Widget confirmRow(String key, String label) {
      final on = _confirm.contains(key);
      final failing = _gateFailing.contains('confirm.$key');
      return InkWell(
        onTap: _locked
            ? null
            : () => setState(() {
                  if (on) {
                    _confirm.remove(key);
                  } else {
                    _confirm.add(key);
                  }
                }),
        child: Container(
          margin: const EdgeInsets.only(bottom: 6),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: failing ? cs.errorContainer : cs.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: failing ? cs.error : cs.outlineVariant),
          ),
          child: Row(
            children: [
              Icon(on ? Icons.check_box : Icons.check_box_outline_blank,
                  size: 20, color: on ? cs.primary : cs.onSurfaceVariant),
              const SizedBox(width: 10),
              Expanded(
                child: Text(label,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: failing ? cs.onErrorContainer : cs.onSurface)),
              ),
              if (failing) PrPill('Required', tone: PillTone.err),
            ],
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.lock_outline, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Pre-lock requirements',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill(checks.isEmpty ? 'Not checked' : (allChecksPass ? 'Met' : 'Unmet'),
                    tone: checks.isEmpty
                        ? PillTone.neutral
                        : (allChecksPass ? PillTone.ok : PillTone.err)),
              ],
            ),
            const SizedBox(height: 6),
            if (_validating)
              const PrSkeletonList(rows: 2)
            else if (checks.isEmpty)
              Text('Run the validation to see the pre-conditions.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              for (final c in checks)
                row('${c['key']}', '${c['label'] ?? c['key']}',
                    c['pass'] == true, _s(c['detail'])),
          ],
        ),
        const SizedBox(height: 10),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.verified_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Principal confirmations',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
              ],
            ),
            const SizedBox(height: 6),
            confirmRow('source', 'I confirm source data & Form Settings are correct.'),
            confirmRow('photos', 'I confirm student photos are present & suitable.'),
            confirmRow('layout', 'I confirm front/back layout & mapped fields.'),
            Text('Reviewing every individual proof is optional.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 10),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            PrActionChip(
              _locked
                  ? 'Project proof locked'
                  : (_locking ? 'Locking…' : 'Approve & lock project proof'),
              icon: Icons.lock_outline,
              filled: true,
              onTap: canLock ? _lock : null,
            ),
            if (!_locked && unmet.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                'Lock disabled — resolve first: ${unmet.take(2).join('; ')}'
                '${unmet.length > 2 ? ' +${unmet.length - 2} more' : ''}.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
              ),
            ],
            if (_gateError != null) ...[
              const SizedBox(height: 8),
              Text('Lock gate rejected by the server: $_gateError',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.error)),
            ],
            if (_locked) ...[
              const SizedBox(height: 8),
              Text('Locked. Use change requests for revisions.',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ],
          ],
        ),
      ],
    );
  }

  // ── 9 · CHANGE REQUESTS (prototype :2366) ──────────────────────────────
  Widget _changesStep(ColorScheme cs) {
    final rows = _changes ?? const <Map<String, dynamic>>[];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.edit_outlined, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Submit a change request',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'After lock, request changes instead of editing directly. The '
              'Production Manager must approve before printing.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 10),
            _fieldLabel(cs, 'What needs to change?'),
            DropdownButtonFormField<String>(
              key: const Key('cr-type'),
              value: _crType,
              decoration: _dec(cs),
              items: [
                for (final t in _crTypes) DropdownMenuItem(value: t, child: Text(t)),
              ],
              onChanged: (v) => setState(() => _crType = v ?? _crTypes.first),
            ),
            const SizedBox(height: 10),
            _fieldLabel(cs, 'Reason and details'),
            TextField(
              key: const Key('cr-reason'),
              controller: _crReason,
              maxLines: 2,
              decoration: _dec(cs).copyWith(hintText: 'Describe the required change'),
            ),
            const SizedBox(height: 10),
            PrActionChip(
              _raisingChange ? 'Submitting…' : 'Submit to Production Manager',
              icon: Icons.send_outlined,
              filled: true,
              onTap: _raisingChange || _projectId.isEmpty ? null : _raiseChange,
            ),
          ],
        ),
        const SizedBox(height: 10),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.history, size: 20, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Request history',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill('${rows.length}'),
              ],
            ),
            const SizedBox(height: 6),
            if (_changesLoading && _changes == null)
              const PrSkeletonList(rows: 2)
            else if (_changesError != null)
              PrError(message: _changesError!, onRetry: _loadChanges)
            else if (rows.isEmpty)
              Text('No change requests submitted.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              for (final c in rows) ...[
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                                'Request · ${_s(c['id']).split('-').first} · ${_s(c['status'])}',
                                style: TextStyle(
                                    fontSize: M3Type.listSub,
                                    fontWeight: FontWeight.w600,
                                    color: cs.onSurface)),
                          ),
                          PrPill(_s(c['status']), tone: _changeTone(c['status'])),
                        ],
                      ),
                      Text('${_s(c['reason'])}',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      Text(
                          '${_s(c['created_by'])} · ${_date(c['created_at'])}'
                          '${_s(c['decision_note']) == '—' ? '' : ' · ${_s(c['decision_note'])}'}',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      if (!_changeDecided(c['status']))
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Wrap(
                            spacing: 8,
                            children: [
                              PrActionChip(
                                _decidingId == '${c['id']}' ? 'Working…' : 'Approve',
                                icon: Icons.check_outlined,
                                onTap: _decidingId != null
                                    ? null
                                    : () => _decideChange(c, 'approve'),
                              ),
                              PrActionChip(
                                'Reject',
                                icon: Icons.close_outlined,
                                onTap: _decidingId != null
                                    ? null
                                    : () => _decideChange(c, 'reject'),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ],
          ],
        ),
      ],
    );
  }

  // ── 10 · VERSION HISTORY (prototype :2391) ─────────────────────────────
  Widget _historyStep(ColorScheme cs) {
    final rows = _history ?? const <Map<String, dynamic>>[];
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Icon(Icons.history, size: 20, color: cs.primary),
            const SizedBox(width: 8),
            Expanded(
              child: Text('Proof version history',
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
            PrPill('${rows.length} events'),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          'Trace design selections, assignment changes, approvals, locks and '
          'controlled revisions (GET /school/design-history).',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 10),
        if (_historyLoading && _history == null)
          const PrSkeletonList(rows: 3)
        else if (_historyError != null)
          PrError(message: _historyError!, onRetry: _loadHistory)
        else if (rows.isEmpty)
          Text(
            'No proof versions locked yet. Your draft configuration is being '
            'prepared.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          )
        else
          for (final h in rows) ...[
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.circle, size: 8, color: cs.primary),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${_s(h['action'])}',
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('${_s(h['detail'])}',
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                        Text('${_s(h['actor'])} · ${_date(h['at'])}',
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
      ],
    );
  }
}
