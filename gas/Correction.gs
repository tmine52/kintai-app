function handleSubmitCorrection(data) {
  const { token, target_date, corrected_clock_in, corrected_clock_out, reason } = data;
  const emp = validateToken(token);
  if (!emp) return errorResponse('認証エラー');

  const correctionId = generateUUID();
  const sheet = getSheet(SHEETS.CORRECTION);
  appendRow(sheet, {
    workspace_id: WORKSPACE_ID,
    correction_id: correctionId,
    employee_id: String(emp.employee_id),
    target_date: new Date(target_date),
    corrected_clock_in: corrected_clock_in ? new Date(corrected_clock_in) : '',
    corrected_clock_out: corrected_clock_out ? new Date(corrected_clock_out) : '',
    reason: reason,
    status: '申請中',
    approved_by: '',
    approved_at: ''
  });

  addNotification(String(emp.employee_id), `打刻修正申請を受け付けました（${target_date}）`);
  return successResponse({ message: '打刻修正申請を送信しました', correction_id: correctionId });
}

function handleGetCorrections(params) {
  const emp = validateToken(params.token);
  if (!emp) return errorResponse('認証エラー');

  const sheet = getSheet(SHEETS.CORRECTION);
  let corrections = sheetToObjects(sheet)
    .filter(r => r.workspace_id === WORKSPACE_ID)
    .map(r => ({
      correction_id: r.correction_id,
      employee_id: String(r.employee_id),
      target_date: r.target_date ? Utilities.formatDate(new Date(r.target_date), 'Asia/Tokyo', 'yyyy-MM-dd') : '',
      corrected_clock_in: r.corrected_clock_in ? new Date(r.corrected_clock_in).toISOString() : '',
      corrected_clock_out: r.corrected_clock_out ? new Date(r.corrected_clock_out).toISOString() : '',
      reason: r.reason,
      status: r.status
    }));

  if (emp.role !== 'admin') {
    corrections = corrections.filter(r => r.employee_id === String(emp.employee_id));
  } else {
    const employees = sheetToObjects(getSheet(SHEETS.EMPLOYEE));
    corrections = corrections.map(r => {
      const e = employees.find(emp => String(emp.employee_id) === r.employee_id);
      return Object.assign(r, { employee_name: e ? e.name : r.employee_id });
    });
  }

  return successResponse({ corrections });
}

function handleUpdateCorrection(data) {
  const { token, correction_id, status } = data;
  const admin = validateToken(token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');
  if (!['承認済み', '却下'].includes(status)) return errorResponse('不正なステータスです');

  const sheet = getSheet(SHEETS.CORRECTION);
  const corrections = sheetToObjects(sheet);
  const idx = corrections.findIndex(r => r.correction_id === correction_id);
  if (idx === -1) return errorResponse('申請が見つかりません');

  updateRow(sheet, idx + 2, {
    status: status,
    approved_by: String(admin.employee_id),
    approved_at: new Date()
  });

  if (status === '承認済み') {
    const corr = corrections[idx];
    const attSheet = getSheet(SHEETS.ATTENDANCE);
    const attRecords = sheetToObjects(attSheet);
    const targetDate = Utilities.formatDate(new Date(corr.target_date), 'Asia/Tokyo', 'yyyy-MM-dd');
    const attIdx = attRecords.findIndex(r =>
      String(r.employee_id) === String(corr.employee_id) &&
      r.date && Utilities.formatDate(new Date(r.date), 'Asia/Tokyo', 'yyyy-MM-dd') === targetDate
    );

    if (attIdx !== -1) {
      const emp = sheetToObjects(getSheet(SHEETS.EMPLOYEE)).find(e => String(e.employee_id) === String(corr.employee_id));
      const scheduledHours = emp ? Number(emp.scheduled_hours) : 8;
      const clockIn = new Date(corr.corrected_clock_in);
      const clockOut = new Date(corr.corrected_clock_out);
      const workingHours = (clockOut - clockIn) / (1000 * 60 * 60);
      const overtimeHours = Math.max(0, workingHours - scheduledHours);

      updateRow(attSheet, attIdx + 2, {
        clock_in: clockIn,
        clock_out: clockOut,
        working_hours: Math.round(workingHours * 100) / 100,
        overtime_hours: Math.round(overtimeHours * 100) / 100,
        is_corrected: true
      });
    }
  }

  addNotification(String(corrections[idx].employee_id), `打刻修正申請が「${status}」になりました`);
  return successResponse({ message: `申請を${status}にしました` });
}
