import 'dart:convert';
import 'dart:io';

import 'package:excel/excel.dart' hide Border, TextSpan;
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';

import '../api.dart';

/// ONE shared Bulk Upload wizard for the EdumID role app (SHARED SCREEN RULE).
///
/// Implements the approved 4-step flow for sections student/teacher/staff:
///   Upload → Match columns → Review & fix → Done
/// and calls the backend `bulk-import` endpoints (fields/preview/commit/
/// batches/skipped-report) per BULK_UPLOAD_CONTRACT.md. It is reached from the
/// role apps that already have Add permission — Principal (school_admin),
/// Owner (super_admin), Super Principal (super_principal) — one screen, no
/// per-role copies. Role + campus + vendor scope is enforced server-side.
///
/// Campus scope (server-side decision, mirrored only to hide/show the picker):
///   - school_admin (Principal)      → locked to its own campus; no selector.
///   - super_principal, super_admin  → campus selector from GET /auth/contexts
///     (the same pattern the SP campus gate uses in sp_app.dart).
/// The screen never invents a permission or endpoint; a failed field/preview/
/// commit call surfaces the server's honest error.
///
/// Client-side parsing: `.xlsx` via the `excel` package; `.csv` via a local
/// RFC-4180-ish parser (quotes + CRLF). NOTE: `.xls` (legacy binary Excel) is
/// NOT supported by the `excel` package — the picker rejects `.xls` with a
/// "save as .xlsx/.csv" message (BULK_UPLOAD_CONTRACT.md, OD-4: client-side
/// parse; the backend receives parsed rows JSON either way).
class BulkUploadScreen extends StatefulWidget {
  const BulkUploadScreen({
    super.key,
    required this.api,
    required this.section,
    required this.roleKey,
    this.initialCampusId,
  });

  final Api api;

  /// 'student' | 'teacher' | 'staff'.
  final String section;

  /// Server role key: 'school_admin' | 'super_admin' | 'super_principal'.
  final String roleKey;

  /// Pre-selected campus (e.g. the SP's current scope); null = let the user pick.
  final String? initialCampusId;

  @override
  State<BulkUploadScreen> createState() => _BulkUploadScreenState();
}

/// A school Form-Settings field (from GET /bulk-import/fields).
class _Field {
  _Field(this.key, this.label, this.required, this.type, this.synonyms);
  factory _Field.fromJson(Map<String, dynamic> j) => _Field(
        '${j['key'] ?? ''}',
        '${j['label'] ?? j['key'] ?? ''}',
        j['required'] == true,
        '${j['type'] ?? 'text'}',
        ((j['synonyms'] as List?) ?? const [])
            .map((e) => '$e')
            .toList(),
      );
  final String key;
  final String label;
  final bool required;
  final String type;
  final List<String> synonyms;
}

/// One preview row (from POST /bulk-import/preview).
class _Row {
  _Row({
    required this.i,
    required this.row,
    required this.raw,
    required this.cleaned,
    required this.status,
    required this.notes,
    required this.idDup,
  });
  factory _Row.fromJson(Map<String, dynamic> j) => _Row(
        i: (j['i'] as num?)?.toInt() ?? 0,
        row: (j['row'] as num?)?.toInt() ?? 0,
        raw: _strMap(j['raw']),
        cleaned: _strMap(j['cleaned']),
        status: '${j['status'] ?? 'ok'}',
        idDup: j['idDup'] == true,
        notes: ((j['notes'] as List?) ?? const [])
            .map((n) => (n as List).map((e) => '$e').toList())
            .toList(),
      );
  final int i;
  final int row;
  final Map<String, String> raw;
  final Map<String, String> cleaned;
  final String status; // ok | fix | dup | err
  final List<List<String>> notes; // [kind, text]
  final bool idDup;
}

Map<String, String> _strMap(dynamic v) => v is Map
    ? v.map((k, val) => MapEntry('$k', '$val'))
    : const {};

/// A selectable campus (from a /auth/contexts school membership).
class _Campus {
  _Campus(this.id, this.name, this.code);
  factory _Campus.fromMembership(Map<String, dynamic> m) => _Campus(
        '${m['contextId'] ?? ''}',
        '${m['contextName'] ?? 'Campus'}',
        '${m['schoolCode'] ?? '—'}',
      );
  final String id;
  final String name;
  final String code;
}

const _sectionLabel = {
  'student': 'Student',
  'teacher': 'Teacher',
  'staff': 'Staff',
};

const _sectionIdLabel = {
  'student': 'Admission number',
  'teacher': 'Employee ID',
  'staff': 'Employee ID',
};

class _BulkUploadScreenState extends State<BulkUploadScreen> {
  int _step = 1; // 1 upload, 2 match, 3 review, 4 done

  // ── Fields (GET /bulk-import/fields) ──────────────────────────────────
  List<_Field> _fields = const [];
  bool _fieldsLoading = false;
  String? _fieldsError;

  // ── Campus (Owner / Super Principal) ──────────────────────────────────
  List<_Campus> _campuses = const [];
  bool _campusesLoading = false;
  String? _campusesError;
  String? _campusId; // null → backend resolves from token (locked role)

  bool get _canPickCampus =>
      widget.roleKey == 'super_admin' || widget.roleKey == 'super_principal';

  // ── Parsed file ───────────────────────────────────────────────────────
  String _fileName = '';
  List<String> _headers = const [];
  List<List<String>> _rows = const []; // data rows (AOA, no header)
  String? _parseError;
  bool _parseBusy = false;

  // ── Mapping / options ─────────────────────────────────────────────────
  final Map<String, String> _mapping = {}; // sourceHeader -> fieldKey
  String _idMode = 'auto'; // 'auto' | 'file'
  String _mobileMode = 'blank'; // 'blank' | 'skip'
  String _filter = 'all'; // all | ok | fix | dup | err

  // ── Review state ──────────────────────────────────────────────────────
  List<_Row> _recs = const [];
  bool _previewLoading = false;
  String? _previewError;
  final Map<int, String> _decisions = {}; // row.i -> 'import'|'skip'
  final Set<int> _newNumber = {}; // idDup rows the user said "new number"

  // ── Commit / done ─────────────────────────────────────────────────────
  bool _commitBusy = false;
  String? _commitError;
  Map<String, dynamic>? _result; // commit response
  List<dynamic> _skipped = const [];

  @override
  void initState() {
    super.initState();
    _campusId = widget.initialCampusId;
    if (_canPickCampus) {
      _loadCampuses();
    } else {
      _loadFields();
    }
  }

  // ────────────────────────── data loaders ──────────────────────────────

  Future<void> _loadCampuses() async {
    setState(() {
      _campusesLoading = true;
      _campusesError = null;
    });
    try {
      final memberships = await widget.api.schoolContexts();
      if (!mounted) return;
      final list = [
        for (final m in memberships)
          if (m is Map && m['contextType'] == 'school')
            _Campus.fromMembership(Map<String, dynamic>.from(m)),
      ];
      setState(() {
        _campuses = list;
        _campusesLoading = false;
        // Default to the pre-selected scope, else the first campus.
        _campusId ??= (list.isNotEmpty ? list.first.id : null);
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _campusesLoading = false;
        _campusesError =
            'Could not load your campuses. Check your connection and retry.';
      });
    }
  }

  Future<void> _loadFields() async {
    setState(() {
      _fieldsLoading = true;
      _fieldsError = null;
    });
    try {
      final res =
          await widget.api.bulkImportFields(widget.section, campusId: _campusId);
      if (!mounted) return;
      final data = res['data'];
      setState(() {
        _fields = [
          for (final f in (data is List ? data : const <dynamic>[]))
            if (f is Map) _Field.fromJson(Map<String, dynamic>.from(f)),
        ];
        _fieldsLoading = false;
        _autoMap();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _fieldsLoading = false;
        _fieldsError = 'Could not load the field list. $e';
      });
    }
  }

  // ────────────────────────── file parsing ──────────────────────────────

  Future<void> _pickFile() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['csv', 'xlsx', 'xls'],
      withData: true,
    );
    if (result == null || result.files.isEmpty) return;
    final f = result.files.single;
    final bytes = f.bytes;
    if (bytes == null) {
      setState(() => _parseError = 'Could not read the file bytes.');
      return;
    }
    setState(() {
      _parseBusy = true;
      _parseError = null;
    });
    try {
      if (f.name.toLowerCase().endsWith('.csv')) {
        _setAoa(_parseCsv(utf8.decode(bytes, allowMalformed: true)), f.name);
      } else if (f.name.toLowerCase().endsWith('.xlsx')) {
        final excel = Excel.decodeBytes(bytes);
        final tables = excel.tables;
        if (tables.isEmpty) {
          setState(() => _parseError = 'The workbook has no sheets.');
        } else {
          final sheet = tables.values.first;
          final aoa = sheet.rows
              .map((r) => r.map(_cellToStr).toList())
              .toList();
          _setAoa(aoa, f.name);
        }
      } else {
        // .xls (legacy binary) — the `excel` package does not support it.
        setState(() => _parseError =
            'Legacy .xls files are not supported. Save the file as .xlsx or .csv and try again.');
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _parseError = 'Could not read the file. $e');
    } finally {
      if (mounted) setState(() => _parseBusy = false);
    }
  }

  /// RFC-4180-ish CSV split (quoted fields, escaped quotes, CRLF + LF).
  List<List<String>> _parseCsv(String text) {
    final out = <List<String>>[];
    var row = <String>[];
    final cell = StringBuffer();
    var inQuotes = false;
    var i = 0;
    while (i < text.length) {
      final ch = text[i];
      if (inQuotes) {
        if (ch == '"') {
          if (i + 1 < text.length && text[i + 1] == '"') {
            cell.write('"');
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell.write(ch);
        }
      } else {
        if (ch == '"') {
          inQuotes = true;
        } else if (ch == ',') {
          row.add(cell.toString());
          cell.clear();
        } else if (ch == '\n' || ch == '\r') {
          if (ch == '\r' && i + 1 < text.length && text[i + 1] == '\n') i++;
          row.add(cell.toString());
          cell.clear();
          out.add(row);
          row = <String>[];
        } else {
          cell.write(ch);
        }
      }
      i++;
    }
    if (cell.isNotEmpty || row.isNotEmpty) {
      row.add(cell.toString());
      out.add(row);
    }
    return out;
  }

  /// Read an excel cell as plain text. Dates become dd/mm/yyyy (matches the
  /// backend pDob); doubles lose a trailing `.0`.
  String _cellToStr(Data? c) {
    if (c == null) return '';
    final v = c.value;
    if (v == null) return '';
    if (v is IntCellValue) return v.value.toString();
    if (v is DoubleCellValue) {
      final d = v.value;
      return d == d.roundToDouble() ? d.toInt().toString() : d.toString();
    }
    if (v is DateCellValue) {
      final dd = v.day.toString().padLeft(2, '0');
      final mm = v.month.toString().padLeft(2, '0');
      return '$dd/$mm/${v.year}';
    }
    return v.toString(); // TextCellValue, FormulaCellValue, Bool, …
  }

  void _setAoa(List<List<String>> aoa, String name) {
    final nonEmpty =
        aoa.where((r) => r.any((c) => c.trim().isNotEmpty)).toList();
    if (nonEmpty.length < 2) {
      setState(() =>
          _parseError = 'The file needs a header row and at least one data row.');
      return;
    }
    final headers = nonEmpty.first.map((h) => h.trim()).toList();
    final rows = nonEmpty.skip(1).toList();
    setState(() {
      _fileName = name;
      _headers = headers;
      _rows = rows;
      _parseError = null;
      _mapping.clear();
      _autoMap();
      _decisions.clear();
      _newNumber.clear();
    });
  }

  // ────────────────────────── column auto-map ───────────────────────────

  String _norm(String s) =>
      s.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  /// Auto-match headers: exact synonym → partial longest-synonym (prototype).
  void _autoMap() {
    _mapping.clear();
    final used = <String>{};
    for (final h in _headers) {
      final n = _norm(h);
      for (final f in _fields) {
        if (!used.contains(f.key) && f.synonyms.contains(n)) {
          _mapping[h] = f.key;
          used.add(f.key);
          break;
        }
      }
    }
    for (final h in _headers) {
      if (_mapping.containsKey(h)) continue;
      final n = _norm(h);
      _Field? best;
      var bl = 0;
      for (final f in _fields) {
        if (used.contains(f.key)) continue;
        for (final s in f.synonyms) {
          if (s.length >= 4 && n.contains(s) && s.length > bl) {
            best = f;
            bl = s.length;
          }
        }
      }
      if (best != null) {
        _mapping[h] = best.key;
        used.add(best.key);
      }
    }
  }

  List<_Field> get _requiredMissing => _fields.where((f) {
        final need = f.required || (f.key == 'id' && _idMode == 'file');
        return need && !_mapping.containsValue(f.key);
      }).toList();

  // ────────────────────────── payload builders ──────────────────────────

  List<Map<String, dynamic>> _rowsPayload({bool blankNewNumberIds = false}) {
    String? idHeader;
    if (blankNewNumberIds) {
      for (final e in _mapping.entries) {
        if (e.value == 'id') idHeader = e.key;
      }
    }
    return _rows.asMap().entries.map((e) {
      final r = e.value;
      final m = <String, dynamic>{};
      for (var ci = 0; ci < _headers.length; ci++) {
        m[_headers[ci]] = ci < r.length ? r[ci] : '';
      }
      if (blankNewNumberIds &&
          idHeader != null &&
          _newNumber.contains(e.key)) {
        // "Import with new number" for a single row: blank its file id so the
        // server generates the next number for THAT row only (contract:
        // decisions[i]='import' → server issues a fresh number).
        m[idHeader] = '';
      }
      return m;
    }).toList();
  }

  Map<String, dynamic> get _optionsPayload => {
        'idMode': _idMode,
        'mobileMode': _mobileMode,
      };

  // ────────────────────────── preview / commit ──────────────────────────

  Future<void> _runPreview() async {
    if (_rows.isEmpty || _mapping.isEmpty) return;
    setState(() {
      _previewLoading = true;
      _previewError = null;
    });
    try {
      final res = await widget.api.bulkImportPreview({
        'section': widget.section,
        if (_canPickCampus && _campusId != null) 'campusId': _campusId,
        'rows': _rowsPayload(),
        'mapping': _mapping,
        'options': _optionsPayload,
      });
      if (!mounted) return;
      final data = res['data'];
      final rows = data is Map ? data['rows'] : null;
      setState(() {
        _recs = [
          for (final r in (rows is List ? rows : const <dynamic>[]))
            if (r is Map) _Row.fromJson(Map<String, dynamic>.from(r)),
        ];
        _decisions.clear();
        _newNumber.clear();
        _previewLoading = false;
        _filter = 'all';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _previewLoading = false;
        _previewError = 'Could not check your data. $e';
      });
    }
  }

  String _decisionFor(_Row r) =>
      _decisions[r.i] ?? (r.status == 'err' || r.status == 'dup' ? 'skip' : 'import');

  int get _importCount =>
      _recs.where((r) => _decisionFor(r) == 'import').length;

  Future<void> _commit() async {
    if (_recs.isEmpty) return;
    setState(() {
      _commitBusy = true;
      _commitError = null;
    });
    final decisions = <int, String>{
      for (final r in _recs) r.i: _decisionFor(r),
    };
    try {
      final res = await widget.api.bulkImportCommit({
        'section': widget.section,
        if (_canPickCampus && _campusId != null) 'campusId': _campusId,
        'rows': _rowsPayload(blankNewNumberIds: true),
        'mapping': _mapping,
        'options': _optionsPayload,
        'decisions': decisions,
        'idempotencyKey':
            'bulk-${widget.section}-${DateTime.now().millisecondsSinceEpoch}',
      });
      if (!mounted) return;
      setState(() {
        _result = res['data'] is Map
            ? Map<String, dynamic>.from(res['data'])
            : const {};
        _skipped = (res['skipped'] is List) ? res['skipped'] : const [];
        _commitBusy = false;
        _step = 4;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _commitBusy = false;
        _commitError = 'Import failed. $e';
      });
    }
  }

  // ────────────────────────── download / share ──────────────────────────

  Future<void> _shareCsv(String csv, String name) async {
    try {
      final f = File(
          '${Directory.systemTemp.path}/$name');
      await f.writeAsString(csv);
      if (!mounted) return;
      await Share.shareXFiles([XFile(f.path)],
          text: '$_sectionLabel[${widget.section}] bulk upload');
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open the share sheet.')),
      );
    }
  }

  Future<void> _downloadTemplate() async {
    final header = _fields.map((f) => f.label).join(',');
    await _shareCsv('$header\n', 'edumid-${widget.section}-template.csv');
  }

  Future<void> _downloadSkipped() async {
    final batchId = '${(_result?['id'] ?? '')}';
    if (batchId.isEmpty) return;
    try {
      final csv = await widget.api.bulkImportSkippedReport(batchId);
      await _shareCsv(csv, 'bulk-import-skipped-$batchId.csv');
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not download the skipped report. $e')),
      );
    }
  }

  void _reset() {
    setState(() {
      _step = 1;
      _fileName = '';
      _headers = const [];
      _rows = const [];
      _parseError = null;
      _mapping.clear();
      _recs = const [];
      _decisions.clear();
      _newNumber.clear();
      _filter = 'all';
      _result = null;
      _skipped = const [];
      _commitError = null;
      _previewError = null;
    });
  }

  // ────────────────────────────── UI ────────────────────────────────────

  String get _title =>
      '${_sectionLabel[widget.section] ?? widget.section} · Bulk upload';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: Text(_title),
        actions: [
          if (_step < 4)
            IconButton(
              tooltip: 'Restart',
              icon: const Icon(Icons.restart_alt),
              onPressed: _reset,
            ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            _stepBar(cs),
            const Divider(height: 1),
            Expanded(
              child: switch (_step) {
                1 => _uploadStep(cs),
                2 => _matchStep(cs),
                3 => _reviewStep(cs),
                _ => _doneStep(cs),
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _stepBar(ColorScheme cs) {
    const steps = ['Upload file', 'Match columns', 'Review and fix', 'Done'];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Row(
        children: [
          for (var i = 0; i < steps.length; i++) ...[
            if (i > 0)
              Expanded(
                child: Container(
                  height: 2,
                  color: _step > i + 1 ? cs.primary : cs.outlineVariant,
                ),
              ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Column(
                children: [
                  CircleAvatar(
                    radius: 12,
                    backgroundColor: _step >= i + 1
                        ? cs.primary
                        : cs.surfaceContainerHighest,
                    child: Text(
                      _step > i + 1 ? '✓' : '${i + 1}',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: _step >= i + 1
                            ? cs.onPrimary
                            : cs.onSurfaceVariant,
                      ),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    steps[i],
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight:
                          _step == i + 1 ? FontWeight.w600 : FontWeight.w400,
                      color: _step == i + 1
                          ? cs.primary
                          : cs.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _card(ColorScheme cs, List<Widget> children) => Card(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: children,
          ),
        ),
      );

  Widget _mute(ColorScheme cs, String s) => Text(
        s,
        style: TextStyle(
            fontSize: 12.5, color: cs.onSurfaceVariant),
      );

  // ── Step 1: Upload ────────────────────────────────────────────────────

  Widget _uploadStep(ColorScheme cs) {
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        if (_canPickCampus) ...[
          _card(cs, [
            Text('Campus', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
            const SizedBox(height: 8),
            if (_campusesLoading)
              const Center(
                  child: Padding(
                padding: EdgeInsets.all(12),
                child: CircularProgressIndicator(),
              ))
            else if (_campusesError != null)
              _errorBox(cs, _campusesError!, retry: _loadCampuses)
            else if (_campuses.isEmpty)
              _mute(
                  cs,
                  'No campuses were returned for your account (GET /auth/contexts). '
                  'The server will use your token campus.')
            else
              DropdownButtonFormField<String>(
                value: _campuses.any((c) => c.id == _campusId)
                    ? _campusId
                    : null,
                isExpanded: true,
                decoration: const InputDecoration(
                  border: OutlineInputBorder(),
                  contentPadding:
                      EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                ),
                items: [
                  for (final c in _campuses)
                    DropdownMenuItem(
                        value: c.id,
                        child: Text('${c.name} (${c.code})')),
                ],
                onChanged: (v) {
                  if (v == null) return;
                  setState(() => _campusId = v);
                  // Re-fetch fields for the new campus' Form Settings.
                  _loadFields();
                },
              ),
          ]),
        ],
        _card(cs, [
          Text('Upload file',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
          const SizedBox(height: 4),
          _mute(cs,
              'CSV or Excel (.xlsx). One row per ${(_sectionLabel[widget.section] ?? widget.section).toLowerCase()}.'),
          const SizedBox(height: 12),
          _dropZone(cs),
          if (_parseBusy)
            const Padding(
              padding: EdgeInsets.only(top: 12),
              child: Center(child: CircularProgressIndicator()),
            ),
          if (_parseError != null)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: _errorBox(cs, _parseError!),
            ),
          if (_fileName.isNotEmpty && !_parseBusy)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Row(
                children: [
                  Icon(Icons.check_circle, color: cs.primary, size: 18),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      '$_fileName · ${_rows.length} rows · ${_headers.length} columns',
                      style: const TextStyle(fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 12),
          Row(
            children: [
              TextButton.icon(
                onPressed: _downloadTemplate,
                icon: const Icon(Icons.download_outlined, size: 18),
                label: const Text('Download blank template'),
              ),
              const SizedBox(width: 8),
              TextButton.icon(
                onPressed: _pickFile,
                icon: const Icon(Icons.upload_file_outlined, size: 18),
                label: const Text('Choose file'),
              ),
            ],
          ),
        ]),
        _card(cs, [
          Text(_sectionIdLabel[widget.section] ?? 'ID',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
          const SizedBox(height: 4),
          _mute(cs, 'Does your file already have ${_sectionIdLabel[widget.section]}s?'),
          const SizedBox(height: 8),
          RadioListTile<String>(
            dense: true,
            value: 'auto',
            groupValue: _idMode,
            onChanged: (v) => setState(() => _idMode = v ?? 'auto'),
            title: const Text('No, generate automatically'),
            subtitle: Text('The server issues the next number.',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          ),
          RadioListTile<String>(
            dense: true,
            value: 'file',
            groupValue: _idMode,
            onChanged: (v) => setState(() => _idMode = v ?? 'file'),
            title: const Text('Yes, use the numbers in my file'),
            subtitle: Text(
                'Repeated numbers are held back so you can decide.',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          ),
        ]),
        _card(cs, [
          Text('What happens to your data',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
          const SizedBox(height: 8),
          _rule(cs, 'Full name', 'becomes CAPITAL LETTERS'),
          _rule(cs, 'Other text', '(father, mother, subject…) becomes Proper Case'),
          _rule(cs, 'Date of birth', 'is saved as dd/mm/yyyy'),
          _rule(cs, 'Mobile', 'must be 10 digits; others are left blank or skipped'),
          _rule(cs, 'Duplicates',
              'in your file or already in the school are held for your decision'),
        ]),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: FilledButton(
            onPressed: _fileName.isEmpty || _parseBusy ? null : _continueToMatch,
            child: const Text('Continue'),
          ),
        ),
      ],
    );
  }

  void _continueToMatch() {
    if (_fields.isEmpty && _fieldsError == null) _loadFields();
    setState(() => _step = 2);
  }

  Widget _rule(ColorScheme cs, String a, String b) => Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: Text.rich(TextSpan(
          style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant),
          children: [
            TextSpan(
                text: '$a ',
                style: TextStyle(fontWeight: FontWeight.w600, color: cs.onSurface)),
            TextSpan(text: b),
          ],
        )),
      );

  Widget _dropZone(ColorScheme cs) {
    return InkWell(
      onTap: _parseBusy ? null : _pickFile,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 12),
        decoration: BoxDecoration(
          border: Border.all(color: cs.outlineVariant, width: 1.6),
          borderRadius: BorderRadius.circular(12),
          color: cs.surfaceContainerLow,
        ),
        child: Column(
          children: [
            Icon(Icons.upload_file_outlined, size: 34, color: cs.primary),
            const SizedBox(height: 8),
            const Text('Tap to choose a CSV or Excel file',
                textAlign: TextAlign.center,
                style: TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            _mute(cs, '.csv · .xlsx (legacy .xls is not supported — save as .xlsx/.csv)'),
          ],
        ),
      ),
    );
  }

  // ── Step 2: Match columns ─────────────────────────────────────────────

  Widget _matchStep(ColorScheme cs) {
    final usedBy = <String, String>{
      for (final e in _mapping.entries) e.value: e.key,
    };
    final missing = _requiredMissing;
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _card(cs, [
          Row(
            children: [
              Expanded(
                child: Text(_fileName,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                    overflow: TextOverflow.ellipsis),
              ),
              _mute(cs,
                  '${_rows.length} rows · ${_headers.length} columns'),
            ],
          ),
          const SizedBox(height: 4),
          _mute(
              cs,
              'Matched ${_mapping.length} of ${_headers.length} columns'),
        ]),
        if (_fieldsLoading)
          const Padding(
            padding: EdgeInsets.all(24),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_fieldsError != null)
          Padding(
            padding: const EdgeInsets.all(16),
            child: _errorBox(cs, _fieldsError!, retry: _loadFields),
          )
        else
          for (var ci = 0; ci < _headers.length; ci++) _matchRow(cs, ci, usedBy),
        if (!_fieldsLoading && _fieldsError == null)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: missing.isEmpty
                ? Row(
                    children: [
                      Icon(Icons.check_circle,
                          color: cs.primary, size: 16),
                      const SizedBox(width: 6),
                      _mute(cs, 'Required fields are mapped.'),
                    ],
                  )
                : Text(
                    'Match these required fields to continue: ${missing.map((f) => f.label).join(', ')}',
                    style: TextStyle(
                        fontSize: 12.5,
                        color: cs.error,
                        fontWeight: FontWeight.w600),
                  ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: Row(
            children: [
              OutlinedButton(
                onPressed: () => setState(() => _step = 1),
                child: const Text('Back'),
              ),
              const Spacer(),
              FilledButton(
                onPressed: missing.isEmpty && !_fieldsLoading
                    ? () {
                        setState(() => _step = 3);
                        _runPreview();
                      }
                    : null,
                child: const Text('Check my data'),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _matchRow(ColorScheme cs, int ci, Map<String, String> usedBy) {
    final h = _headers[ci];
    final mapped = _mapping[h];
    final samples = _rows
        .take(3)
        .map((r) => ci < r.length && r[ci].trim().isNotEmpty ? r[ci] : '–')
        .join('  ·  ');
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(h,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                      overflow: TextOverflow.ellipsis),
                ),
                if (mapped != null)
                  _pill(cs, 'Matched', cs.primary, cs.primaryContainer)
                else
                  _pill(cs, 'Ignored', cs.onSurfaceVariant, cs.surfaceContainerHighest),
              ],
            ),
            const SizedBox(height: 4),
            _mute(cs, 'e.g. $samples'),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              value: mapped,
              isExpanded: true,
              decoration: const InputDecoration(
                labelText: 'Edumid field',
                border: OutlineInputBorder(),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              ),
              items: [
                const DropdownMenuItem(value: null, child: Text("Don't import")),
                for (final f in _fields)
                  DropdownMenuItem(
                    value: f.key,
                    child: Text('${f.label}${f.required ? ' *' : ''}'),
                  ),
              ],
              onChanged: (v) => _setMapping(h, v),
            ),
          ],
        ),
      ),
    );
  }

  void _setMapping(String header, String? fieldKey) {
    setState(() {
      // One column → one field, one field → one column.
      _mapping.removeWhere((k, v) => v == fieldKey);
      if (fieldKey == null) {
        _mapping.remove(header);
      } else {
        _mapping[header] = fieldKey;
      }
    });
  }

  // ── Step 3: Review & fix ──────────────────────────────────────────────

  Widget _reviewStep(ColorScheme cs) {
    if (_previewLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_previewError != null) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [_errorBox(cs, _previewError!, retry: _runPreview)],
      );
    }
    if (_recs.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _mute(cs, 'No rows to review.'),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: () => setState(() => _step = 2),
            child: const Text('Back'),
          ),
        ],
      );
    }
    final n = (String s) => _recs.where((r) => r.status == s).length;
    final show =
        _recs.where((r) => _filter == 'all' || r.status == _filter).toList();
    final dupCount = n('dup');

    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        // Chips
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
          child: Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _chip(cs, 'all', 'All', _recs.length),
              _chip(cs, 'ok', 'Ready', n('ok')),
              _chip(cs, 'fix', 'Auto-fixed', n('fix')),
              _chip(cs, 'dup', 'Need your decision', n('dup')),
              _chip(cs, 'err', 'Will be skipped', n('err')),
            ],
          ),
        ),
        // Invalid mobile choice
        _card(cs, [
          const Text('Invalid mobile numbers',
              style: TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: RadioListTile<String>(
                  dense: true,
                  value: 'blank',
                  groupValue: _mobileMode,
                  onChanged: (v) => _setMobileMode(v ?? 'blank'),
                  title: const Text('Leave blank, import', style: TextStyle(fontSize: 12.5)),
                ),
              ),
              Expanded(
                child: RadioListTile<String>(
                  dense: true,
                  value: 'skip',
                  groupValue: _mobileMode,
                  onChanged: (v) => _setMobileMode(v ?? 'skip'),
                  title: const Text('Skip row', style: TextStyle(fontSize: 12.5)),
                ),
              ),
            ],
          ),
          if (dupCount > 0)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Wrap(
                spacing: 8,
                children: [
                  TextButton.icon(
                    onPressed: _skipAllFlagged,
                    icon: const Icon(Icons.skip_next_outlined, size: 18),
                    label: const Text('Skip all flagged'),
                  ),
                  TextButton.icon(
                    onPressed: _newNumbersForClashes,
                    icon: const Icon(Icons.tag, size: 18),
                    label: const Text('New numbers for clashes'),
                  ),
                ],
              ),
            ),
        ]),
        // Review table
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: _reviewTable(cs, show),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: Row(
            children: [
              OutlinedButton(
                onPressed: () => setState(() => _step = 2),
                child: const Text('Back'),
              ),
              const Spacer(),
              _mute(cs, '$_importCount of ${_recs.length} will be imported'),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: _commitBusy
              ? const Center(child: CircularProgressIndicator())
              : FilledButton.icon(
                  onPressed: _importCount == 0 ? null : _commit,
                  icon: const Icon(Icons.upload_outlined),
                  label: Text(
                      'Import $_importCount ${_sectionLabel[widget.section]?.toLowerCase()}s'),
                ),
        ),
        if (_commitError != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: _errorBox(cs, _commitError!),
          ),
      ],
    );
  }

  void _setMobileMode(String v) {
    setState(() => _mobileMode = v);
    _runPreview();
  }

  void _skipAllFlagged() {
    setState(() {
      for (final r in _recs) {
        if (r.status == 'dup') {
          _decisions[r.i] = 'skip';
          _newNumber.remove(r.i);
        }
      }
    });
  }

  void _newNumbersForClashes() {
    setState(() {
      for (final r in _recs) {
        if (r.status == 'dup' && r.idDup) {
          _decisions[r.i] = 'import';
          _newNumber.add(r.i);
        }
      }
    });
  }

  Widget _chip(ColorScheme cs, String key, String label, int count) {
    final on = _filter == key;
    return InkWell(
      onTap: () => setState(() => _filter = key),
      borderRadius: BorderRadius.circular(10),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(10),
          color: on ? cs.primaryContainer : cs.surfaceContainerLow,
          border: Border.all(
              color: on ? cs.primary : cs.outlineVariant,
              width: on ? 1.6 : 1),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('$count',
                style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: on ? cs.onPrimaryContainer : cs.onSurface)),
            Text(label,
                style: TextStyle(
                    fontSize: 11,
                    color: on ? cs.onPrimaryContainer : cs.onSurfaceVariant)),
          ],
        ),
      ),
    );
  }

  Widget _reviewTable(ColorScheme cs, List<_Row> show) {
    // Columns shown: Row, Status, mapped fields (id always), What we found, Action.
    final fieldKeys = <String>[
      'id',
      for (final f in _fields)
        if (f.key != 'id' && _mapping.containsValue(f.key)) f.key,
    ];
    final labelFor = {for (final f in _fields) f.key: f.label};

    final rows = show.map((r) {
      final action = _decisionFor(r);
      final isDup = r.status == 'dup';
      final useNewNumber =
          isDup && r.idDup && action == 'import' && _newNumber.contains(r.i);
      return DataRow(
        cells: [
          DataCell(Text('${r.row}')),
          DataCell(_statusPill(cs, r.status)),
          for (final k in fieldKeys)
            DataCell(
              k == 'id' && useNewNumber
                  ? Text('Auto: new',
                      style: TextStyle(
                          fontSize: 12,
                          color: cs.primary,
                          fontStyle: FontStyle.italic))
                  : _cellWithOriginal(cs, r, k),
            ),
          DataCell(_notes(cs, r)),
          DataCell(_actionSelect(cs, r, action)),
        ],
      );
    }).toList();

    return DataTable(
      headingRowColor: WidgetStatePropertyAll(cs.surfaceContainerHighest),
      columns: [
        const DataColumn(label: Text('Row')),
        const DataColumn(label: Text('Status')),
        for (final k in fieldKeys)
          DataColumn(label: Text(labelFor[k] ?? k)),
        const DataColumn(label: Text('What we found')),
        const DataColumn(label: Text('Action')),
      ],
      rows: rows.isEmpty
          ? [
              DataRow(cells: [
                DataCell(Text('No rows in this filter.',
                    style: TextStyle(color: cs.onSurfaceVariant))),
                for (var i = 0; i < fieldKeys.length + 3; i++)
                  const DataCell(Text('')),
              ]),
            ]
          : rows,
    );
  }

  Widget _cellWithOriginal(ColorScheme cs, _Row r, String key) {
    final v = r.cleaned[key] ?? '';
    final o = r.raw[key] ?? '';
    if (v.isEmpty && o.isEmpty) {
      return Text('—', style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12.5));
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(v,
            style: TextStyle(
                fontSize: 12.5,
                color: o.isNotEmpty && o != v ? cs.onSurface : cs.onSurface)),
        if (o.isNotEmpty && o != v)
          Text(o,
              style: TextStyle(
                  fontSize: 11,
                  color: cs.onSurfaceVariant,
                  decoration: TextDecoration.lineThrough)),
      ],
    );
  }

  Widget _statusPill(ColorScheme cs, String status) {
    final (label, fg, bg) = switch (status) {
      'ok' => ('Ready', cs.primary, cs.primaryContainer),
      'fix' => ('Auto-fixed', cs.tertiary, cs.tertiaryContainer),
      'dup' => ('Check', cs.error, cs.errorContainer),
      _ => ('Skipped', cs.onSurfaceVariant, cs.surfaceContainerHighest),
    };
    return _pill(cs, label, fg, bg);
  }

  Widget _pill(ColorScheme cs, String text, Color fg, Color bg) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(99),
        ),
        child: Text(text,
            style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: fg)),
      );

  Widget _notes(ColorScheme cs, _Row r) {
    if (r.notes.isEmpty) {
      return Text('—', style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12));
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final n in r.notes)
          Text(
            n.length > 1 ? n[1] : '',
            style: TextStyle(
                fontSize: 11.5,
                color: switch (n.isNotEmpty ? n[0] : '') {
                  'err' => cs.error,
                  'dup' => cs.error,
                  _ => cs.onSurfaceVariant,
                }),
          ),
      ],
    );
  }

  Widget _actionSelect(ColorScheme cs, _Row r, String action) {
    if (r.status == 'err') {
      return Text('Skip', style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12.5));
    }
    final isDup = r.status == 'dup';
    final options = isDup
        ? const ['skip', 'import']
        : const ['import', 'skip'];
    final labels = isDup
        ? {
            'skip': 'Skip row',
            'import': r.idDup ? 'Import with new number' : 'Import anyway',
          }
        : const {'import': 'Import', 'skip': 'Skip row'};
    return DropdownButton<String>(
      value: action,
      isDense: true,
      style: TextStyle(fontSize: 12.5, color: cs.onSurface),
      items: [
        for (final o in options)
          DropdownMenuItem(value: o, child: Text(labels[o] ?? o)),
      ],
      onChanged: (v) {
        if (v == null) return;
        setState(() {
          _decisions[r.i] = v;
          if (v == 'import' && isDup && r.idDup) {
            _newNumber.add(r.i);
          } else {
            _newNumber.remove(r.i);
          }
        });
      },
    );
  }

  // ── Step 4: Done ──────────────────────────────────────────────────────

  Widget _doneStep(ColorScheme cs) {
    final d = _result ?? const <String, dynamic>{};
    final imported = (d['imported_rows'] as num?)?.toInt() ?? 0;
    final skippedCount = (d['skipped_rows'] as num?)?.toInt() ?? 0;
    final autoFixed = (d['auto_fixed'] as num?)?.toInt() ?? 0;
    final label = _sectionLabel[widget.section]?.toLowerCase() ?? widget.section;

    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _card(cs, [
          Icon(Icons.check_circle, color: cs.primary, size: 40),
          const SizedBox(height: 8),
          Text('$imported $label${imported == 1 ? '' : 's'} imported',
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          _mute(
              cs,
              '${autoFixed > 0 ? '$autoFixed got corrected values. ' : ''}'
              '${skippedCount > 0 ? '$skippedCount rows were skipped.' : 'Nothing was skipped.'}'),
        ]),
        if (_skipped.isNotEmpty) ...[
          _card(cs, [
            const Text('Skipped rows',
                style: TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 8),
            ..._skipped.map((s) {
              final m = s is Map ? s : const {};
              final row = '${m['row'] ?? '—'}';
              final name = '${m['name'] ?? ''}';
              final reason = '${m['reason'] ?? ''}';
              return Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(row,
                        style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(name,
                              style: TextStyle(
                                  fontSize: 12.5, color: cs.onSurface)),
                          Text(reason,
                              style: TextStyle(
                                  fontSize: 11.5, color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            }),
          ]),
        ],
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              if (_skipped.isNotEmpty)
                OutlinedButton.icon(
                  onPressed: _downloadSkipped,
                  icon: const Icon(Icons.download_outlined, size: 18),
                  label: const Text('Download skipped rows'),
                ),
              FilledButton.icon(
                onPressed: _reset,
                icon: const Icon(Icons.upload_file_outlined, size: 18),
                label: const Text('Upload another file'),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _errorBox(ColorScheme cs, String message, {VoidCallback? retry}) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: cs.errorContainer,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(message,
                style: TextStyle(fontSize: 12.5, color: cs.onErrorContainer)),
            if (retry != null)
              TextButton(
                onPressed: retry,
                child: const Text('Retry'),
              ),
          ],
        ),
      );
}
