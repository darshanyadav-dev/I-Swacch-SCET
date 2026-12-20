# API Contract — i-Swachh SCET

Base URL: `http://localhost:3000/api`

## Health
- **`GET /health`** → `{ status: "ok", service, timestamp }`

## Admin & Staff
- **`POST /admin/import-staff`**
  - Accepts `application/json` (array of staff, `{ staff: [...] }`, or `{ useSeedFile: true }`) or `multipart/form-data` (`file` `.json`).
  - Required fields per record: `staff_code`, `name`, `role` (`admin|supervisor|worker|student`), `phone`, `department`.
  - Response: `{ inserted, updated, skipped, errors }`
- **`GET /admin/users?role=worker|supervisor|admin|student`** → Array of active users.
- **`GET /admin/contractors`** → Array of contractors.

## Zones (Dual-Key Lookup)
- **`GET /zones?block=MB`** → All zones (optionally filtered by block) enriched with live SLA status.
- **`GET /zones/:identifier`** → Lookup by `zone_code` (`MB-G-WR01`) or 4-digit `short_pin` (`1001`).
- **`GET /zones/:identifier/active-issues`** → `{ zone, issues }` where `issues` are `open` or `assigned` complaints sorted by `upvotes DESC`.
- **`POST /zones`** → Create a new zone.

## Check-Ins & SMS Webhook
- **`GET /checkins?limit=50`** → Recent cleaning logs with zone, worker, and supervisor details.
- **`POST /checkins`** (`multipart/form-data` or `application/json`)
  - Fields: `zone_code` (or `short_pin`), `worker_id`, optional `supervisor_id`, `capture_mode` (`qr_photo|supervisor_proxy|sms_pin`), `is_offline_synced`, `cleaned_at`, optional `photo` file.
  - Updates `zones.last_cleaned_at` and returns created log (`201`).
- **`POST /webhook/sms`** (`application/json`)
  - Body: `{ "from_phone": "9898100001", "message_body": "CLEAN 1001" }`
  - Matches worker by phone and zone by `short_pin`, logs `sms_pin` check-in (`201`).

## Complaints & SLA Triage
- **`GET /complaints?status=open&reported_by_code=SCET-STU-01`**
- **`GET /complaints/:id`**
- **`POST /complaints`**
  - Body: `{ zone_code (or short_pin/zone_id), reported_by_code, category, description }`
  - Assigns `sla_deadline` (30 mins for critical/water/plumbing, 120 mins for routine).
- **`PATCH /complaints/:id/upvote`** → Increments `upvotes` by 1.
- **`PATCH /complaints/:id/assign`** → Body: `{ worker_id }`; sets `status = "assigned"`.
- **`PATCH /complaints/:id/resolve`** (`multipart/form-data` or JSON) → Optional `photo` file; sets `status = "resolved"`, `resolved_at`, `resolved_photo_url`.

## Dashboard
- **`GET /dashboard/summary`**
  - Returns `{ generated_at, status_counts, zones, active_complaints, recent_resolved_complaints, contractor_scorecards, user_stats }`.
