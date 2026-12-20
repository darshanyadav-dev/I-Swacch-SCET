# Architecture — i-Swachh SCET (SC-02)

## 1. Four-Layer Architecture
1. **Presentation Layer (Mobile-First PWA — `/frontend`)**
   - Served as static HTML/CSS/ES6 modules with `manifest.json` and Service Worker (`sw.js`) for offline shell caching.
   - Three role-tailored entry points: `/scan` (Students), `/floor` (Workers & Supervisors), `/admin` (Facility Admins).
   - Client-side `IndexedDB` (`offline-queue.js`) stores check-in payloads and camera `Blob`s during basement/Wi-Fi dead zones and auto-syncs on `online` events.
2. **API & Business Logic Layer (`/backend`)**
   - Express REST API (`server.js` + modular routes in `routes/`).
   - Dual-key zone resolver (`zone_code` or 4-digit `short_pin`).
   - SLA engine (`utils/sla.js`) computing live zone states and complaint deadlines (30 mins critical/water/plumbing vs. 120 mins routine).
   - Multipart file upload handler (`multer`) saving camera proofs to `backend/uploads/proofs/`.
3. **Persistence Layer (`/backend/db/iswachh.db` & `/data/schema.sql`)**
   - Relational SQLite database (`node:sqlite` `DatabaseSync` in WAL mode with foreign keys enabled).
   - Tables: `contractors`, `users`, `zones`, `cleaning_logs`, `complaints`.
4. **External Integration Adapters**
   - **SMS/PIN Webhook (`POST /api/webhook/sms`):** Parses `CLEAN <4-digit-PIN>` from button-phone workers.
   - **Staff Bulk Import (`POST /api/admin/import-staff`):** Idempotent `UPSERT` from JSON array or `.json` file upload.

## 2. Zone Status Lifecycle
Each of the 15 zones is evaluated dynamically by `computeZoneStatus()` in `backend/utils/sla.js`:
- **OVERDUE (Red):** `elapsed_mins > frequency_mins` (or never cleaned).
- **UNVERIFIED_CLEAN (Amber):** Within `frequency_mins`, but has `>= 1` active (`open`/`assigned`) complaint OR the latest check-in was `sms_pin` without photo proof.
- **DUE_SOON (Yellow):** Within `frequency_mins`, no active complaints, and `elapsed_mins >= 75%` of `frequency_mins`.
- **CLEAN (Green):** Within `frequency_mins`, `< 75%` elapsed, verified check-in, and zero active complaints.

## 3. Complaint Lifecycle
`OPEN` (created with 30m or 120m SLA deadline; students can `+1 Priority` upvote) $\rightarrow$ `ASSIGNED` (admin assigns worker) $\rightarrow$ `RESOLVED` (with optional after-cleaning photo proof and `resolved_at` timestamp for contractor SLA scorecards).

## 4. 15-Zone Dual-Key Taxonomy
| Zone Code | PIN | Block | Floor | Type | SLA (mins) |
|---|---|---|---|---|---|
| `MB-G-WR01` | `1001` | MB | G | Washroom | 60 |
| `MB-1-CR01` | `1002` | MB | 1 | Corridor | 180 |
| `MB-2-LH01` | `1003` | MB | 2 | Lecture Hall | 240 |
| `EB-B-LB01` | `2001` | EB | B | Laboratory | 180 |
| `EB-G-WR01` | `2002` | EB | G | Washroom | 60 |
| `EB-1-WR02` | `2003` | EB | 1 | Washroom | 60 |
| `EB-2-CR01` | `2004` | EB | 2 | Corridor | 180 |
| `AB-G-WR01` | `3001` | AB | G | Washroom | 90 |
| `AB-1-OF01` | `3002` | AB | 1 | Office | 240 |
| `AB-2-CF01` | `3003` | AB | 2 | Conference | 240 |
| `SH-G-CN01` | `4001` | SH | G | Canteen | 60 |
| `SH-G-WR01` | `4002` | SH | G | Washroom | 60 |
| `SH-1-AR01` | `4003` | SH | 1 | Common Area | 180 |
| `CY-G-AT01` | `5002` | CY | G | Courtyard | 180 |
| `CY-G-PL01` | `5001` | CY | G | Plaza | 120 |
