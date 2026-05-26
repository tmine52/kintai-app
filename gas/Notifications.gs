function addNotification(employee_id, message) {
  const sheet = getSheet(SHEETS.NOTIFICATION);
  appendRow(sheet, {
    workspace_id: WORKSPACE_ID,
    notification_id: generateUUID(),
    employee_id: String(employee_id),
    message: message,
    is_read: false,
    created_at: new Date()
  });
}

function handleGetNotifications(params) {
  const emp = validateToken(params.token);
  if (!emp) return errorResponse('認証エラー');

  const sheet = getSheet(SHEETS.NOTIFICATION);
  const notifications = sheetToObjects(sheet)
    .filter(n => String(n.employee_id) === String(emp.employee_id) && n.workspace_id === WORKSPACE_ID)
    .map(n => ({
      notification_id: n.notification_id,
      message: n.message,
      is_read: n.is_read,
      created_at: n.created_at ? new Date(n.created_at).toISOString() : ''
    }))
    .reverse();

  return successResponse({ notifications });
}

function handleMarkNotificationRead(data) {
  const { token, notification_id } = data;
  const emp = validateToken(token);
  if (!emp) return errorResponse('認証エラー');

  const sheet = getSheet(SHEETS.NOTIFICATION);
  const notifications = sheetToObjects(sheet);
  const idx = notifications.findIndex(n => n.notification_id === notification_id);
  if (idx === -1) return errorResponse('通知が見つかりません');

  updateRow(sheet, idx + 2, { is_read: true });
  return successResponse({ message: '既読にしました' });
}

// GASタイマーから呼び出す関数（毎日23時）
function checkMissedPunch() {
  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const employees = sheetToObjects(getSheet(SHEETS.EMPLOYEE))
    .filter(e => e.active && e.role === 'employee' && e.workspace_id === WORKSPACE_ID);

  employees.forEach(emp => {
    const record = getTodayAttendance(String(emp.employee_id));
    if (record && record.clock_in && !record.clock_out) {
      if (emp.email) {
        GmailApp.sendEmail(
          emp.email,
          '【勤怠】退勤打刻が未完了です',
          `${emp.name}さん\n\n本日（${today}）の退勤打刻が確認できません。\nアプリから打刻修正申請を行ってください。`
        );
      }
      addNotification(String(emp.employee_id), `本日（${today}）の退勤打刻が未完了です`);
    }
  });
}
