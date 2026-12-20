const express = require('express');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../db/database');
const { uploadJson } = require('../utils/upload');

const router = express.Router();
const VALID_ROLES = new Set(['admin', 'supervisor', 'worker', 'student']);

function parseStaffPayload(req) {
  if (req.file) {
    const raw = req.file.buffer.toString('utf8');
    return JSON.parse(raw);
  }
  if (Array.isArray(req.body)) {
    return req.body;
  }
  if (req.body && Array.isArray(req.body.staff)) {
    return req.body.staff;
  }
  if (req.body && req.body.useSeedFile) {
    const seedJsonPath = path.join(__dirname, '..', '..', 'data', 'scet_staff_50.json');
    return JSON.parse(fs.readFileSync(seedJsonPath, 'utf8'));
  }
  return null;
}

router.post('/import-staff', uploadJson.single('file'), (req, res) => {
  let records;
  try {
    records = parseStaffPayload(req);
  } catch (err) {
    return res.status(400).json({ error: `Invalid JSON payload: ${err.message}` });
  }

  if (!Array.isArray(records)) {
    return res.status(400).json({
      error: 'Expected a JSON array of staff records or a .json file upload.',
    });
  }

  const db = getDb();
  const findStmt = db.prepare('SELECT * FROM users WHERE staff_code = ?');
  const insertStmt = db.prepare(`
    INSERT INTO users (staff_code, name, role, phone, department, has_smartphone, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const updateStmt = db.prepare(`
    UPDATE users
    SET name = ?, role = ?, phone = ?, department = ?, has_smartphone = ?, is_active = ?, updated_at = datetime('now')
    WHERE staff_code = ?
  `);

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const errors = [];

  const runImport = () => {
    records.forEach((rec, index) => {
      if (!rec || typeof rec !== 'object') {
        skipped += 1;
        errors.push({ index, reason: 'Record must be an object' });
        return;
      }

      const staffCode = String(rec.staff_code || '').trim();
      const name = String(rec.name || '').trim();
      const role = String(rec.role || '').trim().toLowerCase();
      const phone = String(rec.phone || '').trim();
      const department = String(rec.department || '').trim();

      if (!staffCode || !name || !role || !phone || !department) {
        skipped += 1;
        errors.push({
          index,
          staff_code: staffCode || null,
          reason: 'Missing required field(s): staff_code, name, role, phone, department',
        });
        return;
      }

      if (!VALID_ROLES.has(role)) {
        skipped += 1;
        errors.push({
          index,
          staff_code: staffCode,
          reason: `Invalid role "${role}". Allowed: admin, supervisor, worker, student`,
        });
        return;
      }

      const hasSmartphone = rec.has_smartphone === undefined ? 1 : rec.has_smartphone ? 1 : 0;
      const isActive = rec.is_active === undefined ? 1 : rec.is_active ? 1 : 0;

      const existing = findStmt.get(staffCode);
      if (!existing) {
        insertStmt.run(staffCode, name, role, phone, department, hasSmartphone, isActive);
        inserted += 1;
      } else {
        const unchanged =
          existing.name === name &&
          existing.role === role &&
          existing.phone === phone &&
          existing.department === department &&
          Number(existing.has_smartphone) === hasSmartphone &&
          Number(existing.is_active) === isActive;

        if (unchanged) {
          skipped += 1;
        } else {
          updateStmt.run(name, role, phone, department, hasSmartphone, isActive, staffCode);
          updated += 1;
        }
      }
    });
  };

  db.exec('BEGIN TRANSACTION');
  try {
    runImport();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: `Import failed: ${err.message}` });
  }

  return res.json({ inserted, updated, skipped, errors });
});

router.get('/users', (req, res) => {
  const db = getDb();
  const { role } = req.query;
  let rows;
  if (role) {
    rows = db
      .prepare('SELECT * FROM users WHERE role = ? AND is_active = 1 ORDER BY name ASC')
      .all(String(role).toLowerCase());
  } else {
    rows = db.prepare('SELECT * FROM users ORDER BY role ASC, name ASC').all();
  }
  res.json(rows);
});

router.get('/contractors', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM contractors ORDER BY id ASC').all();
  res.json(rows);
});

module.exports = router;
