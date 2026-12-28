# Sổ Đỏ Vùng Trung Tâm

App nội bộ cho Vùng Sổ Đỏ Trung Tâm: vinh danh vụ chốt và bảng Top, bảng vàng quảng cáo nhà xoay 3 giờ, chăm khách 5 vòng, lọc nhà cho giỏ hàng hoặc đi quay, chat và tin nhắn riêng, lập group rập rình, lịch dạng lưới có nhắc. Đổi vai trò ở góc trên (Chủ tịch, Giám đốc vùng, Trưởng khu vực, Sếp phòng, Trợ lý, Chuyên gia, Cộng tác viên) để xem từng góc nhìn.

Web tĩnh, chạy thẳng trên **GitHub Pages**, không cần cài đặt hay build.

## Cấu trúc

| Tệp | Làm gì |
|---|---|
| `index.html` | Khung trang (thanh trên, thanh dưới) |
| `css/app.css` | Giao diện đỏ vàng |
| `js/app.js` | Toàn bộ chức năng, dữ liệu mẫu lưu trên máy (localStorage) |
| `js/config.js` | **Nơi điền kết nối** (chỉ thông tin công khai) |
| `js/integrations.js` | Cổng nối Supabase, Google Drive, Đại Thế Kỷ, Gemini/Groq |
| `assets/` | Logo, ảnh vinh danh minh họa |

## Kết nối (bật dần từng bước)

> Sổ Đỏ dùng GitHub, Supabase, Google Drive **riêng** của Gmail Sổ Đỏ Vùng Trung Tâm. Không dùng chung tài khoản hay khóa với app nào khác.

Web chỉ giữ khóa **công khai** của Supabase. Mọi khóa bí mật cất trong
Supabase › Edge Functions › Secrets và được gọi qua các "trạm":

| Kết nối | Cách nối | Khóa bí mật để ở đâu |
|---|---|---|
| Supabase (cơ sở dữ liệu) | Điền `url` + `publishableKey` vào `js/config.js` | Không cần |
| Google Drive (hình, video) | Trạm `luu-drive` + `googleDrive.folderId` | Secrets của Supabase |
| Web Đại Thế Kỷ | Trạm `dtk-tim-nha` | Secrets của Supabase |
| Lọc nhà thông minh | Trạm `ai-loc-nha` (Groq trước, Gemini dự phòng) | `GROQ_API_KEY`, `GEMINI_API_KEY` trong Secrets |

Khi chưa nối, app vẫn chạy bình thường bằng dữ liệu mẫu, và ô "Lọc AI" tự đọc câu tiếng Việt ngay trên máy
(VD: *"khách cần Tân Phú dưới 7 tỷ, hẻm xe hơi, hướng Đông Nam"*). Mục **Kết nối hệ thống** trên trang chủ cho biết cái nào đã nối.

> Không bao giờ dán khóa Gemini, Groq, mật khẩu Đại Thế Kỷ hay khóa `service_role` vào repo này.

## Bật GitHub Pages

Settings › Pages › Source: *Deploy from a branch* › Branch `main` / `(root)` › Save.
Vài phút sau web chạy ở https://sodovungtrungtam.github.io/so-do-vung-trung-tam/.

## Bản thật (mang từ app Hoa Vinh City)

- **Đăng nhập Gmail** (mã 6 số) · người đầu tiên đăng nhập tự thành *Trợ lý vùng*, người sau chờ duyệt ở mục **Duyệt tài khoản**.
- **Lọc nhà Đại Thế Kỷ** qua trạm `dtk-tim-nha` (robot kéo kho ĐTK mỗi 10 phút, AI Gemini + Groq hiểu câu nói của khách).
- Mã nguồn Supabase nằm trong `supabase/` · Supabase đã nối GitHub nên đẩy lên `main` là tự cài migrations + trạm.
- Secrets cần dán trong Supabase › Edge Functions › Secrets (của dự án Sổ Đỏ): `DTK_USERNAME`, `DTK_PASSWORD`, `GEMINI_API_KEY`, `GROQ_API_KEY`.
- **Trợ lý AI** qua trạm `tro-ly-ai` (Gemini, dự phòng Groq). Kho bài học là tài liệu nội bộ nên không nằm trong repo: Admin nạp tệp `.zip` ngay trong app và chọn ai được hỏi.
