# EdumID Ownership Hierarchy (authoritative business model)

User-defined Nov 2026. This governs who owns/assigns what across the platform.

## Hierarchy
- **Super Admin** → own Staff + own Production Manager(s). Platform-wide.
- **Admin** → own Staff + own Production Manager + own Clients + **DEFAULT online vendors assigned** to it.
- **Main Vendor** (= Vendor) → own Staff + own Production Manager + own Clients + **DEFAULT online clients + DEFAULT sub-vendors assigned** + can take **ONLINE ORDERS from the web portal**.
- **Sub Vendor** → own Clients.
- **ALL roles Admin → Sub Vendor** can **SELL products** (e-commerce) + **DISPATCH** them.

## Scope rules (from roadmap §W / BR-004)
- Every role sees ONLY its own subtree (own staff, own PMs, own clients, own sub-vendors, own orders).
- Default-assigned entities (online vendors→Admin, online clients/sub-vendors→Main Vendor) appear as "default queue" but are still owned/managed by the assigning parent.

## Gap audit vs current Web_Console consoles (Nov 2026)
| Requirement | SA | AD | VN | SV |
|---|---|---|---|---|
| Own Staff (nav/route) | ❌ | ❌ | ✅ (My Staff) | ❌ |
| Own Production Manager | ✅ (pms data) | ❌ weak | ❌ | ❌ |
| Own Clients | ✅ | ✅ | ✅ | ✅ |
| Own Sub Vendors | ✅ | weak | ✅ | — (is itself SV) |
| Sell products (e-commerce surface) | ❌ | ❌ | ❌ | ❌ |
| Dispatch | ✅ | weak | ✅ | ✅ |

## Order intake — Main Vendor online portal (3 streams) [user-defined]
A Main Vendor is assigned by Admin and runs its OWN online portal. The portal takes THREE order streams:
1. **Retail orders** — from the public web portal (any retail customer).
2. **Vendor orders** — other Main/Sub vendors place wholesale/B2B orders WITH this Main Vendor (vendor-to-vendor).
3. **Own-client orders** — from its own school-clients.
- **Implementation (VN console):** add an **"Online Orders"** route with 3 tabs (Retail / Vendor / Own-Client); every order carries a **source badge**. Distinct from existing ID-card Print Orders.
- **Sub Vendor** places orders for **itself AND its assigned clients** (own + assigned-client orders). Sub Vendor sees/operates only orders assigned to it by the Main Vendor.

## Role creation + scope authority [user-defined, AUTHORITATIVE]
- **Super Admin = TOP USER = PLATFORM OWNER.** Can create/add ANYTHING: new Super Admin, Admin, Main Vendor, Sub Vendor, Client.
- **Admin can create Admin** (but NOT another Super Admin — only Super Admin appoints Super Admins).
- Creation/scope chains (who can have/create what below them):
  - **Super Admin** → Super Admin, Admin, Main Vendor, Sub Vendor, Client (everything).
  - **Admin** → Main Vendor → Vendor → Sub Vendor → Client.
  - **Main Vendor** → B2C Web Portal, Sub Vendor, Client.
  - **Vendor** → Sub Vendor, Client.
  - **Sub Vendor** → Client ONLY.
- Enforcement: every console's "add/create" actions must be limited to the children its role is allowed to create; no role can create a role above or equal-to its own authority (except Super Admin creating Super Admin, and Admin creating Admin).

## Implementation pass (Batch 4+) — per console
1. **Dashboard "My Org" strip** — show counts + links: My Staff, My Production Managers, My Clients, My Sub Vendors (only the relations the role owns).
2. **Add missing routes** — SA: own Staff; AD: own Staff + own Production Managers; VN: own Production Managers; SV: own Staff (if applicable).
3. **Sell products + Dispatch surface** — AD, VN, SV each get a product-catalog/sell + dispatch capability (they sell ID-card products/photobooks and dispatch them).
4. **Online order intake (VN)** — Main Vendor can receive online orders from the public web portal (ties to the e-commerce website in `website/`).
5. **Default-assigned queues** — Admin sees default online vendors; Main Vendor sees default online clients + sub-vendors.
