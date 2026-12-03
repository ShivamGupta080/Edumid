import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/accountant/accountant_data.dart';

void main() {
  group('AData finance math (drives the live invoice KPIs)', () {
    final ledger = [
      {'id': 'INV-1', 'name': 'A', 'total': 4500, 'paid': 0, 'status': 'Pending'},
      {'id': 'INV-2', 'name': 'B', 'total': 4500, 'paid': 2000, 'status': 'Partial'},
      {'id': 'INV-3', 'name': 'C', 'total': 4500, 'paid': 4500, 'status': 'Paid'},
    ];

    test('totalBilled sums every invoice total', () {
      expect(AData.totalBilled(ledger), 13500);
    });

    test('collected sums paid amounts (partial + paid)', () {
      expect(AData.collected(ledger), 6500);
    });

    test('outstanding = billed - collected', () {
      expect(AData.outstanding(ledger), 7000);
    });

    test('pending keeps only non-paid invoices', () {
      expect(AData.pending(ledger).length, 2);
      expect(AData.pending(ledger).map((e) => e['id']).toList(), ['INV-1', 'INV-2']);
    });

    test('inr formats Indian grouping (1,84,500 / 63,900 / 9,000)', () {
      expect(AData.inr(184500), '1,84,500');
      expect(AData.inr(63900), '63,900');
      expect(AData.inr(9000), '9,000');
      expect(AData.inr(500), '500');
      expect(AData.inr(0), '0');
      expect(AData.inr(-4500), '-4,500');
    });

    test('invIsPaid only when status Paid and fully paid', () {
      expect(AData.invIsPaid(ledger[2]), isTrue);
      expect(AData.invIsPaid(ledger[0]), isFalse);
      expect(AData.invIsPaid(ledger[1]), isFalse);
    });
  });

  group('AData normalizers over live row shapes', () {
    test('reads invoice_no / student_name / amount / paid_amount keys', () {
      final live = {
        'invoice_no': 'INV-9', 'student_name': 'Zoya', 'amount': 8000,
        'paid_amount': 8000, 'payment_status': 'paid',
      };
      expect(AData.invId(live), 'INV-9');
      expect(AData.invName(live), 'Zoya');
      expect(AData.invTotal(live), 8000);
      expect(AData.invPaid(live), 8000);
      expect(AData.invStatus(live), 'paid');
      expect(AData.invIsPaid(live), isTrue);
    });

    test('sample keys still resolve', () {
      final s = AData.invoices.first;
      expect(AData.invId(s), 'INV-2026-0114');
      expect(AData.invName(s), 'Aarav Sharma');
      expect(AData.invTotal(s), 4500);
    });
  });

  group('AData role surface', () {
    test('accountant perms include billing but never vendor-platform-only keys', () {
      expect(AData.hasPerm('invoices'), isTrue);
      expect(AData.hasPerm('payments'), isTrue);
      expect(AData.hasPerm('tasks'), isTrue);
      // not an accountant duty (C15): students/routes/manifest/gate absent
      expect(AData.hasPerm('students'), isFalse);
      expect(AData.hasPerm('routes'), isFalse);
      expect(AData.hasPerm('manifest'), isFalse);
      expect(AData.hasPerm('gate'), isFalse);
    });

    test('bottom nav = home · datahome · tasks · invoices · more', () {
      expect(AData.navItemIds, ['home', 'datahome', 'tasks', 'invoices', 'more']);
    });

    test('identity is the approved accountant persona', () {
      expect(AData.name, 'Priya Menon');
      expect(AData.designation, 'School Accountant');
      expect(AData.department, 'Finance & Accounts');
      expect(AData.school, 'Green Valley Public School');
      expect(AData.roleName, 'Accountant');
    });
  });
}
