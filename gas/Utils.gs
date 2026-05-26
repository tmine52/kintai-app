const WORKSPACE_ID = 's001'; // 事業所ごとに変更する

const SHEETS = {
  EMPLOYEE: '従業員マスタ',
  ATTENDANCE: '勤怠記録',
  LEAVE: '有給申請',
  CORRECTION: '打刻修正申請',
  NOTIFICATION: 'アプリ内通知',
  SETTINGS: '設定'
};

function generateUUID() {
  return Utilities.getUuid();
}

function getSheet(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function sheetToObjects(sheet) {
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0];
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function getColIndex(sheet, colName) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  return headers.indexOf(colName) + 1;
}

function appendRow(sheet, obj) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const row = headers.map(h => obj[h] !== undefined ? obj[h] : '');
  sheet.appendRow(row);
}

function updateRow(sheet, rowNum, updates) {
  // rowNum は 1-based（ヘッダー込みのシート行番号）を渡すこと
  Object.keys(updates).forEach(colName => {
    const colIdx = getColIndex(sheet, colName);
    if (colIdx > 0) {
      sheet.getRange(rowNum, colIdx).setValue(updates[colName]);
    }
  });
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function successResponse(data) {
  return jsonResponse(Object.assign({ success: true }, data));
}

function errorResponse(message) {
  return jsonResponse({ success: false, error: message });
}

function getSetting(key) {
  const sheet = getSheet(SHEETS.SETTINGS);
  const rows = sheetToObjects(sheet);
  const row = rows.find(r => r.key === key);
  return row ? row.value : null;
}
