# User Manual — i-Swachh SCET

## 1. Student Guide (`/scan`)
1. **Open the Zone:** Scan the wall QR code with your phone camera (which opens `/scan?zone=MB-G-WR01`) or open `/scan` and type the **4-digit PIN** (e.g., `1001`).
2. **Check Active Issues First:** If someone already reported the same issue, tap **`+1 Priority`** to boost its urgency instead of creating a duplicate.
3. **Report a New Issue:** Enter your College ID (e.g., `SCET-STU-01`), select a category, describe the issue, and submit. Critical plumbing/water issues automatically receive a **30-minute SLA**.
4. **Track Status:** Enter your Ticket ID in the **Track My Ticket Status** card to watch progress (`OPEN` → `ASSIGNED` → `RESOLVED`) and view the after-cleaning proof photo.

## 2. Sanitation Worker & Supervisor Guide (`/floor`)
1. **Standard Smartphone Check-In:** Select the zone (or scan its QR), choose `Worker Smartphone (QR + Live Photo)`, select your name, capture a live camera photo, and submit.
2. **Supervisor Proxy Mode (Button-Phone Workers):** Select a `[Button Phone]` worker from the roster. The form switches to **Supervisor Proxy Mode**, allowing the supervisor to select their own name and capture photo proof on the worker's behalf.
3. **SMS Fallback (Feature Phones):** Workers without smartphones can text `CLEAN <4-digit-PIN>` (e.g., `CLEAN 1001`) from their registered phone number. Use the **Simulated SMS / PIN Webhook** card on `/floor` to test this flow.
4. **Basement / Dead-Zone Offline Sync:** If Wi-Fi drops (or when **Simulate Basement / Wi-Fi Dead Zone** is checked), submissions are saved in **IndexedDB** (`Pending` counter increments) and automatically sync when connectivity returns.

## 3. Admin Guide (`/admin`)
1. **Live 15-Zone Grid:** Filter zones by Block (`MB`, `EB`, `AB`, `SH`, `CY`) or Status (`CLEAN`, `DUE_SOON`, `OVERDUE`, `UNVERIFIED_CLEAN`).
2. **Contractor SLA Scorecards:** Monitor `% On-Time Cleanings` and `% Complaints Resolved in SLA` per contractor.
3. **Complaint Triage:** Select a worker in the Active Complaint Queue and click **Assign**, then click **Resolve** to upload an after-cleaning proof photo.
4. **50-Staff Bulk Import:** Click **1-Click Import scet_staff_50.json** or upload a custom `.json` file. Re-running is idempotent (`inserted`, `updated`, `skipped`).
5. **Printable QR + PIN Cards:** Choose **Key Demo Zones (3)** or **All 15 Campus Zones** and click **Print QR Cards** to generate wall-ready cards.
