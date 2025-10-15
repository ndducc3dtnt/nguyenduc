/**
 * WebApp chính - Giao diện duyệt đơn phép
 */

/**
 * Xử lý request từ WebApp
 */
function doGet(e) {
  try {
    const action = e.parameter.action || 'login';
    
    switch (action) {
      case 'login':
        return handleLogin(e);
      case 'dashboard':
        return handleDashboard(e);
      case 'process':
        return handleProcess(e);
      case 'ticket':
        return handleTicket(e);
      default:
        return createErrorPage('Action không hợp lệ');
    }
    
  } catch (error) {
    console.error('Lỗi doGet:', error);
    return createErrorPage('Lỗi hệ thống: ' + error.toString());
  }
}

/**
 * Xử lý đăng nhập
 */
function handleLogin(e) {
  const email = e.parameter.email;
  const timestamp = e.parameter.ts;
  const token = e.parameter.tk;
  
  if (!email || !timestamp || !token) {
    return createErrorPage('Thiếu tham số xác thực');
  }
  
  // Xác thực token
  const userInfo = getUserRoleFromSheet(email);
  if (!userInfo.role) {
    return createErrorPage('Người dùng không tồn tại trong hệ thống');
  }
  
  const authResult = verifyAuthToken(email, userInfo.role, timestamp, token);
  if (!authResult.valid) {
    return createErrorPage('Token không hợp lệ: ' + authResult.error);
  }
  
  // Tạo token mới cho session
  const newToken = createAuthToken(email, userInfo.role);
  const newTimestamp = Date.now();
  
  // Chuyển hướng đến dashboard
  const webappUrl = PropertiesService.getScriptProperties().getProperty(PROPERTIES.ADMIN_WEBAPP_URL);
  const redirectUrl = `${webappUrl}?action=dashboard&email=${encodeURIComponent(email)}&ts=${newTimestamp}&tk=${newToken}`;
  
  return HtmlService.createHtmlOutput(`
    <script>
      window.location.href = '${redirectUrl}';
    </script>
  `);
}

/**
 * Xử lý dashboard
 */
function handleDashboard(e) {
  const email = e.parameter.email;
  const timestamp = e.parameter.ts;
  const token = e.parameter.tk;
  
  if (!email || !timestamp || !token) {
    return createErrorPage('Thiếu tham số xác thực');
  }
  
  // Xác thực token
  const userInfo = getUserRoleFromSheet(email);
  if (!userInfo.role) {
    return createErrorPage('Người dùng không tồn tại trong hệ thống');
  }
  
  const authResult = verifyAuthToken(email, userInfo.role, timestamp, token);
  if (!authResult.valid) {
    return createErrorPage('Token không hợp lệ: ' + authResult.error);
  }
  
  // Lấy dữ liệu đơn phép
  const donPhepData = getDonPhepData(userInfo);
  
  return createDashboardPage(userInfo, donPhepData, email, timestamp, token);
}

/**
 * Lấy dữ liệu đơn phép theo vai trò
 */
function getDonPhepData(userInfo) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.DON_PHEP);
    const data = sheet.getDataRange().getValues();
    
    const result = [];
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const maDon = row[DON_PHEP_COLUMNS.MA_DON];
      const lop = row[DON_PHEP_COLUMNS.LOP];
      const trangThai = row[DON_PHEP_COLUMNS.TRANG_THAI];
      
      if (!maDon) continue;
      
      // Lọc theo vai trò
      if (userInfo.role === VAI_TRO.GVCN) {
        if (lop !== userInfo.lop || trangThai !== TRANG_THAI.CHO_GVCN) {
          continue;
        }
      } else if (userInfo.role === VAI_TRO.BGH) {
        if (trangThai !== TRANG_THAI.CHO_BGH) {
          continue;
        }
      }
      
      result.push({
        maDon: maDon,
        tenHS: row[DON_PHEP_COLUMNS.TEN_HS],
        lop: lop,
        lyDo: row[DON_PHEP_COLUMNS.LY_DO],
        thoiGianRa: formatDateTime(row[DON_PHEP_COLUMNS.THOI_GIAN_RA]),
        thoiGianVe: formatDateTime(row[DON_PHEP_COLUMNS.THOI_GIAN_VE]),
        tuan: row[DON_PHEP_COLUMNS.TUAN],
        trangThai: trangThai
      });
    }
    
    return result;
    
  } catch (error) {
    console.error('Lỗi lấy dữ liệu đơn phép:', error);
    return [];
  }
}

/**
 * Xử lý duyệt/từ chối đơn
 */
function handleProcess(e) {
  const email = e.parameter.email;
  const timestamp = e.parameter.ts;
  const token = e.parameter.tk;
  const requestId = e.parameter.requestId;
  const decision = e.parameter.decision;
  const reason = e.parameter.reason || '';
  
  if (!email || !timestamp || !token || !requestId || !decision) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: 'Thiếu tham số'
    })).setMimeType(ContentService.MimeType.JSON);
  }
  
  // Xác thực token
  const userInfo = getUserRoleFromSheet(email);
  if (!userInfo.role) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: 'Người dùng không tồn tại'
    })).setMimeType(ContentService.MimeType.JSON);
  }
  
  const authResult = verifyAuthToken(email, userInfo.role, timestamp, token);
  if (!authResult.valid) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: 'Token không hợp lệ'
    })).setMimeType(ContentService.MimeType.JSON);
  }
  
  // Xử lý duyệt đơn
  const result = processApproval(email, userInfo, requestId, decision, reason);
  
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Xử lý QR vé
 */
function handleTicket(e) {
  const requestId = e.parameter.requestId;
  const exp = e.parameter.exp;
  const sig = e.parameter.sig;
  
  if (!requestId || !exp || !sig) {
    return createTicketPage(false, 'Thiếu tham số QR');
  }
  
  // Xác thực QR
  const ticketResult = verifyTicketToken(requestId, exp, sig);
  if (!ticketResult.valid) {
    return createTicketPage(false, 'QR không hợp lệ: ' + ticketResult.error);
  }
  
  // Lấy thông tin đơn phép
  const donPhepInfo = getDonPhepInfo(requestId);
  if (!donPhepInfo) {
    return createTicketPage(false, 'Không tìm thấy đơn phép');
  }
  
  // Kiểm tra trạng thái
  if (donPhepInfo.trangThai !== TRANG_THAI.DA_DUYET) {
    return createTicketPage(false, 'Đơn phép không còn hiệu lực');
  }
  
  return createTicketPage(true, '', donPhepInfo);
}

/**
 * Lấy thông tin đơn phép theo mã đơn
 */
function getDonPhepInfo(requestId) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.DON_PHEP);
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (row[DON_PHEP_COLUMNS.MA_DON] === requestId) {
        return {
          tenHS: row[DON_PHEP_COLUMNS.TEN_HS],
          lop: row[DON_PHEP_COLUMNS.LOP],
          lyDo: row[DON_PHEP_COLUMNS.LY_DO],
          thoiGianRa: formatDateTime(row[DON_PHEP_COLUMNS.THOI_GIAN_RA]),
          thoiGianVe: formatDateTime(row[DON_PHEP_COLUMNS.THOI_GIAN_VE]),
          trangThai: row[DON_PHEP_COLUMNS.TRANG_THAI]
        };
      }
    }
    
    return null;
    
  } catch (error) {
    console.error('Lỗi lấy thông tin đơn phép:', error);
    return null;
  }
}

/**
 * Định dạng ngày giờ
 */
function formatDateTime(date) {
  if (!date) return '';
  return Utilities.formatDate(new Date(date), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
}

/**
 * Tạo trang dashboard
 */
function createDashboardPage(userInfo, donPhepData, email, timestamp, token) {
  const isGVCN = userInfo.role === VAI_TRO.GVCN;
  const isBGH = userInfo.role === VAI_TRO.BGH;
  
  const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hệ thống duyệt đơn phép</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 10px;
        }
        
        .container {
            max-width: 800px;
            margin: 0 auto;
        }
        
        .header {
            background: white;
            border-radius: 15px;
            padding: 20px;
            margin-bottom: 20px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.1);
            text-align: center;
        }
        
        .header h1 {
            color: #2c3e50;
            font-size: 24px;
            margin-bottom: 10px;
        }
        
        .header p {
            color: #7f8c8d;
            font-size: 16px;
        }
        
        .user-info {
            background: #3498db;
            color: white;
            padding: 15px;
            border-radius: 10px;
            margin-bottom: 20px;
            text-align: center;
        }
        
        .filter-section {
            background: white;
            border-radius: 15px;
            padding: 20px;
            margin-bottom: 20px;
            box-shadow: 0 5px 15px rgba(0,0,0,0.1);
        }
        
        .filter-section h3 {
            color: #2c3e50;
            margin-bottom: 15px;
        }
        
        .filter-row {
            display: flex;
            gap: 15px;
            flex-wrap: wrap;
        }
        
        .filter-item {
            flex: 1;
            min-width: 200px;
        }
        
        .filter-item label {
            display: block;
            margin-bottom: 5px;
            color: #34495e;
            font-weight: 500;
        }
        
        .filter-item select {
            width: 100%;
            padding: 10px;
            border: 2px solid #ecf0f1;
            border-radius: 8px;
            font-size: 14px;
            transition: border-color 0.3s;
        }
        
        .filter-item select:focus {
            outline: none;
            border-color: #3498db;
        }
        
        .cards-container {
            display: flex;
            flex-direction: column;
            gap: 15px;
        }
        
        .card {
            background: white;
            border-radius: 15px;
            padding: 20px;
            box-shadow: 0 5px 15px rgba(0,0,0,0.1);
            transition: transform 0.3s, box-shadow 0.3s;
            position: relative;
            overflow: hidden;
        }
        
        .card:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 25px rgba(0,0,0,0.15);
        }
        
        .card-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
            flex-wrap: wrap;
            gap: 10px;
        }
        
        .card-title {
            font-size: 18px;
            font-weight: bold;
            color: #2c3e50;
        }
        
        .card-badge {
            background: #e74c3c;
            color: white;
            padding: 5px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
        }
        
        .card-content {
            margin-bottom: 20px;
        }
        
        .info-row {
            display: flex;
            margin-bottom: 10px;
            align-items: center;
        }
        
        .info-label {
            font-weight: bold;
            color: #34495e;
            min-width: 100px;
            margin-right: 10px;
        }
        
        .info-value {
            color: #2c3e50;
            flex: 1;
        }
        
        .reason-text {
            background: #f8f9fa;
            padding: 10px;
            border-radius: 8px;
            border-left: 4px solid #3498db;
            margin-top: 10px;
        }
        
        .card-actions {
            display: flex;
            gap: 10px;
            justify-content: center;
        }
        
        .btn {
            padding: 12px 24px;
            border: none;
            border-radius: 8px;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.3s;
            min-width: 120px;
        }
        
        .btn-approve {
            background: #27ae60;
            color: white;
        }
        
        .btn-approve:hover {
            background: #229954;
            transform: translateY(-1px);
        }
        
        .btn-reject {
            background: #e74c3c;
            color: white;
        }
        
        .btn-reject:hover {
            background: #c0392b;
            transform: translateY(-1px);
        }
        
        .btn:disabled {
            background: #bdc3c7;
            cursor: not-allowed;
            transform: none;
        }
        
        .loading {
            display: none;
            text-align: center;
            padding: 20px;
        }
        
        .spinner {
            border: 4px solid #f3f3f3;
            border-top: 4px solid #3498db;
            border-radius: 50%;
            width: 40px;
            height: 40px;
            animation: spin 1s linear infinite;
            margin: 0 auto 10px;
        }
        
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        
        .empty-state {
            text-align: center;
            padding: 40px;
            color: #7f8c8d;
        }
        
        .empty-state i {
            font-size: 48px;
            margin-bottom: 20px;
            display: block;
        }
        
        .footer {
            text-align: center;
            color: white;
            margin-top: 30px;
            padding: 20px;
        }
        
        .fade-out {
            opacity: 0;
            transform: translateX(-100%);
            transition: all 0.5s ease-out;
        }
        
        @media (max-width: 600px) {
            .header h1 {
                font-size: 20px;
            }
            
            .card-header {
                flex-direction: column;
                align-items: flex-start;
            }
            
            .card-actions {
                flex-direction: column;
            }
            
            .btn {
                width: 100%;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🏫 HỆ THỐNG DUYỆT ĐƠN PHÉP</h1>
            <p>Trường PT Dân tộc Nội trú THPT Yên Bái</p>
        </div>
        
        <div class="user-info">
            <strong>👤 ${userInfo.ten}</strong> - ${userInfo.role}
            ${isGVCN ? `- Lớp ${userInfo.lop}` : ''}
        </div>
        
        <div class="filter-section">
            <h3>🔍 Bộ lọc</h3>
            <div class="filter-row">
                <div class="filter-item">
                    <label for="tuanFilter">Tuần:</label>
                    <select id="tuanFilter" onchange="filterCards()">
                        <option value="">Tất cả tuần</option>
                        ${getTuanOptions(donPhepData)}
                    </select>
                </div>
                ${isBGH ? `
                <div class="filter-item">
                    <label for="lopFilter">Lớp:</label>
                    <select id="lopFilter" onchange="filterCards()">
                        <option value="">Tất cả lớp</option>
                        ${getLopOptions(donPhepData)}
                    </select>
                </div>
                ` : ''}
            </div>
        </div>
        
        <div class="loading" id="loading">
            <div class="spinner"></div>
            <p>Đang xử lý...</p>
        </div>
        
        <div class="cards-container" id="cardsContainer">
            ${donPhepData.length === 0 ? createEmptyState() : createCards(donPhepData, isBGH)}
        </div>
        
        <div class="footer">
            <p>Admin: NGUYỄN DUY ĐỨC - 0915929333</p>
        </div>
    </div>
    
    <script>
        const userInfo = ${JSON.stringify(userInfo)};
        const isBGH = ${isBGH};
        const email = '${email}';
        const timestamp = '${timestamp}';
        const token = '${token}';
        
        function filterCards() {
            const tuanFilter = document.getElementById('tuanFilter').value;
            const lopFilter = document.getElementById('lopFilter') ? document.getElementById('lopFilter').value : '';
            
            const cards = document.querySelectorAll('.card');
            cards.forEach(card => {
                const cardTuan = card.dataset.tuan;
                const cardLop = card.dataset.lop;
                
                let show = true;
                
                if (tuanFilter && cardTuan !== tuanFilter) {
                    show = false;
                }
                
                if (lopFilter && cardLop !== lopFilter) {
                    show = false;
                }
                
                card.style.display = show ? 'block' : 'none';
            });
        }
        
        async function processDecision(requestId, decision) {
            const reason = decision === 'reject' ? 
                prompt('Nhập lý do từ chối:') : '';
            
            if (decision === 'reject' && !reason) {
                alert('Vui lòng nhập lý do từ chối');
                return;
            }
            
            // Kiểm tra BGH có trực tuần không
            if (isBGH) {
                const card = document.querySelector(\`[data-request-id="\${requestId}"]\`);
                const tuan = card.dataset.tuan;
                
                // Gọi API kiểm tra BGH trực
                try {
                    const response = await fetch(\`?action=checkBGH&email=\${email}&ts=\${timestamp}&tk=\${token}&tuan=\${tuan}\`);
                    const result = await response.json();
                    
                    if (!result.onDuty) {
                        alert('Bạn không trực tuần này, không thể duyệt đơn');
                        return;
                    }
                } catch (error) {
                    console.error('Lỗi kiểm tra BGH:', error);
                }
            }
            
            showLoading(true);
            
            try {
                const response = await fetch(\`?action=process&email=\${email}&ts=\${timestamp}&tk=\${token}&requestId=\${requestId}&decision=\${decision}&reason=\${encodeURIComponent(reason)}\`);
                const result = await response.json();
                
                if (result.success) {
                    // Hiệu ứng fade out
                    const card = document.querySelector(\`[data-request-id="\${requestId}"]\`);
                    card.classList.add('fade-out');
                    
                    setTimeout(() => {
                        card.remove();
                        
                        // Kiểm tra còn card nào không
                        const remainingCards = document.querySelectorAll('.card');
                        if (remainingCards.length === 0) {
                            document.getElementById('cardsContainer').innerHTML = \`${createEmptyState()}\`;
                        }
                    }, 500);
                } else {
                    alert('Lỗi: ' + result.error);
                }
            } catch (error) {
                alert('Lỗi kết nối: ' + error.message);
            } finally {
                showLoading(false);
            }
        }
        
        function showLoading(show) {
            document.getElementById('loading').style.display = show ? 'block' : 'none';
        }
    </script>
</body>
</html>
  `;
  
  return HtmlService.createHtmlOutput(html);
}

/**
 * Tạo options cho filter tuần
 */
function getTuanOptions(donPhepData) {
  const tuans = [...new Set(donPhepData.map(item => item.tuan))].sort((a, b) => a - b);
  return tuans.map(tuan => `<option value="${tuan}">Tuần ${tuan}</option>`).join('');
}

/**
 * Tạo options cho filter lớp
 */
function getLopOptions(donPhepData) {
  const lops = [...new Set(donPhepData.map(item => item.lop))].sort();
  return lops.map(lop => `<option value="${lop}">${lop}</option>`).join('');
}

/**
 * Tạo empty state
 */
function createEmptyState() {
  return `
    <div class="empty-state">
      <i>📋</i>
      <h3>Không có đơn phép nào</h3>
      <p>Hiện tại không có đơn phép nào cần xử lý</p>
    </div>
  `;
}

/**
 * Tạo cards
 */
function createCards(donPhepData, isBGH) {
  return donPhepData.map(item => `
    <div class="card" data-request-id="${item.maDon}" data-tuan="${item.tuan}" data-lop="${item.lop}">
      <div class="card-header">
        <div class="card-title">${item.tenHS} - ${item.lop} - Tuần ${item.tuan}</div>
        <div class="card-badge">${item.trangThai}</div>
      </div>
      
      <div class="card-content">
        <div class="info-row">
          <span class="info-label">Thời gian:</span>
          <span class="info-value">Từ ${item.thoiGianRa} đến ${item.thoiGianVe}</span>
        </div>
        
        <div class="info-row">
          <span class="info-label">Lý do:</span>
          <div class="reason-text">${item.lyDo}</div>
        </div>
      </div>
      
      <div class="card-actions">
        <button class="btn btn-approve" onclick="processDecision('${item.maDon}', 'approve')">
          ✅ ĐỒNG Ý
        </button>
        <button class="btn btn-reject" onclick="processDecision('${item.maDon}', 'reject')">
          ❌ TỪ CHỐI
        </button>
      </div>
    </div>
  `).join('');
}

/**
 * Tạo trang lỗi
 */
function createErrorPage(message) {
  return HtmlService.createHtmlOutput(`
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Lỗi - Hệ thống duyệt đơn phép</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                background: #f8f9fa;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                margin: 0;
            }
            .error-container {
                background: white;
                padding: 40px;
                border-radius: 10px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.1);
                text-align: center;
                max-width: 500px;
            }
            .error-icon {
                font-size: 64px;
                color: #e74c3c;
                margin-bottom: 20px;
            }
            .error-message {
                color: #2c3e50;
                font-size: 18px;
                margin-bottom: 20px;
            }
            .error-details {
                color: #7f8c8d;
                font-size: 14px;
            }
        </style>
    </head>
    <body>
        <div class="error-container">
            <div class="error-icon">⚠️</div>
            <div class="error-message">${message}</div>
            <div class="error-details">
                Vui lòng liên hệ Admin: NGUYỄN DUY ĐỨC - 0915929333
            </div>
        </div>
    </body>
    </html>
  `);
}

/**
 * Tạo trang QR vé
 */
function createTicketPage(valid, error, donPhepInfo) {
  const statusColor = valid ? '#27ae60' : '#e74c3c';
  const statusIcon = valid ? '✅' : '❌';
  const statusText = valid ? 'HỢP LỆ' : 'KHÔNG HỢP LỆ';
  
  let content = '';
  if (valid && donPhepInfo) {
    content = `
      <div class="ticket-info">
        <div class="info-row">
          <span class="info-label">Họ tên:</span>
          <span class="info-value">${donPhepInfo.tenHS}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Lớp:</span>
          <span class="info-value">${donPhepInfo.lop}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Lý do:</span>
          <span class="info-value">${donPhepInfo.lyDo}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Thời gian ra:</span>
          <span class="info-value">${donPhepInfo.thoiGianRa}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Thời gian về:</span>
          <span class="info-value">${donPhepInfo.thoiGianVe}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Hiệu lực đến:</span>
          <span class="info-value">${donPhepInfo.thoiGianVe}</span>
        </div>
      </div>
    `;
  } else if (error) {
    content = `
      <div class="error-details">
        <p>${error}</p>
      </div>
    `;
  }
  
  return HtmlService.createHtmlOutput(`
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>QR Vé điện tử</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                background: #f8f9fa;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                margin: 0;
            }
            .ticket-container {
                background: white;
                padding: 40px;
                border-radius: 15px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.1);
                text-align: center;
                max-width: 500px;
                width: 100%;
            }
            .ticket-header {
                margin-bottom: 30px;
            }
            .ticket-icon {
                font-size: 64px;
                margin-bottom: 20px;
            }
            .ticket-status {
                font-size: 24px;
                font-weight: bold;
                margin-bottom: 10px;
            }
            .ticket-title {
                color: #2c3e50;
                font-size: 18px;
                margin-bottom: 30px;
            }
            .ticket-info {
                text-align: left;
                background: #f8f9fa;
                padding: 20px;
                border-radius: 10px;
                margin-bottom: 20px;
            }
            .info-row {
                display: flex;
                margin-bottom: 10px;
                align-items: center;
            }
            .info-label {
                font-weight: bold;
                color: #34495e;
                min-width: 120px;
                margin-right: 10px;
            }
            .info-value {
                color: #2c3e50;
                flex: 1;
            }
            .error-details {
                color: #e74c3c;
                font-size: 16px;
                margin-bottom: 20px;
            }
            .footer {
                color: #7f8c8d;
                font-size: 14px;
                margin-top: 20px;
            }
        </style>
    </head>
    <body>
        <div class="ticket-container">
            <div class="ticket-header">
                <div class="ticket-icon" style="color: ${statusColor}">${statusIcon}</div>
                <div class="ticket-status" style="color: ${statusColor}">${statusText}</div>
                <div class="ticket-title">QR Vé điện tử - Đơn phép</div>
            </div>
            
            ${content}
            
            <div class="footer">
                HỆ THỐNG QUẢN LÝ ĐƠN PHÉP<br>
                Trường PT Dân tộc Nội trú THPT Yên Bái<br>
                Admin: NGUYỄN DUY ĐỨC - 0915929333
            </div>
        </div>
    </body>
    </html>
  `);
}