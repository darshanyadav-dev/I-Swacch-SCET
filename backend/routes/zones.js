const express = require('express');
const { getDb } = require('../db/database');
const { computeZoneStatus } = require('../utils/sla');

const router = express.Router();

function findZoneByIdentifier(db, identifier) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  return db
    .prepare(
      `SELECT z.*, c.name AS contractor_name, c.contact_person AS contractor_contact, c.phone AS contractor_phone
       FROM zones z
       JOIN contractors c ON c.id = z.contractor_id
       WHERE UPPER(z.zone_code) = UPPER(?) OR z.short_pin = ?`
    )
    .get(raw, raw);
}

function enrichZone(db, zone) {
  const latestLog = db
    .prepare(
      `SELECT cl.*, u.name AS worker_name, u.staff_code AS worker_code
       FROM cleaning_logs cl
       JOIN users u ON u.id = cl.worker_id
       WHERE cl.zone_id = ?
       ORDER BY cl.cleaned_at DESC, cl.id DESC
       LIMIT 1`
    )
    .get(zone.id);

  const openComplaintRow = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM complaints
       WHERE zone_id = ? AND status IN ('open', 'assigned')`
    )
    .get(zone.id);

  const sla = computeZoneStatus(zone, latestLog, openComplaintRow.count);
  return {
    ...zone,
    ...sla,
    open_complaints_count: openComplaintRow.count,
    latest_log: latestLog || null,
  };
}

router.get('/', (req, res) => {
  const db = getDb();
  const { block } = req.query;
  const zones = block
    ? db
        .prepare(
          `SELECT z.*, c.name AS contractor_name
           FROM zones z
           JOIN contractors c ON c.id = z.contractor_id
           WHERE UPPER(z.block) = UPPER(?)
           ORDER BY z.short_pin ASC`
        )
        .all(String(block))
    : db
        .prepare(
          `SELECT z.*, c.name AS contractor_name
           FROM zones z
           JOIN contractors c ON c.id = z.contractor_id
           ORDER BY z.short_pin ASC`
        )
        .all();

  const enriched = zones.map((z) => enrichZone(db, z));
  res.json(enriched);
});

router.get('/:identifier', (req, res) => {
  const db = getDb();
  const zone = findZoneByIdentifier(db, req.params.identifier);
  if (!zone) {
    return res.status(404).json({ error: `Zone not found for identifier "${req.params.identifier}"` });
  }
  return res.json(enrichZone(db, zone));
});

router.get('/:identifier/active-issues', (req, res) => {
  const db = getDb();
  const zone = findZoneByIdentifier(db, req.params.identifier);
  if (!zone) {
    return res.status(404).json({ error: `Zone not found for identifier "${req.params.identifier}"` });
  }

  const issues = db
    .prepare(
      `SELECT c.*, u.name AS assigned_worker_name
       FROM complaints c
       LEFT JOIN users u ON u.id = c.assigned_to
       WHERE c.zone_id = ? AND c.status IN ('open', 'assigned')
       ORDER BY c.upvotes DESC, c.created_at DESC`
    )
    .all(zone.id);

  return res.json({
    zone: enrichZone(db, zone),
    issues,
  });
});

router.post('/', (req, res) => {
  const db = getDb();
  const { zone_code, short_pin, name, block, floor, zone_type, frequency_mins, contractor_id } = req.body || {};
  if (!zone_code || !short_pin || !name || !block || !floor || !zone_type || !contractor_id) {
    return res.status(400).json({
      error: 'Missing required fields: zone_code, short_pin, name, block, floor, zone_type, contractor_id',
    });
  }

  try {
    const info = db
      .prepare(
        `INSERT INTO zones (zone_code, short_pin, name, block, floor, zone_type, frequency_mins, contractor_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(zone_code).trim().toUpperCase(),
        String(short_pin).trim(),
        String(name).trim(),
        String(block).trim().toUpperCase(),
        String(floor).trim(),
        String(zone_type).trim(),
        Number(frequency_mins) || 120,
        Number(contractor_id)
      );

    const created = db.prepare('SELECT * FROM zones WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json(created);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

module.exports = {
  router,
  findZoneByIdentifier,
  enrichZone,
};
