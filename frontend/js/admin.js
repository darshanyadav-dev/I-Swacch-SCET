(() => {
  const { apiRequest, escapeHtml, formatLocalTime, registerServiceWorker } = window.iSwachhApi;
  registerServiceWorker();

  const countClean = document.getElementById('countClean');
  const countDueSoon = document.getElementById('countDueSoon');
  const countOverdue = document.getElementById('countOverdue');
  const countUnverified = document.getElementById('countUnverified');
  const filterBlock = document.getElementById('filterBlock');
  const filterStatus = document.getElementById('filterStatus');
  const zonesGrid = document.getElementById('zonesGrid');
  const scorecardsBody = document.getElementById('scorecardsBody');
  const complaintsBody = document.getElementById('complaintsBody');
  const userStatsBadge = document.getElementById('userStatsBadge');
  const btnRefreshDashboard = document.getElementById('btnRefreshDashboard');

  const btnImportSeed50 = document.getElementById('btnImportSeed50');
  const staffJsonFile = document.getElementById('staffJsonFile');
  const btnUploadStaffJson = document.getElementById('btnUploadStaffJson');
  const importResult = document.getElementById('importResult');

  const qrCardScope = document.getElementById('qrCardScope');
  const qrCardsGrid = document.getElementById('qrCardsGrid');
  const btnPrintCards = document.getElementById('btnPrintCards');

  const resolveModalBackdrop = document.getElementById('resolveModalBackdrop');
  const resolveTicketId = document.getElementById('resolveTicketId');
  const resolveForm = document.getElementById('resolveForm');
  const resolvePhotoInput = document.getElementById('resolvePhotoInput');
  const btnCloseResolveModal = document.getElementById('btnCloseResolveModal');

  let dashboardData = null;
  let workers = [];
  let activeResolveId = null;

  function renderZonesGrid() {
    if (!dashboardData) return;
    const block = filterBlock.value;
    const status = filterStatus.value;
    const filtered = dashboardData.zones.filter((z) => {
      if (block && z.block !== block) return false;
      if (status && z.status !== status) return false;
      return true;
    });

    if (filtered.length === 0) {
      zonesGrid.innerHTML = '<p class="muted">No zones match the selected filter.</p>';
      return;
    }

    zonesGrid.innerHTML = filtered
      .map(
        (z) => `
        <div class="zone-card border-${escapeHtml(z.status_color)}">
          <div class="card-header" style="margin-bottom:0.15rem;">
            <strong>${escapeHtml(z.zone_code)}</strong>
            <span class="badge status-${escapeHtml(z.status)}">${escapeHtml(z.status)}</span>
          </div>
          <div style="font-weight:600; font-size:0.92rem;">${escapeHtml(z.name)}</div>
          <div class="muted" style="font-size:0.82rem;">
            PIN: <code>${escapeHtml(z.short_pin)}</code> · ${escapeHtml(z.zone_type)} · SLA ${z.frequency_mins}m
          </div>
          <div class="muted" style="font-size:0.82rem;">
            Contractor: ${escapeHtml(z.contractor_name)}
          </div>
          <div style="font-size:0.82rem; margin-top:0.2rem;">
            <strong>${escapeHtml(z.reason)}</strong> · Last: ${formatLocalTime(z.last_cleaned_at)}
          </div>
        </div>
      `
      )
      .join('');
  }

  function renderScorecards() {
    if (!dashboardData) return;
    scorecardsBody.innerHTML = dashboardData.contractor_scorecards
      .map(
        (c) => `
        <tr>
          <td><strong>${escapeHtml(c.contractor_name)}</strong></td>
          <td>${escapeHtml(c.contact_person)}<br/><span class="muted">${escapeHtml(c.phone)}</span></td>
          <td>${c.on_time_zones} / ${c.total_zones} on time</td>
          <td><span class="badge ${c.on_time_cleaning_pct >= 80 ? 'badge-green' : 'badge-amber'}">${c.on_time_cleaning_pct}%</span></td>
          <td><span class="badge ${c.complaints_within_sla_pct >= 80 ? 'badge-green' : 'badge-red'}">${c.complaints_within_sla_pct}%</span> (${c.resolved_complaints} resolved)</td>
          <td>${c.open_complaints}</td>
        </tr>
      `
      )
      .join('');
  }

  function renderComplaints() {
    if (!dashboardData) return;
    const rows = dashboardData.active_complaints;
    if (rows.length === 0) {
      complaintsBody.innerHTML = '<tr><td colspan="7" class="muted">No active open/assigned complaints.</td></tr>';
      return;
    }

    const workerOptions = workers
      .map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`)
      .join('');

    complaintsBody.innerHTML = rows
      .map(
        (c) => `
        <tr>
          <td>#${c.id}</td>
          <td><strong>${escapeHtml(c.zone_code)}</strong><br/><span class="muted">PIN ${escapeHtml(c.short_pin)}</span></td>
          <td><strong>${escapeHtml(c.category)}</strong><br/><span class="muted">${escapeHtml(c.description)}</span></td>
          <td><span class="badge badge-amber">+${c.upvotes} Priority</span><br/><span class="muted" style="font-size:0.78rem;">SLA: ${formatLocalTime(c.sla_deadline)}</span></td>
          <td><span class="badge ${c.status === 'assigned' ? 'badge-blue' : 'badge-red'}">${escapeHtml(c.status.toUpperCase())}</span></td>
          <td>
            <select class="assign-select" data-id="${c.id}" style="min-width:150px;">
              <option value="">Select worker...</option>
              ${workerOptions}
            </select>
          </td>
          <td>
            <div class="row">
              <button type="button" class="btn btn-sm btn-secondary btn-assign" data-id="${c.id}">Assign</button>
              <button type="button" class="btn btn-sm btn-resolve" data-id="${c.id}">Resolve</button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');

    rows.forEach((c) => {
      if (c.assigned_to) {
        const sel = complaintsBody.querySelector(`.assign-select[data-id="${c.id}"]`);
        if (sel) sel.value = String(c.assigned_to);
      }
    });

    complaintsBody.querySelectorAll('.btn-assign').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const sel = complaintsBody.querySelector(`.assign-select[data-id="${id}"]`);
        if (!sel || !sel.value) {
          alert('Please select a worker first.');
          return;
        }
        await apiRequest(`/complaints/${id}/assign`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ worker_id: Number(sel.value) }),
        });
        await loadDashboard();
      });
    });

    complaintsBody.querySelectorAll('.btn-resolve').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeResolveId = btn.dataset.id;
        resolveTicketId.textContent = activeResolveId;
        resolvePhotoInput.value = '';
        resolveModalBackdrop.classList.add('open');
      });
    });
  }

  function renderQrCards() {
    if (!dashboardData) return;
    const keyCodes = new Set(['MB-G-WR01', 'EB-B-LB01', 'SH-G-CN01']);
    const zones =
      qrCardScope.value === 'key'
        ? dashboardData.zones.filter((z) => keyCodes.has(z.zone_code))
        : dashboardData.zones;

    qrCardsGrid.innerHTML = zones
      .map(
        (z) => `
        <div class="qr-print-card">
          <div style="font-size:0.75rem; font-weight:700; color:#0f766e;">i-Swachh SCET</div>
          <div style="font-weight:700; font-size:1.05rem; margin:0.2rem 0;">${escapeHtml(z.zone_code)}</div>
          <div class="muted" style="font-size:0.82rem; min-height:2.2em;">${escapeHtml(z.name)}</div>
          <div id="qr-target-${escapeHtml(z.zone_code)}" style="display:flex; justify-content:center; margin:0.65rem 0;"></div>
          <div class="pin-box">PIN: ${escapeHtml(z.short_pin)}</div>
          <div class="muted" style="font-size:0.74rem; margin-top:0.4rem;">Scan QR or SMS "CLEAN ${escapeHtml(z.short_pin)}"</div>
        </div>
      `
      )
      .join('');

    if (typeof QRCode !== 'undefined') {
      zones.forEach((z) => {
        const el = document.getElementById(`qr-target-${z.zone_code}`);
        if (el) {
          new QRCode(el, {
            text: `${window.location.origin}/scan?zone=${z.zone_code}`,
            width: 120,
            height: 120,
          });
        }
      });
    }
  }

  async function loadDashboard() {
    const [summary, workerRows] = await Promise.all([
      apiRequest('/dashboard/summary'),
      apiRequest('/admin/users?role=worker'),
    ]);
    dashboardData = summary;
    workers = workerRows;

    countClean.textContent = summary.status_counts.CLEAN || 0;
    countDueSoon.textContent = summary.status_counts.DUE_SOON || 0;
    countOverdue.textContent = summary.status_counts.OVERDUE || 0;
    countUnverified.textContent = summary.status_counts.UNVERIFIED_CLEAN || 0;

    if (summary.user_stats) {
      userStatsBadge.textContent = `${summary.user_stats.total_users} Active Users (${summary.user_stats.total_workers} Workers, ${summary.user_stats.button_phone_workers} Button-Phone)`;
    }

    renderZonesGrid();
    renderScorecards();
    renderComplaints();
    renderQrCards();
  }

  function showImportResult(data) {
    importResult.className = 'alert alert-success';
    importResult.innerHTML = `
      <strong>Import Complete:</strong> Inserted: <strong>${data.inserted}</strong>,
      Updated: <strong>${data.updated}</strong>,
      Skipped: <strong>${data.skipped}</strong>,
      Errors: <strong>${data.errors.length}</strong>
    `;
    importResult.classList.remove('hidden');
  }

  btnImportSeed50.addEventListener('click', async () => {
    try {
      const data = await apiRequest('/admin/import-staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ useSeedFile: true }),
      });
      showImportResult(data);
      await loadDashboard();
    } catch (err) {
      importResult.className = 'alert alert-error';
      importResult.textContent = err.message;
      importResult.classList.remove('hidden');
    }
  });

  btnUploadStaffJson.addEventListener('click', async () => {
    const file = staffJsonFile.files && staffJsonFile.files[0];
    if (!file) {
      alert('Please select a .json file first.');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/admin/import-staff', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      showImportResult(data);
      await loadDashboard();
    } catch (err) {
      importResult.className = 'alert alert-error';
      importResult.textContent = err.message;
      importResult.classList.remove('hidden');
    }
  });

  btnCloseResolveModal.addEventListener('click', () => resolveModalBackdrop.classList.remove('open'));
  resolveForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeResolveId) return;
    const formData = new FormData();
    const file = resolvePhotoInput.files && resolvePhotoInput.files[0];
    if (file) formData.append('photo', file, file.name);

    const res = await fetch(`/api/complaints/${activeResolveId}/resolve`, {
      method: 'PATCH',
      body: formData,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || 'Failed to resolve complaint');
      return;
    }
    resolveModalBackdrop.classList.remove('open');
    await loadDashboard();
  });

  filterBlock.addEventListener('change', renderZonesGrid);
  filterStatus.addEventListener('change', renderZonesGrid);
  qrCardScope.addEventListener('change', renderQrCards);
  btnPrintCards.addEventListener('click', () => window.print());
  btnRefreshDashboard.addEventListener('click', loadDashboard);

  loadDashboard();
})();
