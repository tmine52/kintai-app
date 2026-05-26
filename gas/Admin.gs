function handleGetAllAttendance(params) {
  const admin = validateToken(params.token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');

  const sheet = getSheet(SHEETS.ATTENDANCE);
  const employees = sheetToObjects(getSheet(SHEETS.EMPLOYEE));
  const records = sheetToObjects(sheet)
    .filter(r => r.workspace_id === WORKSPACE_ID)
    .map(r => {
      const emp = employees.find(e => String(e.employee_id) === String(r.employee_id));
      return {
        record_id: r.record_id,
        employee_id: String(r.employee_id),
        employee_name: emp ? emp.name : String(r.employee_id),
        date: r.date ? Utilities.formatDate(new Date(r.date), 'Asia/Tokyo', 'yyyy-MM-dd') : '',
        clock_in: r.clock_in ? new Date(r.clock_in).toISOString() : '',
        clock_out: r.clock_out ? new Date(r.clock_out).toISOString() : '',
        working_hours: Number(r.working_hours || 0),
        overtime_hours: Number(r.overtime_hours || 0),
        is_corrected: r.is_corrected
      };
    });

  const dateFilter = params.date;
  const filtered = dateFilter ? records.filter(r => r.date === dateFilter) : records;
  return successResponse({ records: filtered });
}

function handleGetSettings(params) {
  const emp = validateToken(params.token);
  if (!emp) return errorResponse('認証エラー');

  const sheet = getSheet(SHEETS.SETTINGS);
  const settings = {};
  sheetToObjects(sheet).forEach(r => { settings[r.key] = r.value; });
  return successResponse({ settings });
}

function handleUpdateSettings(data) {
  const { token, key, value } = data;
  const admin = validateToken(token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');

  const sheet = getSheet(SHEETS.SETTINGS);
  const rows = sheetToObjects(sheet);
  const idx = rows.findIndex(r => r.key === key);
  if (idx === -1) {
    appendRow(sheet, { key, value });
  } else {
    updateRow(sheet, idx + 2, { value: value });
  }
  return successResponse({ message: '設定を更新しました' });
}
