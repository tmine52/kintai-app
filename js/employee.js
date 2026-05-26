const Employee = (() => {
  let clockInterval = null;

  function init() {
    document.getElementById('emp-name-header').textContent = Auth.getName();
    loadHome();
    startClock();
  }

  function startClock() {
    if (clockInterval) clearInterval(clockInterval);
    function tick() {
      const el = document.getElementById('current-time');
      if (el) el.textContent = new Date().toLocaleTimeString('ja-JP');
    }
    tick();
    clockInterval = setInterval(tick, 1000);
  }

  async function loadHome() {
    const token = Auth.getToken();

    const overtimeRes = await API.getMonthlyOvertime(token);
    if (overtimeRes.success) {
      document.getElementById('overtime-display').textContent =
        `${overtimeRes.overtime_hours}H / ${overtimeRes.limit_hours}H`;
    }

    const attRes = await API.getAttendance(token);
    if (attRes.success) {
      const today = new Date().toISOString().slice(0, 10);
      const todayRecord = attRes.records.find(r => r.date === today);
      updateClockButtons(todayRecord);
    }

    loadNotificationBadge();
  }

  function updateClockButtons(record) {
    const btnIn  = document.getElementById('btn-clock-in');
    const btnOut = document.getElementById('btn-clock-out');
    const status = document.getElementById('clock-status');

    if (!record) {
      btnIn.classList.remove('hidden');
      btnOut.classList.add('hidden');
      status.textContent = '';
    } else if (record.clock_in && !record.clock_out) {
      btnIn.classList.add('hidden');
      btnOut.classList.remove('hidden');
      const inTime = new Date(record.clock_in).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
      status.textContent = `出勤時刻：${inTime}`;
    } else if (record.clock_out) {
      btnIn.classList.add('hidden');
      btnOut.classList.add('hidden');
      const inTime  = new Date(record.clock_in).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
      const outTime = new Date(record.clock_out).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
      status.textContent = `${inTime} 〜 ${outTime}（${record.working_hours}H）`;
    }
  }

  async function loadNotificationBadge() {
    const res = await API.getNotifications(Auth.getToken());
    if (res.success) {
      const unread = res.notifications.filter(n => !n.is_read).length;
      const badge = document.getElementById('notif-badge');
      if (unread > 0) {
        badge.textContent = unread;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
  }

  document.getElementById('btn-clock-in').addEventListener('click', async () => {
    const btn = document.getElementById('btn-clock-in');
    const err = document.getElementById('clock-error');
    btn.disabled = true; btn.textContent = '打刻中...'; err.textContent = '';
    const res = await API.clockIn(Auth.getToken());
    btn.disabled = false; btn.textContent = '出勤';
    if (!res.success) { err.textContent = res.error; return; }
    loadHome();
  });

  document.getElementById('btn-clock-out').addEventListener('click', async () => {
    const btn = document.getElementById('btn-clock-out');
    const err = document.getElementById('clock-error');
    btn.disabled = true; btn.textContent = '打刻中...'; err.textContent = '';
    const res = await API.clockOut(Auth.getToken());
    btn.disabled = false; btn.textContent = '退勤';
    if (!res.success) { err.textContent = res.error; return; }
    loadHome();
  });

  document.getElementById('btn-submit-leave').addEventListener('click', async () => {
    const date   = document.getElementById('leave-date').value;
    const reason = document.getElementById('leave-reason').value.trim();
    const errEl  = document.getElementById('leave-error');
    const sucEl  = document.getElementById('leave-success');
    errEl.textContent = ''; sucEl.textContent = '';
    if (!date || !reason) { errEl.textContent = '日付と理由を入力してください'; return; }
    const res = await API.submitLeave(Auth.getToken(), date, reason);
    if (!res.success) { errEl.textContent = res.error; return; }
    sucEl.textContent = '申請を送信しました';
    document.getElementById('leave-date').value = '';
    document.getElementById('leave-reason').value = '';
  });

  document.getElementById('btn-submit-correction').addEventListener('click', async () => {
    const date    = document.getElementById('correction-date').value;
    const clockIn = document.getElementById('correction-clock-in').value;
    const clockOut= document.getElementById('correction-clock-out').value;
    const reason  = document.getElementById('correction-reason').value.trim();
    const errEl   = document.getElementById('correction-error');
    const sucEl   = document.getElementById('correction-success');
    errEl.textContent = ''; sucEl.textContent = '';
    if (!date || !clockIn || !clockOut || !reason) {
      errEl.textContent = '全ての項目を入力してください'; return;
    }
    const res = await API.submitCorrection(Auth.getToken(), {
      target_date: date,
      corrected_clock_in: `${date}T${clockIn}:00`,
      corrected_clock_out: `${date}T${clockOut}:00`,
      reason
    });
    if (!res.success) { errEl.textContent = res.error; return; }
    sucEl.textContent = '申請を送信しました';
  });

  async function loadHistory() {
    const token = Auth.getToken();
    const [leaveRes, corrRes] = await Promise.all([
      API.getLeaveRequests(token),
      API.getCorrections(token)
    ]);

    const leaveEl = document.getElementById('leave-history-list');
    if (leaveRes.success && leaveRes.requests.length > 0) {
      leaveEl.innerHTML = leaveRes.requests.map(r => `
        <div class="list-card">
          <div class="card-title">${r.leave_date}</div>
          <div class="card-sub">${r.reason}</div>
          <div class="status-${r.status}">${r.status}</div>
        </div>
      `).join('');
    } else {
      leaveEl.innerHTML = '<p class="empty-state">申請はありません</p>';
    }

    const corrEl = document.getElementById('correction-history-list');
    if (corrRes.success && corrRes.corrections.length > 0) {
      corrEl.innerHTML = corrRes.corrections.map(r => `
        <div class="list-card">
          <div class="card-title">${r.target_date}</div>
          <div class="card-sub">${r.reason}</div>
          <div class="status-${r.status}">${r.status}</div>
        </div>
      `).join('');
    } else {
      corrEl.innerHTML = '<p class="empty-state">申請はありません</p>';
    }
  }

  async function loadNotifications() {
    const res = await API.getNotifications(Auth.getToken());
    const el = document.getElementById('notifications-list');
    if (!res.success || res.notifications.length === 0) {
      el.innerHTML = '<p class="empty-state">通知はありません</p>';
      return;
    }
    el.innerHTML = res.notifications.map(n => `
      <div class="list-card" data-id="${n.notification_id}">
        <div class="card-title">${n.message}</div>
        <div class="card-sub">${new Date(n.created_at).toLocaleString('ja-JP')}</div>
      </div>
    `).join('');

    res.notifications
      .filter(n => !n.is_read)
      .forEach(n => API.markRead(Auth.getToken(), n.notification_id));

    document.getElementById('notif-badge').classList.add('hidden');
  }

  function onScreenChange(screen) {
    if (screen === 'employee-home')          loadHome();
    if (screen === 'employee-history')       loadHistory();
    if (screen === 'employee-notifications') loadNotifications();
  }

  return { init, onScreenChange };
})();
