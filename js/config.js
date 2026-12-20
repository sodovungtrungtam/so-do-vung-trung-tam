/* ==========================================================================
   CẤU HÌNH KẾT NỐI · Sổ Đỏ Vùng Trung Tâm
   --------------------------------------------------------------------------
   File này được đưa lên GitHub nên CHỈ ĐƯỢC ĐIỀN thông tin công khai:
     - Địa chỉ dự án Supabase + khóa "publishable" (sb_publishable_...)
     - ID thư mục Google Drive
   TUYỆT ĐỐI KHÔNG dán vào đây: khóa Gemini, khóa Groq, mật khẩu Đại Thế Kỷ,
   khóa "secret"/"service_role" của Supabase. Những khóa đó cất trong
   Supabase › Edge Functions › Secrets của dự án Supabase RIÊNG
   (tạo bằng Gmail Sổ Đỏ Vùng Trung Tâm, không dùng chung app khác).
   Để trống = app chạy bằng dữ liệu mẫu trên máy, không lỗi gì cả.
   ========================================================================== */
window.SODO_CONFIG = {
  supabase: {
    url: 'https://fjmpqingpneansfdgixk.supabase.co', // VD: 'https://abcdxyz.supabase.co'
    publishableKey: 'sb_publishable_xkmN5j7NeAMRb-3kuIHNNg_7HXeU3nk' // VD: 'sb_publishable_...'
  },
  // Tên các "trạm" Edge Function trên Supabase (đổi nếu đặt tên khác)
  functions: {
    drive: 'luu-drive',       // lưu hình/video lên Google Drive
    daiTheKy: 'dtk-tim-nha',  // nối tài khoản web Đại Thế Kỷ
    aiLocNha: 'ai-loc-nha'    // lọc nhà thông minh bằng Gemini + Groq
  },
  googleDrive: {
    folderId: ''        // ID thư mục Drive chính của vùng (phần cuối link thư mục)
  },
  ai: {
    // Thứ tự thử: Groq trả lời nhanh, Gemini làm dự phòng (khóa nằm ở Secrets)
    order: ['groq', 'gemini']
  }
};
