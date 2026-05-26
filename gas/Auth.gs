function handleLogin(data) {
  const { employee_id, pin } = data;
  if (!employee_id || !pin) return errorResponse('社員IDとPINを入力してください');
  if (!/^\d{6}$/.test(String(pin))) return errorResponse('PINは6桁の数字を入力してください');

  const sheet = getSheet(SHEETS.EMPLOYEE);
  const employees = sheetToObjects(sheet);
  const empIdx = employees.findIndex(e => String(e.employee_id) === String(employee_id));

  if (empIdx === -1) return errorResponse('社員IDが見つかりません');

  const emp = employees[empIdx];
  const rowNum = empIdx + 2;

  if (!emp.active) return errorResponse('このアカウントは無効です');

  if (emp.locked_until) {
    const lockTime = new Date(emp.locked_until);
    if (lockTime > new Date()) {
      const mins = Math.ceil((lockTime - new Date()) / 60000);
      return errorResponse(`アカウントがロックされています。${mins}分後に再試行してください。`);
    }
  }

  if (String(emp.pin) !== String(pin)) {
    const newAttempts = Number(emp.failed_attempts || 0) + 1;
    if (newAttempts >= 5) {
      const lockUntil = new Date(Date.now() + 30 * 60 * 1000);
      updateRow(sheet, rowNum, { failed_attempts: newAttempts, locked_until: lockUntil });
      return errorResponse('5回失敗しました。30分間ロックされます。');
    } else {
      updateRow(sheet, rowNum, { failed_attempts: newAttempts });
      return errorResponse(`PINが違います。あと${5 - newAttempts}回失敗するとロックされます。`);
    }
  }

  const token = generateUUID();
  const expires = new Date(Date.now() + 8 * 60 * 60 * 1000);
  updateRow(sheet, rowNum, {
    failed_attempts: 0,
    locked_until: '',
    session_token: token,
    token_expires_at: expires
  });

  return successResponse({
    token,
    employee_id: String(emp.employee_id),
    name: emp.name,
    role: emp.role,
    scheduled_hours: Number(emp.scheduled_hours)
  });
}

function validateToken(token) {
  if (!token) return null;
  const sheet = getSheet(SHEETS.EMPLOYEE);
  const employees = sheetToObjects(sheet);
  const emp = employees.find(e => e.session_token === token);
  if (!emp) return null;
  if (!emp.token_expires_at) return null;
  if (new Date(emp.token_expires_at) < new Date()) return null;
  return emp;
}

function handleUnlockEmployee(data) {
  const { token, employee_id } = data;
  const admin = validateToken(token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');

  const sheet = getSheet(SHEETS.EMPLOYEE);
  const employees = sheetToObjects(sheet);
  const empIdx = employees.findIndex(e => String(e.employee_id) === String(employee_id));
  if (empIdx === -1) return errorResponse('社員が見つかりません');

  updateRow(sheet, empIdx + 2, { failed_attempts: 0, locked_until: '' });
  return successResponse({ message: 'ロックを解除しました' });
}

function handleAddEmployee(data) {
  const { token, employee } = data;
  const admin = validateToken(token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');

  if (!/^\d{6}$/.test(String(employee.pin))) return errorResponse('PINは6桁の数字で設定してください');

  const sheet = getSheet(SHEETS.EMPLOYEE);
  appendRow(sheet, {
    workspace_id: WORKSPACE_ID,
    employee_id: employee.employee_id,
    name: employee.name,
    email: employee.email,
    pin: employee.pin,
    role: 'employee',
    scheduled_hours: Number(employee.scheduled_hours),
    active: true,
    failed_attempts: 0,
    locked_until: '',
    session_token: '',
    token_expires_at: ''
  });
  return successResponse({ message: '従業員を登録しました' });
}

function handleUpdateEmployee(data) {
  const { token, employee_id, updates } = data;
  const admin = validateToken(token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');

  const sheet = getSheet(SHEETS.EMPLOYEE);
  const employees = sheetToObjects(sheet);
  const empIdx = employees.findIndex(e => String(e.employee_id) === String(employee_id));
  if (empIdx === -1) return errorResponse('社員が見つかりません');

  if (updates.pin !== undefined && !/^\d{6}$/.test(String(updates.pin))) {
    return errorResponse('PINは6桁の数字で設定してください');
  }

  const allowed = ['pin', 'scheduled_hours', 'active', 'name', 'email'];
  const filtered = {};
  allowed.forEach(k => { if (updates[k] !== undefined) filtered[k] = updates[k]; });
  updateRow(sheet, empIdx + 2, filtered);
  return successResponse({ message: '更新しました' });
}

function handleGetEmployees(params) {
  const admin = validateToken(params.token);
  if (!admin || admin.role !== 'admin') return errorResponse('権限がありません');

  const sheet = getSheet(SHEETS.EMPLOYEE);
  const employees = sheetToObjects(sheet)
    .filter(e => e.workspace_id === WORKSPACE_ID)
    .map(e => ({
      employee_id: String(e.employee_id),
      name: e.name,
      email: e.email,
      role: e.role,
      scheduled_hours: Number(e.scheduled_hours),
      active: e.active,
      failed_attempts: Number(e.failed_attempts || 0),
      locked_until: e.locked_until ? String(e.locked_until) : ''
    }));
  return successResponse({ employees });
}
