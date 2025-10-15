/**
 * HỆ THỐNG QUẢN LÝ ĐƠN PHÉP
 * Trường PT Dân tộc Nội trú THPT Yên Bái
 * Admin: NGUYỄN DUY ĐỨC - 0915929333
 */

// Script Properties cần thiết
const PROPERTIES = {
  QR_HMAC_SECRET: 'QR_HMAC_SECRET',
  ADMIN_WEBAPP_URL: 'ADMIN_WEBAPP_URL', 
  TICKET_WEBAPP_URL: 'TICKET_WEBAPP_URL'
};

// Tên các sheet
const SHEET_NAMES = {
  DON_PHEP: 'Danh Sách Đơn Phép',
  LOP: 'Danh sách Lớp',
  CAU_HINH: 'Cấu hình',
  MAIL_LOG: 'MailLog'
};

// Cột trong sheet Danh Sách Đơn Phép
const DON_PHEP_COLUMNS = {
  TIMESTAMP: 0,      // A
  MA_DON: 1,         // B
  EMAIL_HS: 2,       // C
  TEN_HS: 3,         // D
  LOP: 4,            // E
  LY_DO: 5,          // F
  THOI_GIAN_RA: 6,   // G
  THOI_GIAN_VE: 7,   // H
  TUAN: 8,           // I
  TEN_GVCN: 9,       // J
  TEN_BGH: 10,       // K
  TRANG_THAI: 11,    // L
  GVCN_XU_LY: 12,    // M
  LY_DO_GVCN: 13,    // N
  BGH_XU_LY: 14,     // O
  LY_DO_BGH: 15      // P
};

// Trạng thái đơn phép
const TRANG_THAI = {
  CHO_GVCN: 'Đang chờ GVCN duyệt',
  CHO_BGH: 'Đã được GVCN duyệt - Chờ BGH',
  GVCN_TU_CHOI: 'GVCN từ chối',
  DA_DUYET: 'Đơn đã được duyệt hoàn toàn',
  BGH_TU_CHOI: 'BGH từ chối',
  LOI_NGAY_THANG: 'lỗi ngày tháng'
};

// Vai trò
const VAI_TRO = {
  GVCN: 'GVCN',
  BGH: 'BGH'
};

// TTL token (14 ngày)
const TOKEN_TTL_DAYS = 14;

/**
 * Hàm setup - chạy 1 lần để khởi tạo hệ thống
 */
function setup() {
  console.log('Bắt đầu setup hệ thống...');
  
  try {
    // Tạo các sheet nếu chưa có
    createSheetsIfNotExist();
    
    // Thiết lập Script Properties nếu chưa có
    setupScriptProperties();
    
    // Tạo trigger onFormSubmit
    setupFormTrigger();
    
    console.log('Setup hoàn tất!');
    return 'Hệ thống đã được khởi tạo thành công!';
    
  } catch (error) {
    console.error('Lỗi trong quá trình setup:', error);
    throw error;
  }
}

/**
 * Tạo các sheet nếu chưa tồn tại
 */
function createSheetsIfNotExist() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  
  // Tạo sheet Danh Sách Đơn Phép
  let sheet = spreadsheet.getSheetByName(SHEET_NAMES.DON_PHEP);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAMES.DON_PHEP);
    
    // Tạo header
    const headers = [
      'Timestamp', 'Mã Đơn', 'Email HS', 'Tên HS', 'Lớp', 'Lý do',
      'Thời gian ra', 'Thời gian về', 'Tuần', 'Tên GVCN', 'Tên BGH',
      'Trạng thái', 'GVCN xử lý', 'Lý do GVCN', 'BGH xử lý', 'Lý do BGH'
    ];
    
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    
    // Định dạng header
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#4285f4');
    headerRange.setFontColor('white');
    headerRange.setFontWeight('bold');
    
    // Đặt chiều rộng cột
    sheet.setColumnWidth(1, 150); // Timestamp
    sheet.setColumnWidth(2, 200); // Mã Đơn
    sheet.setColumnWidth(3, 200); // Email HS
    sheet.setColumnWidth(4, 150); // Tên HS
    sheet.setColumnWidth(5, 80);  // Lớp
    sheet.setColumnWidth(6, 200); // Lý do
    sheet.setColumnWidth(7, 150); // Thời gian ra
    sheet.setColumnWidth(8, 150); // Thời gian về
    sheet.setColumnWidth(9, 80);  // Tuần
    sheet.setColumnWidth(10, 150); // Tên GVCN
    sheet.setColumnWidth(11, 150); // Tên BGH
    sheet.setColumnWidth(12, 200); // Trạng thái
    sheet.setColumnWidth(13, 120); // GVCN xử lý
    sheet.setColumnWidth(14, 200); // Lý do GVCN
    sheet.setColumnWidth(15, 120); // BGH xử lý
    sheet.setColumnWidth(16, 200); // Lý do BGH
  }
  
  // Tạo sheet Danh sách Lớp
  sheet = spreadsheet.getSheetByName(SHEET_NAMES.LOP);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAMES.LOP);
    const headers = ['Lớp', 'Tên GVCN', 'Email GVCN'];
    sheet.getRange(1, 1, 1, 3).setValues([headers]);
    
    // Định dạng header
    const headerRange = sheet.getRange(1, 1, 1, 3);
    headerRange.setBackground('#34a853');
    headerRange.setFontColor('white');
    headerRange.setFontWeight('bold');
    
    // Thêm dữ liệu mẫu
    const sampleData = [
      ['10A1', 'Nguyễn Văn A', 'gvcn10a1@school.edu.vn'],
      ['10A2', 'Trần Thị B', 'gvcn10a2@school.edu.vn'],
      ['11A1', 'Lê Văn C', 'gvcn11a1@school.edu.vn'],
      ['11A2', 'Phạm Thị D', 'gvcn11a2@school.edu.vn'],
      ['12A1', 'Hoàng Văn E', 'gvcn12a1@school.edu.vn'],
      ['12A2', 'Vũ Thị F', 'gvcn12a2@school.edu.vn']
    ];
    sheet.getRange(2, 1, sampleData.length, 3).setValues(sampleData);
  }
  
  // Tạo sheet Cấu hình
  sheet = spreadsheet.getSheetByName(SHEET_NAMES.CAU_HINH);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAMES.CAU_HINH);
    const headers = ['Tuần', 'Tên BGH trực', 'Email BGH', 'Từ ngày', 'Đến ngày'];
    sheet.getRange(1, 1, 1, 5).setValues([headers]);
    
    // Định dạng header
    const headerRange = sheet.getRange(1, 1, 1, 5);
    headerRange.setBackground('#ea4335');
    headerRange.setFontColor('white');
    headerRange.setFontWeight('bold');
    
    // Thêm dữ liệu mẫu cho tuần hiện tại
    const now = new Date();
    const currentWeek = getWeekNumber(now);
    const sampleData = [
      [currentWeek, 'NGUYỄN DUY ĐỨC', 'admin@school.edu.vn', 
       Utilities.formatDate(new Date(now.getTime() - 7*24*60*60*1000), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy'),
       Utilities.formatDate(new Date(now.getTime() + 7*24*60*60*1000), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy')]
    ];
    sheet.getRange(2, 1, sampleData.length, 5).setValues(sampleData);
  }
  
  // Tạo sheet MailLog
  sheet = spreadsheet.getSheetByName(SHEET_NAMES.MAIL_LOG);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAMES.MAIL_LOG);
    const headers = ['Tuần', 'Vai trò', 'Email', 'Thời gian gửi', 'Trạng thái', 'Lỗi'];
    sheet.getRange(1, 1, 1, 6).setValues([headers]);
    
    // Định dạng header
    const headerRange = sheet.getRange(1, 1, 1, 6);
    headerRange.setBackground('#fbbc04');
    headerRange.setFontColor('black');
    headerRange.setFontWeight('bold');
  }
}

/**
 * Thiết lập Script Properties
 */
function setupScriptProperties() {
  const properties = PropertiesService.getScriptProperties();
  
  // Chỉ thiết lập nếu chưa có
  if (!properties.getProperty(PROPERTIES.QR_HMAC_SECRET)) {
    properties.setProperty(PROPERTIES.QR_HMAC_SECRET, generateRandomSecret());
  }
  
  if (!properties.getProperty(PROPERTIES.ADMIN_WEBAPP_URL)) {
    properties.setProperty(PROPERTIES.ADMIN_WEBAPP_URL, 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec');
  }
  
  if (!properties.getProperty(PROPERTIES.TICKET_WEBAPP_URL)) {
    properties.setProperty(PROPERTIES.TICKET_WEBAPP_URL, 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec');
  }
}

/**
 * Tạo trigger onFormSubmit
 */
function setupFormTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  const hasFormTrigger = triggers.some(trigger => 
    trigger.getEventType() === ScriptApp.EventType.ON_FORM_SUBMIT
  );
  
  if (!hasFormTrigger) {
    ScriptApp.newTrigger('onFormSubmit')
      .timeBased()
      .everyMinutes(1)
      .create();
  }
}

/**
 * Tạo chuỗi bí mật ngẫu nhiên
 */
function generateRandomSecret() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 64; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Lấy số tuần trong năm
 */
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

/**
 * Xử lý khi có form submit mới
 */
function onFormSubmit() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.DON_PHEP);
    
    if (!sheet) {
      console.error('Không tìm thấy sheet Danh Sách Đơn Phép');
      return;
    }
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return; // Chỉ có header
    
    const data = sheet.getRange(lastRow, 1, 1, 16).getValues()[0];
    
    // Kiểm tra xem đã xử lý chưa (có Mã Đơn chưa)
    if (data[DON_PHEP_COLUMNS.MA_DON]) return;
    
    console.log('Xử lý đơn phép mới:', data);
    
    // Xác định tuần từ thời gian ra
    const thoiGianRa = new Date(data[DON_PHEP_COLUMNS.THOI_GIAN_RA]);
    const tuan = getWeekNumber(thoiGianRa);
    
    // Kiểm tra tuần có hợp lệ không
    const cauHinhSheet = spreadsheet.getSheetByName(SHEET_NAMES.CAU_HINH);
    const cauHinhData = cauHinhSheet.getDataRange().getValues();
    let tuanHopLe = false;
    let tenBGH = '';
    let emailBGH = '';
    
    for (let i = 1; i < cauHinhData.length; i++) {
      const row = cauHinhData[i];
      const tuanCauHinh = row[0];
      const tuNgay = new Date(row[3].split('/').reverse().join('-'));
      const denNgay = new Date(row[4].split('/').reverse().join('-'));
      
      if (tuanCauHinh === tuan && thoiGianRa >= tuNgay && thoiGianRa <= denNgay) {
        tuanHopLe = true;
        tenBGH = row[1];
        emailBGH = row[2];
        break;
      }
    }
    
    if (!tuanHopLe) {
      // Đánh dấu lỗi ngày tháng
      sheet.getRange(lastRow, DON_PHEP_COLUMNS.TRANG_THAI + 1).setValue(TRANG_THAI.LOI_NGAY_THANG);
      
      // Gửi email thông báo lỗi cho học sinh
      sendErrorEmailToStudent(data[DON_PHEP_COLUMNS.EMAIL_HS], data[DON_PHEP_COLUMNS.TEN_HS]);
      return;
    }
    
    // Tạo mã đơn
    const maDon = generateRequestId(tuan);
    
    // Lấy thông tin GVCN
    const lopSheet = spreadsheet.getSheetByName(SHEET_NAMES.LOP);
    const lopData = lopSheet.getDataRange().getValues();
    let tenGVCN = '';
    let emailGVCN = '';
    
    for (let i = 1; i < lopData.length; i++) {
      if (lopData[i][0] === data[DON_PHEP_COLUMNS.LOP]) {
        tenGVCN = lopData[i][1];
        emailGVCN = lopData[i][2];
        break;
      }
    }
    
    // Cập nhật dữ liệu
    const updates = [
      [maDon], // Mã Đơn
      [tuan],  // Tuần
      [tenGVCN], // Tên GVCN
      [tenBGH], // Tên BGH
      [TRANG_THAI.CHO_GVCN] // Trạng thái
    ];
    
    const columns = [
      DON_PHEP_COLUMNS.MA_DON + 1,
      DON_PHEP_COLUMNS.TUAN + 1,
      DON_PHEP_COLUMNS.TEN_GVCN + 1,
      DON_PHEP_COLUMNS.TEN_BGH + 1,
      DON_PHEP_COLUMNS.TRANG_THAI + 1
    ];
    
    for (let i = 0; i < updates.length; i++) {
      sheet.getRange(lastRow, columns[i]).setValue(updates[i][0]);
    }
    
    // Gửi email mời GVCN (chỉ 1 lần/tuần/lớp)
    sendGVCNNotificationIfNeeded(tuan, data[DON_PHEP_COLUMNS.LOP], emailGVCN, tenGVCN);
    
    console.log('Đã xử lý đơn phép:', maDon);
    
  } catch (error) {
    console.error('Lỗi xử lý form submit:', error);
  }
}

/**
 * Tạo mã đơn phép
 */
function generateRequestId(tuan) {
  const now = Math.floor(Date.now() / 1000);
  const randomStr = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `P${tuan}-${now}-${randomStr}`;
}

/**
 * Gửi email lỗi cho học sinh
 */
function sendErrorEmailToStudent(email, tenHS) {
  try {
    const subject = 'Lỗi đơn phép - Trường PT Dân tộc Nội trú THPT Yên Bái';
    const body = `
Xin chào ${tenHS},

Đơn phép của bạn không thể xử lý do lỗi ngày tháng. 
Vui lòng kiểm tra lại thời gian ra và thời gian về trong đơn phép.

Nếu cần hỗ trợ, vui lòng liên hệ:
Admin: NGUYỄN DUY ĐỨC - 0915929333

Trân trọng,
Hệ thống quản lý đơn phép
    `;
    
    MailApp.sendEmail(email, subject, body);
    logMail('', 'HS', email, 'OK', '');
    
  } catch (error) {
    console.error('Lỗi gửi email cho học sinh:', error);
    logMail('', 'HS', email, 'FAIL', error.toString());
  }
}

/**
 * Gửi thông báo cho GVCN (chỉ 1 lần/tuần/lớp)
 */
function sendGVCNNotificationIfNeeded(tuan, lop, emailGVCN, tenGVCN) {
  try {
    // Kiểm tra đã gửi chưa
    const mailLogSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.MAIL_LOG);
    const mailLogData = mailLogSheet.getDataRange().getValues();
    
    for (let i = 1; i < mailLogData.length; i++) {
      const row = mailLogData[i];
      if (row[0] == tuan && row[1] === 'GVCN' && row[2] === emailGVCN) {
        console.log('Đã gửi email GVCN cho tuần', tuan, 'lớp', lop);
        return;
      }
    }
    
    // Tạo token cho GVCN
    const token = createAuthToken(emailGVCN, VAI_TRO.GVCN);
    const webappUrl = PropertiesService.getScriptProperties().getProperty(PROPERTIES.ADMIN_WEBAPP_URL);
    const loginUrl = `${webappUrl}?action=login&email=${encodeURIComponent(emailGVCN)}&ts=${Date.now()}&tk=${token}`;
    
    const subject = `Có đơn phép mới cần duyệt - Tuần ${tuan} - Lớp ${lop}`;
    const body = `
Xin chào ${tenGVCN},

Có đơn phép mới của lớp ${lop} cần bạn duyệt trong tuần ${tuan}.

Vui lòng truy cập link sau để duyệt đơn:
${loginUrl}

Trân trọng,
Hệ thống quản lý đơn phép
Admin: NGUYỄN DUY ĐỨC - 0915929333
    `;
    
    MailApp.sendEmail(emailGVCN, subject, body);
    logMail(tuan, 'GVCN', emailGVCN, 'OK', '');
    
  } catch (error) {
    console.error('Lỗi gửi email GVCN:', error);
    logMail(tuan, 'GVCN', emailGVCN, 'FAIL', error.toString());
  }
}

/**
 * Ghi log email
 */
function logMail(tuan, vaiTro, email, trangThai, loi) {
  try {
    const mailLogSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAMES.MAIL_LOG);
    const now = new Date();
    const row = [tuan, vaiTro, email, Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss'), trangThai, loi];
    mailLogSheet.appendRow(row);
  } catch (error) {
    console.error('Lỗi ghi log email:', error);
  }
}