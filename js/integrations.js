/* ==========================================================================
   CỔNG KẾT NỐI · Supabase, Google Drive, Đại Thế Kỷ, Gemini/Groq
   --------------------------------------------------------------------------
   Web tĩnh trên GitHub Pages chỉ giữ khóa
   công khai của Supabase. Mọi việc cần khóa bí mật (Drive, Đại Thế Kỷ, AI)
   đi qua các "trạm" Edge Function trên Supabase.
   Khi chưa cấu hình, từng hàm trả về null và app dùng dữ liệu mẫu.
   ========================================================================== */
(function () {
  const C = window.SODO_CONFIG || {};
  const sbc = C.supabase || {};
  const hasSb = !!(sbc.url && sbc.publishableKey);
  const sb = hasSb && window.supabase && window.supabase.createClient
    ? window.supabase.createClient(sbc.url, sbc.publishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'sodo-vtt-phien', detectSessionInUrl: false }
      })
    : null;

  async function token() {
    try { const { data } = await sb.auth.getSession(); return (data && data.session && data.session.access_token) || sbc.publishableKey; }
    catch (e) { return sbc.publishableKey; }
  }

  /* Gọi một trạm Edge Function, trả JSON hoặc null nếu chưa sẵn sàng */
  async function callFn(name, body) {
    if (!sb || !name) return null;
    try {
      const r = await fetch(sbc.url + '/functions/v1/' + name, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: sbc.publishableKey, Authorization: 'Bearer ' + (await token()) },
        body: JSON.stringify(body || {})
      });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  const fn = C.functions || {};

  window.SODO = {
    sb,
    callFn,
    /* Trạng thái từng kết nối để hiện trong mục "Kết nối hệ thống" */
    status() {
      return [
        ['GitHub Pages', true, 'Web đang chạy từ GitHub'],
        ['Supabase · cơ sở dữ liệu', !!sb, sb ? 'Đã nối ' + sbc.url.replace(/^https:\/\//, '') : 'Chưa điền địa chỉ và khóa publishable'],
        ['Google Drive · hình & video', !!(sb && (C.googleDrive || {}).folderId), (C.googleDrive || {}).folderId ? 'Thư mục đã chọn, lưu qua trạm ' + fn.drive : 'Chưa chọn thư mục Drive'],
        ['Web Đại Thế Kỷ', !!sb, sb ? 'Qua trạm ' + fn.daiTheKy + ' (tài khoản cất ở Secrets)' : 'Cần nối Supabase trước'],
        ['AI lọc nhà · Gemini + Groq', !!sb, sb ? 'Qua trạm ' + fn.aiLocNha + ' (khóa cất ở Secrets)' : 'Đang dùng bộ lọc chữ đơn giản trên máy']
      ];
    },
    /* Lưu một tệp (ảnh/video) lên Google Drive, trả {id, link} hoặc null */
    async uploadDrive(file) {
      if (!sb || !file) return null;
      const b64 = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = () => ok(''); fr.readAsDataURL(file); });
      return callFn(fn.drive, { viec: 'luu', ten: file.name, loai: file.type, thu_muc: (C.googleDrive || {}).folderId, du_lieu: b64 });
    },
    /* Tìm nhà trên web Đại Thế Kỷ, trả danh sách hoặc null */
    async daiTheKy(query) { return callFn(fn.daiTheKy, { viec: 'tim', ...query }); },
    /* AI đọc câu mô tả của khách, trả bộ lọc {q,l,gia,dt,h,yc} hoặc null */
    async aiFilter(text, choices) { return callFn(fn.aiLocNha, { cau: text, lua_chon: choices, thu_tu: (C.ai || {}).order }); }
  };
})();
