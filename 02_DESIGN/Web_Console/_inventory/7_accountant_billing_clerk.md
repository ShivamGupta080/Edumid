# Accountant / Billing Clerk — 56 functions

## Accountant / Billing Clerk — TOTAL: 56 functions

### Dashboard
1. [Dashboard] Invoices due tile — due next 7 days; opens Invoices › Due.
2. [Dashboard] Overdue tile — opens Invoices › Overdue.
3. [Dashboard] Payments pending verification tile — opens Payments › Pending.
4. [Dashboard] Paid/unpaid tile — collected vs outstanding.
5. [Dashboard] GST invoice tasks tile — orders needing tax invoice.
6. [Dashboard] Invoices/payments/paid-unpaid summary — ageing; Open list.
7. [Dashboard] Client balances & GST tasks — Open list.
### Invoices
8. [Invoices] Open list — status tabs; detail: lines, tax breakup, payments, PDF preview.
9. [Invoices] Create invoice (F12) — line items + GST computation; Create, Issue.
10. [Invoices] Status tabs — Draft/issued/overdue/paid.
11. [Invoices] Filter — status, client, date, GST type, amount, overdue age.
12. [Invoices] Sort — invoice date desc.
13. [Invoices] Row: Open.
 14. Print.
 15. Download.
 16. Record payment.
 17. Create credit note.
18. [Invoices] Bulk: Download PDFs.
 19. Send reminders.
 20. Export*.
21. [Invoices] Detail header — number, status chip, bill-to, order link.
22. [Invoices] Detail body — HSN/SAC, taxable value, GST rate, CGST+SGST/IGST.
23. [Invoices] Detail tabs — Overview.
24. [Invoices] Detail tabs — Payments.
25. [Invoices] Detail tabs — Adjustments.
26. [Invoices] Detail tabs — Documents.
27. [Invoices] Detail tabs — Activity..
28. [Invoices] Immutability — issued not editable; corrections via credit/debit note.
29. [Invoices] Create credit/debit note — reason required.
30. [Invoices] Print/Download PDF — number + tax details.
### Payments
31. [Payments] Add payment (F13) — proof attachment.
32. [Payments] Verification queue — proof viewer + bank reference.
33. [Payments] Queue columns — invoice/order, payer, amount, method, ref, evidence, date, status.
34. [Payments] Evidence viewer — split view.
35. [Payments] Duplicate-reference warning.
 36. Amount vs outstanding check.
 37. Date plausibility.
38. [Payments] Verify — updates balance + notifies.
 39. Reject — reason; notifies payer.
40. [Payments] Generate receipt — Print, Send.
### GST / Tax
41. [GST/Tax] View GST details — CGST/SGST/IGST, HSN/SAC, per-invoice breakup.
42. [GST/Tax] Tax summary — by rate/type; Export.
### Reports & Support
43. [Reports] Outstanding.
 44. Receipts.
 45. Invoice register.
 46. Tax summary (all Export).
47. [Support] Ticket.
### Workflows
48. [Workflow] Invoice created (Draft) on Confirmed order.
 49. Review lines/tax; Issue.
50. [Workflow] Record payment with proof.
 51. Verifier verifies/rejects.
52. [Workflow] Invoice Paid + receipt when balance = 0.
### QA
53. [QA] Tax correctness — CGST+SGST/IGST, totals to the rupee + rounding line.
54. [QA] Issued immutability.
 55. Duplicate payments blocked/warned.
 56. Scope — no out-of-scope clients.

---
