PRAGMA foreign_keys = ON;

-- Contractors
INSERT INTO contractors (id, name, contact_person, phone, email) VALUES
  (1, 'SwachhTech Facility Services', 'Rajesh Patel', '9825011001', 'ops@swachhtech.in'),
  (2, 'GreenCampus Hygiene Pvt Ltd', 'Meena Deshmukh', '9825011002', 'care@greencampus.in'),
  (3, 'Nirmal Campus Care', 'Suresh Solanki', '9825011003', 'support@nirmalcare.in');

-- Core Initial Users (expanded/upserted via scet_staff_50.json import)
INSERT INTO users (id, staff_code, name, role, phone, department, has_smartphone, is_active) VALUES
  (1, 'SCET-ADM-01', 'Dr. Kavita Shah', 'admin', '9898000001', 'Campus Administration', 1, 1),
  (2, 'SCET-SUP-01', 'Mahesh Gohil', 'supervisor', '9898000101', 'Sanitation - MB & CY', 1, 1),
  (3, 'SCET-SUP-02', 'Sunita Parmar', 'supervisor', '9898000102', 'Sanitation - EB & AB', 1, 1),
  (4, 'SCET-SUP-03', 'Vikram Rathod', 'supervisor', '9898000103', 'Sanitation - SH', 1, 1),
  (5, 'SCET-WRK-01', 'Rameshbhai Chauhan', 'worker', '9898100001', 'MB Sanitation', 0, 1),
  (6, 'SCET-WRK-02', 'Geetaben Makwana', 'worker', '9898100002', 'EB Sanitation', 1, 1),
  (7, 'SCET-WRK-03', 'Kantibhai Vasava', 'worker', '9898100003', 'SH Sanitation', 0, 1),
  (8, 'SCET-WRK-04', 'Laxmiben Gamit', 'worker', '9898100004', 'AB Sanitation', 1, 1),
  (9, 'SCET-STU-01', 'Aarav Mehta', 'student', '9898200001', 'Computer Engineering', 1, 1),
  (10, 'SCET-STU-02', 'Priya Desai', 'student', '9898200002', 'Civil Engineering', 1, 1);

-- 15 Dual-Key Campus Zones across 5 Blocks (MB, EB, AB, SH, CY)
INSERT INTO zones (id, zone_code, short_pin, name, block, floor, zone_type, frequency_mins, contractor_id, last_cleaned_at) VALUES
  (1,  'MB-G-WR01', '1001', 'Main Block Ground Washroom 01',         'MB', 'G', 'Washroom',     60,  1, datetime('now', '-20 minutes')),
  (2,  'MB-1-CR01', '1002', 'Main Block 1st Floor Corridor',          'MB', '1', 'Corridor',     180, 1, datetime('now', '-155 minutes')),
  (3,  'MB-2-LH01', '1003', 'Main Block 2nd Floor Lecture Hall',      'MB', '2', 'Lecture Hall', 240, 1, datetime('now', '-45 minutes')),
  (4,  'EB-B-LB01', '2001', 'Engineering Block Basement Lab 01',      'EB', 'B', 'Laboratory',   180, 2, datetime('now', '-35 minutes')),
  (5,  'EB-G-WR01', '2002', 'Engineering Block Ground Washroom 01',   'EB', 'G', 'Washroom',     60,  2, datetime('now', '-95 minutes')),
  (6,  'EB-1-WR02', '2003', 'Engineering Block 1st Floor Washroom',   'EB', '1', 'Washroom',     60,  2, datetime('now', '-15 minutes')),
  (7,  'EB-2-CR01', '2004', 'Engineering Block 2nd Floor Corridor',   'EB', '2', 'Corridor',     180, 2, datetime('now', '-40 minutes')),
  (8,  'AB-G-WR01', '3001', 'Admin Block Ground Washroom 01',         'AB', 'G', 'Washroom',     90,  2, datetime('now', '-25 minutes')),
  (9,  'AB-1-OF01', '3002', 'Admin Block 1st Floor Office Wing',      'AB', '1', 'Office',       240, 2, datetime('now', '-205 minutes')),
  (10, 'AB-2-CF01', '3003', 'Admin Block 2nd Floor Conference Wing',  'AB', '2', 'Conference',   240, 2, datetime('now', '-50 minutes')),
  (11, 'SH-G-CN01', '4001', 'Student Hub Ground Canteen',             'SH', 'G', 'Canteen',      60,  3, datetime('now', '-50 minutes')),
  (12, 'SH-G-WR01', '4002', 'Student Hub Ground Washroom 01',         'SH', 'G', 'Washroom',     60,  3, datetime('now', '-115 minutes')),
  (13, 'SH-1-AR01', '4003', 'Student Hub 1st Floor Activity Room',    'SH', '1', 'Common Area',  180, 3, datetime('now', '-30 minutes')),
  (14, 'CY-G-AT01', '5002', 'Courtyard Ground Atrium',                'CY', 'G', 'Courtyard',    180, 1, datetime('now', '-40 minutes')),
  (15, 'CY-G-PL01', '5001', 'Courtyard Ground Plaza & Waste Point',   'CY', 'G', 'Plaza',        120, 1, datetime('now', '-160 minutes'));

-- Cleaning Logs (recent + historical for SLA scorecards)
INSERT INTO cleaning_logs (zone_id, worker_id, supervisor_id, capture_mode, photo_url, is_offline_synced, cleaned_at) VALUES
  (1,  5, 2, 'supervisor_proxy', NULL, 0, datetime('now', '-20 minutes')),
  (1,  5, 2, 'supervisor_proxy', NULL, 0, datetime('now', '-80 minutes')),
  (2,  5, 2, 'supervisor_proxy', NULL, 0, datetime('now', '-155 minutes')),
  (3,  5, 2, 'qr_photo',         NULL, 0, datetime('now', '-45 minutes')),
  (4,  6, NULL, 'qr_photo',      NULL, 1, datetime('now', '-35 minutes')),
  (5,  6, NULL, 'qr_photo',      NULL, 0, datetime('now', '-95 minutes')),
  (6,  7, NULL, 'sms_pin',       NULL, 0, datetime('now', '-15 minutes')),
  (7,  6, NULL, 'qr_photo',      NULL, 0, datetime('now', '-40 minutes')),
  (8,  8, NULL, 'qr_photo',      NULL, 0, datetime('now', '-25 minutes')),
  (9,  8, NULL, 'qr_photo',      NULL, 0, datetime('now', '-205 minutes')),
  (10, 8, NULL, 'qr_photo',      NULL, 0, datetime('now', '-50 minutes')),
  (11, 7, 4, 'supervisor_proxy', NULL, 0, datetime('now', '-50 minutes')),
  (12, 7, 4, 'supervisor_proxy', NULL, 0, datetime('now', '-115 minutes')),
  (13, 7, 4, 'supervisor_proxy', NULL, 0, datetime('now', '-30 minutes')),
  (14, 5, 2, 'supervisor_proxy', NULL, 0, datetime('now', '-40 minutes')),
  (15, 5, 2, 'supervisor_proxy', NULL, 0, datetime('now', '-160 minutes'));

-- Initial Complaints (open, assigned, resolved)
INSERT INTO complaints (zone_id, reported_by_code, category, description, upvotes, status, assigned_to, sla_deadline, resolved_photo_url, created_at, resolved_at) VALUES
  (5,  'SCET-STU-01', 'Plumbing / Water Leak', 'Tap leaking near washbasin #2, floor wet and slippery.', 5, 'open', NULL, datetime('now', '+15 minutes'), NULL, datetime('now', '-15 minutes'), NULL),
  (12, 'SCET-STU-02', 'Washroom Hygiene', 'Soap dispenser empty and foul odor near entrance.', 3, 'assigned', 7, datetime('now', '+45 minutes'), NULL, datetime('now', '-75 minutes'), NULL),
  (11, 'SCET-STU-01', 'Waste Overflow', 'Food waste bin near tea counter is full.', 2, 'open', NULL, datetime('now', '+90 minutes'), NULL, datetime('now', '-30 minutes'), NULL),
  (1,  'SCET-STU-02', 'Spill / Wet Floor', 'Water spill outside main block washroom.', 4, 'resolved', 5, datetime('now', '-60 minutes'), NULL, datetime('now', '-120 minutes'), datetime('now', '-85 minutes')),
  (4,  'SCET-STU-01', 'Dust / Sweeping', 'Dust accumulation near basement lab server rack.', 1, 'resolved', 6, datetime('now', '-100 minutes'), NULL, datetime('now', '-240 minutes'), datetime('now', '-130 minutes'));
