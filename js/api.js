const API = (() => {
  let GAS_URL = null;

  async function init(workspaceId) {
    const res = await fetch('./clients.json');
    const clients = await res.json();
    GAS_URL = clients[workspaceId];
    if (!GAS_URL) throw new Error('事業所IDが見つかりません: ' + workspaceId);
  }

  async function post(action, data) {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(Object.assign({ action }, data))
    });
    return res.json();
  }

  async function get(action, params) {
    const qs = new URLSearchParams(Object.assign({ action }, params)).toString();
    const res = await fetch(`${GAS_URL}?${qs}`);
    return res.json();
  }

  return {
    init,
    login:               (employee_id, pin)              => post('login', { employee_id, pin }),
    unlockEmployee:      (token, employee_id)             => post('unlockEmployee', { token, employee_id }),
    clockIn:             (token)                          => post('clockIn', { token }),
    clockOut:            (token)                          => post('clockOut', { token }),
    forceClockOut:       (token, employee_id)             => post('forceClockOut', { token, employee_id }),
    submitLeave:         (token, leave_date, reason)      => post('submitLeaveRequest', { token, leave_date, reason }),
    updateLeaveStatus:   (token, request_id, status)      => post('updateLeaveStatus', { token, request_id, status }),
    submitCorrection:    (token, d)                       => post('submitCorrection', Object.assign({ token }, d)),
    updateCorrection:    (token, correction_id, status)   => post('updateCorrection', { token, correction_id, status }),
    markRead:            (token, notification_id)         => post('markNotificationRead', { token, notification_id }),
    updateSettings:      (token, key, value)              => post('updateSettings', { token, key, value }),
    addEmployee:         (token, employee)                => post('addEmployee', { token, employee }),
    updateEmployee:      (token, employee_id, updates)    => post('updateEmployee', { token, employee_id, updates }),

    getAttendance:       (token)             => get('getAttendance', { token }),
    getMonthlyOvertime:  (token)             => get('getMonthlyOvertime', { token }),
    getLeaveRequests:    (token)             => get('getLeaveRequests', { token }),
    getCorrections:      (token)             => get('getCorrections', { token }),
    getNotifications:    (token)             => get('getNotifications', { token }),
    getAllAttendance:     (token, date)       => get('getAllAttendance', date ? { token, date } : { token }),
    getSettings:         (token)             => get('getSettings', { token }),
    getEmployees:        (token)             => get('getEmployees', { token }),
  };
})();
