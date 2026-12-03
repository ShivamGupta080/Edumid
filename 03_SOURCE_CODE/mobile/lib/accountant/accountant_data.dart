/// In-memory sample data backing the Accountant screens that have NO live
/// client-scoped finance endpoint (settlement, expenses, periods, profit,
/// tasks, notices, profile) — mirroring the prototype's mock collections
/// (`accountant_app_prototype.html` `A_*`).
///
/// The two LIVE school-side finance reads are `GET /client/invoices` and
/// `POST /client/payments/initiate` (both `@RequireScope('client')`, no
/// `@RequirePermission`) — those screens load from [Api] and fall back to the
/// sample lists here ONLY when the endpoint is empty/403, clearly marked
/// sample (never passed off as live).
///
/// School-side aggregation (vendor settlements payable, school expenses,
/// platform periods, school P&L) is vendor-platform finance per C83/C85/C77
/// — the backend has NO client-scoped read for it, so those screens stay
/// honest-blocked with a clear reason (see [AData.financeScopeReason]).
class AData {
  AData._();

  // ---- accountant identity (B · C) ----
  static const String name = 'Priya Menon';
  static const String employeeId = 'EMP-GVPS-0214';
  static const String school = 'Green Valley Public School';
  static const String schoolCode = 'GVPS-1102';
  static const String campus = 'Main Campus';
  static const String designation = 'School Accountant';
  static const String department = 'Finance & Accounts';
  static const String gender = 'Female';
  static const String dob = '28 Jul 1989';
  static const String mobile = '+91 98100 12345';
  static const String email = 'priya.menon@gvps.edu';
  static const String address = '42 Palm Meadows, Whitefield, Bengaluru';
  static const String pin = '560066';
  static const String emergName = 'Arjun Menon';
  static const String emergMobile = '+91 99887 65432';
  static const String emergRelation = 'Spouse';
  static const String employmentType = 'Permanent';
  static const String joiningDate = '12 Jun 2018';
  static const String employmentStatus = 'Active';
  static const String session = '2026\u201327';

  /// The prototype's default role. In production the role is server-side
  /// (C23); the app does NOT ship a demo role switcher. The backend role key is
  /// `school_accountant` — the backend reserves `accountant` for the C70 vendor
  /// refund processor (docs-wallet.service.ts REFUND_PROCESSOR_ROLES), so the
  /// school-side role must NOT reuse it.
  static const String assignedRole = 'school_accountant';
  static const String roleName = 'Accountant';

  /// School-side permission surface (C15 amended by D-ACCOUNTANT-MOBILE).
  /// Deliberately excludes vendor-platform finance (settlement/expenses/
  /// periods/profit are honest-blocked, not perm-claimed) and never includes
  /// students/routes/manifest/gate (not an accountant duty).
  static const List<String> perms = [
    'invoices', 'payments', 'settlement', 'expenses',
    'periods', 'reconcile', 'profit', 'tasks', 'notices',
  ];
  static bool hasPerm(String p) => perms.contains(p);

  /// Bottom-nav ids derived exactly like the prototype's `A_navItems()`:
  /// home · datahome · tasks, then up to 2 of [gate, manifest, invoices,
  /// students, routes] gated by the role's perms, then more.
  static List<String> get navItemIds {
    final items = <String>['home', 'datahome', 'tasks'];
    const map = ['gate', 'manifest', 'invoices', 'students', 'routes'];
    var n = 0;
    for (final key in map) {
      if (hasPerm(key) && n < 2) {
        items.add(key);
        n++;
      }
    }
    items.add('more');
    return items;
  }

  /// Honest-blocked reason for the school-side finance reporting screens that
  /// the backend does not serve to a client-scoped (school) caller.
  static const String financeScopeReason =
      'School-side finance aggregation (vendor settlements payable, school '
      'expenses, platform periods, school P&L) is vendor/platform finance '
      'per C83/C85/C77 \u2014 the backend exposes NO client-scoped read for it. '
      'The School Accountant sees the billing ledger + receipts (live); '
      'these reports await an owner-authorized client-scoped finance endpoint.';

  // ---- sample fallback finance data (honest, only when endpoint empty) ----
  // Mirrors the prototype mock. Live data replaces these on the screens that
  // fetch `GET /client/invoices`.
  static const List<Map<String, dynamic>> invoices = [
    {
      'id': 'INV-2026-0114', 'name': 'Aarav Sharma', 'due': '30 Nov 2026',
      'total': 4500, 'paid': 0, 'status': 'Pending',
    },
    {
      'id': 'INV-2026-0113', 'name': 'Diya Patel', 'due': '28 Nov 2026',
      'total': 4500, 'paid': 2000, 'status': 'Partial',
    },
    {
      'id': 'INV-2026-0112', 'name': 'Kabir Khan', 'due': '25 Nov 2026',
      'total': 4500, 'paid': 4500, 'status': 'Paid',
    },
    {
      'id': 'INV-2026-0111', 'name': 'Sara Nair', 'due': '22 Nov 2026',
      'total': 4500, 'paid': 4500, 'status': 'Paid',
    },
    {
      'id': 'INV-2026-0110', 'name': 'Rohan Gupta', 'due': '20 Nov 2026',
      'total': 4500, 'paid': 4500, 'status': 'Paid',
    },
  ];

  // ---- the honest sample fallback for the vendor-platform reporting screens
  // (shown ONLY as clearly-labelled sample; live client data does not exist).
  static const List<Map<String, dynamic>> settlements = [
    {'id': 'SET-2026-11-02', 'party': 'Print Hub \u00b7 vendor', 'gross': 85000, 'net': 76500, 'status': 'Pending'},
    {'id': 'SET-2026-11-01', 'party': 'Blue Dart \u00b7 logistics', 'gross': 120000, 'net': 108000, 'status': 'Settled'},
  ];
  static const List<Map<String, dynamic>> expenses = [
    {'id': 'EXP-2026-0211', 'category': 'Printing supplies', 'amount': 45000, 'date': '12 Nov 2026'},
    {'id': 'EXP-2026-0210', 'category': 'Courier & logistics', 'amount': 3200, 'date': '14 Nov 2026'},
    {'id': 'EXP-2026-0209', 'category': 'Electricity', 'amount': 12400, 'date': '15 Nov 2026'},
  ];
  static const List<Map<String, dynamic>> periods = [
    {'id': 'P-2026-11', 'label': 'Nov 2026', 'status': 'Open', 'revenue': 124500, 'expenses': 60600},
    {'id': 'P-2026-10', 'label': 'Oct 2026', 'status': 'Closed', 'revenue': 486000, 'expenses': 198400},
  ];

  // ---- derived helpers (over the LIVE invoice list when available) ----
  /// Total billed across [list]. `list` is the live `GET /client/invoices`
  /// rows, or the sample fallback when the endpoint is empty. Reads through
  /// [invTotal] so the LIVE shape (`amount`) and the sample shape (`total`)
  /// both classify correctly.
  static int totalBilled(List<Map<String, dynamic>> list) =>
      list.fold(0, (a, i) => a + invTotal(i));

  /// Collected so far across [list] (paid + partial). Reads through [invPaid]
  /// so the LIVE shape (`paid_amount`) and the sample shape (`paid`) both work.
  static int collected(List<Map<String, dynamic>> list) =>
      list.fold(0, (a, i) => a + invPaid(i));

  /// Outstanding balance across [list].
  static int outstanding(List<Map<String, dynamic>> list) =>
      totalBilled(list) - collected(list);

  /// Live rows only (not fully paid) — for the pending-invoice list. Uses the
  /// case-insensitive [invIsPaid] so live lowercase statuses ('paid', 'issued',
  /// 'partially_paid') classify correctly.
  static List<Map<String, dynamic>> pending(List<Map<String, dynamic>> list) =>
      list.where((i) => !invIsPaid(i)).toList();

  static int _num(dynamic v) => v is num ? v.toInt() : 0;

  // ---- defensive normalizers over live `GET /client/invoices` rows ----
  // The live row shape is `id, invoice_no, kind, status, amount, gst_amount,
  // currency, issued_at, paid_amount` (finance.service.listForClient). The
  // sample rows use id/name/total/paid/status — read the common keys.
  static String invId(Map<String, dynamic> m) =>
      '${m['id'] ?? m['invoice_id'] ?? m['invoice_no'] ?? 'INV'}';
  static String invNo(Map<String, dynamic> m) =>
      '${m['invoice_no'] ?? m['invoice_id'] ?? m['id'] ?? 'INV'}';
  /// Invoice kind (e.g. 'id_card') or the sample's student-name label.
  static String invKind(Map<String, dynamic> m) {
    final kind = '${m['kind'] ?? ''}';
    if (kind.isNotEmpty) return kind;
    return '${m['student_name'] ?? m['student'] ?? m['name'] ?? ''}';
  }
  static String invName(Map<String, dynamic> m) =>
      '${m['student_name'] ?? m['student'] ?? m['name'] ?? ''}';
  static int invTotal(Map<String, dynamic> m) =>
      _num(m['total'] ?? m['amount'] ?? m['gross_total']);
  static int invPaid(Map<String, dynamic> m) =>
      _num(m['paid'] ?? m['paid_amount'] ?? m['amount_paid']);
  static String invStatus(Map<String, dynamic> m) =>
      '${m['status'] ?? m['payment_status'] ?? 'Pending'}';
  /// Friendly StatusChip label for the backend status vocabulary
  /// ('paid' → 'Paid', 'partially_paid' → 'Partial', 'issued' → 'Pending').
  static String invStatusLabel(Map<String, dynamic> m) {
    switch (invStatus(m).toLowerCase()) {
      case 'paid':
        return 'Paid';
      case 'partially_paid':
      case 'partial':
        return 'Partial';
      case 'issued':
        return 'Pending';
      case 'failed':
        return 'Failed';
      case 'cancelled':
      case 'canceled':
        return 'Cancelled';
      default:
        final s = invStatus(m);
        return s.isEmpty ? 'Pending' : s[0].toUpperCase() + s.substring(1);
    }
  }
  static bool invIsPaid(Map<String, dynamic> m) =>
      invStatus(m).toLowerCase() == 'paid' &&
      invPaid(m) >= invTotal(m);

  /// Formats a ₹ amount in Indian grouping (e.g. 1,84,500).
  static String inr(int n) {
    final s = n.abs().toString();
    if (s.length <= 3) return n < 0 ? '-$s' : s;
    final last3 = s.substring(s.length - 3);
    var rest = s.substring(0, s.length - 3);
    final parts = <String>[];
    while (rest.length > 2) {
      parts.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) parts.insert(0, rest);
    final body = parts.join(',') + ',' + last3;
    return n < 0 ? '-$body' : body;
  }
}
