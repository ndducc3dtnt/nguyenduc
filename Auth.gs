/**
 * Hệ thống xác thực HMAC token
 */

/**
 * Tạo token xác thực
 */
function createAuthToken(email, role) {
  const secret = PropertiesService.getScriptProperties().getProperty(PROPERTIES.QR_HMAC_SECRET);
  if (!secret) {
    throw new Error('QR_HMAC_SECRET chưa được thiết lập');
  }
  
  const payload = `${email}|${role}|${Date.now()}`;
  const signature = Utilities.computeHmacSha256Signature(payload, secret);
  return Utilities.base64Encode(signature);
}

/**
 * Xác thực token
 */
function verifyAuthToken(email, role, timestamp, token) {
  try {
    const secret = PropertiesService.getScriptProperties().getProperty(PROPERTIES.QR_HMAC_SECRET);
    if (!secret) {
      return { valid: false, error: 'Secret not configured' };
    }
    
    // Kiểm tra TTL
    const now = Date.now();
    const tokenTime = parseInt(timestamp);
    const ttlMs = TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
    
    if (now - tokenTime > ttlMs) {
      return { valid: false, error: 'Token expired' };
    }
    
    // Tạo payload và kiểm tra chữ ký
    const payload = `${email}|${role}|${tokenTime}`;
    const expectedSignature = Utilities.computeHmacSha256Signature(payload, secret);
    const receivedSignature = Utilities.base64Decode(token);
    
    if (expectedSignature.length !== receivedSignature.length) {
      return { valid: false, error: 'Invalid signature length' };
    }
    
    for (let i = 0; i < expectedSignature.length; i++) {
      if (expectedSignature[i] !== receivedSignature[i]) {
        return { valid: false, error: 'Invalid signature' };
      }
    }
    
    return { valid: true };
    
  } catch (error) {
    return { valid: false, error: error.toString() };
  }
}

/**
 * Lấy vai trò thực từ sheet (không tin vào role trong token)
 */
function getUserRoleFromSheet(email) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    
    // Kiểm tra trong danh sách GVCN
    const lopSheet = spreadsheet.getSheetByName(SHEET_NAMES.LOP);
    if (lopSheet) {
      const lopData = lopSheet.getDataRange().getValues();
      for (let i = 1; i < lopData.length; i++) {
        if (lopData[i][2] === email) { // Email GVCN
          return { role: VAI_TRO.GVCN, lop: lopData[i][0], ten: lopData[i][1] };
        }
      }
    }
    
    // Kiểm tra trong cấu hình BGH
    const cauHinhSheet = spreadsheet.getSheetByName(SHEET_NAMES.CAU_HINH);
    if (cauHinhSheet) {
      const cauHinhData = cauHinhSheet.getDataRange().getValues();
      for (let i = 1; i < cauHinhData.length; i++) {
        if (cauHinhData[i][2] === email) { // Email BGH
          return { role: VAI_TRO.BGH, tuan: cauHinhData[i][0], ten: cauHinhData[i][1] };
        }
      }
    }
    
    return { role: null, error: 'User not found' };
    
  } catch (error) {
    return { role: null, error: error.toString() };
  }
}

/**
 * Kiểm tra BGH có trực tuần không
 */
function isBGHOnDuty(email, tuan) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const cauHinhSheet = spreadsheet.getSheetByName(SHEET_NAMES.CAU_HINH);
    const cauHinhData = cauHinhSheet.getDataRange().getValues();
    
    for (let i = 1; i < cauHinhData.length; i++) {
      const row = cauHinhData[i];
      if (row[2] === email && row[0] == tuan) {
        return true;
      }
    }
    
    return false;
    
  } catch (error) {
    console.error('Lỗi kiểm tra BGH trực:', error);
    return false;
  }
}

/**
 * Tạo token cho QR vé
 */
function createTicketToken(requestId, expirationTime) {
  const secret = PropertiesService.getScriptProperties().getProperty(PROPERTIES.QR_HMAC_SECRET);
  if (!secret) {
    throw new Error('QR_HMAC_SECRET chưa được thiết lập');
  }
  
  const payload = `${requestId}|${expirationTime}`;
  const signature = Utilities.computeHmacSha256Signature(payload, secret);
  return Utilities.base64Encode(signature);
}

/**
 * Xác thực QR vé
 */
function verifyTicketToken(requestId, expirationTime, signature) {
  try {
    const secret = PropertiesService.getScriptProperties().getProperty(PROPERTIES.QR_HMAC_SECRET);
    if (!secret) {
      return { valid: false, error: 'Secret not configured' };
    }
    
    // Kiểm tra hạn sử dụng
    const now = new Date();
    const exp = new Date(expirationTime);
    
    if (now >= exp) {
      return { valid: false, error: 'Ticket expired' };
    }
    
    // Kiểm tra chữ ký
    const payload = `${requestId}|${expirationTime}`;
    const expectedSignature = Utilities.computeHmacSha256Signature(payload, secret);
    const receivedSignature = Utilities.base64Decode(signature);
    
    if (expectedSignature.length !== receivedSignature.length) {
      return { valid: false, error: 'Invalid signature length' };
    }
    
    for (let i = 0; i < expectedSignature.length; i++) {
      if (expectedSignature[i] !== receivedSignature[i]) {
        return { valid: false, error: 'Invalid signature' };
      }
    }
    
    return { valid: true };
    
  } catch (error) {
    return { valid: false, error: error.toString() };
  }
}