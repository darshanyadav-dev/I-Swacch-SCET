(() => {
  const { apiRequest, escapeHtml, formatLocalTime, registerServiceWorker } = window.iSwachhApi;
  registerServiceWorker();

  const pinInput = document.getElementById('pinInput');
  const btnLookupZone = document.getElementById('btnLookupZone');
  const btnToggleQr = document.getElementById('btnToggleQr');
  const qrReaderWrap = document.getElementById('qrReaderWrap');
  const zoneBanner = document.getElementById('zoneBanner');
  const activeIssuesCard = document.getElementById('activeIssuesCard');
  const activeIssuesList = document.getElementById('activeIssuesList');
  const complaintFormCard = document.getElementById('complaintFormCard');
  const complaintForm = document.getElementById('complaintForm');
  const complaintFeedback = document.getElementById('complaintFeedback');
  const ticketLookupId = document.getElementById('ticketLookupId');
  const btnTrackTicket = document.getElementById('btnTrackTicket');
  const ticketStatusResult = document.getElementById('ticketStatusResult');

  let currentZone = null;
  let qrScanner = null;
  let qrActive = false;
  let lastSubmitTs = 0;

  function extractZoneIdentifier(rawText) {
    const trimmed = String(rawText || '').trim();
    try {
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        const u = new URL(trimmed);
        return u.searchParams.get('zone') || u.searchParams.get('pin') || trimmed;
      }
    } catch (_err) {
      // Fallback to raw text
    }
    return trimmed;
  }

  async function stopQrScanner() {
    if (qrScanner && qrActive) {
      try {
        await qrScanner.stop();
        await qrScanner.clear();
      } catch (_err) {
        // Ignore stop errors
      }
    }
    qrActive = false;
    qrReaderWrap.classList.add('hidden');
    btnToggleQr.textContent = 'Scan QR with Camera';
  }

  async function toggleQrScanner() {
    if (qrActive) {
      await stopQrScanner();
      return;
    }
    if (typeof Html5Qrcode === 'undefined') {
      alert('QR scanner library is still loading or unavailable offline. Please enter the 4-digit PIN.');
      return;
    }
    qrReaderWrap.classList.remove('hidden');
    btnToggleQr.textContent = 'Close Camera';
    qrScanner = new Html5Qrcode('qrReader');
    qrActive = true;
    try {
      await qrScanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          const id = extractZoneIdentifier(decodedText);
          pinInput.value = id;
          await stopQrScanner();
          loadZone(id);
        }
      );
    } catch (err) {
      await stopQrScanner();
      zoneBanner.className = 'alert alert-warning';
      zoneBanner.textContent = `Camera unavailable (${err.message || err}). Use the 4-digit PIN input instead.`;
      zoneBanner.classList.remove('hidden');
    }
  }

  function renderActiveIssues(issues) {
    if (!issues || issues.length === 0) {
      activeIssuesList.innerHTML = '<p class="muted">No active open issues in this zone. You can report a new one below.</p>';
      return;
    }
    activeIssuesList.innerHTML = issues
      .map(
        (issue) => `
        <div class="card" style="margin-bottom:0.65rem; padding:0.85rem; background:#f8fafc;">
          <div class="card-header" style="margin-bottom:0.35rem;">
            <div>
              <strong>#${issue.id} · ${escapeHtml(issue.category)}</strong>
              <span class="badge badge-blue" style="margin-left:0.35rem;">${escapeHtml(issue.status.toUpperCase())}</span>
            </div>
            <button type="button" class="btn btn-sm btn-amber btn-upvote" data-id="${issue.id}">
              +1 Priority (${issue.upvotes})
            </button>
          </div>
          <div style="font-size:0.9rem;">${escapeHtml(issue.description)}</div>
          <div class="muted" style="font-size:0.8rem; margin-top:0.3rem;">
            Reported ${formatLocalTime(issue.created_at)} · SLA Deadline: ${formatLocalTime(issue.sla_deadline)}
          </div>
        </div>
      `
      )
      .join('');

    document.querySelectorAll('.btn-upvote').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        btn.disabled = true;
        try {
          await apiRequest(`/complaints/${id}/upvote`, { method: 'PATCH' });
          await loadZone(currentZone.zone_code);
        } catch (err) {
          alert(err.message);
          btn.disabled = false;
        }
      });
    });
  }

  async function loadZone(identifier) {
    const cleanId = extractZoneIdentifier(identifier);
    if (!cleanId) return;
    try {
      const data = await apiRequest(`/zones/${encodeURIComponent(cleanId)}/active-issues`);
      currentZone = data.zone;
      zoneBanner.className = 'alert alert-info';
      zoneBanner.innerHTML = `
        <strong>${escapeHtml(currentZone.zone_code)}</strong> (PIN: <code>${escapeHtml(currentZone.short_pin)}</code>) —
        ${escapeHtml(currentZone.name)}<br/>
        <span class="badge status-${escapeHtml(currentZone.status)}">${escapeHtml(currentZone.status)}</span>
        <span style="margin-left:0.5rem;">Last cleaned: ${formatLocalTime(currentZone.last_cleaned_at)}</span>
      `;
      zoneBanner.classList.remove('hidden');
      activeIssuesCard.classList.remove('hidden');
      complaintFormCard.classList.remove('hidden');
      renderActiveIssues(data.issues);
    } catch (err) {
      currentZone = null;
      zoneBanner.className = 'alert alert-error';
      zoneBanner.textContent = err.message;
      zoneBanner.classList.remove('hidden');
      activeIssuesCard.classList.add('hidden');
      complaintFormCard.classList.add('hidden');
    }
  }

  async function lookupTicket(id) {
    if (!id) return;
    try {
      const t = await apiRequest(`/complaints/${Number(id)}`);
      const statusBadge =
        t.status === 'resolved'
          ? 'badge-green'
          : t.status === 'assigned'
          ? 'badge-blue'
          : 'badge-amber';
      ticketStatusResult.innerHTML = `
        <div class="card" style="background:#f8fafc; margin:0;">
          <div class="card-header">
            <strong>Ticket #${t.id} · ${escapeHtml(t.zone_code)} (${escapeHtml(t.short_pin)})</strong>
            <span class="badge ${statusBadge}">${escapeHtml(t.status.toUpperCase())}</span>
          </div>
          <div><strong>${escapeHtml(t.category)}</strong>: ${escapeHtml(t.description)}</div>
          <div class="muted" style="font-size:0.85rem; margin-top:0.35rem;">
            Upvotes: ${t.upvotes} · Assigned: ${escapeHtml(t.assigned_worker_name || 'Unassigned')} ·
            SLA: ${formatLocalTime(t.sla_deadline)}
          </div>
          ${
            t.resolved_photo_url
              ? `<div style="margin-top:0.5rem;"><div class="muted" style="font-size:0.8rem;">Resolution Proof:</div><img src="${escapeHtml(t.resolved_photo_url)}" class="preview-img" alt="Resolution proof" /></div>`
              : ''
          }
        </div>
      `;
    } catch (err) {
      ticketStatusResult.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  btnToggleQr.addEventListener('click', toggleQrScanner);
  btnLookupZone.addEventListener('click', () => loadZone(pinInput.value));
  pinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      loadZone(pinInput.value);
    }
  });

  complaintForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentZone) return;

    const now = Date.now();
    if (now - lastSubmitTs < 10000) {
      complaintFeedback.className = 'alert alert-warning';
      complaintFeedback.textContent = 'Please wait 10 seconds before submitting another report.';
      complaintFeedback.classList.remove('hidden');
      return;
    }

    const reportedBy = document.getElementById('studentCode').value.trim().toUpperCase();
    const category = document.getElementById('issueCategory').value;
    const description = document.getElementById('issueDescription').value.trim();

    if (!/^[A-Z0-9-]{4,20}$/.test(reportedBy)) {
      complaintFeedback.className = 'alert alert-error';
      complaintFeedback.textContent = 'Enter a valid College ID (4-20 alphanumeric/hyphen characters, e.g. SCET-STU-01).';
      complaintFeedback.classList.remove('hidden');
      return;
    }

    try {
      const created = await apiRequest('/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zone_code: currentZone.zone_code,
          reported_by_code: reportedBy,
          category,
          description,
        }),
      });
      lastSubmitTs = Date.now();
      complaintFeedback.className = 'alert alert-success';
      complaintFeedback.textContent = `Complaint #${created.id} submitted! Assigned ${created.sla_minutes}-min SLA.`;
      complaintFeedback.classList.remove('hidden');
      complaintForm.reset();
      ticketLookupId.value = created.id;
      await loadZone(currentZone.zone_code);
      await lookupTicket(created.id);
    } catch (err) {
      complaintFeedback.className = 'alert alert-error';
      complaintFeedback.textContent = err.message;
      complaintFeedback.classList.remove('hidden');
    }
  });

  btnTrackTicket.addEventListener('click', () => lookupTicket(ticketLookupId.value));

  // Auto-load ?zone= or ?pin=
  const params = new URLSearchParams(window.location.search);
  const initialId = params.get('zone') || params.get('pin');
  if (initialId) {
    pinInput.value = initialId;
    loadZone(initialId);
  }
})();
