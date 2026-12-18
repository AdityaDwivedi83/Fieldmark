(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const rows = $('#vehicle-rows');
  const dialog = $('#vehicle-dialog');
  const form = $('#vehicle-form');
  const fields = {
    id: $('#vehicle-id'), regNo: $('#reg-no'), model: $('#model'), borrower: $('#borrower'),
    engineNo: $('#engine-no'), chassisNo: $('#chassis-no'), isFound: $('#is-found'), notes: $('#notes')
  };
  let vehicles = [];
  let db = null;
  let activeUser = null;
  let realtimeChannel = null;
  let toastTimer;

  function toDb(vehicle) {
    return { id: vehicle.id, reg_no: vehicle.regNo, engine_no: vehicle.engineNo || '', chassis_no: vehicle.chassisNo || '', model: vehicle.model, borrower: vehicle.borrower, is_found: Boolean(vehicle.isFound), notes: vehicle.notes || '', created_at: vehicle.createdAt, updated_at: vehicle.updatedAt, created_by: vehicle.createdBy || activeUser.id };
  }
  function fromDb(record) {
    return { id: record.id, regNo: record.reg_no, engineNo: record.engine_no || '', chassisNo: record.chassis_no || '', model: record.model, borrower: record.borrower, isFound: Boolean(record.is_found), notes: record.notes || '', createdAt: record.created_at, updatedAt: record.updated_at, createdBy: record.created_by };
  }
  async function saveVehicles() {
    if (!activeUser || !db) return false;
    if (!vehicles.length) return true;
    try {
      const { error } = await db.from('vehicles').upsert(vehicles.map(toDb), { onConflict: 'id' });
      if (error) { showToast(`Cloud save failed: ${error.message}`); return false; }
      return true;
    } catch (error) { showToast(`Cloud save failed: ${error.message}`); return false; }
  }
  async function loadCloudVehicles() {
    const { data, error } = await db.from('vehicles').select('*').order('updated_at', { ascending: false });
    if (error) throw error;
    vehicles = (data || []).map(fromDb);
    render();
  }
  async function enterWorkspace(user) {
    activeUser = user;
    $('#auth-screen').hidden = true;
    $('#app-shell').hidden = false;
    $('#profile-email').textContent = user.email || 'Team member';
    try {
      await loadCloudVehicles();
      if (realtimeChannel) await db.removeChannel(realtimeChannel);
      realtimeChannel = db.channel('fieldmark-vehicles').on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, () => loadCloudVehicles().catch((error) => showToast(`Cloud refresh failed: ${error.message}`))).subscribe();
    } catch (error) {
      showToast(`Could not load the cloud register: ${error.message}`);
    }
  }
  function showAuthError(message) {
    $('#auth-error').textContent = message;
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  }
  function showToast(message) {
    const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
  function vehicleIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 11 1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11l2 2v5h-2v2h-3v-2H8v2H5v-2H3v-5l2-2Z"/><path d="M6 12h12M7 15h.01M17 15h.01"/></svg>';
  }
  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  }
  function render() {
    const query = $('#search').value.trim().toLocaleLowerCase();
    const filter = $('#status-filter').value;
    const filtered = vehicles.filter((v) => {
      const matchesQuery = !query || [v.regNo, v.model, v.borrower, v.engineNo, v.chassisNo, v.notes].some((x) => String(x || '').toLocaleLowerCase().includes(query));
      return matchesQuery && (filter === 'all' || (filter === 'found' ? v.isFound : !v.isFound));
    }).sort((a, b) => Number(a.isFound) - Number(b.isFound) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

    $('#total-count').textContent = vehicles.length;
    $('#nav-count').textContent = vehicles.length;
    $('#list-total').textContent = vehicles.length;
    const found = vehicles.filter((v) => v.isFound).length;
    const active = vehicles.length - found;
    $('#found-count').textContent = found;
    $('#active-count').textContent = active;
    $('#recovery-rate').textContent = vehicles.length ? `${Math.round((found / vehicles.length) * 100)}%` : '0%';
    $('#found-meter').style.width = vehicles.length ? `${(found / vehicles.length) * 100}%` : '0%';

    rows.innerHTML = filtered.map((v) => `<tr>
      <td><div class="vehicle-cell"><span class="vehicle-avatar">${vehicleIcon()}</span><span class="vehicle-details"><strong>${escapeHtml(v.model)}</strong><small>Updated ${escapeHtml(formatDate(v.updatedAt || v.createdAt))}</small></span></div></td>
      <td class="reg-cell">${escapeHtml(v.regNo)}</td><td class="muted-cell">${escapeHtml(v.engineNo || '—')}</td><td class="muted-cell">${escapeHtml(v.chassisNo || '—')}</td><td class="borrower-cell">${escapeHtml(v.borrower)}</td>
      <td><span class="status-pill ${v.isFound ? 'status-found' : 'status-active'}">${v.isFound ? 'Found' : 'Still active'}</span></td>
      <td><div class="row-actions"><button class="row-btn" data-action="edit" data-id="${escapeHtml(v.id)}" title="Edit vehicle" aria-label="Edit ${escapeHtml(v.regNo)}">${icon('edit')}</button><button class="row-btn ${v.isFound ? '' : 'mark-found'}" data-action="toggle" data-id="${escapeHtml(v.id)}" title="Mark ${v.isFound ? 'still active' : 'found'}" aria-label="Mark ${escapeHtml(v.regNo)} ${v.isFound ? 'still active' : 'found'}">${v.isFound ? icon('undo') : icon('check')}</button><button class="row-btn delete-btn" data-action="delete" data-id="${escapeHtml(v.id)}" title="Delete vehicle" aria-label="Delete ${escapeHtml(v.regNo)}">${icon('trash')}</button></div></td>
    </tr>`).join('');

    const empty = $('#empty-state');
    empty.classList.toggle('visible', filtered.length === 0);
    if (vehicles.length === 0) {
      $('#empty-title').textContent = 'Your register starts here';
      $('#empty-copy').textContent = 'Add your first vehicle to keep its details and recovery status in one place.';
      $('#empty-add').hidden = false;
      $('#result-summary').textContent = 'No vehicles yet';
    } else if (!filtered.length) {
      $('#empty-title').textContent = 'No matching vehicles';
      $('#empty-copy').textContent = 'Try another search or clear the filters to see your full register.';
      $('#empty-add').hidden = true;
      $('#result-summary').textContent = `0 of ${vehicles.length} vehicles`;
    } else {
      $('#result-summary').textContent = `Showing ${filtered.length} of ${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'}`;
    }
    $('#clear-filter').classList.toggle('visible', Boolean(query || filter !== 'all'));
  }
  function icon(type) {
    const paths = {
      edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
      check: '<path d="m5 12 5 5L20 7"/>',
      undo: '<path d="M3 7v6h6"/><path d="M5.6 17A8 8 0 1 0 5 7l-2 2"/>',
      trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[type]}</svg>`;
  }
  function openForm(vehicle) {
    form.reset(); $('#form-error').textContent = '';
    fields.id.value = vehicle?.id || '';
    fields.regNo.value = vehicle?.regNo || '';
    fields.model.value = vehicle?.model || '';
    fields.borrower.value = vehicle?.borrower || '';
    fields.engineNo.value = vehicle?.engineNo || '';
    fields.chassisNo.value = vehicle?.chassisNo || '';
    fields.notes.value = vehicle?.notes || '';
    fields.isFound.checked = Boolean(vehicle?.isFound);
    $('#dialog-title').textContent = vehicle ? 'Edit vehicle' : 'Add a vehicle';
    $('#save-button').innerHTML = vehicle ? 'Save changes <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>' : 'Save vehicle <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>';
    updateStatusLabel();
    dialog.showModal();
    setTimeout(() => fields.regNo.focus(), 50);
  }
  function updateStatusLabel() {
    const found = fields.isFound.checked;
    $('#status-label').textContent = found ? 'Found' : 'Still active';
    $('#status-help').textContent = found ? 'This vehicle has been recovered.' : 'This vehicle is awaiting recovery.';
  }
  function normalizeReg(value) { return value.trim().replace(/\s+/g, ' ').toLocaleUpperCase(); }
  function csvCell(value) { return `"${String(value ?? '').replace(/"/g, '""')}"`; }
  function exportCsv() {
    if (!vehicles.length) { showToast('Add a vehicle before exporting.'); return; }
    const headers = ['Registration number', 'Engine number', 'Chassis number', 'Model name', 'Borrower name', 'Status', 'Notes', 'Created', 'Last updated'];
    const content = [headers, ...vehicles.map((v) => [v.regNo, v.engineNo, v.chassisNo, v.model, v.borrower, v.isFound ? 'Found' : 'Still active', v.notes, v.createdAt, v.updatedAt])].map((line) => line.map(csvCell).join(',')).join('\r\n');
    download(new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8' }), `fieldmark-vehicles-${new Date().toISOString().slice(0, 10)}.csv`);
    showToast('Vehicle register exported as CSV.');
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = name; anchor.style.display = 'none'; document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function backupJson() {
    if (!vehicles.length) { showToast('Add a vehicle before creating a backup.'); return; }
    download(new Blob([JSON.stringify({ app: 'Fieldmark', version: 1, exportedAt: new Date().toISOString(), vehicles }, null, 2)], { type: 'application/json' }), `fieldmark-backup-${new Date().toISOString().slice(0, 10)}.json`);
  }
  function restoreJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const imported = Array.isArray(parsed) ? parsed : parsed?.vehicles;
        if (!Array.isArray(imported) || imported.some((v) => !v || typeof v.regNo !== 'string' || typeof v.model !== 'string' || typeof v.borrower !== 'string')) throw new Error('Invalid vehicle backup');
        if (!window.confirm(`Restore ${imported.length} vehicle${imported.length === 1 ? '' : 's'} from this backup? This replaces the register currently stored on this device.`)) return;
        const restored = imported.map((v) => ({
          id: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v.id || '') ? v.id : crypto.randomUUID(),
          regNo: normalizeReg(v.regNo), model: v.model, borrower: v.borrower,
          engineNo: typeof v.engineNo === 'string' ? v.engineNo : '', chassisNo: typeof v.chassisNo === 'string' ? v.chassisNo : '',
          notes: typeof v.notes === 'string' ? v.notes : '', isFound: Boolean(v.isFound),
          createdAt: typeof v.createdAt === 'string' ? v.createdAt : new Date().toISOString(),
          updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : new Date().toISOString()
        }));
        const unique = new Set(restored.map((v) => v.regNo));
        if (unique.size !== restored.length) throw new Error('Backup contains duplicate registration numbers');
        const { error: clearError } = await db.from('vehicles').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        if (clearError) throw clearError;
        vehicles = restored;
        if (await saveVehicles()) { render(); showToast('Vehicle backup restored.'); }
      } catch (error) { showToast(error.message === 'Backup contains duplicate registration numbers' ? error.message : 'That file is not a valid Fieldmark vehicle backup.'); }
      finally { $('#backup-file').value = ''; }
    };
    reader.onerror = () => showToast('Could not read that backup file.');
    reader.readAsText(file);
  }

  $('#today').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
  $('#add-vehicle').addEventListener('click', () => openForm());
  $('#add-vehicle-small').addEventListener('click', () => openForm());
  $('#empty-add').addEventListener('click', () => openForm());
  $('#modal-close').addEventListener('click', () => dialog.close());
  $('#cancel-modal').addEventListener('click', () => dialog.close());
  $('#is-found').addEventListener('change', updateStatusLabel);
  $('#search').addEventListener('input', render);
  $('#status-filter').addEventListener('change', render);
  $('#clear-filter').addEventListener('click', () => { $('#search').value = ''; $('#status-filter').value = 'all'; render(); });
  $('#export-csv').addEventListener('click', exportCsv);
  $('#import-backup').addEventListener('click', () => $('#backup-file').click());
  $('#backup-file').addEventListener('change', (event) => restoreJson(event.target.files?.[0]));
  $('#export-mobile').addEventListener('click', exportCsv);
  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]'); if (!button) return;
    const vehicle = vehicles.find((v) => v.id === button.dataset.id); if (!vehicle) return;
    if (button.dataset.action === 'edit') openForm(vehicle);
    if (button.dataset.action === 'toggle') {
      vehicle.isFound = !vehicle.isFound; vehicle.updatedAt = new Date().toISOString();
      if (await saveVehicles()) { render(); showToast(vehicle.isFound ? 'Vehicle marked as found.' : 'Vehicle marked as still active.'); }
    }
    if (button.dataset.action === 'delete') {
      if (!window.confirm(`Delete the record for ${vehicle.regNo}? This cannot be undone.`)) return;
      (async () => {
        const { error } = await db.from('vehicles').delete().eq('id', vehicle.id);
        if (error) { showToast(`Delete failed: ${error.message}`); return; }
        vehicles = vehicles.filter((v) => v.id !== vehicle.id); render(); showToast('Vehicle record deleted.');
      })();
    }
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault(); $('#form-error').textContent = '';
    const existing = vehicles.find((v) => v.id === fields.id.value);
    const vehicle = {
      id: existing?.id || crypto.randomUUID(),
      regNo: normalizeReg(fields.regNo.value), model: fields.model.value.trim(), borrower: fields.borrower.value.trim(),
      engineNo: fields.engineNo.value.trim(), chassisNo: fields.chassisNo.value.trim(), notes: fields.notes.value.trim(),
      isFound: fields.isFound.checked, createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    if (!vehicle.regNo || !vehicle.model || !vehicle.borrower) { $('#form-error').textContent = 'Please complete the required fields.'; return; }
    const duplicate = vehicles.find((v) => v.id !== vehicle.id && normalizeReg(v.regNo) === vehicle.regNo);
    if (duplicate) { $('#form-error').textContent = `A vehicle with registration ${vehicle.regNo} is already in your register.`; fields.regNo.focus(); return; }
    vehicle.createdBy = existing?.createdBy || activeUser.id;
    const before = vehicles;
    if (existing) vehicles = vehicles.map((v) => v.id === existing.id ? vehicle : v); else vehicles.unshift(vehicle);
    (async () => {
      if (await saveVehicles()) { dialog.close(); render(); showToast(existing ? 'Vehicle details updated.' : 'Vehicle added to your register.'); }
      else vehicles = before;
    })();
  });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('#search').focus(); }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'e') { event.preventDefault(); exportCsv(); }
  });

  // Keep a restorable JSON backup alongside the CSV export.
  $('.privacy-note').title = 'Click to download a restorable JSON backup of your vehicle register.';
  $('.privacy-note').style.cursor = 'pointer';
  $('.privacy-note').addEventListener('click', backupJson);
  const config = window.FIELDMARK_CONFIG || {};
  const configured = config.supabaseUrl && config.supabaseAnonKey && !config.supabaseUrl.includes('YOUR_') && !config.supabaseAnonKey.includes('YOUR_');
  if (!configured || !window.supabase?.createClient) {
    showAuthError('Connect your Supabase project first. Add your project URL and publishable key to supabase-config.js.');
    $('#auth-submit').disabled = true;
  } else {
    db = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    db.auth.getSession().then(({ data, error }) => {
      if (error) showAuthError(error.message);
      else if (data.session) enterWorkspace(data.session.user);
    });
    db.auth.onAuthStateChange((event, session) => {
      if (session?.user) enterWorkspace(session.user);
      else if (event === 'SIGNED_OUT') {
        activeUser = null; vehicles = []; $('#app-shell').hidden = true; $('#auth-screen').hidden = false; render();
      }
    });
    $('#auth-form').addEventListener('submit', async (event) => {
      event.preventDefault(); showAuthError('');
      const button = $('#auth-submit'); button.disabled = true; button.textContent = 'Signing in…';
      const { error } = await db.auth.signInWithPassword({ email: $('#auth-email').value.trim(), password: $('#auth-password').value });
      if (error) showAuthError(error.message);
      button.disabled = false; button.innerHTML = 'Sign in <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>';
    });
    $('#sign-out').addEventListener('click', async () => { const { error } = await db.auth.signOut(); if (error) showToast(error.message); });
  }
  $('#auth-switch').addEventListener('click', () => showAuthError('Ask your Fieldmark administrator to create an account for your work email.'));
  render();
})();
