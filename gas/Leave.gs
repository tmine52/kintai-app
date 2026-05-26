function handleSubmitLeaveRequest(data) {
  const { token, leave_date, reason } = data;
  const emp = validateToken(token);
  if (!emp) return errorResponse('認証エラー');

  const requestId = generateUUID();
  const sheet = getSheet(SHEETS.LEAVE);
  appendRow(sheet, {
    workspace_id: WORKSPACE_ID,
    request_id: requestId,
    employee_id: String(emp.employee_id),
    request_date: new Date(),
    leave_date: new Date(leave_date),
    reason: reason,
    status: '申請中',
    approved_by: '',
    approved_at: ''
  });

  const adminEmail = getSetting('admin_email');
  if (adminEmail) {
    GmailApp.sendEmail(
      adminEmail,
      '【勤怠】有給申請が届きました',
      `${emp.name}さんから有給申請が届きました。\n対象日：${leave_date}\n理由：${reason}\n\nアプリから確認・承認してください。`
    );
  }

  addNotification(String(emp.employee_id), `有給申請を受け付けました（${leave_date}）`);
  return successResponse({ message: '有給申請を送信しました', request_id: requestId });
}

function handleGetLeaveRequests(params) {
  const emp = validateToken(params.token);
  if (!emp) return errorResponse('認証エラー');

  const sheet = getSheet(SHEETS.LEAVE);
  let requests = sheetToObjects(sheet)
    .filter(r => r.workspace_id === WORKSPACE_ID)
    .map(r => ({
      request_id: r.request_id,
      employee_id: String(r.employee_id),
      request_date: r.request_date ? Utilities.formatDate(new Date(r.request_date), 'Asia/Tokyo', 'yyyy-MM-dd') : '',
      leave_date: r.leave_date ? Utilities.formatDate(new Date(r.leave_date), 'Asia/Tokyo', 'yyyy-MM-dd') : '',
      reason: r.reason,
      status: r.status,
      approved_by: r.approved_by,
      approved_at: r.approved_at ? String(r.approved_at) : ''
    }));

  if (emp.role !== 'admin') {
    requests = requests.filter(r => r.employee_id === String(emp.employee_id));
  } else {
    const employees = sheetToObjects(getSheet(SHEETS.EMPLOYEE));
    requests = requests.map(r => {
      const e = employees.find(emp => String(emp.employee_id) === r.employee_id);
      return Object.assign(r, { employee_name: e ? e.name : r.employee_id });
    });
  }

  return successResponse({ requests });
}

function handleUpdateLeaveStatus(data) {
  const { token, request_id, status } = data;
  const admin = validateToken(token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');
  if (!['承認済み', '却下'].includes(status)) return errorResponse('不正なステータスです');

  const sheet = getSheet(SHEETS.LEAVE);
  const requests = sheetToObjects(sheet);
  const reqIdx = requests.findIndex(r => r.request_id === request_id);
  if (reqIdx === -1) return errorResponse('申請が見つかりません');

  updateRow(sheet, reqIdx + 2, {
    status: status,
    approved_by: String(admin.employee_id),
    approved_at: new Date()
  });

  const req = requests[reqIdx];
  const employees = sheetToObjects(getSheet(SHEETS.EMPLOYEE));
  const applicant = employees.find(e => String(e.employee_id) === String(req.employee_id));
  const leaveDate = req.leave_date ? Utilities.formatDate(new Date(req.leave_date), 'Asia/Tokyo', 'yyyy-MM-dd') : '';

  if (applicant && applicant.email) {
    GmailApp.sendEmail(
      applicant.email,
      `【勤怠】有給申請が${status}になりました`,
      `${leaveDate}の有給申請が「${status}」になりました。`
    );
  }
  addNotification(String(req.employee_id), `有給申請（${leaveDate}）が「${status}」になりました`);

  return successResponse({ message: `申請を${status}にしました` });
}
