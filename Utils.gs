/**
 * Các hàm tiện ích và xử lý lỗi
 */

/**
 * Ghi log lỗi chi tiết
 */
function logError(functionName, error, context = {}) {
  try {
    const timestamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    const errorInfo = {
      timestamp: timestamp,
      function: functionName,
      error: error.toString(),
      stack: error.stack,
      context: context
    };
    
    console.error(`[${timestamp}] ${functionName}:`, errorInfo);
    
    // Gửi email cho admin nếu lỗi nghiêm trọng
    if (isCriticalError(error)) {
      sendErrorNotificationToAdmin(errorInfo);
    }
    
  } catch (logError) {
    console.error('Lỗi ghi log:', logError);
  }
}

/**
 * Kiểm tra lỗi nghiêm trọng
 */
function isCriticalError(error) {
  const criticalPatterns = [
    'LockService',
    'Permission denied',
    'Quota exceeded',
    'Service unavailable',
    'Authentication failed'
  ];
  
  const errorString = error.toString().toLowerCase();
  return criticalPatterns.some(pattern => errorString.includes(pattern.toLowerCase()));
}

/**
 * Gửi thông báo lỗi cho admin
 */
function sendErrorNotificationToAdmin(errorInfo) {
  try {
    const adminEmail = 'admin@school.edu.vn'; // Thay bằng email admin thực tế
    const subject = 'Lỗi hệ thống quản lý đơn phép';
    const body = `
Có lỗi xảy ra trong hệ thống quản lý đơn phép:

Thời gian: ${errorInfo.timestamp}
Hàm: ${errorInfo.function}
Lỗi: ${errorInfo.error}
Stack: ${errorInfo.stack}
Context: ${JSON.stringify(errorInfo.context, null, 2)}

Vui lòng kiểm tra và xử lý.

Hệ thống quản lý đơn phép
    `;
    
    MailApp.sendEmail(adminEmail, subject, body);
    
  } catch (error) {
    console.error('Lỗi gửi thông báo lỗi cho admin:', error);
  }
}

/**
 * Xử lý lỗi với retry
 */
function executeWithRetry(func, maxRetries = 3, delayMs = 1000) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return func();
    } catch (error) {
      console.warn(`Lần thử ${i + 1}/${maxRetries} thất bại:`, error);
      
      if (i === maxRetries - 1) {
        throw error;
      }
      
      // Chờ trước khi thử lại
      Utilities.sleep(delayMs * (i + 1));
    }
  }
}

/**
 * Kiểm tra kết nối mạng
 */
function checkNetworkConnection() {
  try {
    const response = UrlFetchApp.fetch('https://www.google.com', {
      method: 'GET',
      muteHttpExceptions: true
    });
    return response.getResponseCode() === 200;
  } catch (error) {
    return false;
  }
}

/**
 * Làm sạch dữ liệu đầu vào
 */
function sanitizeInput(input) {
  if (typeof input !== 'string') {
    return input;
  }
  
  return input
    .replace(/[<>]/g, '') // Loại bỏ HTML tags
    .replace(/['"]/g, '') // Loại bỏ quotes
    .trim();
}

/**
 * Kiểm tra email hợp lệ
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Kiểm tra ngày tháng hợp lệ
 */
function isValidDateTime(dateTime) {
  if (!dateTime) return false;
  
  const date = new Date(dateTime);
  return !isNaN(date.getTime()) && date > new Date('1900-01-01');
}

/**
 * Định dạng số điện thoại
 */
function formatPhoneNumber(phone) {
  if (!phone) return '';
  
  // Loại bỏ tất cả ký tự không phải số
  const cleaned = phone.replace(/\D/g, '');
  
  // Kiểm tra độ dài
  if (cleaned.length === 10) {
    return cleaned.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
  } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
    return cleaned.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3');
  }
  
  return phone;
}

/**
 * Tạo backup dữ liệu
 */
function createDataBackup() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const backupName = `Backup_${Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd_HH-mm-ss')}`;
    
    // Tạo bản sao của spreadsheet
    const backupFile = DriveApp.getFileById(spreadsheet.getId()).makeCopy(backupName);
    
    console.log('Đã tạo backup:', backupFile.getName());
    return backupFile.getId();
    
  } catch (error) {
    logError('createDataBackup', error);
    throw error;
  }
}

/**
 * Dọn dẹp dữ liệu cũ
 */
function cleanupOldData(daysOld = 365) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    
    // Dọn dẹp MailLog
    const mailLogSheet = spreadsheet.getSheetByName(SHEET_NAMES.MAIL_LOG);
    if (mailLogSheet) {
      const data = mailLogSheet.getDataRange().getValues();
      const rowsToDelete = [];
      
      for (let i = data.length - 1; i >= 1; i--) { // Bỏ qua header
        const logDate = new Date(data[i][3]); // Cột thời gian gửi
        if (logDate < cutoffDate) {
          rowsToDelete.push(i + 1); // +1 vì sheet bắt đầu từ 1
        }
      }
      
      // Xóa các dòng cũ (từ dưới lên để không ảnh hưởng index)
      rowsToDelete.forEach(rowIndex => {
        mailLogSheet.deleteRow(rowIndex);
      });
      
      console.log(`Đã xóa ${rowsToDelete.length} dòng cũ trong MailLog`);
    }
    
  } catch (error) {
    logError('cleanupOldData', error);
  }
}

/**
 * Kiểm tra trạng thái hệ thống
 */
function checkSystemHealth() {
  const health = {
    timestamp: new Date(),
    status: 'OK',
    issues: []
  };
  
  try {
    // Kiểm tra Script Properties
    const properties = PropertiesService.getScriptProperties();
    const requiredProps = [PROPERTIES.QR_HMAC_SECRET, PROPERTIES.ADMIN_WEBAPP_URL, PROPERTIES.TICKET_WEBAPP_URL];
    
    requiredProps.forEach(prop => {
      if (!properties.getProperty(prop)) {
        health.issues.push(`Missing property: ${prop}`);
      }
    });
    
    // Kiểm tra Sheets
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const requiredSheets = Object.values(SHEET_NAMES);
    
    requiredSheets.forEach(sheetName => {
      const sheet = spreadsheet.getSheetByName(sheetName);
      if (!sheet) {
        health.issues.push(`Missing sheet: ${sheetName}`);
      }
    });
    
    // Kiểm tra kết nối mạng
    if (!checkNetworkConnection()) {
      health.issues.push('Network connection issue');
    }
    
    // Kiểm tra quota email
    const remainingQuota = MailApp.getRemainingDailyQuota();
    if (remainingQuota < 10) {
      health.issues.push(`Low email quota: ${remainingQuota} remaining`);
    }
    
    if (health.issues.length > 0) {
      health.status = 'WARNING';
    }
    
    if (health.issues.length > 5) {
      health.status = 'ERROR';
    }
    
  } catch (error) {
    health.status = 'ERROR';
    health.issues.push(`System error: ${error.toString()}`);
  }
  
  return health;
}

/**
 * Gửi báo cáo sức khỏe hệ thống
 */
function sendHealthReport() {
  try {
    const health = checkSystemHealth();
    const adminEmail = 'admin@school.edu.vn';
    
    const subject = `Báo cáo sức khỏe hệ thống - ${health.status}`;
    const body = `
Báo cáo sức khỏe hệ thống quản lý đơn phép:

Trạng thái: ${health.status}
Thời gian: ${Utilities.formatDate(health.timestamp, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss')}

Vấn đề phát hiện:
${health.issues.length > 0 ? health.issues.map(issue => `- ${issue}`).join('\n') : '- Không có vấn đề nào'}

Hệ thống quản lý đơn phép
    `;
    
    MailApp.sendEmail(adminEmail, subject, body);
    
  } catch (error) {
    logError('sendHealthReport', error);
  }
}

/**
 * Tạo báo cáo thống kê
 */
function generateStatisticsReport() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.DON_PHEP);
    const data = sheet.getDataRange().getValues();
    
    const stats = {
      total: 0,
      byStatus: {},
      byWeek: {},
      byClass: {},
      byMonth: {}
    };
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row[DON_PHEP_COLUMNS.MA_DON]) continue;
      
      stats.total++;
      
      // Thống kê theo trạng thái
      const status = row[DON_PHEP_COLUMNS.TRANG_THAI];
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;
      
      // Thống kê theo tuần
      const week = row[DON_PHEP_COLUMNS.TUAN];
      stats.byWeek[week] = (stats.byWeek[week] || 0) + 1;
      
      // Thống kê theo lớp
      const className = row[DON_PHEP_COLUMNS.LOP];
      stats.byClass[className] = (stats.byClass[className] || 0) + 1;
      
      // Thống kê theo tháng
      const date = new Date(row[DON_PHEP_COLUMNS.THOI_GIAN_RA]);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      stats.byMonth[month] = (stats.byMonth[month] || 0) + 1;
    }
    
    return stats;
    
  } catch (error) {
    logError('generateStatisticsReport', error);
    return null;
  }
}

/**
 * Gửi báo cáo thống kê hàng tuần
 */
function sendWeeklyReport() {
  try {
    const stats = generateStatisticsReport();
    if (!stats) return;
    
    const adminEmail = 'admin@school.edu.vn';
    const subject = 'Báo cáo tuần - Hệ thống quản lý đơn phép';
    
    const body = `
Báo cáo thống kê tuần:

Tổng số đơn phép: ${stats.total}

Theo trạng thái:
${Object.entries(stats.byStatus).map(([status, count]) => `- ${status}: ${count}`).join('\n')}

Theo tuần:
${Object.entries(stats.byWeek).map(([week, count]) => `- Tuần ${week}: ${count}`).join('\n')}

Theo lớp:
${Object.entries(stats.byClass).map(([className, count]) => `- ${className}: ${count}`).join('\n')}

Hệ thống quản lý đơn phép
    `;
    
    MailApp.sendEmail(adminEmail, subject, body);
    
  } catch (error) {
    logError('sendWeeklyReport', error);
  }
}