const express = require('express');
const { getDb } = require('../db/database');
const { findZoneByIdentifier } = require('./zones');
const { uploadProof } = require('../utils/upload');
const { toDbUtcString } = require('../utils/sla');

const router = express.Router();
const VALID_MODES = new Set(['qr_photo', 'supervisor_proxy', 'sms_pin']);

router.get('/', (req, res) => {
  const db = getDb();
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = db
    .prepare(
      `SELECT cl.*, z.zone_code, z.short_pin, z.name AS zone_name, z.block,
              w.name AS worker_name, w.staff_code AS worker_code, w.has_smartphone AS worker_has_smartphone,
              s.name AS supervisor_name, s.staff_code AS supervisor_code
       FROM cleaning_logs cl
       JOIN zones z ON z.id = cl.zone_id
       JOIN users w ON w.id = cl.worker_id
       LEFT JOIN users s ON s.id = cl.supervisor_id
       ORDER BY cl.cleaned_at DESC, cl.id DESC
       LIMIT ?`
    )
    .all(limit);
  res.json(rows);
});

router.post('/', uploadProof.single('photo'), (req, res) => {
  const db = getDb();
  const body = req.body || {};
  const identifier = body.zone_code || body.short_pin || body.zone_identifier;

  if (!identifier || !body.worker_id) {
    return res.status(400).json({ error: 'zone_code (or short_pin) and worker_id are required.' });
  }

  const zone = findZoneByIdentifier(db, identifier);
  if (!zone) {
    return res.status(404).json({ error: `Zone not found for "${identifier}"` });
  }

  const worker = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(body.worker_id));
  if (!worker) {
    return res.status(404).json({ error: `Worker not found for id "${body.worker_id}"` });
  }

  let supervisorId = null;
  if (body.supervisor_id !== undefined && body.supervisor_id !== null && body.supervisor_id !== '') {
    const sup = db.prepare('SELECT id FROM users WHERE id = ?').get(Number(body.supervisor_id));
    if (!sup) {
      return res.status(404).json({ error: `Supervisor not found for id "${body.supervisor_id}"` });
    }
    supervisorId = sup.id;
  }

  const captureMode = VALID_MODES.has(body.capture_mode) ? body.capture_mode : 'qr_photo';
  const isOfflineSynced =
    body.is_offline_synced === true || body.is_offline_synced === 'true' || body.is_offline_synced === '1' || body.is_offline_synced === 1
      ? 1
      : 0;
  const cleanedAt = toDbUtcString(body.cleaned_at) || toDbUtcString(new Date());
  const photoUrl = req.file ? `/uploads/proofs/${req.file.filename}` : body.photo_url || null;

  const info = db
    .prepare(
      `INSERT INTO cleaning_logs (zone_id, worker_id, supervisor_id, capture_mode, photo_url, is_offline_synced, cleaned_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(zone.id, worker.id, supervisorId, captureMode, photoUrl, isOfflineSynced, cleanedAt);

  db.prepare(
    `UPDATE zones
     SET last_cleaned_at = CASE
       WHEN last_cleaned_at IS NULL OR ? > last_cleaned_at THEN ?
       ELSE last_cleaned_at
     END
     WHERE id = ?`
  ).run(cleanedAt, cleanedAt, zone.id);

  const created = db
    .prepare(
      `SELECT cl.*, z.zone_code, z.short_pin, z.name AS zone_name, w.name AS worker_name
       FROM cleaning_logs cl
       JOIN zones z ON z.id = cl.zone_id
       JOIN users w ON w.id = cl.worker_id
       WHERE cl.id = ?`
    )
    .get(info.lastInsertRowid);

  return res.status(201).json(created);
});

module.exports = router;
