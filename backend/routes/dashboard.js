const express = require('express');
const { getDb } = require('../db/database');
const { enrichZone } = require('./zones');
const { parseDbTimestamp } = require('../utils/sla');

const router = express.Router();

router.get('/summary', (_req, res) => {
  const db = getDb();
  const rawZones = db
    .prepare(
      `SELECT z.*, c.name AS contractor_name
       FROM zones z
       JOIN contractors c ON c.id = z.contractor_id
       ORDER BY z.short_pin ASC`
    )
    .all();

  const zones = rawZones.map((z) => enrichZone(db, z));

  const statusCounts = {
    CLEAN: 0,
    DUE_SOON: 0,
    OVERDUE: 0,
    UNVERIFIED_CLEAN: 0,
  };
  for (const z of zones) {
    if (statusCounts[z.status] !== undefined) {
      statusCounts[z.status] += 1;
    }
  }

  const activeComplaints = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name, z.block, z.contractor_id,
              u.name AS assigned_worker_name
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       LEFT JOIN users u ON u.id = c.assigned_to
       WHERE c.status IN ('open', 'assigned')
       ORDER BY c.upvotes DESC, c.sla_deadline ASC, c.created_at ASC`
    )
    .all();

  const recentResolvedComplaints = db
    .prepare(
      `SELECT c.*, z.zone_code, z.short_pin, z.name AS zone_name, z.block,
              u.name AS assigned_worker_name
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id
       LEFT JOIN users u ON u.id = c.assigned_to
       WHERE c.status = 'resolved'
       ORDER BY c.resolved_at DESC
       LIMIT 10`
    )
    .all();

  const contractors = db.prepare('SELECT * FROM contractors ORDER BY id ASC').all();
  const allComplaints = db
    .prepare(
      `SELECT c.*, z.contractor_id
       FROM complaints c
       JOIN zones z ON z.id = c.zone_id`
    )
    .all();

  const scorecards = contractors.map((contractor) => {
    const contractorZones = zones.filter((z) => z.contractor_id === contractor.id);
    const totalZones = contractorZones.length;
    const onTimeZones = contractorZones.filter((z) => z.status !== 'OVERDUE').length;
    const onTimeCleaningPct = totalZones > 0 ? Math.round((onTimeZones / totalZones) * 100) : 100;

    const contractorResolved = allComplaints.filter(
      (c) => c.contractor_id === contractor.id && c.status === 'resolved'
    );
    const withinSlaCount = contractorResolved.filter((c) => {
      const resolvedAt = parseDbTimestamp(c.resolved_at);
      const deadline = parseDbTimestamp(c.sla_deadline);
      return resolvedAt && deadline && resolvedAt.getTime() <= deadline.getTime();
    }).length;

    const complaintSlaPct =
      contractorResolved.length > 0
        ? Math.round((withinSlaCount / contractorResolved.length) * 100)
        : 100;

    const openComplaintsCount = allComplaints.filter(
      (c) => c.contractor_id === contractor.id && c.status !== 'resolved'
    ).length;

    return {
      contractor_id: contractor.id,
      contractor_name: contractor.name,
      contact_person: contractor.contact_person,
      phone: contractor.phone,
      total_zones: totalZones,
      on_time_zones: onTimeZones,
      on_time_cleaning_pct: onTimeCleaningPct,
      resolved_complaints: contractorResolved.length,
      complaints_within_sla_pct: complaintSlaPct,
      open_complaints: openComplaintsCount,
    };
  });

  const userStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_users,
         SUM(CASE WHEN role = 'worker' THEN 1 ELSE 0 END) AS total_workers,
         SUM(CASE WHEN role = 'worker' AND has_smartphone = 0 THEN 1 ELSE 0 END) AS button_phone_workers
       FROM users WHERE is_active = 1`
    )
    .get();

  res.json({
    generated_at: new Date().toISOString(),
    status_counts: statusCounts,
    zones,
    active_complaints: activeComplaints,
    recent_resolved_complaints: recentResolvedComplaints,
    contractor_scorecards: scorecards,
    user_stats: userStats,
  });
});

module.exports = router;
