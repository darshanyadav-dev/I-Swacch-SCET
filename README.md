# SC-02: i-Swachh SCET — Integrated Hygiene & Campus Sanitation Management System

A runnable, mobile-first **Progressive Web App (PWA)**, **REST API**, and **SQLite** relational prototype built for SCET's 40,000+ sq. m campus (~3,000 daily users) across **15 dual-key zones** in 5 blocks (`MB`, `EB`, `AB`, `SH`, `CY`).

## Repository Structure
- `data/` — `schema.sql`, `seed.sql` (15 zones, contractors, initial logs/complaints), and `scet_staff_50.json` (50 staff/worker/supervisor/admin/student records).
- `backend/` — Node.js + Express + `node:sqlite` REST API, SLA status engine, photo proof storage (`backend/uploads/proofs/`), and PWA static server.
- `frontend/` — Mobile-first PWA with `/scan` (Student QR & PIN Portal), `/floor` (Worker & Supervisor Check-In + Offline Sync + SMS Simulator), and `/admin` (SLA Command Center + 50-Staff Import + Printable QR Cards).
- `docs/` — `ARCHITECTURE.md`, `API_CONTRACT.md`, and `USER_MANUAL.md`.

## Quick Start

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Initialize & Seed Database (Optional — auto-runs on first server start)
```bash
npm run seed
```

### 3. Start the Application
```bash
npm start
```
The server runs at `http://localhost:3000`:
- **Landing / Role Switcher:** http://localhost:3000/
- **Student QR & PIN Portal:** http://localhost:3000/scan (try `?zone=MB-G-WR01` or `?pin=1001`)
- **Floor Ops (Supervisor Proxy + Offline Sync + SMS):** http://localhost:3000/floor
- **Admin SLA Command Center:** http://localhost:3000/admin

## Key Demo Flows
1. **50-Staff Bulk Import:** Open `/admin` and click **1-Click Import scet_staff_50.json** (idempotent `UPSERT` by `staff_code`).
2. **Duplicate Issue Grouping (`+1 Priority`):** Open `/scan?pin=2002` to view active issues and tap **+1 Priority** instead of creating a duplicate.
3. **Button-Phone Worker Support:**
   - In `/floor`, select a `[Button Phone]` worker to trigger **Supervisor Proxy Mode**.
   - Or use the **Simulated SMS / PIN Webhook** (`CLEAN 1001` from `9898100001`).
4. **Offline Dead-Zone Queue:** In `/floor`, toggle **Simulate Basement / Wi-Fi Dead Zone**, submit a check-in, then uncheck to watch **IndexedDB** auto-sync.
5. **Printable QR + PIN Cards:** In `/admin`, toggle between Key Demo Zones and All 15 Zones and click **Print QR Cards**.
