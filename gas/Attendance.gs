function handleClockIn(data) {
  const { token } = data;
  const emp = validateToken(token);
  if (!emp) return errorResponse('認証エラーです。再ログインしてください');

  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const sheet = getSheet(SHEETS.ATTENDANCE);
  const records = sheetToObjects(sheet);

  const existing = records.find(r =>
    String(r.employee_id) === String(emp.employee_id) &&
    r.date && Utilities.formatDate(new Date(r.date), 'Asia/Tokyo', 'yyyy-MM-dd') === today &&
    r.clock_in && !r.clock_out
  );
  if (existing) return errorResponse('すでに出勤打刻済みです');

  appendRow(sheet, {
    workspace_id: WORKSPACE_ID,
    record_id: generateUUID(),
    employee_id: String(emp.employee_id),
    date: new Date(),
    clock_in: new Date(),
    clock_out: '',
    working_hours: 0,
    overtime_hours: 0,
    is_corrected: false
  });

  return successResponse({ message: '出勤を記録しました', clock_in: new Date().toISOString() });
}

function handleClockOut(data) {
  const { token } = data;
  const emp = validateToken(token);
  if (!emp) return errorResponse('認証エラーです。再ログインしてください');

  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const sheet = getSheet(SHEETS.ATTENDANCE);
  const records = sheetToObjects(sheet);

  const recIdx = records.findIndex(r =>
    String(r.employee_id) === String(emp.employee_id) &&
    r.date && Utilities.formatDate(new Date(r.date), 'Asia/Tokyo', 'yyyy-MM-dd') === today &&
    r.clock_in && !r.clock_out
  );
  if (recIdx === -1) return errorResponse('出勤打刻が見つかりません');

  const clockOut = new Date();
  const clockIn = new Date(records[recIdx].clock_in);
  const workingHours = (clockOut - clockIn) / (1000 * 60 * 60);
  const scheduledHours = Number(emp.scheduled_hours) || 8;
  const overtimeHours = Math.max(0, workingHours - scheduledHours);

  const monthlyOvertime = getMonthlyOvertimeHours(String(emp.employee_id));
  const limitHours = Number(getSetting('overtime_limit_monthly')) || 40;

  if (monthlyOvertime + overtimeHours >= limitHours) {
    return errorResponse(`今月の残業上限（${limitHours}H）に達します。管理者に連絡してください。`);
  }

  updateRow(sheet, recIdx + 2, {
    clock_out: clockOut,
    working_hours: Math.round(workingHours * 100) / 100,
    overtime_hours: Math.round(overtimeHours * 100) / 100
  });

  return successResponse({
    message: '退勤を記録しました',
    clock_out: clockOut.toISOString(),
    working_hours: Math.round(workingHours * 100) / 100,
    overtime_hours: Math.round(overtimeHours * 100) / 100
  });
}

function handleForceClockOut(data) {
  const { token, employee_id, clock_out_time } = data;
  const admin = validateToken(token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');

  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const sheet = getSheet(SHEETS.ATTENDANCE);
  const records = sheetToObjects(sheet);

  const recIdx = records.findIndex(r =>
    String(r.employee_id) === String(employee_id) &&
    r.date && Utilities.formatDate(new Date(r.date), 'Asia/Tokyo', 'yyyy-MM-dd') === today &&
    r.clock_in && !r.clock_out
  );
  if (recIdx === -1) return errorResponse('対象の打刻記録が見つかりません');

  const clockOut = clock_out_time ? new Date(clock_out_time) : new Date();
  const clockIn = new Date(records[recIdx].clock_in);
  const workingHours = (clockOut - clockIn) / (1000 * 60 * 60);
  const emp = sheetToObjects(getSheet(SHEETS.EMPLOYEE)).find(e => String(e.employee_id) === String(employee_id));
  const scheduledHours = emp ? Number(emp.scheduled_hours) : 8;
  const overtimeHours = Math.max(0, workingHours - scheduledHours);

  updateRow(sheet, recIdx + 2, {
    clock_out: clockOut,
    working_hours: Math.round(workingHours * 100) / 100,
    overtime_hours: Math.round(overtimeHours * 100) / 100
  });
  return successResponse({ message: '強制退勤を記録しました' });
}

function getMonthlyOvertimeHours(employee_id) {
  const sheet = getSheet(SHEETS.ATTENDANCE);
  const records = sheetToObjects(sheet);
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  return records
    .filter(r => {
      if (String(r.employee_id) !== String(employee_id)) return false;
      const d = new Date(r.date);
      return d.getFullYear() === year && d.getMonth() === month;
    })
    .reduce((sum, r) => sum + Number(r.overtime_hours || 0), 0);
}

function handleGetAttendance(params) {
  const emp = validateToken(params.token);
  if (!emp) return errorResponse('認証エラー');

  const sheet = getSheet(SHEETS.ATTENDANCE);
  const records = sheetToObjects(sheet)
    .filter(r => String(r.employee_id) === String(emp.employee_id))
    .map(r => ({
      record_id: r.record_id,
      date: r.date ? Utilities.formatDate(new Date(r.date), 'Asia/Tokyo', 'yyyy-MM-dd') : '',
      clock_in: r.clock_in ? new Date(r.clock_in).toISOString() : '',
      clock_out: r.clock_out ? new Date(r.clock_out).toISOString() : '',
      working_hours: Number(r.working_hours || 0),
      overtime_hours: Number(r.overtime_hours || 0),
      is_corrected: r.is_corrected
    }));
  return successResponse({ records });
}

function handleGetMonthlyOvertime(params) {
  const emp = validateToken(params.token);
  if (!emp) return errorResponse('認証エラー');
  const hours = getMonthlyOvertimeHours(String(emp.employee_id));
  const limit = Number(getSetting('overtime_limit_monthly')) || 40;
  return successResponse({ overtime_hours: Math.round(hours * 100) / 100, limit_hours: limit });
}

function getTodayAttendance(employee_id) {
  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const sheet = getSheet(SHEETS.ATTENDANCE);
  const records = sheetToObjects(sheet);
  return records.find(r =>
    String(r.employee_id) === String(employee_id) &&
    r.date && Utilities.formatDate(new Date(r.date), 'Asia/Tokyo', 'yyyy-MM-dd') === today
  ) || null;
}
