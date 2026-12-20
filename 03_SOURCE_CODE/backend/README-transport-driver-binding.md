# Transport: driver↔user binding + C75 live-location kill switch

Backend contract for the driver app lane (2026-12-21). Base prefix `/api/v1`.
All routes are tenant-scoped from the verified token (`client` claim) — never from the body.
Audit table is `audit_events` (append-only).

## 1. Bind / unbind a driver login — `PATCH /transport/drivers/:id`

ONE write path (there is no `/link-user` route). Role gate: `school_admin`, `super_principal`,
`admin` (and `super_admin` bypass). Scope: the caller's own campus (C22) — another school's
driver row → `404 DRIVER_NOT_FOUND`.

Request body (all optional):

```json
{ "route": "r2", "vehicle": "UP-16-B-1234", "userId": "0f1e...uuid" }
```

| field    | meaning |
|----------|---------|
| `userId` | **uuid** → link the driver's login account. **`null`** → unlink (`user_id = NULL`). **absent** → leave the existing link untouched (route/vehicle-only PATCH keeps working). |
| `route`  | `COALESCE`-merged, absent/`null` keeps the old value |
| `vehicle`| same as `route` |

Validation for a non-null `userId`:

1. must be a UUID → else `400 DRIVER_USER_INVALID` (`userId is not a valid user id`)
2. the user must exist, be `deleted_at IS NULL` and have the **same `client_id`** → else
   `403 DRIVER_USER_INVALID` (a foreign school's user is indistinguishable from a missing one —
   no cross-tenant id oracle)
3. the user must hold role `driver` via `user_roles` → else `400 DRIVER_USER_INVALID`
4. a login may drive only ONE registry row (`idx_transport_drivers_user`, partial UNIQUE) →
   already linked to another row → `409 DRIVER_USER_TAKEN`

Response `200`:

```json
{ "data": { "id": "drv-1", "name": "Driver One", "driver_code": "D1", "mobile": "+91 ...",
            "vehicle": "UP-16-B-1234", "route": "r2", "license": "...", "status": "Active",
            "gps_enabled": true, "user_id": "0f1e...uuid" } }
```

Audit: `transport.driver.bind`, target `transport_drivers:<id>`,
meta `{ route, vehicle, userId, linked }`.

Why this exists: without it `transport_drivers.user_id` could only be set by SQL, so a real
driver login got `403 DRIVER_NOT_LINKED` from `GET /transport/driver/me`, `POST /transport/consent`
and `POST /transport/trips/start`.

## 2. `GET /transport/driver/me` — new fields (existing ones untouched)

`200` (driver role + `transport.driver.view_own`; no linked row → `403 DRIVER_NOT_LINKED`):

```json
{ "data": {
    "id": "drv-1", "name": "Driver One", "driver_code": "D1", "mobile": "+91 ...",
    "vehicle": "UP-16-B-1234", "route": "r2", "license": "...", "status": "Active",
    "gps_enabled": true, "user_id": "0f1e...uuid",
    "lat": 28.53, "lng": 77.39, "speed": 8, "heading": 45, "ts": "2026-12-21T04:06:00.000Z",
    "stale": false,
    "lastFixAt": "2026-12-21T04:06:00.000Z",
    "activeTripId": "b7c1...uuid",
    "activeTripStartedAt": "2026-12-21T04:05:06.000Z"
} }
```

`lastFixAt`, `activeTripId`, `activeTripStartedAt` are **nullable** (`null` when there is no fix /
no open trip). `activeTripId` lets the app close an ORPHAN trip after a reinstall
(`POST /transport/trips/:id/end`).

## 3. C75 kill switch — `live_location.enabled`

Default = **OFF** (no row in `settings` → OFF). While OFF, `POST /transport/locations` and
`GET /transport/locations` answer honestly:

```json
403 { "code": "LIVE_LOCATION_DISABLED",
      "message": "Live location is disabled (server setting live_location.enabled = OFF; requires documented C75 approval)" }
```

No GPS fix is written while OFF (verified in e2e: `driver_locations` stays empty).

### How to turn it ON (documented C75 approval required)

The existing settings module is used — no new store. A **platform admin** (`super_admin`/`admin`)
holding `settings.manage` calls:

```
PUT /api/v1/settings/platform
Authorization: Bearer <platform-admin token>
{ "key": "live_location.enabled", "value": { "enabled": true } }
```

The stored row is `settings(scope='platform', scope_id NULL, role_key NULL, key='live_location.enabled')`.
`{ "enabled": false }` turns it back off. `GET /settings/platform` lists the current value.

## 4. Not built (honest status)

* Trip **pause/resume** (`Pause Trip` in the driver prototype) — the driver app currently keeps it
  in local state; there is no pause endpoint. `trips.status` is only `active`/`ended`.
* Student **boarding** (pickup/drop/absent writes) — no write endpoint; the staff bus-manifest is
  GET-only. Both need an owner decision on the boarding/pause data model.
