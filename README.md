# HỆ THỐNG QUẢN LÝ ĐƠN PHÉP
## Trường PT Dân tộc Nội trú THPT Yên Bái
### Admin: NGUYỄN DUY ĐỨC - 0915929333

## 📋 Tổng quan

Hệ thống quản lý đơn phép được xây dựng trên nền tảng Google Sheets + Google Apps Script, cho phép học sinh nộp đơn phép trực tuyến và GVCN/BGH duyệt đơn một cách hiệu quả.

## 🏗️ Kiến trúc hệ thống

### Nền tảng
- **Google Sheets**: Lưu trữ dữ liệu
- **Google Apps Script**: Xử lý logic và API
- **Google Forms**: Thu thập đơn phép từ học sinh
- **Gmail API**: Gửi thông báo email

### Bảo mật
- Xác thực bằng HMAC token (không dùng OAuth)
- Phân quyền theo vai trò (GVCN/BGH)
- LockService chống race condition
- Token có TTL 14 ngày

## 📊 Cấu trúc dữ liệu

### Sheet: Danh Sách Đơn Phép
| Cột | Tên | Mô tả |
|-----|-----|-------|
| A | Timestamp | Thời gian tạo đơn (Forms) |
| B | Mã Đơn | ID duy nhất (P[Tuần]-[epochSec]-[3 ký tự]) |
| C | Email HS | Email học sinh |
| D | Tên HS | Họ tên học sinh |
| E | Lớp | Lớp học |
| F | Lý do | Lý do xin phép |
| G | Thời gian ra | Ngày giờ ra khỏi trường |
| H | Thời gian về | Ngày giờ về trường |
| I | Tuần | Tuần trong năm (tự động) |
| J | Tên GVCN | Tên giáo viên chủ nhiệm |
| K | Tên BGH | Tên ban giám hiệu trực |
| L | Trạng thái | Trạng thái đơn phép |
| M | GVCN xử lý | Quyết định của GVCN |
| N | Lý do GVCN | Lý do từ chối (nếu có) |
| O | BGH xử lý | Quyết định của BGH |
| P | Lý do BGH | Lý do từ chối (nếu có) |

### Sheet: Danh sách Lớp
| Cột | Tên | Mô tả |
|-----|-----|-------|
| A | Lớp | Tên lớp |
| B | Tên GVCN | Họ tên GVCN |
| C | Email GVCN | Email GVCN |

### Sheet: Cấu hình
| Cột | Tên | Mô tả |
|-----|-----|-------|
| A | Tuần | Số tuần trong năm |
| B | Tên BGH trực | Họ tên BGH trực tuần |
| C | Email BGH | Email BGH |
| D | Từ ngày | Ngày bắt đầu tuần (dd/MM/yyyy) |
| E | Đến ngày | Ngày kết thúc tuần (dd/MM/yyyy) |

### Sheet: MailLog
| Cột | Tên | Mô tả |
|-----|-----|-------|
| A | Tuần | Tuần gửi email |
| B | Vai trò | GVCN/BGH/HS |
| C | Email | Email người nhận |
| D | Thời gian gửi | Thời gian gửi email |
| E | Trạng thái | OK/FAIL |
| F | Lỗi | Chi tiết lỗi (nếu có) |

## 🚀 Triển khai hệ thống

### Bước 1: Tạo Google Apps Script Project

1. Truy cập [script.google.com](https://script.google.com)
2. Tạo project mới
3. Copy toàn bộ code từ các file `.gs` vào project
4. Lưu project với tên "Hệ thống quản lý đơn phép"

### Bước 2: Tạo Google Sheets

1. Tạo Google Sheets mới
2. Chạy hàm `setup()` trong Apps Script để tạo cấu trúc tự động
3. Hoặc tạo thủ công các sheet theo cấu trúc trên

### Bước 3: Cấu hình Script Properties

Trong Apps Script, vào **Project Settings** > **Script Properties**, thêm:

```
QR_HMAC_SECRET: [Chuỗi bí mật 64 ký tự]
ADMIN_WEBAPP_URL: https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
TICKET_WEBAPP_URL: https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
```

### Bước 4: Deploy WebApp

1. Trong Apps Script, chọn **Deploy** > **New Deployment**
2. Chọn **Web App**
3. Cấu hình:
   - **Execute as**: Me
   - **Who has access**: Anyone
4. Copy URL và cập nhật vào Script Properties

### Bước 5: Tạo Google Form

1. Tạo Google Form mới
2. Thêm các trường:
   - Email (Text, Required)
   - Họ tên (Text, Required)
   - Lớp (Dropdown, Required)
   - Lý do (Paragraph, Required)
   - Thời gian ra (Date and Time, Required)
   - Thời gian về (Date and Time, Required)
3. Kết nối với Google Sheets
4. Tạo trigger onFormSubmit

### Bước 6: Cấu hình dữ liệu

1. **Danh sách Lớp**: Thêm thông tin lớp và GVCN
2. **Cấu hình**: Thêm thông tin BGH trực theo tuần
3. **Test**: Gửi đơn phép thử nghiệm

## 🔄 Luồng xử lý

### 1. Học sinh nộp đơn
```
Google Form → onFormSubmit() → Xác định tuần → Tạo mã đơn → Gửi email GVCN
```

### 2. GVCN duyệt đơn
```
Email GVCN → WebApp → Xác thực token → Hiển thị đơn lớp mình → Duyệt/Từ chối → Gửi email BGH/HS
```

### 3. BGH duyệt đơn
```
Email BGH → WebApp → Xác thực token → Hiển thị đơn toàn trường → Duyệt/Từ chối → Gửi email HS + QR
```

### 4. Quét QR vé
```
QR Code → WebApp → Xác thực token → Hiển thị thông tin đơn phép
```

## 🔐 Bảo mật

### Token xác thực
- **Payload**: `email|role|timestamp`
- **Ký**: HMAC-SHA256 với secret key
- **TTL**: 14 ngày
- **URL**: `?action=login&email=...&ts=...&tk=...`

### QR vé điện tử
- **Payload**: `requestId|expirationTime`
- **Ký**: HMAC-SHA256 với secret key
- **URL**: `?action=ticket&requestId=...&exp=...&sig=...`

### Phân quyền
- **GVCN**: Chỉ thấy/duyệt lớp mình
- **BGH**: Thấy tất cả, chỉ duyệt tuần trực

## 📱 Giao diện

### Mobile-first Design
- Responsive trên mọi thiết bị
- Card UI chuyên nghiệp
- Animation mượt mà
- Loading states

### Tính năng UI
- Bộ lọc theo tuần/lớp
- Hiệu ứng fade out khi duyệt
- Spinner loading
- Error handling

## 🔧 Bảo trì

### Hàm tiện ích
- `checkSystemHealth()`: Kiểm tra sức khỏe hệ thống
- `createDataBackup()`: Tạo backup dữ liệu
- `cleanupOldData()`: Dọn dẹp dữ liệu cũ
- `generateStatisticsReport()`: Báo cáo thống kê

### Monitoring
- Log lỗi chi tiết
- Gửi email cảnh báo admin
- Báo cáo hàng tuần
- Kiểm tra quota email

## 🚨 Xử lý lỗi

### Các lỗi thường gặp
1. **Lỗi ngày tháng**: Đơn không thuộc tuần nào
2. **Token hết hạn**: Cần đăng nhập lại
3. **Quota email**: Tạm dừng gửi email
4. **Lock timeout**: Thử lại sau

### Recovery
- Tự động retry với exponential backoff
- Fallback mechanisms
- Manual intervention points

## 📞 Hỗ trợ

**Admin**: NGUYỄN DUY ĐỨC - 0915929333
**Email**: admin@school.edu.vn

## 📝 Changelog

### v1.0.0 (2024)
- ✅ Hệ thống cơ bản hoàn chỉnh
- ✅ Xác thực HMAC token
- ✅ Giao diện mobile-first
- ✅ QR vé điện tử
- ✅ Email notifications
- ✅ Error handling & logging
- ✅ Backup & monitoring

## 🔮 Roadmap

### v1.1.0 (Tương lai)
- [ ] Dashboard thống kê
- [ ] Export báo cáo Excel
- [ ] Push notifications
- [ ] Mobile app
- [ ] Integration với hệ thống điểm danh

---

**Lưu ý**: Hệ thống được thiết kế để hoạt động ổn định với quy mô trường học. Để mở rộng quy mô lớn hơn, cần xem xét chuyển sang nền tảng khác.