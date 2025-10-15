/**
 * Xử lý duyệt đơn phép với LockService
 */

/**
 * Xử lý duyệt đơn phép
 */
function processApproval(email, userInfo, requestId, decision, reason) {
  const lock = LockService.getUserLock();
  
  try {
    lock.waitLock(10000); // Chờ tối đa 10 giây
    
    console.log(`Xử lý duyệt đơn: ${requestId} - ${decision} bởi ${email}`);
    
    // Tìm dòng đơn phép theo Mã Đơn
    const donPhepInfo = findDonPhepByRequestId(requestId);
    if (!donPhepInfo) {
      return { success: false, error: 'Không tìm thấy đơn phép' };
    }
    
    // Kiểm tra trạng thái hiện tại
    const currentStatus = donPhepInfo.trangThai;
    const userRole = userInfo.role;
    
    // Xác thực quyền duyệt
    if (userRole === VAI_TRO.GVCN) {
      if (currentStatus !== TRANG_THAI.CHO_GVCN) {
        return { success: false, error: 'Đơn phép không ở trạng thái chờ GVCN duyệt' };
      }
      
      if (donPhepInfo.lop !== userInfo.lop) {
        return { success: false, error: 'Bạn không có quyền duyệt đơn phép của lớp này' };
      }
      
    } else if (userRole === VAI_TRO.BGH) {
      if (currentStatus !== TRANG_THAI.CHO_BGH) {
        return { success: false, error: 'Đơn phép không ở trạng thái chờ BGH duyệt' };
      }
      
      // Kiểm tra BGH có trực tuần không
      if (!isBGHOnDuty(email, donPhepInfo.tuan)) {
        return { success: false, error: 'Bạn không trực tuần này, không thể duyệt đơn' };
      }
      
    } else {
      return { success: false, error: 'Vai trò không hợp lệ' };
    }
    
    // Xử lý quyết định
    const result = processDecision(donPhepInfo, userRole, decision, reason, email);
    
    if (result.success) {
      // Gửi email thông báo
      sendNotificationEmail(donPhepInfo, userRole, decision, reason);
    }
    
    return result;
    
  } catch (error) {
    console.error('Lỗi xử lý duyệt đơn:', error);
    return { success: false, error: 'Lỗi hệ thống: ' + error.toString() };
    
  } finally {
    lock.releaseLock();
  }
}

/**
 * Tìm đơn phép theo Mã Đơn
 */
function findDonPhepByRequestId(requestId) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.DON_PHEP);
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (row[DON_PHEP_COLUMNS.MA_DON] === requestId) {
        return {
          rowIndex: i + 1, // +1 vì sheet bắt đầu từ 1
          maDon: row[DON_PHEP_COLUMNS.MA_DON],
          emailHS: row[DON_PHEP_COLUMNS.EMAIL_HS],
          tenHS: row[DON_PHEP_COLUMNS.TEN_HS],
          lop: row[DON_PHEP_COLUMNS.LOP],
          lyDo: row[DON_PHEP_COLUMNS.LY_DO],
          thoiGianRa: row[DON_PHEP_COLUMNS.THOI_GIAN_RA],
          thoiGianVe: row[DON_PHEP_COLUMNS.THOI_GIAN_VE],
          tuan: row[DON_PHEP_COLUMNS.TUAN],
          tenGVCN: row[DON_PHEP_COLUMNS.TEN_GVCN],
          tenBGH: row[DON_PHEP_COLUMNS.TEN_BGH],
          trangThai: row[DON_PHEP_COLUMNS.TRANG_THAI]
        };
      }
    }
    
    return null;
    
  } catch (error) {
    console.error('Lỗi tìm đơn phép:', error);
    return null;
  }
}

/**
 * Xử lý quyết định duyệt/từ chối
 */
function processDecision(donPhepInfo, userRole, decision, reason, email) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.DON_PHEP);
    const rowIndex = donPhepInfo.rowIndex;
    
    if (userRole === VAI_TRO.GVCN) {
      if (decision === 'approve') {
        // GVCN duyệt
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.GVCN_XU_LY + 1).setValue('Đã duyệt');
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.TRANG_THAI + 1).setValue(TRANG_THAI.CHO_BGH);
        
        // Gửi email mời BGH (chỉ 1 lần/tuần)
        sendBGHNotificationIfNeeded(donPhepInfo.tuan, donPhepInfo.tenBGH, email);
        
        return { success: true, message: 'Đã duyệt đơn phép, chuyển sang BGH' };
        
      } else if (decision === 'reject') {
        // GVCN từ chối
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.GVCN_XU_LY + 1).setValue('Từ chối');
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.LY_DO_GVCN + 1).setValue(reason);
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.TRANG_THAI + 1).setValue(TRANG_THAI.GVCN_TU_CHOI);
        
        return { success: true, message: 'Đã từ chối đơn phép' };
      }
      
    } else if (userRole === VAI_TRO.BGH) {
      if (decision === 'approve') {
        // BGH duyệt
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.BGH_XU_LY + 1).setValue('Đã duyệt');
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.TRANG_THAI + 1).setValue(TRANG_THAI.DA_DUYET);
        
        return { success: true, message: 'Đã duyệt đơn phép hoàn toàn' };
        
      } else if (decision === 'reject') {
        // BGH từ chối
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.BGH_XU_LY + 1).setValue('Từ chối');
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.LY_DO_BGH + 1).setValue(reason);
        sheet.getRange(rowIndex, DON_PHEP_COLUMNS.TRANG_THAI + 1).setValue(TRANG_THAI.BGH_TU_CHOI);
        
        return { success: true, message: 'Đã từ chối đơn phép' };
      }
    }
    
    return { success: false, error: 'Quyết định không hợp lệ' };
    
  } catch (error) {
    console.error('Lỗi xử lý quyết định:', error);
    return { success: false, error: 'Lỗi cập nhật dữ liệu: ' + error.toString() };
  }
}

/**
 * Gửi thông báo cho BGH (chỉ 1 lần/tuần)
 */
function sendBGHNotificationIfNeeded(tuan, tenBGH, emailGVCN) {
  try {
    // Lấy email BGH từ cấu hình
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const cauHinhSheet = spreadsheet.getSheetByName(SHEET_NAMES.CAU_HINH);
    const cauHinhData = cauHinhSheet.getDataRange().getValues();
    
    let emailBGH = '';
    for (let i = 1; i < cauHinhData.length; i++) {
      if (cauHinhData[i][0] == tuan) {
        emailBGH = cauHinhData[i][2];
        break;
      }
    }
    
    if (!emailBGH) {
      console.error('Không tìm thấy email BGH cho tuần', tuan);
      return;
    }
    
    // Kiểm tra đã gửi chưa
    const mailLogSheet = spreadsheet.getSheetByName(SHEET_NAMES.MAIL_LOG);
    const mailLogData = mailLogSheet.getDataRange().getValues();
    
    for (let i = 1; i < mailLogData.length; i++) {
      const row = mailLogData[i];
      if (row[0] == tuan && row[1] === 'BGH' && row[2] === emailBGH) {
        console.log('Đã gửi email BGH cho tuần', tuan);
        return;
      }
    }
    
    // Tạo token cho BGH
    const token = createAuthToken(emailBGH, VAI_TRO.BGH);
    const webappUrl = PropertiesService.getScriptProperties().getProperty(PROPERTIES.ADMIN_WEBAPP_URL);
    const loginUrl = `${webappUrl}?action=login&email=${encodeURIComponent(emailBGH)}&ts=${Date.now()}&tk=${token}`;
    
    const subject = `Có đơn phép cần duyệt - Tuần ${tuan}`;
    const body = `
Xin chào ${tenBGH},

Có đơn phép đã được GVCN duyệt cần bạn duyệt trong tuần ${tuan}.

Vui lòng truy cập link sau để duyệt đơn:
${loginUrl}

Trân trọng,
Hệ thống quản lý đơn phép
Admin: NGUYỄN DUY ĐỨC - 0915929333
    `;
    
    MailApp.sendEmail(emailBGH, subject, body);
    logMail(tuan, 'BGH', emailBGH, 'OK', '');
    
  } catch (error) {
    console.error('Lỗi gửi email BGH:', error);
    logMail(tuan, 'BGH', emailBGH, 'FAIL', error.toString());
  }
}

/**
 * Gửi email thông báo kết quả cho học sinh
 */
function sendNotificationEmail(donPhepInfo, userRole, decision, reason) {
  try {
    const emailHS = donPhepInfo.emailHS;
    const tenHS = donPhepInfo.tenHS;
    const lop = donPhepInfo.lop;
    const lyDo = donPhepInfo.lyDo;
    const thoiGianRa = formatDateTime(donPhepInfo.thoiGianRa);
    const thoiGianVe = formatDateTime(donPhepInfo.thoiGianVe);
    
    let subject = '';
    let body = '';
    
    if (userRole === VAI_TRO.GVCN) {
      if (decision === 'approve') {
        subject = 'Đơn phép đã được GVCN duyệt - Chờ BGH';
        body = `
Xin chào ${tenHS},

Đơn phép của bạn đã được GVCN duyệt và đang chờ BGH xem xét.

Thông tin đơn phép:
- Lớp: ${lop}
- Lý do: ${lyDo}
- Thời gian ra: ${thoiGianRa}
- Thời gian về: ${thoiGianVe}
- Trạng thái: Đã được GVCN duyệt - Chờ BGH

Bạn sẽ nhận được thông báo khi có kết quả cuối cùng.

Trân trọng,
Hệ thống quản lý đơn phép
        `;
      } else {
        subject = 'Đơn phép bị từ chối bởi GVCN';
        body = `
Xin chào ${tenHS},

Đơn phép của bạn đã bị từ chối bởi GVCN.

Thông tin đơn phép:
- Lớp: ${lop}
- Lý do: ${lyDo}
- Thời gian ra: ${thoiGianRa}
- Thời gian về: ${thoiGianVe}
- Lý do từ chối: ${reason}

Vui lòng liên hệ GVCN nếu cần thảo luận thêm.

Trân trọng,
Hệ thống quản lý đơn phép
        `;
      }
      
    } else if (userRole === VAI_TRO.BGH) {
      if (decision === 'approve') {
        // Tạo QR vé
        const qrUrl = createQRUrl(donPhepInfo.maDon, donPhepInfo.thoiGianVe);
        
        subject = 'Đơn phép đã được duyệt hoàn toàn - QR Vé điện tử';
        body = `
Xin chào ${tenHS},

Đơn phép của bạn đã được duyệt hoàn toàn!

Thông tin đơn phép:
- Lớp: ${lop}
- Lý do: ${lyDo}
- Thời gian ra: ${thoiGianRa}
- Thời gian về: ${thoiGianVe}
- Trạng thái: Đã được duyệt hoàn toàn

QR Vé điện tử: ${qrUrl}

Vui lòng lưu QR này để xuất trình khi cần thiết.
QR có hiệu lực đến: ${thoiGianVe}

Trân trọng,
Hệ thống quản lý đơn phép
        `;
      } else {
        subject = 'Đơn phép bị từ chối bởi BGH';
        body = `
Xin chào ${tenHS},

Đơn phép của bạn đã bị từ chối bởi BGH.

Thông tin đơn phép:
- Lớp: ${lop}
- Lý do: ${lyDo}
- Thời gian ra: ${thoiGianRa}
- Thời gian về: ${thoiGianVe}
- Lý do từ chối: ${reason}

Vui lòng liên hệ BGH nếu cần thảo luận thêm.

Trân trọng,
Hệ thống quản lý đơn phép
        `;
      }
    }
    
    MailApp.sendEmail(emailHS, subject, body);
    logMail(donPhepInfo.tuan, 'HS', emailHS, 'OK', '');
    
  } catch (error) {
    console.error('Lỗi gửi email thông báo:', error);
    logMail(donPhepInfo.tuan, 'HS', donPhepInfo.emailHS, 'FAIL', error.toString());
  }
}

/**
 * Tạo URL QR vé
 */
function createQRUrl(requestId, expirationTime) {
  try {
    const ticketWebappUrl = PropertiesService.getScriptProperties().getProperty(PROPERTIES.TICKET_WEBAPP_URL);
    const exp = new Date(expirationTime).toISOString();
    const sig = createTicketToken(requestId, exp);
    
    return `${ticketWebappUrl}?action=ticket&requestId=${requestId}&exp=${encodeURIComponent(exp)}&sig=${sig}`;
    
  } catch (error) {
    console.error('Lỗi tạo QR URL:', error);
    return 'Lỗi tạo QR';
  }
}

/**
 * Kiểm tra BGH có trực tuần không (API)
 */
function checkBGHOnDuty(email, tuan) {
  try {
    const isOnDuty = isBGHOnDuty(email, tuan);
    return ContentService.createTextOutput(JSON.stringify({
      onDuty: isOnDuty
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      onDuty: false,
      error: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}