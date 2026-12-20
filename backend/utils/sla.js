function parseDbTimestamp(ts) {
  if (!ts) return null;
  const trimmed = String(ts).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(trimmed)) {
    return new Date(trimmed.replace(' ', 'T') + 'Z');
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toDbUtcString(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function computeZoneStatus(zone, latestLog, openComplaintCount, now = new Date()) {
  const lastCleaned = parseDbTimestamp(zone.last_cleaned_at);
  if (!lastCleaned) {
    return {
      status: 'OVERDUE',
      status_color: 'red',
      elapsed_mins: null,
      remaining_mins: 0,
      reason: 'Never cleaned',
    };
  }

  const elapsedMins = Math.max(0, Math.round((now.getTime() - lastCleaned.getTime()) / 60000));
  const freq = Number(zone.frequency_mins) || 120;
  const remainingMins = freq - elapsedMins;

  if (elapsedMins > freq) {
    return {
      status: 'OVERDUE',
      status_color: 'red',
      elapsed_mins: elapsedMins,
      remaining_mins: remainingMins,
      reason: `Overdue by ${elapsedMins - freq} mins`,
    };
  }

  if (openComplaintCount > 0) {
    return {
      status: 'UNVERIFIED_CLEAN',
      status_color: 'amber',
      elapsed_mins: elapsedMins,
      remaining_mins: remainingMins,
      reason: `${openComplaintCount} active complaint(s)`,
    };
  }

  if (latestLog && latestLog.capture_mode === 'sms_pin' && !latestLog.photo_url) {
    return {
      status: 'UNVERIFIED_CLEAN',
      status_color: 'amber',
      elapsed_mins: elapsedMins,
      remaining_mins: remainingMins,
      reason: 'SMS PIN check-in awaiting photo verification',
    };
  }

  if (elapsedMins >= Math.floor(freq * 0.75)) {
    return {
      status: 'DUE_SOON',
      status_color: 'yellow',
      elapsed_mins: elapsedMins,
      remaining_mins: remainingMins,
      reason: `Due in ${remainingMins} mins`,
    };
  }

  return {
    status: 'CLEAN',
    status_color: 'green',
    elapsed_mins: elapsedMins,
    remaining_mins: remainingMins,
    reason: 'Within SLA',
  };
}

function computeComplaintSlaMinutes(category = '', description = '') {
  const text = `${category} ${description}`.toLowerCase();
  const criticalKeywords = ['plumbing', 'water', 'leak', 'clog', 'blocked', 'overflow', 'hazard', 'urgent', 'critical', 'electrical'];
  if (criticalKeywords.some((kw) => text.includes(kw))) {
    return 30;
  }
  return 120;
}

module.exports = {
  parseDbTimestamp,
  toDbUtcString,
  computeZoneStatus,
  computeComplaintSlaMinutes,
};
