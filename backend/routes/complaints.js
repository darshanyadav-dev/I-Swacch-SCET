const express = require('express');
const { getDb } = require('../db/database');
const { findZoneByIdentifier } = require('./zones');
const { uploadProof } = require('../utils/upload');
const { computeComplaintSlaMinutes, toDbUtcString } = require('../utils/sla');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const { status, reported_by_code } = req.query;
  const clauses = [];
  const params = [];

  if (status) {
    clauses.push('c.status = ?');
    params.push(String(status).toLowerCase());
  }
  if (reported_by_code) {
    clauses.push('UPPER(c.reported_by_code) = UPPER(?)');
    params.push(String(reported_by_code).trim());
  }

  const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name, z.block,
              u.name AS assigned_worker_name, u.staff_code AS assigned_worker_code
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       LEFT JOIN users u ON u.id = c.assigned_to
       ${whereSql}
       ORDER BY c.upvotes DESC, c.created_at DESC`
    )
    .all(...params);

  res.json(rows);
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name, z.block,
              u.name AS assigned_worker_name, u.staff_code AS assigned_worker_code
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       LEFT JOIN users u ON u.id = c.assigned_to
       WHERE c.id = ?`
    )
    .get(Number(req.params.id));

  if (!row) {
    return res.status(404).json({ error: 'Complaint not found' });
  }
  return res.json(row);
});

router.post('/', (req, res) => {
  const db = getDb();
  const { zone_code, short_pin, zone_id, reported_by_code, category, description } = req.body || {};

  let zone = null;
  if (zone_id) {
    zone = db.prepare('SELECT * FROM zones WHERE id = ?').get(Number(zone_id));
  } else if (zone_code || short_pin) {
    zone = findZoneByIdentifier(db, zone_code || short_pin);
  }

  if (!zone) {
    return res.status(404).json({ error: 'Valid zone_id, zone_code, or short_pin is required.' });
  }

  const reporter = String(reported_by_code || '').trim().toUpperCase();
  const cat = String(category || '').trim();
  const desc = String(description || '').trim();

  if (!reporter || !cat || !desc) {
    return res.status(400).json({ error: 'reported_by_code, category, and description are required.' });
  }

  const slaMins = computeComplaintSlaMinutes(cat, desc);
  const createdAt = new Date();
  const deadline = new Date(createdAt.getTime() + slaMins * 60000);

  const info = db
    .prepare(
      `INSERT INTO complaints (zone_id, reported_by_code, category, description, upvotes, status, sla_deadline, created_at)
       VALUES (?, ?, ?, ?, 1, 'open', ?, ?)`
    )
    .run(zone.id, reporter, cat, desc, toDbUtcString(deadline), toDbUtcString(createdAt));

  const created = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name, z.block
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       WHERE c.id = ?`
    )
    .get(info.lastInsertRowid);

  return res.status(201).json({
    ...created,
    sla_minutes: slaMins,
  });
});

router.patch('/:id/upvote', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Complaint not found' });
  }
  if (existing.status === 'resolved') {
    return res.status(400).json({ error: 'Cannot upvote a resolved complaint.' });
  }

  db.prepare('UPDATE complaints SET upvotes = upvotes + 1 WHERE id = ?').run(id);
  const updated = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       WHERE c.id = ?`
    )
    .get(id);

  return res.json(updated);
});

router.patch('/:id/assign', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { worker_id, assigned_to } = req.body || {};
  const targetWorkerId = Number(worker_id || assigned_to);

  const existing = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Complaint not found' });
  }
  if (!targetWorkerId) {
    return res.status(400).json({ error: 'worker_id is required to assign a complaint.' });
  }

  const worker = db.prepare('SELECT id, name FROM users WHERE id = ?').get(targetWorkerId);
  if (!worker) {
    return res.status(404).json({ error: `Worker not found for id "${targetWorkerId}"` });
  }

  db.prepare(`UPDATE complaints SET assigned_to = ?, status = 'assigned' WHERE id = ?`).run(worker.id, id);

  const updated = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name, u.name AS assigned_worker_name
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       LEFT JOIN users u ON u.id = c.assigned_to
       WHERE c.id = ?`
    )
    .get(id);

  return res.json(updated);
});

router.patch('/:id/resolve', uploadProof.single('photo'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Complaint not found' });
  }

  const resolvedPhotoUrl = req.file
    ? `/uploads/proofs/${req.file.filename}`
    : (req.body && req.body.resolved_photo_url) || existing.resolved_photo_url || null;
  const resolvedAt = toDbUtcString(new Date());

  db.prepare(
    `UPDATE complaints
     SET status = 'resolved', resolved_photo_url = ?, resolved_at = ?
     WHERE id = ?`
  ).run(resolvedPhotoUrl, resolvedAt, id);

  const updated = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name, u.name AS assigned_worker_name
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       LEFT JOIN users u ON u.id = c.assigned_to
       WHERE c.id = ?`
    )
    .get(id);

  return res.json(updated);
});

module.exports = router;
