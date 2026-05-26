const Admin = (() => {
  function init() {
    loadAttendance();
    bindSettingsEvents();
    bindAccountEvents();
  }

  async function loadAttendance(date) {
    const res = await API.getAllAttendance(Auth.getToken(), date);
    const el = document.getElementById('attendance-list');
    if (!res.success || res.records.length === 0) {
      el.innerHTML = '<p class="empty-state">データがありません</p>';
      return;
    }
    el.innerHTML = res.records.map(r => `
      <div class="list-card">
        <div class="card-title">${r.employee_name}（${r.employee_id}）</div>
        <div class="card-sub">
          ${r.date}&nbsp;
          ${r.clock_in ? new Date(r.clock_in).toLocaleTimeString('ja-JP', {hour:'2-digit',minute:'2-digit'}) : '--:--'}
          〜
          ${r.clock_out ? new Date(r.clock_out).toLocaleTimeString('ja-JP', {hour:'2-digit',minute:'2-digit'}) : '打刻中'}
          ${r.clock_out ? `（${r.working_hours}H / 残業${r.overtime_hours}H）` : ''}
          ${r.is_corrected ? '<span style="color:#FF9800"> ✎修正済</span>' : ''}
        </div>
        ${!r.clock_out ? `
          <div class="action-row">
            <button class="btn-reject" onclick="Admin.forceClockOut('${r.employee_id}')">強制退勤</button>
          </div>` : ''}
      </div>
    `).join('');
  }

  document.getElementById('btn-filter-attendance').addEventListener('click', () => {
    const date = document.getElementById('attendance-date-filter').value;
    loadAttendance(date || undefined);
  });

  async function forceClockOut(employee_id) {
    if (!confirm(`${employee_id} を強制退勤しますか？`)) return;
    const res = await API.forceClockOut(Auth.getToken(), employee_id);
    alert(res.success ? res.message : res.error);
    if (res.success) loadAttendance();
  }

  async function loadLeaveApproval() {
    const res = await API.getLeaveRequests(Auth.getToken());
    const el = document.getElementById('admin-leave-list');
    if (!res.success || res.requests.length === 0) {
      el.innerHTML = '<p class="empty-state">申請はありません</p>'; return;
    }
    el.innerHTML = res.requests
      .sort((a, b) => (a.status === '申請中' ? -1 : 1))
      .map(r => `
        <div class="list-card">
          <div class="card-title">${r.employee_name}（${r.leave_date}）</div>
          <div class="card-sub">${r.reason}</div>
          <div class="status-${r.status}">${r.status}</div>
          ${r.status === '申請中' ? `
            <div class="action-row">
              <button class="btn-approve" onclick="Admin.approveLeave('${r.request_id}')">承認</button>
              <button class="btn-reject"  onclick="Admin.rejectLeave('${r.request_id}')">却下</button>
            </div>` : ''}
        </div>
      `).join('');
  }

  async function approveLeave(request_id) {
    const res = await API.updateLeaveStatus(Auth.getToken(), request_id, '承認済み');
    alert(res.success ? '承認しました' : res.error);
    if (res.success) loadLeaveApproval();
  }

  async function rejectLeave(request_id) {
    const res = await API.updateLeaveStatus(Auth.getToken(), request_id, '却下');
    alert(res.success ? '却下しました' : res.error);
    if (res.success) loadLeaveApproval();
  }

  async function loadCorrectionApproval() {
    const res = await API.getCorrections(Auth.getToken());
    const el = document.getElementById('admin-correction-list');
    if (!res.success || res.corrections.length === 0) {
      el.innerHTML = '<p class="empty-state">申請はありません</p>'; return;
    }
    el.innerHTML = res.corrections
      .sort((a, b) => (a.status === '申請中' ? -1 : 1))
      .map(r => `
        <div class="list-card">
          <div class="card-title">${r.employee_name}（${r.target_date}）</div>
          <div class="card-sub">
            ${r.corrected_clock_in ? new Date(r.corrected_clock_in).toLocaleTimeString('ja-JP', {hour:'2-digit',minute:'2-digit'}) : '--'}
            〜
            ${r.corrected_clock_out ? new Date(r.corrected_clock_out).toLocaleTimeString('ja-JP', {hour:'2-digit',minute:'2-digit'}) : '--'}
            &nbsp;理由：${r.reason}
          </div>
          <div class="status-${r.status}">${r.status}</div>
          ${r.status === '申請中' ? `
            <div class="action-row">
              <button class="btn-approve" onclick="Admin.approveCorrection('${r.correction_id}')">承認</button>
              <button class="btn-reject"  onclick="Admin.rejectCorrection('${r.correction_id}')">却下</button>
            </div>` : ''}
        </div>
      `).join('');
  }

  async function approveCorrection(correction_id) {
    const res = await API.updateCorrection(Auth.getToken(), correction_id, '承認済み');
    alert(res.success ? '承認しました' : res.error);
    if (res.success) loadCorrectionApproval();
  }

  async function rejectCorrection(correction_id) {
    const res = await API.updateCorrection(Auth.getToken(), correction_id, '却下');
    alert(res.success ? '却下しました' : res.error);
    if (res.success) loadCorrectionApproval();
  }

  function bindSettingsEvents() {
    document.getElementById('btn-save-settings').addEventListener('click', async () => {
      const limit = document.getElementById('setting-overtime-limit').value;
      const email = document.getElementById('setting-admin-email').value.trim();
      const sucEl = document.getElementById('settings-success');
      sucEl.textContent = '';
      if (limit) await API.updateSettings(Auth.getToken(), 'overtime_limit_monthly', limit);
      if (email) await API.updateSettings(Auth.getToken(), 'admin_email', email);
      sucEl.textContent = '保存しました';
    });
  }

  async function loadSettings() {
    const res = await API.getSettings(Auth.getToken());
    if (res.success) {
      document.getElementById('setting-overtime-limit').value = res.settings.overtime_limit_monthly || 40;
      document.getElementById('setting-admin-email').value    = res.settings.admin_email || '';
    }
  }

  async function loadAccounts() {
    const res = await API.getEmployees(Auth.getToken());
    const el = document.getElementById('accounts-list');
    if (!res.success || res.employees.length === 0) {
      el.innerHTML = '<p class="empty-state">従業員がいません</p>'; return;
    }
    el.innerHTML = res.employees.map(e => `
      <div class="list-card">
        <div class="card-title">${e.name}（${e.employee_id}）</div>
        <div class="card-sub">
          所定${e.scheduled_hours}H &nbsp; ${e.active ? '在籍中' : '退職済み'}
          ${e.locked_until ? ' 🔒ロック中' : ''}
        </div>
        <div class="action-row">
          ${e.locked_until ? `<button class="btn-approve" onclick="Admin.unlock('${e.employee_id}')">ロック解除</button>` : ''}
          <button class="btn-secondary" onclick="Admin.resetPin('${e.employee_id}')">PIN変更</button>
        </div>
      </div>
    `).join('');
  }

  async function unlock(employee_id) {
    const res = await API.unlockEmployee(Auth.getToken(), employee_id);
    alert(res.success ? res.message : res.error);
    if (res.success) loadAccounts();
  }

  async function resetPin(employee_id) {
    const newPin = prompt(`${employee_id} の新しいPIN（6桁）を入力してください：`);
    if (!newPin || newPin.length !== 6 || !/^\d{6}$/.test(newPin)) {
      alert('6桁の数字を入力してください'); return;
    }
    const res = await API.updateEmployee(Auth.getToken(), employee_id, { pin: newPin });
    alert(res.success ? `PINを変更しました：${newPin}` : res.error);
  }

  function bindAccountEvents() {
    document.getElementById('btn-add-employee').addEventListener('click', async () => {
      const empId   = document.getElementById('new-emp-id').value.trim();
      const name    = document.getElementById('new-emp-name').value.trim();
      const email   = document.getElementById('new-emp-email').value.trim();
      const pin     = document.getElementById('new-emp-pin').value.trim();
      const hours   = document.getElementById('new-emp-hours').value;
      const errEl   = document.getElementById('add-employee-error');
      const sucEl   = document.getElementById('add-employee-success');
      errEl.textContent = ''; sucEl.textContent = '';

      if (!empId || !name || !email || !pin || !hours) {
        errEl.textContent = '全ての項目を入力してください'; return;
      }
      if (!/^\d{6}$/.test(pin)) {
        errEl.textContent = 'PINは6桁の数字で入力してください'; return;
      }

      const res = await API.addEmployee(Auth.getToken(), {
        employee_id: empId, name, email, pin, scheduled_hours: Number(hours)
      });
      if (!res.success) { errEl.textContent = res.error; return; }
      sucEl.textContent = '従業員を追加しました';
      ['new-emp-id','new-emp-name','new-emp-email','new-emp-pin','new-emp-hours']
        .forEach(id => { document.getElementById(id).value = ''; });
      loadAccounts();
    });
  }

  function onScreenChange(screen) {
    if (screen === 'admin-attendance')  loadAttendance();
    if (screen === 'admin-leave')       loadLeaveApproval();
    if (screen === 'admin-correction')  loadCorrectionApproval();
    if (screen === 'admin-settings')    loadSettings();
    if (screen === 'admin-accounts')    loadAccounts();
  }

  return {
    init, onScreenChange,
    approveLeave, rejectLeave,
    approveCorrection, rejectCorrection,
    unlock, resetPin, forceClockOut
  };
})();
