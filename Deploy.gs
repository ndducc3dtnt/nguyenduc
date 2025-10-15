/**
 * Script triển khai và cấu hình hệ thống
 */

/**
 * Hàm triển khai hoàn chỉnh - chạy 1 lần
 */
function deploySystem() {
  console.log('🚀 Bắt đầu triển khai hệ thống quản lý đơn phép...');
  
  try {
    // 1. Setup cơ bản
    console.log('📋 Bước 1: Thiết lập cơ bản...');
    const setupResult = setup();
    console.log('✅ Setup hoàn tất:', setupResult);
    
    // 2. Tạo Script Properties
    console.log('⚙️ Bước 2: Cấu hình Script Properties...');
    setupScriptProperties();
    console.log('✅ Script Properties đã được thiết lập');
    
    // 3. Tạo triggers
    console.log('🔗 Bước 3: Tạo triggers...');
    setupAllTriggers();
    console.log('✅ Triggers đã được tạo');
    
    // 4. Test hệ thống
    console.log('🧪 Bước 4: Kiểm tra hệ thống...');
    const health = checkSystemHealth();
    console.log('📊 Trạng thái hệ thống:', health);
    
    // 5. Tạo backup đầu tiên
    console.log('💾 Bước 5: Tạo backup đầu tiên...');
    const backupId = createDataBackup();
    console.log('✅ Backup đã tạo:', backupId);
    
    // 6. Gửi email thông báo
    console.log('📧 Bước 6: Gửi email thông báo...');
    sendDeploymentNotification(health);
    
    console.log('🎉 Triển khai hoàn tất!');
    return {
      success: true,
      message: 'Hệ thống đã được triển khai thành công',
      backupId: backupId,
      health: health
    };
    
  } catch (error) {
    console.error('❌ Lỗi triển khai:', error);
    logError('deploySystem', error);
    return {
      success: false,
      error: error.toString()
    };
  }
}

/**
 * Thiết lập tất cả triggers
 */
function setupAllTriggers() {
  // Xóa triggers cũ
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(trigger => {
    if (trigger.getHandlerFunction() === 'onFormSubmit' || 
        trigger.getHandlerFunction() === 'sendWeeklyReport' ||
        trigger.getHandlerFunction() === 'sendHealthReport') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // Tạo trigger onFormSubmit (mỗi phút)
  ScriptApp.newTrigger('onFormSubmit')
    .timeBased()
    .everyMinutes(1)
    .create();
  
  // Tạo trigger báo cáo hàng tuần (Chủ nhật 8:00)
  ScriptApp.newTrigger('sendWeeklyReport')
    .timeBased()
    .everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(8)
    .create();
  
  // Tạo trigger kiểm tra sức khỏe hàng ngày (6:00)
  ScriptApp.newTrigger('sendHealthReport')
    .timeBased()
    .everyDays(1)
    .atHour(6)
    .create();
  
  console.log('✅ Đã tạo 3 triggers');
}

/**
 * Gửi email thông báo triển khai
 */
function sendDeploymentNotification(health) {
  try {
    const adminEmail = 'admin@school.edu.vn';
    const subject = '✅ Hệ thống quản lý đơn phép đã được triển khai';
    
    const body = `
Xin chào Admin,

Hệ thống quản lý đơn phép đã được triển khai thành công!

📊 Trạng thái hệ thống:
- Status: ${health.status}
- Issues: ${health.issues.length}
${health.issues.length > 0 ? health.issues.map(issue => `  - ${issue}`).join('\n') : '  - Không có vấn đề nào'}

🔗 Các URL quan trọng:
- WebApp: ${PropertiesService.getScriptProperties().getProperty(PROPERTIES.ADMIN_WEBAPP_URL)}
- Ticket: ${PropertiesService.getScriptProperties().getProperty(PROPERTIES.TICKET_WEBAPP_URL)}

📋 Các bước tiếp theo:
1. Tạo Google Form kết nối với Sheets
2. Cấu hình dữ liệu lớp và BGH
3. Test hệ thống với đơn phép thử nghiệm
4. Hướng dẫn GVCN/BGH sử dụng

📞 Hỗ trợ: NGUYỄN DUY ĐỨC - 0915929333

Trân trọng,
Hệ thống quản lý đơn phép
    `;
    
    MailApp.sendEmail(adminEmail, subject, body);
    console.log('✅ Email thông báo đã gửi');
    
  } catch (error) {
    console.error('❌ Lỗi gửi email thông báo:', error);
  }
}

/**
 * Hàm test hệ thống
 */
function testSystem() {
  console.log('🧪 Bắt đầu test hệ thống...');
  
  const tests = [
    { name: 'Kiểm tra Script Properties', func: testScriptProperties },
    { name: 'Kiểm tra Sheets', func: testSheets },
    { name: 'Kiểm tra Auth', func: testAuth },
    { name: 'Kiểm tra Email', func: testEmail },
    { name: 'Kiểm tra QR', func: testQR }
  ];
  
  const results = [];
  
  tests.forEach(test => {
    try {
      console.log(`🔍 ${test.name}...`);
      const result = test.func();
      results.push({ name: test.name, status: 'PASS', result });
      console.log(`✅ ${test.name}: PASS`);
    } catch (error) {
      results.push({ name: test.name, status: 'FAIL', error: error.toString() });
      console.log(`❌ ${test.name}: FAIL - ${error.toString()}`);
    }
  });
  
  const passed = results.filter(r => r.status === 'PASS').length;
  const total = results.length;
  
  console.log(`📊 Kết quả test: ${passed}/${total} passed`);
  
  return {
    total,
    passed,
    failed: total - passed,
    results
  };
}

/**
 * Test Script Properties
 */
function testScriptProperties() {
  const props = PropertiesService.getScriptProperties();
  const required = [PROPERTIES.QR_HMAC_SECRET, PROPERTIES.ADMIN_WEBAPP_URL, PROPERTIES.TICKET_WEBAPP_URL];
  
  const missing = required.filter(prop => !props.getProperty(prop));
  
  if (missing.length > 0) {
    throw new Error(`Missing properties: ${missing.join(', ')}`);
  }
  
  return 'All properties configured';
}

/**
 * Test Sheets
 */
function testSheets() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const requiredSheets = Object.values(SHEET_NAMES);
  
  const missing = requiredSheets.filter(name => !spreadsheet.getSheetByName(name));
  
  if (missing.length > 0) {
    throw new Error(`Missing sheets: ${missing.join(', ')}`);
  }
  
  return 'All sheets exist';
}

/**
 * Test Auth
 */
function testAuth() {
  const email = 'test@example.com';
  const role = VAI_TRO.GVCN;
  
  const token = createAuthToken(email, role);
  const result = verifyAuthToken(email, role, Date.now().toString(), token);
  
  if (!result.valid) {
    throw new Error('Auth test failed');
  }
  
  return 'Auth working correctly';
}

/**
 * Test Email
 */
function testEmail() {
  const remaining = MailApp.getRemainingDailyQuota();
  
  if (remaining < 10) {
    throw new Error(`Low email quota: ${remaining}`);
  }
  
  return `Email quota OK: ${remaining} remaining`;
}

/**
 * Test QR
 */
function testQR() {
  const requestId = 'TEST-123';
  const exp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  
  const token = createTicketToken(requestId, exp);
  const result = verifyTicketToken(requestId, exp, token);
  
  if (!result.valid) {
    throw new Error('QR test failed');
  }
  
  return 'QR system working correctly';
}

/**
 * Hàm reset hệ thống (cẩn thận!)
 */
function resetSystem() {
  const confirmation = 'RESET_SYSTEM_CONFIRM';
  
  if (arguments[0] !== confirmation) {
    throw new Error('Để reset hệ thống, gọi resetSystem("RESET_SYSTEM_CONFIRM")');
  }
  
  console.log('⚠️ Bắt đầu reset hệ thống...');
  
  try {
    // 1. Tạo backup trước khi reset
    const backupId = createDataBackup();
    console.log('💾 Backup đã tạo:', backupId);
    
    // 2. Xóa tất cả triggers
    const triggers = ScriptApp.getProjectTriggers();
    triggers.forEach(trigger => ScriptApp.deleteTrigger(trigger));
    console.log('🗑️ Đã xóa triggers');
    
    // 3. Xóa Script Properties
    PropertiesService.getScriptProperties().deleteAllProperties();
    console.log('🗑️ Đã xóa Script Properties');
    
    // 4. Xóa dữ liệu trong sheets (giữ lại header)
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheets = [SHEET_NAMES.DON_PHEP, SHEET_NAMES.MAIL_LOG];
    
    sheets.forEach(sheetName => {
      const sheet = spreadsheet.getSheetByName(sheetName);
      if (sheet && sheet.getLastRow() > 1) {
        sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clear();
        console.log(`🗑️ Đã xóa dữ liệu trong ${sheetName}`);
      }
    });
    
    console.log('✅ Reset hoàn tất');
    return {
      success: true,
      backupId: backupId,
      message: 'Hệ thống đã được reset, backup đã tạo'
    };
    
  } catch (error) {
    console.error('❌ Lỗi reset:', error);
    return {
      success: false,
      error: error.toString()
    };
  }
}

/**
 * Hàm cập nhật URL WebApp
 */
function updateWebAppUrls(adminUrl, ticketUrl) {
  try {
    const props = PropertiesService.getScriptProperties();
    
    if (adminUrl) {
      props.setProperty(PROPERTIES.ADMIN_WEBAPP_URL, adminUrl);
      console.log('✅ Đã cập nhật ADMIN_WEBAPP_URL');
    }
    
    if (ticketUrl) {
      props.setProperty(PROPERTIES.TICKET_WEBAPP_URL, ticketUrl);
      console.log('✅ Đã cập nhật TICKET_WEBAPP_URL');
    }
    
    return 'URLs updated successfully';
    
  } catch (error) {
    console.error('❌ Lỗi cập nhật URLs:', error);
    throw error;
  }
}