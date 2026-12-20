const express = require('express');
const { getDb } = require('../db/database');
const { toDbUtcString } = require('../utils/sla');

const router = express.Router();

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

router.post('/sms', (req, res) => {
  const db = getDb();
  const { from_phone, message_body } = req.body || {};

  if (!from_phone || !message_body) {
    return res.status(400).json({ error: 'from_phone and message_body are required.' });
  }

  const match = String(message_body).trim().match(/^CLEAN\s+(\d{4})$/i);
  if (!match) {
    return res.status(400).json({
      error: 'Invalid SMS format. Expected "CLEAN <4-digit-PIN>" (e.g. "CLEAN 1001").',
    });
  }

  const shortPin = match[1];
  const normalizedPhone = normalizePhone(from_phone);

  const workers = db.prepare('SELECT * FROM users WHERE is_active = 1').all();
  const worker = workers.find((u) => normalizePhone(u.phone) === normalizedPhone);
  if (!worker) {
    return res.status(404).json({
      error: `No active staff/worker found for phone "${from_phone}".`,
    });
  }

  const zone = db.prepare('SELECT * FROM zones WHERE short_pin = ?').get(shortPin);
  if (!zone) {
    return res.status(404).json({
      error: `No campus zone found for 4-digit PIN "${shortPin}".`,
    });
  }

  const cleanedAt = toDbUtcString(new Date());
  const info = db
    .prepare(
      `INSERT INTO cleaning_logs (zone_id, worker_id, supervisor_id, capture_mode, photo_url, is_offline_synced, cleaned_at)
       VALUES (?, ?, NULL, 'sms_pin', NULL, 0, ?)`
    )
    .run(zone.id, worker.id, cleanedAt);

  db.prepare('UPDATE zones SET last_cleaned_at = ? WHERE id = ?').run(cleanedAt, zone.id);

  return res.status(201).json({
    message: `SMS check-in recorded for ${zone.zone_code} (${shortPin}) by ${worker.name}.`,
    cleaning_log: {
      id: info.lastInsertRowid,
      zone_id: zone.id,
      zone_code: zone.zone_code,
      short_pin: zone.short_pin,
      worker_id: worker.id,
      worker_name: worker.name,
      capture_mode: 'sms_pin',
      cleaned_at: cleanedAt,
    },
  });
});

module.exports = router;
