function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action;

    switch (action) {
      case 'login':              return handleLogin(data);
      case 'unlockEmployee':     return handleUnlockEmployee(data);
      case 'clockIn':            return handleClockIn(data);
      case 'clockOut':           return handleClockOut(data);
      case 'submitLeaveRequest': return handleSubmitLeaveRequest(data);
      case 'updateLeaveStatus':  return handleUpdateLeaveStatus(data);
      case 'submitCorrection':   return handleSubmitCorrection(data);
      case 'updateCorrection':   return handleUpdateCorrection(data);
      case 'markNotificationRead': return handleMarkNotificationRead(data);
      case 'updateSettings':     return handleUpdateSettings(data);
      case 'updateEmployee':     return handleUpdateEmployee(data);
      case 'addEmployee':        return handleAddEmployee(data);
      case 'forceClockOut':      return handleForceClockOut(data);
      default:                   return errorResponse('不明なアクション: ' + action);
    }
  } catch (err) {
    return errorResponse('サーバーエラー: ' + err.message);
  }
}

function doGet(e) {
  try {
    const action = e.parameter.action;

    switch (action) {
      case 'getAttendance':       return handleGetAttendance(e.parameter);
      case 'getMonthlyOvertime':  return handleGetMonthlyOvertime(e.parameter);
      case 'getLeaveRequests':    return handleGetLeaveRequests(e.parameter);
      case 'getCorrections':      return handleGetCorrections(e.parameter);
      case 'getNotifications':    return handleGetNotifications(e.parameter);
      case 'getAllAttendance':     return handleGetAllAttendance(e.parameter);
      case 'getSettings':         return handleGetSettings(e.parameter);
      case 'getEmployees':        return handleGetEmployees(e.parameter);
      default:                    return errorResponse('不明なアクション: ' + action);
    }
  } catch (err) {
    return errorResponse('サーバーエラー: ' + err.message);
  }
}
