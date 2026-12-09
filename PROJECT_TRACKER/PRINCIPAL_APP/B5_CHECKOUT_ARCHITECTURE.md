# EdumID Principal App — B5 Direct-Checkout Architecture Proposal

> **STATUS: PROPOSAL ONLY — NOT IMPLEMENTED. READ-ONLY DESIGN ARTIFACT.**
> Resolves Principal App blocker **B5** (`BLOCKERS_AND_DECISIONS.md`). Authored under **RCN-12 Option 2: Phase 1 is NOT AUTHORIZED** (`OWNER_REVIEW_DECISIONS.md` §F). No source, schema, migration, prototype, or DB change has been made. This document is the reviewable design for owner approval; it becomes an implementation work package ONLY after (a) the owner approves this architecture and (b) the owner authorizes Phase 1.
> Owner decisions this proposal DEPENDS ON: see §11. GST treatment is **blocked on D-005 (CA)** — §4.4/§11.

---

## 1. Problem (why B5 exists)

The approved Principal prototype ships a **cart-based direct purchase** flow (`PR_screenCheckout`): a Principal browses the product gallery, adds items to a cart, and places a **direct order** (cart → address → bill → pay → done). The prototype's own success banner states the intent: *"In production the order routes to the vendor and moves Requested → Approved → In Production → Dispatched → Delivered (C36 · C26)."*

The backend has **no direct-order model**. The `commerce` module is **read-only** (`GET client/orders | client/quotes | client/shipments | forms` — `commerce.controller.ts`, all `@RequireScope('client')`, all reading existing `print_orders`/`quotes`/`shipments`/`form_settings` through `projects.client_id`). `print_orders` is tied to **projects/quotes** (it has `project_id`, `order_no`, `version`, `status`, `confirmed_at`, `released_at`), so a cart purchase has nowhere to land.

Per the no-fake-success rule (Command §5 / `edumid-flutter-role-app`), the current Flutter `CheckoutScreen` renders a **dead** "Place order" that only fires a fake `SnackBar('Order placed (C77).')` — this is B5, deliberately **not** fake-implemented. The honest fix is a real `client_orders` + `client_order_items` model with a `POST /client/orders` write path, tenant isolation, audit, and the 4-step UI.

## 2. Scope

**In scope:** the school-side direct-order write path — create order from cart, capture delivery address, compute bill, initiate payment (online via existing Razorpay gateway / COD offline), order lifecycle read-back, cancel-before-production, and the Flutter checkout screen wiring.
**Out of scope (deferred, not designed here):** vendor-side order fulfilment UI, invoicing/settlement (uses existing `finance` module), shipment creation (existing `delivery`/Shiprocket path), returns/refunds beyond a rejected/failed-payment void. These reuse existing modules and are flagged where the contract touches them.

## 3. Data model (proposed — additive; NO migration executed)

Two new tables. Both **client-tenant-scoped** and **append-friendly** (soft-delete only; never hard-delete an order that has reached production).

### 3.1 `client_orders`
| column | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `client_id` | uuid NOT NULL | FK `clients(id)`; **tenant key** — every read/write filters on it |
| `order_no` | text UNIQUE | human code, e.g. `CO-<seq>`; minted server-side in the same txn |
| `status` | text NOT NULL | fulfillment state machine (§5) |
| `payment_method` | text NOT NULL | `upi` \| `card` \| `netbank` \| `cod` (prototype `PR_EC_PAY_METHODS`) |
| `payment_status` | text NOT NULL | `unpaid` \| `payment_initiated` \| `paid` \| `cod_pending` \| `cod_collected` \| `payment_failed` \| `refunded` |
| `payment_ref` | text NULL | gateway payment-link / payment id (null for COD until collection) |
| `contact_name`, `address_line1`, `address_line2`, `city`, `pin_code`, `state`, `phone` | text NOT NULL | delivery address captured at step 2 (prototype `PR-ec-save-address` fields) |
| `subtotal`, `shipping_fee`, `gst_amount`, `total_amount` | integer NOT NULL | money in **paise** (integer), snapshot at order time |
| `currency` | text NOT NULL DEFAULT `'INR'` | |
| `eta_text` | text NULL | "Estimated delivery" string shown on the done screen |
| `placed_at` | timestamptz | |
| `cancelled_at`, `cancelled_by` | timestamptz / uuid NULL | soft-cancel before production only |
| `created_by` | uuid NOT NULL | acting principal/user |
| `created_at`, `updated_at` | timestamptz | |

### 3.2 `client_order_items`
| column | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `client_order_id` | uuid NOT NULL FK → `client_orders(id)` ON DELETE RESTRICT | never cascade-delete items |
| `catalog_item_id` | uuid NOT NULL | FK → the catalog product ordered |
| `item_name` | text NOT NULL | **snapshot** at order time (catalog may change later) |
| `unit_price` | integer NOT NULL | **snapshot** price in paise (`PR_ecUnitPrice`) |
| `quantity` | integer NOT NULL CHECK (`quantity > 0`) | |
| `line_total` | integer NOT NULL | `unit_price * quantity` |

**Indexing / isolation:** index `client_orders(client_id, created_at DESC)`; index `client_order_items(client_order_id)`. RLS (second line of defence, C59) on `client_orders.client_id = current_setting('app.client_id')` — same ordering caveat as C59 (app-layer primary, RLS second line; do not let RLS be the only guard).

## 4. API contracts (proposed — NestJS, reuse `commerce` module)

All routes `@RequireScope('client')`, resolve tenant via the existing `resolveClient(user)` helper (`commerce.service.ts` / `school-data.service.ts` pattern), throw `NotFoundException({ code: 'NO_CLIENT_SCOPE' })` when the verified token carries no valid client. `DB_POOL` imported from `'../db/db.module'`. Money in **paise**.

| # | method + path | purpose |
|---|---|---|
| 1 | `POST /client/orders` | Create a direct order from the cart. Body = items + address + payment_method. Returns the placed order (id, order_no, totals, eta, status). **The one new write this whole B5 gap needs.** |
| 2 | `GET /client/orders` | List the caller's own direct orders (extends existing read to include `client_orders`, or a separate `?source=direct`). |
| 3 | `GET /client/orders/:id` | Order detail + items. |
| 4 | `POST /client/orders/:id/pay` | Initiate payment. Online → reuse existing **Razorpay payment-link** flow (`POST client/payments/initiate` + public signature-verified webhook `finance/webhooks/razorpay` + `modules/gateway/razorpay.gateway.ts`, env-gated `RAZORPAY_ENABLED`). COD → mark `cod_pending`, no gateway call. |
| 5 | `POST /client/orders/:id/cancel` | Client cancels — allowed only while `status = 'requested'` (before approval/production). Sets `cancelled_at/by`, audited. |

**Read endpoints stay read-only and additive** — the existing `GET client/orders` (print-orders) is untouched; direct orders are a distinct source so the Purchase/Orders screen can show both without conflating project-orders with cart-orders.

## 5. Order lifecycle (state machine)

**Fulfillment `status`** (mirrors the prototype's own banner, C36 · C26):
`requested → approved → in_production → dispatched → delivered`
Terminal: `cancelled` (client, pre-production) · `rejected` (vendor-side, future).

**Payment `payment_status`** (parallel):
- Online (`upi`/`card`/`netbank`): `unpaid → payment_initiated → paid` (webhook confirms) · `payment_failed` · `refunded`.
- COD: `cod_pending → cod_collected` (on receipt).

**Transitions are guarded:** only the vendor side advances fulfillment (`approved` onward) — the Principal client may only create, pay, and cancel-while-`requested`. A transition that would orphan money (e.g. deliver while `payment_status='unpaid'` for online) is rejected. Every transition writes an `audit_events` row.

## 6. Validation (DTO)

`POST /client/orders` body DTO (class-validator, mirroring existing module style):
- `items: Item[]` — `@ArrayMinSize(1)`, each `{ catalogItemId: uuid, quantity: int ≥ 1 }`.
- `address: Address` — all of `contactName, addressLine1, addressLine2, city, pinCode, state, phone` required, non-empty; `pinCode` matches `^[1-9][0-9]{5}$`; `phone` matches Indian mobile pattern.
- `paymentMethod: enum('upi','card','netbank','cod')`.
- Server **recomputes** `subtotal`/`shipping`/`gst`/`total` from the catalog — **never trusts client-sent totals** (prevents price tampering). Unknown/`catalog_item_id` → 400. Qty cap per item (e.g. ≤ 999) → 400.

## 7. Security & authorization

- **Tenant isolation:** `resolveClient(user)` + `client_id = $1` on every query — a Principal can only ever create/read/cancel their own school's orders. Cross-tenant `GET/POST /client/orders/:id` → 404.
- **Scope:** `@RequireScope('client')` (same as existing commerce reads). Write routes additionally require an authenticated school role; the guard chain is `AuthGuard → PermissionsGuard → ScopeGuard`.
- **RLS second line** (C59 app-layer-primary + RLS-second): `client_orders` carries `client_id`; do not rely on RLS alone.
- **Privacy C75:** the prototype asserts *"vendor cannot see school_name (C75)."* The dispatch note prints the **delivery address** captured at step 2, but any vendor-facing projection must **not** expose the school's identity fields beyond what C75 permits. This is an **owner decision required** — see §11 (what exactly the vendor sees on a direct order).
- **Payments:** online payment reuses the existing **signature-verified** Razorpay webhook (never trust client payment claims); `payment_ref` is matched by id, `RAZORPAY_ENABLED` env-gate honoured (disabled → COD-only / explicit 503, no silent fake success).
- **No fabricated success:** if payment init fails, the API returns the real error; the UI shows failure, never a fake "Order placed".

## 8. Audit

Every state change writes `audit_events (actor_id, action, target, tenant, meta)` — same pattern as `school-data.service.ts` (lines 610/700):
- `client_order.created` (meta: order_no, item count, total, payment_method)
- `client_order.payment_initiated` / `client_order.paid` / `client_order.payment_failed` / `client_order.cod_collected`
- `client_order.cancelled` (meta: by, reason)
- `client_order.status_changed` (from → to, by, role)
Append-only; tenant = the order's `client_id`.

## 9. Frontend integration (Flutter — design only)

- `lib/api.dart` gains named methods that **call the existing `_schoolPost`/`_get` helpers** (no new generic helper — they already exist): `createClientOrder(...) → POST /client/orders`, `clientOrder(id)`, `initiateClientOrderPayment(id)`, `cancelClientOrder(id)`. Reuse the existing `_get/_post/_patch` status-check + throw-Exception pattern (no `ApiException` class exists).
- `CheckoutScreen` (`principal_vorder.dart`) is rewritten from the current single-page fake-success into the **4-step flow** the prototype specifies: cart → address → bill → pay → done, with `PR_ecCartBadge`, empty-cart state, `PR_EC_PAY_METHODS` selection, and a real full-screen **done** state (order id + total + eta + "Track in Purchase Orders" + "Continue shopping").
- **Honest states:** disabled "Pay" while in flight (`_busyId` gate); real error on failure; no fake SnackBar. Money displayed in ₹ from paise.
- One build at the end of the batch (owner rule: "baar baar build mat do"); verify via `flutter analyze` 0 errors + `flutter build apk --debug`, and API-level curl (login `principal@demo.edumid` / `EdumidDemo@123`, assert `role=school_admin`, `POST /client/orders` returns 201 + row, cross-tenant 404).

## 10. Migration plan (proposed — NOT executed)

- **0029_client_orders.sql** (next number after 0028): additive `CREATE TABLE IF NOT EXISTS client_orders / client_order_items`, indexes, RLS policy; **no destructive change**, no FK cascade to students/other tables. Idempotent (`IF NOT EXISTS`).
- Apply via the established demo-DB mechanism (apply new `.sql` with `node -e` + `pool.query(sql)` — the `pgmigrations` bookkeeping table is empty on the demo DB, so `npm run migration:run` would re-run all migrations and fail).
- **No migration is executed in this engagement** (owner boundary §E). This section is the plan for the post-authorization implementation work package.

## 11. Owner decisions REQUIRED before this can be built

| # | Decision | Why it blocks |
|---|---|---|
| **D-A** | **GST treatment on client orders** — the prototype hard-codes 18% (`PR_ecTotals`). Is a direct order taxable at 18%? Is the school the B2B recipient (input-credit) or B2C? | **D-005 (GST) is BLOCKED on the CA.** The money model cannot be finalized without it. Until ruled, GST must stay a **configurable rate** (default off or the prototype's 18%, clearly provisional), never hard-coded. |
| **D-B** | **Shipping rule** — prototype uses flat ₹250 under ₹5,000, free over ₹5,000. Confirm the real rule (and whether it is per-order or per-vendor). | The `shipping_fee` snapshot and totals depend on it. Low-risk default = the prototype rule, but must be owner-confirmed as a business rule. |
| **D-C** | **C75 privacy boundary on direct orders** — exactly which identity fields may the vendor see on a client direct order (delivery address vs school name)? | Determines the vendor-facing projection; a C75 violation is a data-privacy breach. |
| **D-D** | **Payment methods at launch** — are all four (`upi`/`card`/`netbank`/`cod`) enabled, and is Razorpay the online processor (reuse existing gateway)? | Scope of the payment step + `RAZORPAY_ENABLED` dependency. |
| **D-E** | **Does a direct order create a vendor-visible fulfilment task, or does it enter the existing `print_orders` pipeline?** | Determines whether direct orders feed the existing production/dispatch modules or need their own vendor-side handling (the latter is a larger scope). |
| **D-F** | **PRS §26 amendment** — the direct-order concept (new `client_orders`) is a new business capability. It needs a PRS row (next C-number) and a formal decision ID via §26 change control, like every other business rule. | Cannot implement an un-recorded business rule (AGENTS.md: no invented business rules; every rule traces to the PRS). |

## 12. Acceptance criteria (for the post-authorization implementation work package)

1. `POST /client/orders` creates an order + items in one transaction, recomputing totals server-side; returns 201 with order id/order_no/totals/eta/status.
2. Cross-tenant access to any `/client/orders/:id` → 404; missing client scope → 404 `NO_CLIENT_SCOPE`.
3. Price tampering (client-sent totals) is ignored — server recomputes from catalog.
4. Online payment: `POST .../pay` returns a real Razorpay payment link (or 503 with a clear message when `RAZORPAY_ENABLED=false`); webhook (signature-verified) flips `payment_status → paid`. COD: `cod_pending`, no gateway call.
5. Cancel allowed only while `status='requested'`; otherwise 409. Audited.
6. Every lifecycle/payment/cancel transition writes an `audit_events` row.
7. Flutter checkout is the full 4-step flow with real success/error/empty/disabled states; no fake-success SnackBar; `flutter analyze` 0 errors; `flutter build apk --debug` green; API-level curl proves 201 + row + 404 isolation.
8. New migration `0029_client_orders.sql` is additive, idempotent, no destructive change, and is applied on the demo DB via `node -e` + `pool.query`.
9. e2e spec covers: create (happy path), price-tamper ignored, cross-tenant 404, cancel-after-production 409, COD vs online payment paths, audit rows written.
10. GST is read from configuration (never hard-coded) until **D-A (D-005)** is ruled.

---

### Non-finality

This is a **planning-only architecture proposal**. It is **NOT an approved business decision** and **NOT Phase 1 authorization**. It depends on owner decisions **D-A…D-F** (§11), of which **D-A (GST) is externally blocked on D-005 (CA)**. No requirement here is binding until the owner approves the architecture, the PRS §26 amendment (D-F) is recorded, and Phase 1 is explicitly authorized. The existing M1–M7 implementation and all prototype/source files are **preserved untouched**.