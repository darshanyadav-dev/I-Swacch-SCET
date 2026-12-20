(() => {
  const { apiRequest, escapeHtml, formatLocalTime, registerServiceWorker } = window.iSwachhApi;
  const OfflineQueue = window.OfflineQueue;
  registerServiceWorker();

  const networkBadge = document.getElementById('networkBadge');
  const pendingBadge = document.getElementById('pendingBadge');
  const simulateOfflineToggle = document.getElementById('simulateOfflineToggle');
  const btnSyncNow = document.getElementById('btnSyncNow');
  const syncFeedback = document.getElementById('syncFeedback');

  const zoneSelect = document.getElementById('zoneSelect');
  const btnFloorQr = document.getElementById('btnFloorQr');
  const floorQrWrap = document.getElementById('floorQrWrap');
  const captureMode = document.getElementById('captureMode');
  const supervisorGroup = document.getElementById('supervisorGroup');
  const supervisorSelect = document.getElementById('supervisorSelect');
  const workerSelect = document.getElementById('workerSelect');
  const workerPhoneHint = document.getElementById('workerPhoneHint');
  const proofPhoto = document.getElementById('proofPhoto');
  const proofPreview = document.getElementById('proofPreview');
  const checkinForm = document.getElementById('checkinForm');
  const checkinFeedback = document.getElementById('checkinFeedback');

  const smsForm = document.getElementById('smsForm');
  const smsFeedback = document.getElementById('smsFeedback');
  const recentLogsBody = document.getElementById('recentLogsBody');

  let workersList = [];
  let qrScanner = null;
  let qrActive = false;

  function isEffectivelyOffline() {
    return !navigator.onLine || simulateOfflineToggle.checked;
  }

  async function updateNetworkAndQueueUi() {
    const offline = isEffectivelyOffline();
    networkBadge.textContent = offline ? 'Offline (Dead Zone)' : 'Online';
    networkBadge.className = offline ? 'badge badge-red' : 'badge badge-green';

    const pending = await OfflineQueue.getPendingCheckins();
    pendingBadge.textContent = `${pending.length} Pending`;
  }

  function updateWorkerHint() {
    const worker = workersList.find((w) => String(w.id) === String(workerSelect.value));
    if (!worker) {
      workerPhoneHint.textContent = '';
      return;
    }
    if (Number(worker.has_smartphone) === 0) {
      workerPhoneHint.innerHTML =
        '<strong style="color:#b45309;">Button-Phone Worker:</strong> Use Supervisor Proxy Mode or SMS <code>CLEAN &lt;PIN&gt;</code>.';
      captureMode.value = 'supervisor_proxy';
      supervisorGroup.classList.remove('hidden');
    } else {
      workerPhoneHint.textContent = 'Smartphone-enabled worker.';
    }
  }

  function toggleSupervisorVisibility() {
    if (captureMode.value === 'supervisor_proxy') {
      supervisorGroup.classList.remove('hidden');
    } else {
      supervisorGroup.classList.add('hidden');
    }
  }

  async function loadInitialData() {
    const [zones, workers, supervisors] = await Promise.all([
      apiRequest('/zones'),
      apiRequest('/admin/users?role=worker'),
      apiRequest('/admin/users?role=supervisor'),
    ]);

    workersList = workers;
    zoneSelect.innerHTML = zones
      .map((z) => `<option value="${escapeHtml(z.zone_code)}">${escapeHtml(z.zone_code)} (${escapeHtml(z.short_pin)}) — ${escapeHtml(z.name)}</option>`)
      .join('');

    workerSelect.innerHTML = workers
      .map(
        (w) =>
          `<option value="${w.id}">${escapeHtml(w.name)} (${escapeHtml(w.staff_code)})${Number(w.has_smartphone) === 0 ? ' [Button Phone]' : ''}</option>`
      )
      .join('');

    supervisorSelect.innerHTML = supervisors
      .map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.staff_code)})</option>`)
      .join('');

    updateWorkerHint();
    toggleSupervisorVisibility();
    await loadRecentLogs();
  }

  async function loadRecentLogs() {
    try {
      const logs = await apiRequest('/checkins?limit=12');
      recentLogsBody.innerHTML = logs
        .map(
          (l) => `
          <tr>
            <td><strong>${escapeHtml(l.zone_code)}</strong><br/><span class="muted" style="font-size:0.78rem;">PIN ${escapeHtml(l.short_pin)}</span></td>
            <td>${escapeHtml(l.worker_name)}</td>
            <td>
              <span class="badge badge-gray">${escapeHtml(l.capture_mode)}</span>
              ${l.is_offline_synced ? '<span class="badge badge-blue">offline-synced</span>' : ''}
            </td>
            <td>${formatLocalTime(l.cleaned_at)}</td>
            <td>${l.photo_url ? `<a href="${escapeHtml(l.photo_url)}" target="_blank">View Photo</a>` : '—'}</td>
          </tr>
        `
        )
        .join('');
    } catch (_err) {
      // Ignore when offline
    }
  }

  async function runSync() {
    if (isEffectivelyOffline()) {
      syncFeedback.className = 'alert alert-warning';
      syncFeedback.textContent = 'Still offline. Uncheck dead-zone simulation or reconnect to sync.';
      syncFeedback.classList.remove('hidden');
      return;
    }
    const result = await OfflineQueue.syncPendingCheckins();
    await updateNetworkAndQueueUi();
    if (result.total === 0) {
      syncFeedback.className = 'alert alert-info';
      syncFeedback.textContent = 'No pending offline check-ins to sync.';
    } else {
      syncFeedback.className = result.failed === 0 ? 'alert alert-success' : 'alert alert-warning';
      syncFeedback.textContent = `Synced ${result.synced} of ${result.total} offline check-in(s).`;
      await loadRecentLogs();
    }
    syncFeedback.classList.remove('hidden');
  }

  proofPhoto.addEventListener('change', () => {
    const file = proofPhoto.files && proofPhoto.files[0];
    if (!file) {
      proofPreview.classList.add('hidden');
      return;
    }
    proofPreview.src = URL.createObjectURL(file);
    proofPreview.classList.remove('hidden');
  });

  workerSelect.addEventListener('change', updateWorkerHint);
  captureMode.addEventListener('change', toggleSupervisorVisibility);
  simulateOfflineToggle.addEventListener('change', () => {
    updateNetworkAndQueueUi();
    if (!isEffectivelyOffline()) {
      runSync();
    }
  });
  btnSyncNow.addEventListener('click', runSync);
  window.addEventListener('online', () => {
    updateNetworkAndQueueUi();
    runSync();
  });
  window.addEventListener('offline', updateNetworkAndQueueUi);

  btnFloorQr.addEventListener('click', async () => {
    if (qrActive && qrScanner) {
      await qrScanner.stop().catch(() => null);
      qrActive = false;
      floorQrWrap.classList.add('hidden');
      btnFloorQr.textContent = 'Scan QR';
      return;
    }
    if (typeof Html5Qrcode === 'undefined') {
      alert('QR scanner unavailable.');
      return;
    }
    floorQrWrap.classList.remove('hidden');
    btnFloorQr.textContent = 'Close QR';
    qrScanner = new Html5Qrcode('floorQrReader');
    qrActive = true;
    try {
      await qrScanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 200, height: 200 } },
        async (text) => {
          let code = text.trim();
          try {
            if (code.startsWith('http')) {
              const u = new URL(code);
              code = u.searchParams.get('zone') || u.searchParams.get('pin') || code;
            }
          } catch (_e) {}
          const opt = Array.from(zoneSelect.options).find((o) => o.value.toUpperCase() === code.toUpperCase());
          if (opt) zoneSelect.value = opt.value;
          await qrScanner.stop().catch(() => null);
          qrActive = false;
          floorQrWrap.classList.add('hidden');
          btnFloorQr.textContent = 'Scan QR';
        }
      );
    } catch (_err) {
      qrActive = false;
      floorQrWrap.classList.add('hidden');
      btnFloorQr.textContent = 'Scan QR';
    }
  });

  checkinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const zoneCode = zoneSelect.value;
    const mode = captureMode.value;
    const workerId = workerSelect.value;
    const supervisorId = mode === 'supervisor_proxy' ? supervisorSelect.value : '';
    const file = proofPhoto.files && proofPhoto.files[0];
    const cleanedAt = new Date().toISOString();

    const queueLocally = async () => {
      await OfflineQueue.enqueueCheckin({
        zone_code: zoneCode,
        worker_id: Number(workerId),
        supervisor_id: supervisorId ? Number(supervisorId) : null,
        capture_mode: mode,
        cleaned_at: cleanedAt,
        photoBlob: file || null,
        photoName: file ? file.name : null,
      });
      await updateNetworkAndQueueUi();
      checkinFeedback.className = 'alert alert-warning';
      checkinFeedback.textContent = `Offline mode: Check-in for ${zoneCode} saved to IndexedDB queue. Will auto-sync when online.`;
      checkinFeedback.classList.remove('hidden');
      checkinForm.reset();
      proofPreview.classList.add('hidden');
      updateWorkerHint();
    };

    if (isEffectivelyOffline()) {
      await queueLocally();
      return;
    }

    try {
      const formData = new FormData();
      formData.append('zone_code', zoneCode);
      formData.append('worker_id', workerId);
      if (supervisorId) formData.append('supervisor_id', supervisorId);
      formData.append('capture_mode', mode);
      formData.append('is_offline_synced', 'false');
      formData.append('cleaned_at', cleanedAt);
      if (file) formData.append('photo', file, file.name);

      const res = await fetch('/api/checkins', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Check-in failed');

      checkinFeedback.className = 'alert alert-success';
      checkinFeedback.textContent = `Check-in #${data.id} logged for ${data.zone_code} by ${data.worker_name}.`;
      checkinFeedback.classList.remove('hidden');
      proofPhoto.value = '';
      proofPreview.classList.add('hidden');
      await loadRecentLogs();
    } catch (err) {
      if (!navigator.onLine) {
        await queueLocally();
      } else {
        checkinFeedback.className = 'alert alert-error';
        checkinFeedback.textContent = err.message;
        checkinFeedback.classList.remove('hidden');
      }
    }
  });

  smsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const from_phone = document.getElementById('smsFromPhone').value.trim();
    const message_body = document.getElementById('smsMessageBody').value.trim();
    try {
      const data = await apiRequest('/webhook/sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from_phone, message_body }),
      });
      smsFeedback.className = 'alert alert-success';
      smsFeedback.textContent = data.message;
      smsFeedback.classList.remove('hidden');
      await loadRecentLogs();
    } catch (err) {
      smsFeedback.className = 'alert alert-error';
      smsFeedback.textContent = err.message;
      smsFeedback.classList.remove('hidden');
    }
  });

  loadInitialData().then(updateNetworkAndQueueUi);
})();
