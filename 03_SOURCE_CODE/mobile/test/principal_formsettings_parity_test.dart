import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_forms.dart';
import 'package:edumid_app/principal/principal_formsettings.dart';

/// PARITY TEST — Form Settings (row 19) against
/// `02_DESIGN/Mobile_Design/principal_app_prototype.html`:
///   PR_screenFormset (5554), PR_renderFieldDialog (5577), PR_nsBulkCard (5730).
///
/// It asserts (a) the prototype's own labels render, (b) the server document
/// (`GET /forms` → `GET /school/forms/:id`) drives the screen and `PUT
/// /school/forms/:id` receives the custom field's type + options + order,
/// (c) a failed server read/write is NAMED (never a fake success), and
/// (d) the toggles really change the Add Student form (Show / Required).

/// Hand-rolled `implements Api` stub (mocktail is not a dependency here).
class _FakeApi implements Api {
  _FakeApi({this.rows, this.failForms = false, this.failSave = false});

  List<dynamic>? rows;
  bool failForms;
  bool failSave;

  String? putId;
  final List<Map<String, dynamic>> puts = [];
  final List<Map<String, dynamic>> posts = [];

  @override
  Future<List<dynamic>> forms() async {
    if (failForms) throw Exception('forms 500 boom');
    return rows ?? <dynamic>[];
  }

  @override
  Future<Map<String, dynamic>> schoolFormSettings(String id) async {
    final settings = (rows != null && rows!.isNotEmpty)
        ? (rows!.first as Map)['settings']
        : null;
    return {
      'data': {'id': id, 'settings': settings},
    };
  }

  @override
  Future<Map<String, dynamic>> saveSchoolFormSettings(
      String id, Map<String, dynamic> settings) async {
    if (failSave) throw Exception('saveSchoolFormSettings 500 boom');
    putId = id;
    puts.add(settings);
    return {
      'data': {'id': id, 'settings': settings},
    };
  }

  @override
  Future<Map<String, dynamic>> createSchoolForms(
      Map<String, dynamic> settings) async {
    posts.add(settings);
    return {
      'data': {'id': 'created-1', 'settings': settings},
    };
  }

  @override
  Future<Map<String, dynamic>> schoolFormFields(String tab) async {
    if (failForms) throw Exception('forms 500 boom');
    if (rows == null || rows!.isEmpty) {
      // No server row → force the device copy (offline fallback), exactly as a
      // school with no document yet would behave.
      throw Exception('no server form row');
    }
    final settings =
        (rows!.first as Map)['settings'] as Map<String, dynamic>;
    final fs = FormSettings.fromJson(settings);
    final list = tab == 'students'
        ? fs.student
        : (tab == 'teachers' ? fs.teacher : fs.staff);
    final customList = tab == 'students'
        ? fs.customStudent
        : (tab == 'teachers' ? fs.customTeacher : fs.customStaff);
    return <String, dynamic>{
      'id': (rows!.first as Map)['id'],
      'entity': 'school',
      'tab': tab,
      'admissionMode': fs.admn,
      'fields': <Map<String, dynamic>>[
        for (final f in list)
          <String, dynamic>{
            'key': f.k,
            'label': f.label,
            'show': f.on,
            'required': f.req,
            'locked': f.lock,
          },
      ],
      // `customsFromFlat` reads flat['custom'] — the live flat doc carries the
      // school's custom fields here (cf_* rows also appear in `fields`).
      'custom': <Map<String, dynamic>>[
        for (final c in customList)
          <String, dynamic>{
            'id': c.id,
            'label': c.label,
            'type': c.type,
            'options': c.options,
            'show': c.on,
            'required': c.req,
          },
      ],
    };
  }

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => <dynamic>[];

  @override
  dynamic noSuchMethod(Invocation i) => Future<Map<String, dynamic>>.value({});
}

List<dynamic> _serverRows({String id = 'form-1', Map<String, dynamic>? doc}) => [
      {
        'id': id,
        'settings': doc ?? FormSettings.defaults().toJson(),
      },
    ];

Future<void> _pump(WidgetTester tester, Widget child) async {
  tester.view.physicalSize = const Size(1080, 2600);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
  await tester.pumpAndSettle();
  while (tester.takeException() != null) {}
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues(<String, Object>{}));

  test('custom field document keeps type + options + order', () {
    final fs = FormSettings.defaults();
    fs.customStudent = [
      FsCustom(id: 'a', label: 'Section', type: 'Dropdown', options: ['A', 'B']),
      FsCustom(id: 'b', label: 'Roll', type: 'Number'),
    ];
    final back = FormSettings.fromJson(jsonDecode(jsonEncode(fs.toJson())) as Map<String, dynamic>);
    expect(back.customStudent.length, 2);
    expect(back.customStudent[0].label, 'Section');
    expect(back.customStudent[0].type, 'Dropdown');
    expect(back.customStudent[0].options, ['A', 'B']);
    expect(back.customStudent[1].label, 'Roll', reason: 'order is the list order');
    expect(back.customStudent[1].type, 'Number');
  });

  testWidgets('renders the prototype inventory (screen + tabs + admission card)',
      (tester) async {
    final api = _FakeApi();
    await _pump(tester, FormsetScreen(api: api, onBulk: (_) {}));

    // Head + copy + tabs.
    expect(find.text('Form Settings'), findsOneWidget);
    expect(find.textContaining('Choose which ID-card form fields are shown'), findsOneWidget);
    expect(find.text('Students'), findsOneWidget);
    expect(find.text('Teachers'), findsOneWidget);
    expect(find.text('Staff'), findsOneWidget);
    expect(find.text('Save'), findsOneWidget);

    // Admission Number card (PR_screenFormset admCard).
    expect(find.textContaining('ADMISSION NUMBER'), findsOneWidget);
    expect(find.textContaining('primary key'), findsOneWidget);
    expect(find.text('Auto-generate number'), findsOneWidget);
    expect(find.text('Next number (preview)'), findsOneWidget);
    expect(find.textContaining('AUTO'), findsWidgets);
    expect(find.text('Editable by Teacher?'), findsOneWidget);
    expect(find.text('Locked'), findsOneWidget);

    // Fields card: per-field Required / Show + the locked key wording.
    // Prototype group head is `PR_fsTabLabel(tab) + ' fields'` (upper-cased by
    // `.more-group-title`) → "STUDENTS FIELDS".
    expect(find.textContaining('STUDENTS FIELDS'), findsOneWidget);
    expect(find.text('Required'), findsWidgets);
    expect(find.text('Show'), findsWidgets);
    expect(find.text('Always required'), findsOneWidget);
    expect(find.text('Always shown'), findsOneWidget);
    expect(find.text('key'), findsWidgets);

    // Custom fields + authority note.
    expect(find.textContaining('CUSTOM FIELDS'), findsOneWidget);
    expect(find.text('Add Field'), findsOneWidget);
    expect(find.textContaining('No custom fields yet'), findsOneWidget);
    expect(find.textContaining('AUTHORITY NOTE'), findsOneWidget);
    expect(find.text('PRS check'), findsOneWidget);

    // Bulk upload entry (PR_nsBulkCard copy).
    expect(find.text('Bulk upload'), findsOneWidget);
    expect(find.text('Add many students at once'), findsOneWidget);
    expect(find.text('Excel'), findsOneWidget);
    expect(find.text('.xls / .xlsx'), findsOneWidget);
  });

  testWidgets('server document drives the tabs; Save PUTs the real row id',
      (tester) async {
    final doc = FormSettings.defaults().toJson();
    doc['admn'] = 'manual';
    (doc['custom'] as Map)['student'] = [
      {'id': 'cf_1', 'label': 'Section', 'type': 'Dropdown', 'options': ['A', 'B'], 'on': true, 'req': true},
    ];
    final api = _FakeApi(rows: _serverRows(id: 'row-9', doc: doc));
    await _pump(tester, FormsetScreen(api: api, onBulk: (_) {}));

    // MANUAL mode + the server's custom field (label + type pill).
    expect(find.text('MANUAL'), findsOneWidget);
    expect(find.text('Entry mode'), findsOneWidget);
    // The custom fields card is below the 28 field rows — scroll to it (the
    // FormsetScreen body is a lazy ListView).
    await tester.drag(
        find.byType(Scrollable).first, const Offset(0, -3000));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Section'), findsOneWidget);
    expect(find.text('Dropdown'), findsOneWidget);
    expect(find.textContaining('every Principal of this campus reads'), findsOneWidget);

    // Teachers tab uses the same engine (prototype's 7 teacher fields plus the
    // profile fields the Add Teacher form really renders; Subjects starts off).
    // Scroll back to the top for the tab bar.
    await tester.drag(find.byType(Scrollable).first, const Offset(0, 4000));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Teachers'));
    await tester.pumpAndSettle();
    expect(find.textContaining('TEACHERS FIELDS'), findsOneWidget);
    expect(find.text('Employee ID'), findsOneWidget);
    expect(find.textContaining('16/17 shown'), findsOneWidget);

    // Save → PUT /school/forms/row-9 with the document (custom type+options).
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(api.putId, 'row-9');
    expect(api.puts, isNotEmpty);
    final custom = (api.puts.last['custom'] as Map)['student'] as List;
    expect((custom.first as Map)['type'], 'Dropdown');
    expect((custom.first as Map)['options'], ['A', 'B']);
  });

  testWidgets('first save with no server row creates it (POST /forms)',
      (tester) async {
    final api = _FakeApi(); // GET /forms → [] : the school has no row yet
    await _pump(tester, FormsetScreen(api: api, onBulk: (_) {}));
    expect(find.textContaining('this device'), findsWidgets);

    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(api.posts, isNotEmpty, reason: 'no row → POST /forms creates it');
    expect(api.puts, isEmpty);
  });

  testWidgets('a server failure is named, never a fake success', (tester) async {
    final api = _FakeApi(failForms: true);
    await _pump(tester, FormsetScreen(api: api, onBulk: (_) {}));
    expect(find.textContaining('Server settings unavailable'), findsOneWidget);
    expect(find.textContaining('showing this device'), findsOneWidget);
    expect(find.textContaining('saved to the school (PUT'), findsNothing);
  });

  testWidgets('a failed PUT says device-only (no fake server success)',
      (tester) async {
    final api = _FakeApi(rows: _serverRows(), failSave: true);
    await _pump(tester, FormsetScreen(api: api, onBulk: (_) {}));
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Server save failed'), findsOneWidget);
    expect(find.textContaining('saved to the school (PUT'), findsNothing);
  });

  testWidgets('Add custom field dialog carries the prototype type engine',
      (tester) async {
    final api = _FakeApi(rows: _serverRows());
    await _pump(tester, FormsetScreen(api: api, onBulk: (_) {}));

    await tester.tap(find.text('Add Field'));
    await tester.pumpAndSettle();

    expect(find.text('Add custom field'), findsOneWidget);
    // The InputDecoration label AND the live preview both carry it (the
    // prototype's preview shows `label || 'Field label'` + ' *').
    expect(find.textContaining('Field label *'), findsWidgets);
    expect(find.text('Field type'), findsOneWidget);
    for (final t in kCustomTypes) {
      expect(find.text(t), findsWidgets, reason: 'field type $t');
    }
    expect(find.text('Field preview'), findsOneWidget);
    expect(find.text('Required field'), findsOneWidget);
    expect(find.text('User must fill this field'), findsOneWidget);
    expect(find.text('Visible in form'), findsOneWidget);
    expect(find.text('Shown to users filling the form'), findsOneWidget);
    expect(find.text('Cancel'), findsOneWidget);
    expect(find.text('Add field'), findsOneWidget);

    // Dropdown → Options + Add option, and the option really lands.
    await tester.tap(find.text('Dropdown').last);
    await tester.pumpAndSettle();
    expect(find.text('Options'), findsOneWidget);
    expect(find.byTooltip('Add option'), findsOneWidget);
    expect(find.text('Add the choices users will pick from.'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextField, 'Type option and press +'), 'A');
    await tester.tap(find.byTooltip('Add option'));
    await tester.pumpAndSettle();
    expect(find.text('A'), findsWidgets);

    await tester.enterText(find.widgetWithText(TextField, 'e.g. Section, Roll number'), 'House');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Add field'));
    await tester.pumpAndSettle();

    // The new custom field is on the screen with its TYPE pill, and persisted.
    // ('House' also exists as a built-in student field, so ≥1 match.)
    expect(find.text('House'), findsWidgets);
    expect(find.text('Dropdown'), findsWidgets);
    expect(api.puts, isNotEmpty);
    final custom = (api.puts.last['custom'] as Map)['student'] as List;
    final added = custom.where((e) => (e as Map)['label'] == 'House').toList();
    expect(added, hasLength(1));
    expect((added.first as Map)['type'], 'Dropdown');
    expect((added.first as Map)['options'], ['A']);
  });

  testWidgets('Show=OFF + Required=ON really change the Add Student form',
      (tester) async {
    final doc = FormSettings.defaults().toJson();
    for (final f in (doc['fields'] as Map)['student'] as List) {
      final m = f as Map;
      if (m['k'] == 'religion') m['on'] = false; // hidden
      if (m['k'] == 'cls') m['req'] = false; // no classes in this stub
      if (m['k'] == 'pphone') m['req'] = false; // keep the father check first
      if (m['k'] == 'father') m['req'] = true; // mandatory
    }
    SharedPreferences.setMockInitialValues(
        {'edumid.formsettings.v1': jsonEncode(doc)});
    final api = _FakeApi();
    await _pump(tester, NewStudentScreen(api: api, onDone: () {}));

    // Show=OFF → the field is gone from the form.
    expect(find.text('Religion'), findsNothing);
    // Required=ON → the prototype's '*' marker.
    expect(find.text('Father name *'), findsOneWidget);

    // Required=ON → validation names the field on submit.
    await tester.enterText(
        find.byWidgetPredicate((w) =>
            w is TextField && (w.decoration?.hintText ?? '') == 'Full name'),
        'Riya Nair');
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Save student'), 400,
        scrollable: find.byType(Scrollable).first);
    await tester.tap(find.text('Save student'));
    await tester.pumpAndSettle();
    // The error banner sits at the top of the form — scroll back up to read it.
    await tester.drag(find.byType(Scrollable).first, const Offset(0, 5000));
    await tester.pumpAndSettle();
    expect(find.textContaining('Father name is required'), findsOneWidget);
  });

  testWidgets('locked key fields render read-only on the Add Teacher form',
      (tester) async {
    final api = _FakeApi();
    await _pump(tester,
        NewMemberScreen(api: api, kind: 'teacher', onDone: () {}));
    expect(find.text('Employee ID'), findsOneWidget);
    expect(
        find.textContaining('Allotted by the school record'), findsOneWidget);
    // No editable input for the locked key: the only 'TCH-0000' hint is gone.
    expect(find.text('TCH-0000'), findsNothing);
  });
}
