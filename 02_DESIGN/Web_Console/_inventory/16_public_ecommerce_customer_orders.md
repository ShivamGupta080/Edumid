# Public E-commerce / Customer Orders — 44 functions

# 22. Public e-commerce / customer orders — complete function inventory (cross_ecommerce.md)

## 22.1 Customer-facing screens
1. [Storefront home / catalog] Browse product categories and featured products.
2. [Storefront home / catalog] Search products.
3. [Storefront home / catalog] Filter products.
4. [Storefront home / catalog] See product card price (if public) or "Request quote".
5. [Product detail] View images, specification, options (size, material, quantity tiers), price.
6. [Product detail] Add to cart.
7. [Product detail] Request quote.
8. [Product detail] Options validated against product catalogue.
9. [School / custom order enquiry] Fill enquiry form — school name, contact, product, approximate quantity, deadline, message, attachments.
10. [School / custom order enquiry] Submit enquiry (not an order) routed to Super Admin.
11. [Cart / request] View items, quantities, notes.
12. [Cart / request] Edit cart item.
13. [Cart / request] Remove cart item.
14. [Cart / request] Cart persisted for signed-in users; session-based for guests.
15. [Checkout — customer details] Enter name, mobile, email, delivery address, optional GSTIN (validated as F4 / F2; GSTIN 15 chars).
16. [Checkout — payment] Pay advance or full via configured gateway.
17. [Checkout — payment] Pay offline with proof upload.
18. [Checkout — payment] Order created as Order received; payment verification follows.
19. [Order confirmation] View Order ID, summary, expected next steps; email / SMS confirmation.
20. [Track order] View milestone timeline only (link in notifications; no internal tasks / remarks).
21. [My orders] View order history.
22. [My orders] View invoices.
23. [My orders] Open support ticket link.

## 22.2 Customer-visible milestones (tracking view)
24. [Milestone] Order received — new order created (System).
25. [Milestone] Payment verified — advance / payment verified (Super Admin / authorised finance).
26. [Milestone] Assigned — Main Vendor assigned (and Sub Vendor routed) (Super Admin / Main Vendor).
27. [Milestone] In production — job In Production (PM print start).
28. [Milestone] Dispatched — dispatch recorded (PM / vendor).
29. [Milestone] Delivered — delivery confirmed (customer / vendor).

## 22.3 Admin and vendor screens
30. [New orders / pending assignment queue] View queue — order ID, customer, items, payment status, age, delivery state / PIN, suggested Main Vendor.
31. [New orders queue] Assign Main Vendor (Super Admin).
32. [New orders queue] Verify payment (Super Admin).
33. [New orders queue] Hold order (Super Admin).
34. [Payment / advance verification] View proof, gateway reference, amount vs order total (Super Admin / finance).
35. [Assigned order details] View permission-based items, delivery details, milestones; price visibility toggled by permission (Main / Sub Vendor).
36. [Route to Sub Vendor] Pick authorised Sub Vendor (limited to that Main Vendor's Sub Vendors).
37. [Customer communication] Send customer-visible messages vs internal notes (Super Admin, vendor roles).
38. [Admin controls] Manage assignment, price / payment visibility, payment verification, order audit (Super Admin).
39. [Admin controls] Handle exceptions — cancel / refund / address change (Super Admin).

## 22.4 Order states
40. [Order states] View state chain — Order received, Payment verified, Assigned, Routed (optional), In production, Dispatched, Delivered, Closed; exceptions On Hold, Cancelled, Refund pending.

## 22.5 QA focus
41. [QA] Customer cannot see another customer's order by changing the order ID.
42. [QA] Customer tracking never leaks vendor names, prices to vendors, staff remarks, internal task data.
43. [QA] Super Admin direct assignment to a Sub Vendor is not offered.
44. [QA] Payment mismatches (underpaid / duplicate reference) flagged in verification queue.

TOTAL Public e-commerce / customer: 44 functions

---
