/* ==========================================================================
   BẢN THẬT · Sổ Đỏ Vùng Trung Tâm
   - Đăng nhập bằng Gmail (mã 6 số gửi về Gmail), Trợ lý Vùng duyệt tài khoản
   - Lọc nhà Đại Thế Kỷ qua trạm dtk-tim-nha (mang từ app Hoa Vinh City)
   - Thi đua, Chăm khách (khách của ai nấy thấy), Thời gian biểu, Góp ý, Phòng của tôi: dữ liệu thật trong vung_du_lieu
   - Tài khoản ĐTK, khóa Gemini, khóa Groq là của RIÊNG Sổ Đỏ, cất ở Supabase Secrets
   Chạy sau app.js nên dùng chung S, V, ACT, FORM, MODS, render, toast, esc, F…
   ========================================================================== */
(function () {
  const APP = window.SODO_APP;
  if (!APP) return;
  const { V, ACT, FORM, MODS, ACC, IC, ROLES, render, toast, esc, F } = APP;
  const sb = window.SODO && window.SODO.sb;
  const C = window.SODO_CONFIG || {};
  const SB_URL = (C.supabase || {}).url || '';
  const SB_KEY = (C.supabase || {}).publishableKey || '';
  const QL = ['ct', 'gdv', 'tkv', 'tl'];
  const VT = { ct: 'Chủ tịch', gdv: 'Giám đốc vùng', tkv: 'Trưởng khu vực', tl: 'Trợ lý vùng', sep: 'Sếp phòng', cg: 'Chuyên gia', ctv: 'Cộng tác viên' };
  const TT = { cho_duyet: 'Chờ duyệt', hoat_dong: 'Đang hoạt động', tu_choi: 'Đã từ chối', tam_ngung: 'Tạm ngưng' };
  const $1 = (s) => document.querySelector(s);
  const LIVE = (window.SODO_LIVE = { me: null, buoc: 'email', che: 'login', gmail: '', loi: '', ban: false, xemMau: false, khoaDen: 0 });

  /* ---------- Chức năng mới trong danh sách ---------- */
  const iLoc = MODS.findIndex((m) => m[0] === 'loc');
  /* Di 20/12: Lọc nhà và Lọc nhà Đại Thế Kỷ gộp chung thành 1 ô "Lọc nhà" */
  MODS.push(['duyet', 'Duyệt tài khoản', 'DT']);
  ACC.duyet = QL;
  IC.dtk = 'M3 21h18M5 21V8l7-5 7 5v13M10 21v-6h4v6M11 10a2 2 0 1 0 0 .01M16 16l3 3';
  IC.duyet = 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c0-4 3-6 7-6 1.5 0 2.8.3 3.9.8M16 19l2 2 4-4';

  /* ---------- Mã máy: mỗi tài khoản chỉ đăng nhập trên 1 thiết bị ---------- */
  function maMay() {
    const K = 'sodo-ma-may';
    try {
      let v = localStorage.getItem(K);
      if (!v) { v = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); localStorage.setItem(K, v); }
      return v;
    } catch (e) { return 'may-khong-luu-' + navigator.userAgent.length; }
  }
  function tenMay() {
    const u = navigator.userAgent || '';
    const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Máy Mac' : /Windows/.test(u) ? 'Máy Windows' : 'Thiết bị';
    const br = /Zalo/i.test(u) ? 'Zalo' : /FBAN|FBAV/.test(u) ? 'Facebook' : /CriOS|Chrome/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : /Firefox|FxiOS/.test(u) ? 'Firefox' : 'trình duyệt';
    return os + ' · ' + br;
  }
  const MAY_KHAC = 'Tài khoản này đang đăng nhập trên một máy khác. Nhờ Trợ lý Vùng bấm “Reset đăng nhập” giúp bạn, rồi đăng nhập lại trên máy này nhé.';

  /* ---------- Màn đăng ký / đăng nhập (che app cho tới khi được duyệt) ---------- */
  const box = document.createElement('div');
  box.id = 'auth';
  box.hidden = true;
  document.body.appendChild(box);
  const conKhoa = () => Math.max(0, Math.ceil((LIVE.khoaDen - Date.now()) / 1000));

  function veAuth() {
    if (!sb || LIVE.xemMau || (LIVE.me && LIVE.me.trang_thai === 'hoat_dong' && LIVE.me.ho_ten)) {
      box.hidden = true;
      document.body.classList.remove('khoa');
      return;
    }
    box.hidden = false;
    document.body.classList.add('khoa');
    if (LIVE.dangMo) { box.innerHTML = `<div class="acard amo"><div class="alogo">SỔ ĐỎ · VÙNG TRUNG TÂM</div><p class="mut sm">⏳ Đang mở app…</p></div>`; return; }
    const loi = LIVE.loi ? `<p class="aloi" role="alert">${esc(LIVE.loi)}</p>` : '';
    const ban = LIVE.ban ? ' disabled' : '';
    const dk = LIVE.che === 'reg';
    let than = '';
    if (LIVE.me && !LIVE.me.ho_ten) {
      than = `<h2>Đăng ký · thông tin của bạn</h2><p class="mut sm">Gmail <b>${esc(LIVE.me.gmail || '')}</b> đã xác nhận ✅. Điền thông tin để Trợ lý Vùng duyệt nhé.</p>
      <form class="form" data-f="tkInfo">${F('Họ và tên', '<input name="ho_ten" required autocomplete="name">')}${F('Số điện thoại', '<input name="sdt" type="tel" inputmode="tel" autocomplete="tel">')}${F('Phòng', '<input name="phong" placeholder="VD: Hoa Sen, Kim Long…">')}${loi}<button class="btn"${ban}>Gửi đăng ký</button></form>
      <button class="lk2 mt" data-a="tkOut">Hủy, đăng xuất</button>`;
    } else if (LIVE.me) {
      const tc = LIVE.me.trang_thai === 'tu_choi', tn = LIVE.me.trang_thai === 'tam_ngung';
      than = `<h2>${tc ? 'Tài khoản chưa được duyệt' : tn ? 'Tài khoản đang tạm ngưng' : 'Đang chờ duyệt ⏳'}</h2>
      <p class="sm">Chào <b>${esc(LIVE.me.ho_ten)}</b> (${esc(LIVE.me.gmail)}).</p>
      <p class="mut sm">${tc || tn ? 'Bạn liên hệ Trợ lý Vùng giúp mình nhé.' : 'Trợ lý Vùng sẽ duyệt và chọn vai trò cho bạn. Duyệt xong bấm “Kiểm tra lại” là vào được app.'}</p>${loi}
      <button class="btn" data-a="tkLai"${ban}>Kiểm tra lại</button><button class="lk2 mt" data-a="tkOut">Đăng xuất</button>`;
    } else if (conKhoa() > 0) {
      const p = Math.ceil(conKhoa() / 60);
      than = `<h2>Tạm khóa 🔒</h2><p class="sm">Nhập sai mã 5 lần nên máy này tạm khóa đăng nhập <b>${esc(LIVE.gmail)}</b> khoảng <b>${p} phút</b>.</p><p class="mut sm">Cần gấp thì nhờ Trợ lý Vùng mở khóa giúp nhé.</p>
      <button class="btn g" data-a="tkDoi">Dùng Gmail khác</button>`;
    } else if (LIVE.buoc === 'ma') {
      than = `<h2>Nhập mã 6 số</h2><p class="mut sm">Mã vừa gửi tới <b>${esc(LIVE.gmail)}</b>. Không thấy thì xem thư mục Spam/Quảng cáo nhé.</p>
      <form class="form" data-f="tkMa">${F('Mã trong Gmail', '<input name="ma" inputmode="numeric" pattern="[0-9 ]*" autocomplete="one-time-code" maxlength="12" required autofocus placeholder="••••••">')}${loi}<button class="btn"${ban}>${LIVE.ban ? 'Đang kiểm tra…' : dk ? 'Xác nhận đăng ký' : 'Đăng nhập'}</button></form>
      <div class="row mt"><button class="lk2" data-a="tkGuiLai"${ban}>Gửi lại mã</button><button class="lk2" data-a="tkDoi">Đổi Gmail khác</button></div>`;
    } else {
      than = `<div class="atab" role="tablist"><button role="tab" aria-selected="${!dk}" class="${dk ? '' : 'on'}" data-a="tkChe" data-id="login">Đăng nhập</button><button role="tab" aria-selected="${dk}" class="${dk ? 'on' : ''}" data-a="tkChe" data-id="reg">Đăng ký mới</button></div>
      <p class="mut sm">${dk ? 'Nhập Gmail của bạn, app gửi mã 6 số về Gmail để xác nhận. Đăng ký xong Trợ lý Vùng sẽ duyệt.' : 'Nhập Gmail đã đăng ký, app gửi mã 6 số về Gmail để đăng nhập.'}</p>
      <form class="form" data-f="tkGmail">${F('Gmail', `<input name="gmail" type="email" inputmode="email" autocomplete="email" required value="${esc(LIVE.gmail)}" placeholder="tenban@gmail.com">`)}${loi}<button class="btn"${ban}>${LIVE.ban ? 'Đang gửi mã…' : 'Gửi mã 6 số về Gmail'}</button></form>
      <p class="mut sm">Mỗi tài khoản chỉ đăng nhập trên <b>1 thiết bị</b>.</p>
      <button class="lk2" data-a="tkMau">Xem thử bản mẫu (không cần đăng nhập)</button>`;
    }
    box.innerHTML = `<div class="acard"><div class="alogo">SỔ ĐỎ · VÙNG TRUNG TÂM</div>${than}</div>`;
  }

  function vaoApp(m) {
    LIVE.me = m;
    if (m && m.trang_thai === 'hoat_dong' && m.vai_tro && m.ho_ten) {
      APP.S.role = m.vai_tro;
      ROLES[m.vai_tro].n = m.ho_ten;
      const r = $1('#role');
      /* Di 25/12/2026: chỉ tài khoản Admin được đổi vai trò ở góc trên; người khác chỉ thấy vai trò của mình */
      const laAdmin = String(m.gmail || '').toLowerCase() === 'sodovungtrungtam@gmail.com';
      const ra = $1('#tkRa'); if (ra) ra.hidden = false;
      if (r) { r.value = m.vai_tro; r.hidden = false; r.disabled = !laAdmin; r.title = laAdmin ? 'Admin: xem app theo vai trò khác' : 'Vai trò của bạn'; }
      render();
      batDauVung();
    }
    veAuth();
  }

  /* Đọc hồ sơ + giữ máy. Máy khác đang giữ tài khoản → đăng xuất máy này. */
  async function taiToi() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { LIVE.me = null; return null; }
    const { data: g, error: eg } = await sb.rpc('giu_thiet_bi', { p_ma: maMay(), p_ten: tenMay() });
    if (!eg && g === 'khac') {
      try { await sb.auth.signOut(); } catch (e) {}
      LIVE.me = null; LIVE.buoc = 'email';
      throw new Error(MAY_KHAC);
    }
    const { data, error } = await sb.from('nguoi_dung').select('*').eq('id', session.user.id).maybeSingle();
    if (error) throw error;
    if (!data) { try { await sb.auth.signOut(); } catch (e) {} throw new Error('Chưa thấy tài khoản. Bấm “Đăng ký mới” giúp mình nhé.'); }
    return data;
  }

  const loiVi = (e) => {
    const m = String((e && e.message) || e || '');
    if (/rate limit|too many|security purposes|over_email_send/i.test(m)) return 'Gửi mã nhiều quá, đợi khoảng 1 phút rồi thử lại nha.';
    if (/expired|invalid|otp|token/i.test(m)) return 'Mã chưa đúng hoặc đã hết hạn. Kiểm tra lại hoặc bấm “Gửi lại mã”.';
    if (/signups not allowed|user not found/i.test(m)) return 'Gmail này chưa có tài khoản. Bấm “Đăng ký mới” để tạo nhé.';
    if (/fetch|network/i.test(m)) return 'Mạng đang chập chờn, thử lại giúp mình nhé.';
    return m || 'Có lỗi, thử lại giúp mình nhé.';
  };
  async function lam(fn) {
    if (LIVE.ban) return;
    LIVE.ban = true; LIVE.loi = ''; veAuth();
    try { await fn(); } catch (e) { LIVE.loi = loiVi(e); }
    LIVE.ban = false; veAuth();
  }
  async function kiemTra() {
    const { data: k, error } = await sb.rpc('kiem_tra_dang_nhap', { p_gmail: LIVE.gmail, p_thiet_bi: maMay() });
    if (error) throw error;
    if (k.khoa_con_giay > 0) { LIVE.khoaDen = Date.now() + k.khoa_con_giay * 1000; return false; }
    if (LIVE.che === 'login' && !k.co_tai_khoan) throw new Error('Gmail này chưa có tài khoản. Bấm “Đăng ký mới” để tạo nhé.');
    if (LIVE.che === 'reg' && k.co_tai_khoan) throw new Error('Gmail này đã đăng ký rồi. Chuyển sang “Đăng nhập” nhé.');
    return true;
  }
  async function guiMa() {
    const { error } = await sb.auth.signInWithOtp({ email: LIVE.gmail, options: { shouldCreateUser: LIVE.che === 'reg' } });
    if (error) throw error;
    LIVE.buoc = 'ma';
    toast('Đã gửi mã 6 số, mở Gmail xem nhé');
  }

  Object.assign(FORM, {
    tkGmail: (d) => lam(async () => {
      const e = String(d.gmail || '').toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error('Gmail chưa đúng dạng, ví dụ tenban@gmail.com');
      LIVE.gmail = e;
      if (await kiemTra()) await guiMa();
    }),
    tkMa: (d) => lam(async () => {
      const ma = String(d.ma || '').replace(/\D/g, '');
      if (ma.length < 6 || ma.length > 10) throw new Error('Mã gồm 6 số trong Gmail nhé.');
      const { error } = await sb.auth.verifyOtp({ email: LIVE.gmail, token: ma, type: 'email' });
      if (error) {
        if (error.status === 429) throw error;
        const { data: r, error: e3 } = await sb.rpc('ghi_otp_sai', { p_gmail: LIVE.gmail, p_thiet_bi: maMay() });
        if (e3) throw e3;
        if (r.khoa_con_giay > 0) { LIVE.khoaDen = Date.now() + r.khoa_con_giay * 1000; LIVE.buoc = 'email'; return; }
        throw new Error(`Mã chưa đúng hoặc đã hết hạn. Còn ${r.con_lan} lần thử.`);
      }
      await sb.rpc('xoa_otp_sai', { p_thiet_bi: maMay() }).then(() => {}, () => {});
      const m = await taiToi();
      vaoApp(m);
      if (m && m.trang_thai === 'hoat_dong' && m.ho_ten) toast('Chào mừng ' + m.ho_ten + ' về nhà Sổ Đỏ!');
    }),
    tkInfo: (d) => lam(async () => {
      const ten = String(d.ho_ten || '').trim();
      if (!ten) throw new Error('Bạn điền họ tên giúp mình nhé');
      const { error } = await sb.from('nguoi_dung').update({ ho_ten: ten, sdt: String(d.sdt || '').trim(), phong: String(d.phong || '').trim() }).eq('id', LIVE.me.id);
      if (error) throw error;
      vaoApp(await taiToi());
      if (LIVE.me.trang_thai === 'hoat_dong') toast('Chào mừng ' + ten + ' về nhà Sổ Đỏ!');
      else toast('Đã gửi đăng ký, chờ Trợ lý Vùng duyệt nhé');
    })
  });
  Object.assign(ACT, {
    tkChe: (k) => { LIVE.che = k === 'reg' ? 'reg' : 'login'; LIVE.loi = ''; veAuth(); },
    tkGuiLai: () => lam(guiMa),
    tkDoi: () => { LIVE.buoc = 'email'; LIVE.loi = ''; LIVE.khoaDen = 0; LIVE.gmail = ''; veAuth(); },
    tkLai: () => lam(async () => vaoApp(await taiToi())),
    tkOut: async () => {
      try { await sb.rpc('tha_thiet_bi', { p_ma: maMay() }); } catch (e) {}
      try { await sb.auth.signOut(); } catch (e) {}
      LIVE.me = null; LIVE.buoc = 'email'; LIVE.xemMau = false; veAuth();
    },
    tkMau: () => { LIVE.xemMau = true; veAuth(); toast('Đang xem bản mẫu, dữ liệu chỉ lưu trên máy này'); },
    tkVao: () => { LIVE.xemMau = false; veAuth(); }
  });

  /* ---------- Duyệt tài khoản (Chủ tịch, GĐ vùng, Trưởng KV, Trợ lý) ---------- */
  const DUYET = { ds: null, loi: '', tai: false };
  async function taiDs() {
    DUYET.tai = true;
    try {
      const { data, error } = await sb.from('nguoi_dung').select('*').order('tao_luc', { ascending: false });
      if (error) throw error;
      DUYET.ds = data || []; DUYET.loi = '';
      const { data: tb } = await sb.rpc('ds_thiet_bi');
      DUYET.may = {}; for (const t of tb || []) DUYET.may[t.nguoi_dung_id] = t;
    } catch (e) { DUYET.loi = loiVi(e); }
    DUYET.tai = false;
    if (APP.S.view === 'duyet') render();
  }
  V.duyet = () => {
    if (!sb || !LIVE.me) return `<div class="in pad"><div class="card ann"><h3>Cần đăng nhập</h3><p>Đăng nhập bằng Gmail để duyệt tài khoản anh chị em.</p><button class="btn mt" data-a="tkVao">Đăng nhập</button></div></div>`;
    if (!DUYET.ds && !DUYET.tai) taiDs();
    const ds = DUYET.ds || [];
    const cho = ds.filter((u) => u.trang_thai === 'cho_duyet'), con = ds.filter((u) => u.trang_thai !== 'cho_duyet');
    const chon = (u) => `<select data-vt="${u.id}" aria-label="Vai trò">${Object.keys(VT).map((k) => `<option value="${k}"${(u.vai_tro || 'ctv') === k ? ' selected' : ''}>${VT[k]}</option>`).join('')}</select>`;
    const ADMIN = 'sodovungtrungtam@gmail.com';
    const the = (u) => u.gmail === ADMIN ? `<div class="card"><div class="row"><b>${esc(u.ho_ten || 'Admin Sổ Đỏ')}</b><span class="tag r">👑 Admin</span></div><div class="mut sm">${esc(u.gmail)} · Toàn quyền, không ai đổi được</div></div>` : `<div class="card"><div class="row"><b>${esc(u.ho_ten || '(chưa điền tên)')}</b><span class="tag ${u.trang_thai === 'hoat_dong' ? 'k' : u.trang_thai === 'cho_duyet' ? 'y' : 'r'}">${TT[u.trang_thai] || u.trang_thai}</span></div>
      <div class="mut sm">${esc(u.gmail || '')}${u.sdt ? ' · ' + esc(u.sdt) : ''}${u.phong ? ' · Phòng ' + esc(u.phong) : ''}</div>
      <div class="mut sm">📱 ${(DUYET.may || {})[u.id] ? esc(DUYET.may[u.id].ten_may || 'Thiết bị') + ' · từ ' + new Date(DUYET.may[u.id].gan_luc).toLocaleDateString('vi-VN') : 'Chưa giữ máy nào'}</div>
      <div class="row g8">${chon(u)}${u.trang_thai !== 'hoat_dong' ? `<button class="btn" data-a="dtDuyet" data-id="${u.id}" data-k="hoat_dong">Duyệt</button>` : `<button class="btn g" data-a="dtDuyet" data-id="${u.id}" data-k="hoat_dong">Lưu vai trò</button>`}${u.id !== LIVE.me.id ? (u.trang_thai === 'cho_duyet' ? `<button class="btn g" data-a="dtDuyet" data-id="${u.id}" data-k="tu_choi">Từ chối</button>` : u.trang_thai === 'hoat_dong' ? `<button class="btn g" data-a="dtDuyet" data-id="${u.id}" data-k="tam_ngung">Tạm ngưng</button>` : '') : ''}</div>
      <div class="row g8"><select data-phg="${u.id}" aria-label="Phòng"><option value="">— Chưa chọn phòng —</option>${APP.PH.map((p) => `<option${String(p.p).trim().toLowerCase() === String(u.phong || '').trim().toLowerCase() ? ' selected' : ''}>${esc(p.p)}</option>`).join('')}${u.phong && !APP.PH.some((p) => String(p.p).trim().toLowerCase() === String(u.phong).trim().toLowerCase()) ? `<option selected>${esc(u.phong)}</option>` : ''}</select><button class="btn g" data-a="dtPhong" data-id="${u.id}">Lưu phòng</button></div>
      ${u.id !== LIVE.me.id ? `<div class="row g8">${(DUYET.may || {})[u.id] ? `<button class="mini" data-a="dtReset" data-id="${u.id}">🔄 Reset đăng nhập</button>` : ''}<button class="mini" data-a="dtMoKhoa" data-id="${esc(u.gmail || '')}">🔓 Mở khóa nhập mã</button></div>` : ''}</div>`;
    return `<div class="in pad">${DUYET.loi ? `<div class="card ann">${esc(DUYET.loi)}</div>` : ''}
      <div class="row"><h2>Chờ duyệt (${cho.length})</h2><button class="mini" data-a="dtTai">↻ Tải lại</button></div>
      <div class="list">${cho.map(the).join('') || `<div class="card mut">${DUYET.tai ? 'Đang tải…' : 'Không có ai đang chờ duyệt.'}</div>`}</div>
      <h2>Anh chị em trong vùng (${con.length})</h2><div class="list">${con.map(the).join('')}</div></div>`;
  };
  Object.assign(ACT, {
    dtTai: () => { DUYET.ds = null; render(); },
    dtPhong: async (id) => {
      const v = (document.querySelector(`[data-phg="${id}"]`) || {}).value || '';
      const { error } = await sb.rpc('dat_phong_nguoi', { p_id: id, p_phong: v });
      if (error) { toast(loiVi(error)); return; }
      const u = (VUNG.nhanSu || []).find((x) => x.id === id); if (u) { u.phong = v; tinhPhong(); }
      if (LIVE.me && LIVE.me.id === id) LIVE.me.phong = v;
      toast(v ? 'Đã xếp vào phòng ' + v : 'Đã bỏ phòng'); DUYET.ds = null; render();
    },
    dtDuyet: async (id, b) => {
      const vt = (document.querySelector(`[data-vt="${id}"]`) || {}).value || 'ctv';
      const { error } = await sb.rpc('duyet_nguoi_dung', { p_id: id, p_vai_tro: vt, p_trang_thai: b.dataset.k });
      if (error) { toast(loiVi(error)); return; }
      toast(b.dataset.k === 'hoat_dong' ? 'Đã duyệt · ' + VT[vt] : 'Đã cập nhật');
      DUYET.ds = null; render();
    },
    dtReset: async (id) => {
      const { error } = await sb.rpc('reset_thiet_bi', { p_id: id });
      if (error) { toast(loiVi(error)); return; }
      toast('Đã reset, người này đăng nhập được trên máy mới'); DUYET.ds = null; render();
    },
    dtMoKhoa: async (gmail) => {
      const { error } = await sb.rpc('mo_khoa_dang_nhap', { p_gmail: gmail });
      toast(error ? loiVi(error) : 'Đã mở khóa nhập mã cho ' + gmail);
    }
  });

  /* ---------- Lọc nhà Đại Thế Kỷ (trạm dtk-tim-nha) ---------- */
  /* Bộ lọc mang y chang app Hoa Vinh City (v30 → v215): ô tìm thông minh + gợi ý, Phân khúc, nhiều Quận,
     Quận → Phường, Diện tích, Đặc điểm, Hướng, Nhãn, thanh giá kéo 2 đầu, Xoá lọc / Tìm kiếm. */
  /* Giá 0 – 10.000 tỷ (Di 20/12/2026): dưới 20 tỷ bước 0,1 tỷ, từ 20 tỷ trở lên bước 5 tỷ */
  const DL_GIA = (() => { const a = []; for (let i = 0; i <= 200; i++) a.push(i / 10); for (let v = 25; v <= 10000; v += 5) a.push(v); return a; })();
  const DLI0 = 0, DLI1 = DL_GIA.length - 1;
  const DL_PHAM_VI = 'Kho Sổ Đỏ: nhà ĐTK đăng từ 01/01/2026 · giá 0 – 10.000 tỷ · trong Vùng Trung Tâm (Q1, Q3, Q5, Q10, Q11, Tân Bình)';
  const DL_HUONG = [['dong', 'Đông'], ['tay', 'Tây'], ['nam', 'Nam'], ['bac', 'Bắc'], ['dong bac', 'Đông Bắc'], ['dong nam', 'Đông Nam'], ['tay bac', 'Tây Bắc'], ['tay nam', 'Tây Nam']].map(([id, name]) => ({ id, name }));
  const fMoi = () => ({ kw: '', seg: '', dm: [], d1: '', wd: [], area: '', attr: '', hg: [], label: '', pi0: DLI0, pi1: DLI1, sort: '' });
  const DL = (window.SODO_DTK = { mo: true, f: fMoi(), tc: null, tcLoi: '', list: [], total: null, hieu: '', next: 0, het: true, tai: false, loi: '', tim: false, ct: null, size: 20 });

  async function tram(body) {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(SB_URL + '/functions/v1/dtk-tim-nha', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + ((session && session.access_token) || SB_KEY) },
      body: JSON.stringify(body)
    });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 404) throw new Error('Trạm lọc nhà ĐTK chưa được cài trên Supabase Sổ Đỏ.');
    if (!r.ok || (j && j.loi)) { const e = new Error((j && j.loi) || 'Trạm ĐTK lỗi (' + r.status + ')'); e.status = r.status; throw e; }
    return j;
  }
  const field = (v) => v == null ? '' : typeof v === 'object' ? (v.value != null ? v.value + (v.unit ? ' ' + v.unit : '') : v.name || v.title || v.text || '') : '' + v;
  const anhUrl = (im, lon) => !im ? '' : typeof im === 'string' ? im : lon ? (im.image || im.medium || im.big || im.url || im.thumb || '') : (im.thumb || im.medium || im.image || im.url || '');
  const ms = (t) => { if (t == null || t === '') return 0; if (typeof t === 'number' || /^\d+$/.test(String(t))) { const n = +t; return n < 1e12 ? n * 1000 : n; } const x = Date.parse(t); return isNaN(x) ? 0 : x; };
  const ago = (t) => { const x = ms(t); if (!x) return ''; const d = new Date(x), p = (n) => String(n).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const giaTy = (it) => { const p = it && it.price; if (!p) return ''; const tr = typeof p === 'object' ? Number(p.absolute != null ? p.absolute : (Number(p.value) || 0) * (Number(p.unit) === 2 ? 1 : 1e3)) : Number(p); return tr > 0 ? (+(tr / 1e3).toFixed(2)).toLocaleString('vi-VN') + ' tỷ' : ''; };
  const dsQuan = () => { const T = (DL.tc && DL.tc.tinh) || [], nhieu = T.length > 1, o = []; for (const t of T) for (const q of t.quan || []) o.push({ id: String(q.id), name: q.name + (nhieu ? ' · ' + String(t.name).replace(/^TP\s*/, '') : ''), tinh: t.id, phuong: q.phuong || [] }); return o; };
  const tenQuan = (id) => ((dsQuan().find((q) => q.id === String(id)) || {}).name || '').split(' · ')[0];
  const tcTen = (kind, v) => { const o = ((DL.tc || {})[kind] || []).find((x) => String(x.value) === String(v)); return o ? o.title : ''; };
  const giaTxt = (i) => (+DL_GIA[i].toFixed(1)).toLocaleString('vi-VN') + ' tỷ';
  const giaIdx = (ty) => { let b = 0; DL_GIA.forEach((v, i) => { if (Math.abs(v - ty) < Math.abs(DL_GIA[b] - ty)) b = i; }); return b; };
  const sortI = (f, tc) => { const L = (tc && tc.sort) || []; if (f.sort !== '' && f.sort != null && L[+f.sort]) return +f.sort; const i = L.findIndex((o) => o.field === 'created' && String(o.value).toLowerCase() === 'desc'); return i >= 0 ? i : 0; };
  const ngayDang = (it) => it.created || it.created_at || it.createdAt || it.published || it.modified || '';
  const ttTin = (it) => String((it && it.transfer_title) || tcTen('transfer_status', it && it.transfer_status) || '').trim();
  const ttLoai = (t) => { const k = String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(); return /coc/.test(k) ? 'coc' : /da ban|dung|ngung|het|da chot/.test(k) ? 'xong' : 'manh'; };
  const timGi = (f) => { const H = (f.hg || []).map((id) => (DL_HUONG.find((x) => x.id === id) || {}).name).filter(Boolean); return [String(f.kw || '').trim(), H.length ? 'hướng ' + H.join('/') : ''].filter(Boolean).join(' · '); };
  function segGia(f) {
    const s = ((DL.tc && DL.tc.segment) || []).find((x) => String(x.value) === String(f.seg));
    if (!s || !s.name) { f.pi0 = DLI0; f.pi1 = DLI1; return; }
    const p = String(s.name).split('-').map(Number);
    f.pi0 = Number.isFinite(p[0]) ? giaIdx(p[0] / 1000) : DLI0; f.pi1 = Number.isFinite(p[1]) && p[1] > 0 ? giaIdx(p[1] / 1000) : DLI1;
    f.pi0 = Math.max(DLI0, Math.min(DLI1, f.pi0)); f.pi1 = Math.max(f.pi0, Math.min(DLI1, f.pi1));
  }

  async function taiTc() {
    if (DL.tc || DL.tcTai) return;
    DL.tcTai = true;
    try { DL.tc = await tram({ viec: 'tuy_chon' }); DL.tcLoi = ''; } catch (e) { DL.tcLoi = e.message; }
    DL.tcTai = false;
    if (APP.S.view === 'dtk' || APP.S.view === 'loc') render();
  }
  const veLai = () => { const y = window.scrollY; render(); if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); };
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.dl; if (!k) return; const f = DL.f;
    if (k === 'pi0' || k === 'pi1') {
      let v = +e.target.value; if (k === 'pi0' && v > f.pi1) { v = f.pi1; e.target.value = v; } if (k === 'pi1' && v < f.pi0) { v = f.pi0; e.target.value = v; }
      f[k] = v; const o = document.getElementById('dlGia'); if (o) o.textContent = giaTxt(f.pi0) + ' – ' + giaTxt(f.pi1);
    } else if (k === 'kw') f.kw = e.target.value;
  });
  document.addEventListener('change', (e) => {
    const k = e.target.dataset && e.target.dataset.dl; if (!k || k === 'kw' || k === 'pi0' || k === 'pi1') return; const f = DL.f;
    f[k] = e.target.value;
    if (k === 'd1') { f.wd = []; if (f.d1) f.dm = []; }
    if (k === 'seg') segGia(f);
    if (k === 'sort' && DL.tim) { timDtk(false); return; }
    veLai();
  });
  document.addEventListener('click', (e) => { document.querySelectorAll('details.dlm[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && DL.ct) { DL.ct = null; render(); }
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.dl === 'kw') { e.preventDefault(); DL.f.kw = e.target.value; e.target.blur(); timDtk(false); }
  });
  function body(off) {
    const f = DL.f, tc = DL.tc || {}, Q = dsQuan();
    let district = [], province = null;
    if (f.d1) { const q = Q.find((x) => x.id === String(f.d1)); if (q) { district = [q.id]; province = q.tinh; } }
    else if (f.dm.length) { district = f.dm.slice(); const q = Q.find((x) => x.id === String(f.dm[0])); if (q) province = q.tinh; }
    let area; if (f.area) { const a = (tc.area || []).find((x) => String(x.value) === String(f.area)); if (a && a.name) { const p = String(a.name).split('-'); area = { from: parseInt(p[0]) || 0, to: parseInt(p[1]) || null }; } }
    const i0 = Math.max(DLI0, f.pi0), i1 = Math.min(DLI1, f.pi1);
    const price = i0 > DLI0 || i1 < DLI1 ? { from: Math.round(DL_GIA[i0] * 1000), to: Math.round(DL_GIA[Math.max(i0, i1)] * 1000) } : undefined;
    const s = (tc.sort || [])[sortI(f, tc)];
    const segV = f.seg !== '' ? ((tc.segment || []).find((x) => String(x.value) === String(f.seg)) || {}).value : undefined;
    return {
      size: DL.size, offset: off || 0, keyword: f.kw || '', thong_minh: f.kw || '', sorts: s ? { [s.field]: s.value } : undefined,
      location: { province, district, ward: f.d1 ? f.wd.slice() : [] }, area, price, segment: segV,
      attribute: f.attr ? (isNaN(+f.attr) ? f.attr : +f.attr) : undefined, approval_house_label: f.label || undefined, huong: f.hg.slice()
    };
  }
  async function timDtk(them) {
    if (DL.tai) return;
    if (!them) { DL.list = []; DL.total = null; DL.hieu = ''; DL.next = 0; DL.het = true; DL.timGi = timGi(DL.f); }
    DL.tai = true; DL.loi = ''; DL.tim = true; DL.t0 = Date.now(); dongHo(true); veLai();
    if (!them) setTimeout(() => { const e = document.getElementById('dlKq'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    try {
      const b = body(them ? DL.next : 0);
      let j;
      try { j = await tram(Object.assign({ viec: 'tim' }, b)); }
      catch (e1) {
        if (e1.status === 401 || !b.location.district.length) throw e1;
        /* ĐTK chưa nhận lọc theo mã quận → tìm theo tên quận/phường (giống Hoa Vinh) */
        const Q = dsQuan(), ten = b.location.district.map((id) => tenQuan(id)).filter(Boolean);
        const P = (Q.find((x) => x.id === String(DL.f.d1)) || {}).phuong || [];
        const tp = b.location.ward.map((id) => (P.find((w) => String(w.id) === String(id)) || {}).name).filter(Boolean);
        const b2 = Object.assign({ viec: 'tim' }, b, { keyword: [b.keyword, tp.join(' ') || ten.join(' ')].filter(Boolean).join(' ') }); delete b2.location;
        j = await tram(b2);
      }
      const d = (j && j.detail) || {};
      const L = Array.isArray(d.data) ? d.data : [];
      if (!them) DL.hieu = d.hieu || '';
      DL.list = them ? DL.list.concat(L) : L;
      DL.total = d.total != null ? d.total : null; DL.du = d.du;
      DL.next = d.next_offset != null ? d.next_offset : DL.list.length;
      DL.het = d.het != null ? !!d.het : (DL.total != null && DL.list.length >= DL.total);
    } catch (e) { DL.loi = e.message; }
    DL.tai = false; dongHo(false); veLai();
  }
  const buoc = (g) => g < 2 ? ['🤖', 'Đang hiểu yêu cầu của bạn…'] : g < 6 ? ['📥', 'Đang lấy tin mới nhất từ Đại Thế Kỷ…'] : g < 25 ? ['🔎', 'Đang đọc từng tin để lọc đúng căn…'] : ['⏳', 'Sắp xong rồi, nhiều tin quá nên hơi lâu xíu…'];
  let dhT = null;
  function dongHo(on) {
    clearInterval(dhT); dhT = null; if (!on) return;
    dhT = setInterval(() => {
      const el = document.getElementById('dlTt'); if (!DL.tai) { clearInterval(dhT); dhT = null; return; } if (!el) return;
      const g = Math.floor((Date.now() - DL.t0) / 1000), [ic, tx] = buoc(g);
      el.querySelector('.dltt-ic').textContent = ic; el.querySelector('.dltt-tx').textContent = tx; el.querySelector('.dltt-s').textContent = g + ' giây';
      el.querySelectorAll('.dltt-b li').forEach((li, i) => { li.className = g >= [2, 6, 1e9][i] ? 'xong' : g >= [0, 2, 6][i] ? 'dang' : ''; });
    }, 500);
  }
  function trangThai() {
    const g = Math.floor((Date.now() - (DL.t0 || Date.now())) / 1000), [ic, tx] = buoc(g), st = (i) => g >= [2, 6, 1e9][i] ? 'xong' : g >= [0, 2, 6][i] ? 'dang' : '';
    return `<div class="card dltt mt" id="dlTt" role="status" aria-live="polite"><div class="dltt-h"><span class="dltt-ic">${ic}</span><div style="flex:1"><b class="dltt-tx">${tx}</b>${DL.timGi ? `<div class="mut sm">Đang tìm: ${esc(DL.timGi)}</div>` : ''}</div><span class="dltt-s">${g} giây</span></div>
      <div class="dltt-bar"><i></i></div><ol class="dltt-b"><li class="${st(0)}">Hiểu yêu cầu</li><li class="${st(1)}">Lấy tin Đại Thế Kỷ</li><li class="${st(2)}">Lọc đúng căn</li></ol>
      <p class="mut sm" style="margin:8px 0 0">Lần tìm đầu có thể mất 20 đến 40 giây. Bạn cứ để màn hình mở nha.</p></div>`;
  }
  const sel = (k, ph, opts, cur) => `<select data-dl="${k}" aria-label="${ph}"><option value="">${ph}</option>${opts.map((o) => `<option value="${esc(String(o.value))}"${String(cur) === String(o.value) ? ' selected' : ''}>${esc(o.title)}</option>`).join('')}</select>`;
  const multiTxt = (opts, cur, ph) => { const n = cur.length; return n ? opts.filter((o) => cur.includes(String(o.id))).map((o) => o.name).slice(0, 2).join(', ') + (n > 2 ? ' +' + (n - 2) : '') : ph; };
  const multi = (k, ph, opts, cur, dis) => { cur = (cur || []).map(String); return `<details class="dlm${dis ? ' dis' : ''}" data-k="${k}"><summary data-ph="${esc(ph)}">${esc(multiTxt(opts, cur, ph))}</summary><div class="dlmb">${opts.length ? opts.map((o) => `<label><input type="checkbox" data-a="dlTog" data-id="${k}:${esc(String(o.id))}"${cur.includes(String(o.id)) ? ' checked' : ''}> ${esc(o.name)}</label>`).join('') : '<div class="mut sm">Chưa có danh sách</div>'}</div></details>`; };

  function phanForm() {
    const f = DL.f, tc = DL.tc;
    const head = `<button class="dlhead" data-a="dlOpen"><span>🔎 <b>Lọc nhà Đại Thế Kỷ</b><small>Gõ thông số như nói chuyện · Hướng · Quận · Giá…</small></span><b>${DL.mo ? '▲' : '▼'}</b></button>`;
    if (!DL.mo) return `<div class="card dlcard">${head}</div>`;
    if (!tc) return `<div class="card dlcard">${head}<p class="mut sm" style="padding:0 14px 14px">${DL.tcLoi ? '⚠️ ' + esc(DL.tcLoi) + ` <button class="lk2" data-a="dlTaiTc">Thử lại</button>` : '⏳ Đang lấy bộ lọc từ Đại Thế Kỷ…'}</p></div>`;
    const Q = dsQuan(), q1 = Q.find((x) => x.id === String(f.d1)), P = q1 ? q1.phuong : [];
    const pv = (tc.pham_vi && tc.pham_vi.ghi_chu) || DL_PHAM_VI;
    return `<div class="card dlcard">${head}<div class="dlbody">
      <div class="dltm"><span aria-hidden="true">✨</span><input data-dl="kw" enterkeyhint="search" value="${esc(f.kw)}" placeholder="Tìm thông minh: 4 phòng ngủ, 5 tầng, hẻm xe hơi…" aria-label="Tìm kiếm thông số nhà, gõ tự nhiên"></div>
      <div class="dlgy">${['4 phòng ngủ', '5 tầng', 'hẻm xe hơi', 'ngang trên 5m', 'dưới 7 tỷ'].map((x) => `<button type="button" data-a="dlGoiY" data-id="${x}">${x}</button>`).join('')}</div>
      <div class="grid2">${sel('seg', 'Phân khúc', tc.segment || [], f.seg)}${multi('dm', 'Tìm nhiều Quận/Huyện', Q, f.dm, !!f.d1)}</div>
      <div class="grid2">${sel('d1', 'Quận/Huyện', Q.map((q) => ({ value: q.id, title: q.name })), f.d1)}${multi('wd', q1 ? 'Xã/Phường' : 'Chọn Quận trước', P, f.wd, !q1)}</div>
      <div class="grid2">${sel('area', 'Diện tích', tc.area || [], f.area)}${sel('attr', 'Đặc điểm', tc.attribute || [], f.attr)}</div>
      <div class="grid2">${multi('hg', '🧭 Hướng', DL_HUONG, f.hg)}${sel('label', 'Nhãn', tc.label || [], f.label)}</div>
      <div><div class="mut sm" style="margin-bottom:4px">📌 ${esc(pv)}</div><div class="mut sm">Giá: <b id="dlGia" class="dlxanh">${giaTxt(f.pi0)} – ${giaTxt(f.pi1)}</b></div>
        <div class="dlrange"><input type="range" min="${DLI0}" max="${DLI1}" step="1" value="${f.pi0}" data-dl="pi0" aria-label="Giá từ"><input type="range" min="${DLI0}" max="${DLI1}" step="1" value="${f.pi1}" data-dl="pi1" aria-label="Giá đến"></div>
        <div class="dlgb"><span>Từ <button type="button" data-a="dlGiaB" data-id="pi0:-1" aria-label="Giảm giá từ">−</button><button type="button" data-a="dlGiaB" data-id="pi0:1" aria-label="Tăng giá từ">+</button></span><span>Đến <button type="button" data-a="dlGiaB" data-id="pi1:-1" aria-label="Giảm giá đến">−</button><button type="button" data-a="dlGiaB" data-id="pi1:1" aria-label="Tăng giá đến">+</button></span></div></div>
      <div class="grid2"><button type="button" class="btn g" data-a="dlXoa">Xoá lọc</button><button type="button" class="btn dlxanhbg" data-a="dlTim"${DL.tai ? ' disabled' : ''}>${DL.tai ? '⏳ Đang tìm…' : '🔍 Tìm kiếm'}</button></div>
    </div></div>`;
  }
  function phanKq() {
    if (!DL.tim) return '';
    if (DL.tai && !DL.list.length) return `<div id="dlKq"></div>` + trangThai();
    const tc = DL.tc || {}, s = tc.sort || [];
    const so = DL.total != null ? Number(DL.total).toLocaleString('vi-VN') + (DL.du === false ? '+' : '') : DL.list.length + (DL.het ? '' : '+');
    const head = `<div class="card dlres mt" id="dlKq"><div><b class="dlso">${so}</b><div class="mut sm">căn từ Đại Thế Kỷ</div>${DL.hieu ? `<div class="dlhieu">🤖 Đã hiểu: <b>${esc(DL.hieu)}</b></div>` : ''}</div>${s.length ? `<select data-dl="sort" aria-label="Sắp xếp" style="width:auto">${s.map((o, i) => `<option value="${i}"${sortI(DL.f, tc) === i ? ' selected' : ''}>${esc(o.title)}</option>`).join('')}</select>` : ''}</div>`;
    if (DL.loi) return head + `<div class="card ann mt">${esc(DL.loi)}</div><button class="btn g mt" style="width:100%" data-a="dlTim">Thử lại</button>`;
    if (!DL.list.length) return head + `<p class="mut sm">Không có căn nào khớp bộ lọc, thử bỏ bớt điều kiện nha.${DL.hieu ? ' Lưu ý: chỉ hiện căn mà tin đăng có ghi rõ thông số bạn tìm.' : ''}</p>`;
    const sf = (s[sortI(DL.f, tc)] || {}).field;
    return head + DL.list.map((it, i) => {
      const img = anhUrl(Array.isArray(it.images) && it.images[0]), c = ngayDang(it);
      const moi = it.newly === true || it.newly === 1 || (ms(c) && Date.now() - ms(c) < 864e5);
      const mo = String(it.description || '').replace(/\s+/g, ' ').trim(), tt = field(it.title) || 'Tin nhà';
      const pub = sf === 'published' && ms(it.published) - ms(c) > 864e5 ? 'Cập nhật ' + ago(it.published) : '';
      const meta = [['💰', giaTy(it)], ['📐', it.area ? field(it.area) + ' m²' : ''], ['📍', tenQuan((it.location || {}).district)], ['🛒', tcTen('label', it.approval_house_label)], ['📅', ago(c)], ['🔄', pub]].filter((x) => x[1] && String(x[1]).trim() && String(x[1]).trim() !== '0');
      const ttg = ttTin(it);
      return `<div class="card dlit mt">${moi ? '<b class="dlnew">NEW</b>' : ''}<button class="dlt" data-a="dlCt" data-id="${i}">${esc(tt)}</button>${mo && mo !== tt ? `<p class="dlmo">${esc(mo.slice(0, 180))}</p>` : ''}
        <div class="dlrow">${img ? `<button class="dlimg" data-a="dlCt" data-id="${i}" aria-label="Xem chi tiết"><img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>` : ''}<div class="dlmeta">${meta.map((m) => `<div><span>${m[0]}</span>${esc(String(m[1]))}</div>`).join('')}${ttg ? `<div><span>🏷️</span><b class="dltag ${ttLoai(ttg)}">${esc(ttg)}</b></div>` : ''}</div></div>
        <div class="grid2 mt"><button class="btn g" data-a="dlCt" data-id="${i}">📄 Xem chi tiết</button>${nutGio(it, 'dlGio', i)}</div></div>`;
    }).join('') + (!DL.het ? `<button class="btn g mt" style="width:100%" data-a="dlThem"${DL.tai ? ' disabled' : ''}>${DL.tai ? 'Đang tải…' : 'Xem thêm ' + DL.size + ' căn'}</button>` : '');
  }

  V.dtk = () => {
    if (!sb) return `<div class="in pad"><div class="card ann"><h3>Chưa nối Supabase</h3><p>Lọc nhà ĐTK cần kết nối Supabase của Sổ Đỏ.</p></div></div>`;
    if (!LIVE.me || LIVE.me.trang_thai !== 'hoat_dong') return `<div class="in pad"><div class="card ann"><h3>Cần đăng nhập Sổ Đỏ</h3><p>Lọc nhà Đại Thế Kỷ dùng tài khoản ĐTK chung của vùng, nên chỉ anh chị em đã được duyệt mới dùng được.</p><button class="btn mt" data-a="tkVao">Đăng nhập bằng Gmail</button></div></div>`;
    taiTc();
    return `<div class="in pad hvloc">${phanForm()}${phanKq()}</div>${DL.ct ? veCt() : ''}`;
  };

  /* ---------- Chi tiết nhà: y chang app Hoa Vinh City (bỏ Địa chỉ, Đăng bài MXH, lời dặn Zalo theo ý Di) ---------- */
  const HUONG169=/(đông|tây|nam|bắc)/i,THIEU169=/^\s*(?:hiện\s*)?(?:không|chưa|đang)\s*(?:được\s*)?(?:ghi|rõ|có thông tin|có dữ liệu|đề cập|nêu|cập nhật|xác định|biết)/i;
  function so169(bk){const t=String(bk&&bk.title||'').replace(/^\s*\([^)]*\)\s*/,'');const m=t.match(/^\s*(?:số\s*)?(\d[0-9A-Za-z\/.\-]*)(?=[\s,(]|$)/iu);if(!m)return [];const g=m[1].replace(/[.\-\/]+$/,'');return [...new Set([g,g.replace(/\./g,'/'),g.replace(/\//g,'.')])]}
  function sach169(t,bk){try{t=String(t||'');if(!t.trim())return t;const esc169=x=>x.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&');
   const nums=bk?so169(bk):[];const duong=String(bk&&bk.location&&bk.location.street||'').replace(/^(mặt phố|mặt tiền|đường|hẻm)\s+/i,'').trim();
   const ls=t.split('\n').filter(l=>{const i=l.indexOf(':');if(i<=0)return true;const ten=l.slice(0,i),gt=l.slice(i+1);
    if(/🧭|hướng\s*$/i.test(ten)&&(!HUONG169.test(gt)||THIEU169.test(gt)))return false;if(ten.length<40&&THIEU169.test(gt))return false;return true});
   const k=ls.findIndex(l=>/📍|^\W*khu vực/i.test(l));
   if(k>=0){const l=ls[k],i=l.indexOf(':');if(i>0){let gt=l.slice(i+1);
    for(const n of nums)gt=gt.replace(new RegExp('(?:số\\s*(?:nhà\\s*)?)?(?<![\\d.,/])'+esc169(n)+'(?![\\d.,/]*\\d)','gi'),' ');
    gt=gt.replace(/(?:số\s*nhà|hẻm|hxh|ngõ|kiệt)\s*\d[\d\/.\-a-z]*/gi,' ').replace(/(?<![\p{L}\d])\d+[a-z]?(?:[.\/\-]\d+[a-z]?)+(?!\d)/giu,' ').replace(/^\s*\d+[a-z]?\s+(?=\p{Lu})/u,' ');
    if(duong)gt=gt.replace(new RegExp('(?:đường\\s+)?'+esc169(duong)+'\\s*,?','gi'),' ');
    gt=gt.replace(/\s*,\s*(,\s*)+/g,', ').replace(/^[\s,]+|[\s,]+$/g,'').replace(/\s{2,}/g,' ');
    ls[k]=l.slice(0,i+1)+' '+gt}}
   let out=ls.join('\n');
   if(duong)for(const n of nums)out=out.replace(new RegExp('(?:số\\s*(?:nhà\\s*)?)?(?<![\\d.,/])'+esc169(n)+'\\s+(?=(?:đường\\s+)?'+esc169(duong)+')','gi'),'');
   return out.replace(/\n{3,}/g,'\n\n')}catch(e){return t}}
  function dlDep(t){t=String(t||'').replace(/\\r\\n|\\n|\\r/g,'\n').replace(/\\t/g,' ').replace(/\r/g,'').trim();if(!t)return t;
   if((t.match(/\n/g)||[]).length<3){t=t.replace(/[ \t]*(?:[.;,]\s*)?(?=(?:\p{Extended_Pictographic}|[\u2600-\u27BF])\uFE0F?\s*[A-ZĐÀ-Ỹa-zđà-ỹ0-9])/gu,(m,o)=>o===0?'':'\n').replace(/\n\s*\n/g,'\n')}
   return t.replace(/^([^\n]+)\n(?!\n)/,'$1\n\n').replace(/\n{3,}/g,'\n\n')}
  function dlUser(it){const o=it.owner&&typeof it.owner==='object'?it.owner:{};const u=Object.assign({},o,it.user||{});if(!u.full_name)u.full_name=o.full_name||o.name||o.fullname||'';if(!u.avatar)u.avatar=(typeof it.avatar==='string'?it.avatar:(it.avatar&&it.avatar.url))||o.avatar||'';return u}
  function dlFb(bk){const u=dlUser(bk);const t=String(bk.description||'')+'\n'+String(bk.title||'');let link=u.facebook||'';const m=t.match(/https?:\/\/(?:www\.|m\.)?(?:facebook\.com|fb\.com|fb\.me)\/[^\s)]+/i);if(!link&&m)link=m[0];
   const n=t.match(/facebook\s*[:：-]\s*([^\n]{2,60})/i);let ten=n?n[1].replace(/https?:\/\/\S+/,'').trim():'';if(/^https?:/i.test(ten))ten='';
   if(link&&!/^https?:/i.test(link))link='https://facebook.com/'+link.replace(/^@/,'');return {link,ten}}
  function dlZalo(bk){const u=dlUser(bk);const t=String(bk.description||'');const m=t.match(/zalo[^\d\n]{0,12}((?:\+?84|0)(?:[\s.]?\d){8,10})/i);const p=(u.phone||'')||(m?m[1]:'');return String(p).replace(/[^\d+]/g,'')}
  function veCt() {
    const c = DL.ct, bk = c.bk || c.it || {}, u = dlUser(bk);
    const imgs = (Array.isArray(bk.images) ? bk.images : []).map((im, i) => ({ im, i, ok: !c.hn || c.hn[i] !== false }));
    const nha = imgs.filter((x) => x.ok), an = imgs.length - nha.length;
    const fb = dlFb(bk), zl = dlZalo(bk), goc = [field(bk.title), bk.description].filter(Boolean).join('\n\n');
    const nut = `${coGio(bk) ? '<div class="dlgio mt">✅ Đã có trong Giỏ hàng</div>' : '<button class="btn cg mt" style="width:100%" data-a="dlGioCt">🛒 Thêm vào Giỏ hàng</button>'}<div class="grid2 mt"><button class="btn cg" data-a="dlCopy">📋 Copy nội dung</button><button class="btn" data-a="dlVietLai"${c.viet ? ' disabled' : ''}>${c.viet ? '✨ AI đang viết…' : '✨ Tạo mới mô tả'}</button></div>
      <button class="btn dlzalo mt" style="width:100%" data-a="dlShare"${c.shDang ? ' disabled' : ''}>${dlNhanShare(c, nha.length)}</button>
      ${c.cu && c.cu.length > 1 ? `<p class="mut sm">Đã có ${c.cu.length} phiên bản mô tả. Bấm “Tạo mới” để AI viết thêm bản khác.</p>` : ''}`;
    const nd = c.tai ? `<p class="mut sm">✨ AI đang đọc tin, lọc nội dung và hình…</p>`
      : c.bai ? `<div class="dlnd">${esc(sach169(c.bai, bk))}</div>${nut}`
      : `<div class="card ann">${c.loi ? esc(c.loi) + '. ' : ''}Chưa có nội dung AI, đang hiện tin gốc.</div><div class="dlnd mt">${esc(goc)}</div>${nut}`;
    return `<div class="dlsheet" role="dialog" aria-modal="true" aria-label="Chi tiết nhà"><div class="dlbox hvloc">
      <div class="row"><h2 style="margin:0">🏠 Chi tiết nhà</h2><button class="back" data-a="dlDong" aria-label="Đóng">×</button></div>
      <b class="dlt mt" style="display:block">${esc(field(bk.title) || 'Tin nhà')}</b>
      <div class="kicker">Mô tả chi tiết · AI đã lọc</div>${nd}
      ${!c.tai && c.bai ? `<details class="mt"><summary class="mut sm">Xem tin gốc</summary><div class="dlnd mut">${esc(goc)}</div></details>` : ''}
      <div class="kicker">Hình ảnh nhà ${nha.length ? '(' + nha.length + ')' : ''}</div>
      ${c.tai ? '<p class="mut sm">⏳ Đang lọc hình…</p>' : nha.length ? `<div class="dlgal">${nha.map((x) => `<div><img src="${esc(anhUrl(x.im))}" alt="Hình nhà" loading="lazy" referrerpolicy="no-referrer" data-a="dlXem" data-id="${x.i}"><button data-a="dlTai" data-id="${x.i}" aria-label="Tải hình">⬇️</button></div>`).join('')}</div>${an ? `<p class="mut sm">Đã ẩn ${an} hình có số điện thoại, mặt tiền căn nhà hoặc mặt người.</p>` : ''}<button class="btn dlxanhbg mt" style="width:100%" data-a="dlTaiHet"${c.shDang ? ' disabled' : ''}>${dlNhanTai(c, nha.length)}</button>` : '<p class="mut sm">Tin này chưa có hình nhà.</p>'}
      <div class="kicker">Thông tin khác</div>
      <div class="dlkv"><div><span>Ngày đăng</span><b>${esc(ago(ngayDang(bk)))}</b></div></div>
      <div class="kicker">Người ký căn</div>
      <div class="dlnk">${u.avatar ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer">` : '<div class="dlav">👤</div>'}<div style="flex:1;min-width:0"><b>${esc(u.full_name || 'Chưa rõ tên')}</b>${u.dept ? `<div class="mut sm">🏢 ${esc(u.dept)}</div>` : ''}
        ${fb.link || fb.ten ? `<div class="mut sm">📘 ${fb.link ? `<a href="${esc(fb.link)}" target="_blank" rel="noopener">${esc(fb.ten || 'Facebook')}</a>` : esc(fb.ten)}</div>` : ''}
        ${zl ? `<div class="mut sm">💬 <a href="https://zalo.me/${esc(zl.replace(/^\+?84/, '0'))}" target="_blank" rel="noopener">Zalo ${esc(zl)}</a></div>` : ''}</div></div>
    </div></div>`;
  }

  /* ---------- Gửi hình / tải hình: bê nguyên code app Hoa Vinh City (v53 → v195) ---------- */
  function chepNgay(t){let ok=false;try{const e=document.createElement('textarea');e.value=t;e.setAttribute('readonly','');e.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';document.body.appendChild(e);e.focus();e.select();try{e.setSelectionRange(0,t.length)}catch(x){}ok=document.execCommand('copy');e.remove()}catch(x){}
   try{navigator.clipboard&&navigator.clipboard.writeText(t).catch(()=>{})}catch(x){}return ok}
  function copy(t){try{navigator.clipboard.writeText(t).then(()=>toast('Đã chép, dán vào Zalo hoặc Facebook nhé'),()=>toast('Máy chưa cho chép, giữ tay vào chữ để chép'))}catch(e){toast('Máy chưa cho chép')}}
  async function dlAnhTram(url){const {data:{session}}=await sb.auth.getSession();const r=await fetch(SB_URL+'/functions/v1/dtk-tim-nha',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY,Authorization:'Bearer '+((session&&session.access_token)||SB_KEY)},body:JSON.stringify({viec:'anh',url})});
   if(!r.ok||!(r.headers.get('content-type')||'').startsWith('image/'))throw new Error('Không tải được hình');return await r.blob()}
  /* Sổ Đỏ thêm: hình lỗi thì thử lại 1 lần (kho hình ĐTK hay chặn khi tải dồn) */
  async function dlBlob(url){try{return await dlBlob1(url)}catch(e){await new Promise(o=>setTimeout(o,700));return await dlBlob1(url)}}
  async function dlBlob1(url){try{const r=await fetch(url,{mode:'cors'});if(r.ok){const b=await r.blob();if(b.size)return b}}catch(e){}
   try{const b=await dlAnhTram(url);if(b instanceof Blob&&b.size)return b}catch(e){}
   if(/^https?:\/\//i.test(url)){try{const r=await fetch('https://wsrv.nl/?url='+encodeURIComponent(url)+'&w=1600&we&output=jpg&q=85',{mode:'cors'});
    if(r.ok&&/^image\//.test(r.headers.get('content-type')||'')){const b=await r.blob();if(b.size)return b}}catch(e){}}
   throw new Error('Không tải được hình')}
  async function dlNhe(b){try{if(!b||!/^image\//.test(b.type||'image/'))return null;const bm=await createImageBitmap(b);const k=Math.min(1,1280/Math.max(bm.width,bm.height));
   const cv=document.createElement('canvas');cv.width=Math.round(bm.width*k);cv.height=Math.round(bm.height*k);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);try{bm.close()}catch(e){}
   const o=await new Promise(ok=>cv.toBlob(ok,'image/jpeg',0.8));return o&&o.size?o:null}catch(e){return null}}
  async function dlChuanBi(c){if(c.shf&&c.shf.length)return c.shf;const bk=c.bk||c.it||{};
   const list=(bk.images||[]).map((im,i)=>({im,i})).filter(x=>!c.hn||c.hn[x.i]!==false).slice(0,60);if(!list.length)return [];
   c.shDang=true;render();const files=[];const ten=String(bk.id||'nha').slice(0,20);
   /* Sổ Đỏ thêm: tải 3 hình một lúc thay vì dồn hết */
   const hang=list.map((x,k)=>[x,k]);const mot=async(x,k)=>{try{const b=await dlBlob(anhUrl(x.im,true));const t=/^image\//.test(b.type)?b.type:'image/jpeg';const ext=(t.split('/')[1]||'jpg').replace('jpeg','jpg');
    const g=await dlNhe(b);files[k]=g?new File([g],`sodo-${ten}-${x.i+1}.jpg`,{type:'image/jpeg'}):new File([b],`sodo-${ten}-${x.i+1}.${ext}`,{type:t})}catch(e){}};
   await Promise.all([0,1,2].map(async()=>{while(hang.length){const [x,k]=hang.shift();await mot(x,k)}}));
   c.shDang=false;c.shf=files.filter(Boolean);c.shLoi195=!c.shf.length;c.shi=0;c.ti=0;c.lo=c.lo||Math.max(1,c.shf.length); /* Di 20/12: gửi hết tất cả hình trong 1 lần */render();return c.shf}
  const laIOS=()=>{try{return /iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}catch(e){return false}};
  function dlCoChiaSeTep(f){try{return !!(navigator.share&&navigator.canShare&&navigator.canShare({files:f.slice(0,1)}))}catch(e){return false}}
  async function dlGuiDot(c,key,text,tuDong){const f=c.shf;if((c[key]||0)>=f.length)c[key]=0;const i=c[key]||0,lo=c.lo||f.length;const dot=f.slice(i,i+lo);
   let d=text&&i===0?{files:dot,text}:{files:dot};try{if(!navigator.canShare(d))d={files:dot}}catch(e){d={files:dot}}
   try{await navigator.share(d)}catch(e){if(e&&e.name==='AbortError')return 'huy';if(tuDong){render();return 'cho'}
    if(lo>1&&dot.length>1){c.lo=Math.max(1,Math.floor(Math.min(lo,dot.length)/2));render();toast('Điện thoại chưa nhận '+dot.length+' hình một lúc. Bấm lại, app gửi '+c.lo+' hình mỗi đợt nhé')}
    else toast('Chưa mở được bảng chia sẻ ('+((e&&e.name)||'lỗi')+'), bấm lại nhé');return 'loi'}
   c[key]=i+dot.length;render();return c[key]<f.length?'con':'xong'}
  function dlLuu(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
  async function dlTaiNhieu(list){const c=DL.ct;const bk=(c&&(c.bk||c.it))||{};const ten=String(bk.id||'nha').slice(0,20);
   toast('⏳ Đang tải '+list.length+' hình…');const files=[];
   for(const x of list){try{const b=await dlBlob(anhUrl(x.im,true));const ext=(b.type.split('/')[1]||'jpg').replace('jpeg','jpg');files.push(new File([b],`sodo-${ten}-${x.i+1}.${ext}`,{type:b.type||'image/jpeg'}))}catch(e){}}
   if(!files.length){toast('Chưa tải được hình, thử lại sau nha');return}
   try{if(laIOS()&&navigator.canShare&&navigator.canShare({files})){await navigator.share({files});return}}catch(e){if(e&&e.name==='AbortError')return}
   files.forEach((f,k)=>setTimeout(()=>dlLuu(f,f.name),k*400));toast('Đã tải '+files.length+' hình về máy 📥')}
  function dlNhanTai(c,n){if(c.shDang)return '⏳ Đang chuẩn bị '+n+' hình…';const f=c.shf;if(!laIOS())return '⬇️ Tải tất cả '+n+' hình về máy';if(!f||!f.length||!c.taiSan)return '⬇️ Tải tất cả '+n+' hình về máy';
   const lo=c.lo||n,i=c.ti||0,con=f.length-i;if(con<=0)return '⬇️ Lưu lại '+f.length+' hình';const k=Math.min(lo,con);
   return f.length<=lo?'📥 Lưu '+f.length+' hình vào máy (bấm để mở)':(i===0?'📥 Lưu đợt 1 ('+k+'/'+f.length+' hình)':'📥 Lưu tiếp '+k+' hình (còn '+con+'/'+f.length+')')}
  function dlNhanShare(c,n){if(c.shDang)return '⏳ Đang chuẩn bị '+n+' hình…';const f=c.shf;if(!f||!f.length)return '📲 Copy nội dung + Gửi hình lên MXH';
   const lo=c.lo||n,i=c.shi||0,con=f.length-i;if(con<=0)return '📲 Copy nội dung + Gửi hình lên MXH';
   const k=Math.min(lo,con);if(f.length<=lo)return '📲 Copy nội dung + Gửi hình lên MXH';
   return i===0?'📲 Copy nội dung + Gửi hình lên MXH (đợt 1: '+k+'/'+f.length+' hình)':'📲 Gửi tiếp '+k+' hình (còn '+con+'/'+f.length+')'}
  const dlShare=async()=>{const c=DL.ct;if(!c||c.shDang)return;const text=baiCua(c);
   chepNgay(text);
   const daCo=!!(c.shf&&c.shf.length);const f=await dlChuanBi(c);
   if(!f.length){if(c.shLoi195){toast('Chưa tải được hình của căn này (kho hình ĐTK đang chặn). Bài viết đã chép sẵn, bấm lại sau ít phút nha');return}
    if(navigator.share){navigator.share({text}).catch(()=>{})}else copy(text);return}
   if(!dlCoChiaSeTep(f)){f.forEach((x,k)=>setTimeout(()=>dlLuu(x,x.name),k*400));toast('Máy chưa hỗ trợ gửi nhiều hình: đã tải '+f.length+' hình về máy và chép sẵn bài viết');return}
   const kq=await dlGuiDot(c,'shi','',!daCo);
   if(kq==='cho')toast('✅ '+f.length+' hình đã sẵn sàng. Bấm nút xanh lần nữa để mở Zalo nhé');
   else if(kq==='con')toast('Đã gửi '+c.shi+'/'+f.length+' hình. Bấm nút xanh để gửi tiếp vào cùng chỗ nhé');
   else if(kq==='xong'){render();toast('✅ Đã gửi hình. Mở khung chat vừa gửi, nhấn giữ ô Nhập tin nhắn → Dán bài viết nhé')}};
  const dlTaiHet=async()=>{const c=DL.ct;if(!c||c.shDang)return;const daCo=!!(c.shf&&c.shf.length);const f=await dlChuanBi(c);
   if(!f.length){toast('Chưa tải được hình, thử lại sau nha');return}
   if(!laIOS()||!dlCoChiaSeTep(f)){f.forEach((x,k)=>setTimeout(()=>dlLuu(x,x.name),k*400));toast('Đã tải '+f.length+' hình về máy 📥');return}
   c.taiSan=true;const kq=await dlGuiDot(c,'ti','',!daCo);
   if(kq==='cho')toast('✅ '+f.length+' hình đã sẵn sàng. Bấm nút xanh lá lần nữa, chọn “Lưu '+f.length+' hình ảnh” nhé');
   else if(kq==='con')toast('Đã lưu '+c.ti+'/'+f.length+' hình. Bấm tiếp để lưu phần còn lại nhé');
   else if(kq==='xong')toast('✅ Xong. Chọn “Lưu hình ảnh” trong bảng chia sẻ là hình vào Ảnh của máy nhé')};
  const baiCua = (c) => { const bk = c.bk || c.it || {}; return c.bai ? sach169(c.bai, bk) : [field(bk.title), bk.description].filter(Boolean).join('\n\n'); };

  Object.assign(ACT, {
    dlTim: () => timDtk(false),
    dlThem: () => timDtk(true),
    dlOpen: () => { DL.mo = !DL.mo; render(); },
    dlTaiTc: () => { DL.tcLoi = ''; taiTc(); render(); },
    dlXoa: () => { DL.f = fMoi(); DL.hieu = ''; DL.list = []; DL.total = null; DL.loi = ''; DL.tim = false; render(); },
    dlGoiY: (v) => { const f = DL.f, cu = String(f.kw || '').trim(); if (!cu.toLowerCase().includes(String(v).toLowerCase())) f.kw = cu ? cu + ', ' + v : v; veLai(); },
    dlGiaB: (v) => { const f = DL.f, [k, s] = String(v).split(':'); let x = Math.max(DLI0, Math.min(DLI1, f[k] + +s)); x = k === 'pi0' ? Math.min(x, f.pi1) : Math.max(x, f.pi0); f[k] = x; veLai(); },
    dlTog: (v, el) => {
      const i = v.indexOf(':'), k = v.slice(0, i), id = v.slice(i + 1), f = DL.f;
      f[k] = (f[k] || []).map(String); f[k] = f[k].includes(id) ? f[k].filter((y) => y !== id) : f[k].concat([id]);
      if (k === 'dm' && f.dm.length) f.d1 = '';
      const dt = el && el.closest('details'), sm = dt && dt.querySelector('summary');
      const opts = k === 'hg' ? DL_HUONG : k === 'dm' ? dsQuan() : ((dsQuan().find((x) => x.id === String(f.d1)) || {}).phuong || []);
      if (sm) sm.textContent = multiTxt(opts, f[k], sm.dataset.ph);
    },
    dlDong: () => { DL.ct = null; render(); },
    dlCt: async (i) => {
      const it = DL.list[+i]; if (!it) return;
      const c = (DL.ct = { it, bk: it, tai: true, loi: '', bai: '', hn: null, cu: [] }); render();
      try {
        const r = await tram({ viec: 'chi_tiet', id: it.id || it._id });
        if (DL.ct !== c) return;
        c.bk = Object.assign({}, it, (r && r.bk) || {}); c.bai = dlDep((r && r.bai_ai) || ''); c.hn = r && r.hinh_nha;
      } catch (e) { c.loi = e.message; }
      c.tai = false; if (DL.ct === c) render();
    },
    dlVietLai: async () => {
      const c = DL.ct; if (!c || c.viet) return;
      const bk = c.bk || c.it || {};
      c.cu = c.cu.length ? c.cu : [c.bai || [field(bk.title), bk.description].filter(Boolean).join('\n\n')];
      c.viet = true; render();
      try {
        const r = await tram({ viec: 'viet_lai', id: bk.id || bk._id, cu: c.cu });
        if (DL.ct !== c) return;
        if (r && r.bai_ai) { c.bai = dlDep(r.bai_ai); c.cu.push(c.bai); toast('✨ Đã có mô tả mới'); }
      } catch (e) { toast(e.message || 'AI đang bận, thử lại nha'); }
      c.viet = false; if (DL.ct === c) render();
    },
    dlCopy: () => { const c = DL.ct; if (!c) return; copy(baiCua(c)); },
    dlShare: () => dlShare(),
    dlTaiHet: () => dlTaiHet(),
    dlTai: (v) => { const c = DL.ct, im = c && (c.bk || c.it).images[+v]; if (im) dlTaiNhieu([{ im, i: +v }]); },
    dlXem: (i) => { const c = DL.ct, im = c && (c.bk || c.it).images[+i]; if (im) window.open(anhUrl(im, 1), '_blank', 'noopener'); }
  });

  /* Lọc nhà mẫu: thêm lối sang Lọc nhà ĐTK */
  /* Đã đăng nhập: màn Lọc nhà là nhà thật ĐTK, bỏ nhà mẫu. Xem thử bản mẫu thì vẫn giữ nhà mẫu. */
  const vLoc = V.loc;
  const banThat = () => !!(sb && LIVE.me && LIVE.me.trang_thai === 'hoat_dong');
  V.loc = () => banThat() ? V.dtk() : vLoc().replace('<div class="in pad">', `<div class="in pad"><button class="card dlgo" data-a="go" data-id="dtk"><b>🏠 Lọc nhà thật từ Đại Thế Kỷ</b><span class="mut sm">Kho ĐTK cập nhật mỗi 10 phút, AI hiểu câu nói của khách</span></button>`);


  /* ---------- Dữ liệu chung của Vùng trên Supabase (bản thật) ----------
     Khảo sát, điểm thi đua, rập rình, khách, nhà mới, góp ý, vụ chốt, thông báo và danh sách phòng
     lưu trong bảng vung_du_lieu (mỗi mục 1 dòng). Máy tự gửi thay đổi lên và tự lấy dữ liệu mới về. */
  const LOAI_VUNG = ['surveys', 'pts', 'alerts', 'clients', 'nl', 'fb', 'deals', 'notices', 'gal', 'sched', 'ctvreq'];
  const VUNG = (window.SODO_VUNG = { san: false, cu: {}, dangGui: false, nhanSu: [] });
  const maCua = (loai, it) => {
    if (loai === 'ph') return String(it.ma || it.p);
    if (it.id != null) return String(it.id);
    if (!it._ma) Object.defineProperty(it, '_ma', { value: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), enumerable: true, writable: true });
    return it._ma;
  };
  const dsCua = (loai) => (loai === 'ph' ? APP.PH : APP.S[loai] || []);
  const anhChup = (loai) => { const m = {}; for (const it of dsCua(loai)) m[maCua(loai, it)] = JSON.stringify(it); return m; };
  function tinhPhong() {
    const ns = VUNG.nhanSu;
    for (const k of Object.keys(APP.PERS)) delete APP.PERS[k];
    for (const u of ns) if (u.ho_ten && u.phong) APP.PERS[u.ho_ten] = u.phong;
    for (const p of APP.PH) {
      const cua = ns.filter((u) => (u.phong || '').trim().toLowerCase() === String(p.p).trim().toLowerCase());
      p.cg = cua.filter((u) => u.vai_tro === 'cg').length;
      p.ctv = cua.filter((u) => u.vai_tro === 'ctv').length;
      p.ns = cua.length;
      if (!Array.isArray(p.kh) || p.kh.length !== 6) p.kh = [0, 0, 0, 0, 0, 0];
    }
  }
  async function taiVung() {
    const [{ data, error }, ns] = await Promise.all([
      sb.from('vung_du_lieu').select('loai,ma,du_lieu,tao_luc').order('tao_luc', { ascending: false }).limit(5000),
      sb.from('nguoi_dung').select('id,ho_ten,vai_tro,phong,trang_thai').eq('trang_thai', 'hoat_dong')
    ]);
    if (error) throw error;
    VUNG.nhanSu = (ns && ns.data) || [];
    const nhom = {}; for (const l of LOAI_VUNG.concat('ph')) nhom[l] = [];
    for (const r of data || []) if (nhom[r.loai]) { const it = r.du_lieu || {}; if (r.loai !== 'ph' && it.id == null) it._ma = r.ma; nhom[r.loai].push(it); }
    for (const l of LOAI_VUNG) APP.S[l] = nhom[l];
    const ph = nhom.ph.sort((a, b) => String(a.ma || a.p).localeCompare(String(b.ma || b.p), 'vi'));
    APP.PH.length = 0; APP.PH.push(...ph);
    tinhPhong();
    for (const l of LOAI_VUNG.concat('ph')) VUNG.cu[l] = anhChup(l);
    VUNG.san = true;
    try { APP.save(); } catch (e) {}
  }
  async function guiVung() {
    if (!VUNG.san || VUNG.dangGui) return;
    VUNG.dangGui = true;
    try {
      for (const l of LOAI_VUNG.concat('ph')) {
        if (l === 'ph' && !QL.includes(LIVE.me && LIVE.me.vai_tro)) continue;
        const moi = anhChup(l), cu = VUNG.cu[l] || {};
        const len = Object.keys(moi).filter((m) => moi[m] !== cu[m]).map((m) => ({ loai: l, ma: m, du_lieu: JSON.parse(moi[m]) }));
        const xoa = Object.keys(cu).filter((m) => !(m in moi));
        if (len.length) { const { error } = await sb.from('vung_du_lieu').upsert(len, { onConflict: 'loai,ma' }); if (error) throw error; }
        if (xoa.length) { const { error } = await sb.from('vung_du_lieu').delete().eq('loai', l).in('ma', xoa); if (error) throw error; }
        VUNG.cu[l] = moi;
        if (l === 'ph' && (len.length || xoa.length)) tinhPhong();
      }
      VUNG.loi = '';
    } catch (e) { if (VUNG.loi !== e.message) { VUNG.loi = e.message; toast('Chưa lưu được lên máy chủ: ' + loiVi(e)); } }
    VUNG.dangGui = false;
  }
  const dangGo = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
  async function lamMoiVung() {
    if (!VUNG.san || document.hidden) return;
    await guiVung();
    const truoc = JSON.stringify(LOAI_VUNG.map((l) => VUNG.cu[l]).concat([VUNG.cu.ph]));
    try { await taiVung(); } catch (e) { return; }
    const sau = JSON.stringify(LOAI_VUNG.map((l) => VUNG.cu[l]).concat([VUNG.cu.ph]));
    if (truoc !== sau && !dangGo() && !DL.ct) render();
  }
  async function batDauVung() {
    if (VUNG.batDau) return; VUNG.batDau = true;
    try { await taiVung(); render(); } catch (e) { VUNG.batDau = false; toast('Chưa tải được dữ liệu Vùng: ' + loiVi(e)); return; }
    setInterval(guiVung, 2000);
    setInterval(lamMoiVung, 45000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) lamMoiVung(); });
  }

  /* Quản lý vận hành: thêm mục Danh sách phòng thật (quản lý thêm / sửa / xoá) */
  const vOps = V.ops;
  V.ops = () => {
    let h = vOps();
    if (!banThat()) return h;
    h = h.replace('số liệu mẫu cộng với khách đang chăm trên app', 'nhân sự lấy từ tài khoản đã duyệt (theo tên phòng khai lúc đăng ký), khách lấy từ Chăm khách trên app');
    const ql = QL.includes(LIVE.me && LIVE.me.vai_tro), sua = VUNG.suaPh;
    const ds = APP.PH.map((p) => `<div class="row sm" style="padding:6px 0;border-top:1px solid var(--line)"><span><b>${esc(p.p)}</b> · ${esc(p.ma || '')} · ${esc(p.khoi || '')}<br><span class="mut">TP ${esc(p.tp || '—')} · ${esc(p.kv || '')} · mục tiêu ${Number(p.kpi || 0).toLocaleString('vi-VN')} tr</span></span>${ql ? `<span class="row g8"><button class="mini" data-a="phSua" data-id="${esc(p.ma || p.p)}">Sửa</button><button class="mini" data-a="phXoa" data-id="${esc(p.ma || p.p)}">Xoá</button></span>` : ''}</div>`).join('');
    const v = sua || {};
    const form = ql ? `<form class="form mt" data-f="phLuu"><h3 style="margin:0 0 8px">${sua ? 'Sửa phòng ' + esc(v.p) : 'Thêm phòng'}</h3><div class="fg">
      ${F('Tên phòng', `<input name="p" required value="${esc(v.p || '')}" placeholder="VD: Hoa Sen">`)}${F('Mã phòng', `<input name="ma" required value="${esc(v.ma || '')}" placeholder="VD: HS01"${sua ? ' readonly' : ''}>`)}
      ${F('Khối', `<select name="khoi">${['Khối A', 'Khối B'].map((k) => `<option${v.khoi === k ? ' selected' : ''}>${k}</option>`).join('')}</select>`)}${F('Trưởng phòng', `<input name="tp" value="${esc(v.tp || '')}">`)}
      ${F('Khu vực', `<input name="kv" value="${esc(v.kv || '')}" placeholder="VD: KV1 · Sếp Văn">`)}${F('Mục tiêu doanh số tháng (triệu)', `<input name="kpi" inputmode="numeric" value="${esc(v.kpi != null ? v.kpi : '')}">`)}</div>
      <div class="row g8"><button class="btn">${sua ? 'Lưu phòng' : 'Thêm phòng'}</button>${sua ? '<button type="button" class="btn g" data-a="phHuy">Huỷ</button>' : ''}</div></form>` : '';
    const the = `<h2>Danh sách phòng của Vùng</h2><div class="card">${ds || '<p class="mut sm">Chưa có phòng nào.' + (ql ? ' Thêm phòng đầu tiên ở dưới nha.' : ' Quản lý Vùng sẽ thêm danh sách phòng.') + '</p>'}${form}</div>`;
    const i = h.indexOf('<h2>Nhân sự & khách theo phòng</h2>');
    return i >= 0 ? h.slice(0, i) + the + h.slice(i) : h + the;
  };
  Object.assign(FORM, {
    phLuu: (d) => {
      const ma = String(d.ma || '').trim(), p = String(d.p || '').trim(); if (!ma || !p) return;
      const cu = APP.PH.find((x) => String(x.ma || x.p) === ma);
      if (!VUNG.suaPh && cu) { toast('Mã phòng ' + ma + ' đã có rồi'); return; }
      const o = Object.assign(cu || { kh: [0, 0, 0, 0, 0, 0], cg: 0, ctv: 0, ns: 0 }, { p, ma, khoi: d.khoi || 'Khối A', tp: String(d.tp || '').trim(), kv: String(d.kv || '').trim(), kpi: Number(String(d.kpi || '0').replace(/[^\d]/g, '')) || 0 });
      if (!cu) APP.PH.push(o);
      VUNG.suaPh = null; tinhPhong(); APP.save(); render(); toast('Đã lưu phòng ' + p);
    }
  });
  Object.assign(ACT, {
    phSua: (ma) => { VUNG.suaPh = APP.PH.find((x) => String(x.ma || x.p) === ma) || null; render(); },
    phHuy: () => { VUNG.suaPh = null; render(); },
    phXoa: (ma, el) => {
      if (el.dataset.chac !== '1') { el.dataset.chac = '1'; el.textContent = 'Bấm lần nữa để xoá'; setTimeout(() => { if (el.isConnected) { el.dataset.chac = ''; el.textContent = 'Xoá'; } }, 4000); return; }
      const i = APP.PH.findIndex((x) => String(x.ma || x.p) === ma); if (i >= 0) APP.PH.splice(i, 1); APP.save(); render(); toast('Đã xoá phòng');
    }
  });

  /* Bản đồ khu vực Vùng Trung Tâm (Di 20/12/2026): vẽ lại đúng các vùng khoanh trên bản đồ Google
     "ĐỊA GIỚI VÙNG TRUNG TÂM" (mid=1F4wSGzJdhShsNx46YT49A43ShlwBuHs). Số căn lấy thật từ kho ĐTK của Sổ Đỏ.
     Mỗi vùng: [mã, tên, nhóm, mã quận cũ ĐTK, phường cũ ('*' = cả quận), mô tả, path SVG, x nhãn, y nhãn] */
  const BD_W = 400, BD_H = 255;
  const BD_PX = [["dienhong", "Diên Hồng", "q10", "771", ["5", "6", "7", "8", "14"], "P5, 6, 7, 8, 14 Quận 10 cũ", "M128,104 107.8,125.9 134.5,222.9 172.2,216.1 162.3,176.6 144.7,132.5 134.8,122.6Z", 139, 170], ["vuonlai", "Vườn Lài", "q10", "771", ["1", "2", "3", "4", "9", "10", "11"], "P1, 2, 3, 4, 9, 10, 11 Quận 10 cũ", "M232.4,126 223.1,140.2 162.3,176.6 172.2,216.1 198.7,210.5 233,188.3 198.8,176.7 205.2,167 213.2,157.7 239.6,135.1 234.7,127.7Z", 196, 181], ["saigon", "Sài Gòn", "q1", "760", ["ben nghe", "da kao", "sai gon"], "Bến Nghé, Đa Kao Quận 1 cũ", "M304.6,91.1 315.3,100.2 300,116.9 307.4,123.8 320.2,135.7 325.9,149.1 336.2,173.3 337.5,176.1 348.3,170.3 357.1,166.9 357.1,150.8 360.1,128.9 364.4,114.8 370.7,104.2 377.5,95.7 388.5,87.2 394,83.8 388.1,78.8 376.1,75.4 367.7,78.8 361,68.2 358.2,61 354.6,56.7 348.3,54.6 340.2,53.2Z", 342, 108], ["benthanh", "Bến Thành", "q1", "760", ["ben thanh", "pham ngu lao", "nguyen thai binh"], "Bến Thành, Phạm Ngũ Lão, Nguyễn Thái Bình Quận 1 cũ", "M300,116.9 248.8,172.8 273.4,184.5 278.6,191.8 279.1,193.7 279.5,194.3 287.6,190.9 288.9,190.4 302.3,174.8 315,196.8 316.1,197.7 329.3,186.4 337.5,176.1 320.2,135.7Z", 298, 161], ["cauonglanh", "Cầu Ông Lãnh", "q1", "760", ["cau ong lanh", "co giang", "nguyen cu trinh", "cau kho"], "Cầu Ông Lãnh, Cô Giang, Nguyễn Cư Trinh, Cầu Kho Quận 1 cũ", "M248.8,172.8 233,188.3 242.7,206.9 242.9,210.5 246.8,216.7 255.7,239 256,240.8 260.4,245.9 273.7,232.7 283.4,224.7 293.8,217 305.9,206.9 315,196.8 302.3,174.8 288.9,190.4 279.2,195 278.6,191.8 273.4,184.5Z", 271, 204], ["banco", "Bàn Cờ", "q3", "770", ["1", "2", "3", "4", "5"], "P1, 2, 3, 4, 5 Quận 3 cũ", "M244.3,131.8 214.2,157.8 205.5,167.8 198.8,176.7 233.3,188.3 272.6,147 249.8,134.4Z", 236, 161], ["xuanhoa", "Xuân Hoà", "q3", "770", ["vo thi sau", "6", "7", "8"], "Võ Thị Sáu (P6, 7, 8) Quận 3 cũ", "M233.9,126.8 239.6,135.1 244.3,131.8 272.6,147 315.3,100.2 259,53.6 256.8,55.9 243.2,54.2 234.9,62.5 236.6,69.9 245.9,73.3 246.2,79.4 236.2,87.6 248.1,92.9 233.4,124.3Z", 268, 101], ["nhieuloc", "Nhiêu Lộc", "q3", "770", ["9", "10", "11"], "P9, 10, 11 Quận 3 cũ (một phần)", "M236.2,87.6 234.1,88.9 229.2,95.3 219.3,96.3 197.9,83.4 171.8,74.3 158.5,68 157.7,67.9 154.9,65.5 152.4,63.9 151.6,63.9 151,64 151.7,65.7 152,66.3 153.2,71.4 149.3,80.4 232.4,126 248.1,92.9Z", 206, 94], ["tanhoa", "Tân Hoà", "tb", "766", ["1", "2", "3"], "P1, 2, 3 Tân Bình cũ", "M131.1,70 129.4,72.9 129.1,73.3 127.6,75.3 126.8,75.4 126,76.2 112.5,91.4 111.8,91 111.7,88.8 99.1,92.4 97.4,87.2 89.8,63.1 78.6,103.7 76.4,129.6 68.1,140.8 89.5,170.6 94.7,136.1 106.8,123.3 107.8,125.9 128,104 148.9,80.6 149.4,79.9Z", 101, 110], ["bayhien", "Bảy Hiền", "tb", "766", ["10", "11", "12"], "P10, 11 và một phần P12 Tân Bình cũ", "M93.4,49.6 57.5,30.2 42.7,69.9 45.4,81 36.6,83.9 45.1,106.4 68.1,140.8 76.4,129.6 78.7,102.8 87,71.5Z", 65, 81], ["tanbinh", "Tân Bình", "tb", "766", ["13", "14"], "P13, 14 Tân Bình cũ (một phần)", "M12.2,6 21.1,40.3 36.2,84.3 45,81.4 42.3,70.3 56.4,31.1Z", 31, 48], ["tansonnhat", "Tân Sơn Nhất", "tb", "766", ["5", "7"], "P5, 7 Tân Bình cũ (một phần)", "M100.8,44.6 93.2,50.3 89.8,63.1 99.1,92.4 111.7,88.8 111.6,91 112.5,91.4 126.8,75.4 127.6,75.3 129.4,72.9 131.1,70 149.4,79.9 153,71 151,64 152.4,63.9 154.9,65.5 157.7,67.9 158.7,68 158.5,63.3 147.9,59.3 141.3,57.8 123.3,49.5 118.4,50.1Z", 117, 67], ["minhphung", "Minh Phụng", "q11", "772", ["1", "7", "16"], "P1, 7, 16 Quận 11 cũ", "M6,226.6 14.5,236.9 17,239.7 17.8,241.9 39,244.4 59.9,246.3 76.5,247.7 81.6,248.4 83.7,233.5 135.1,223.1 126.8,195.9 73.9,225.3 36.8,222.6 36.6,220.1 14.6,222.6Z", 61, 231], ["binhthoi", "Bình Thới", "q11", "772", ["8", "10"], "P8, 10 Quận 11 cũ (một phần)", "M36.8,220.2 36.8,222.6 73.9,225.3 82.5,220.4 83.7,209.6 84.2,206.4 84,201.9 71.5,195.1 64.8,190.9 60.6,188 42.1,181.7 40.3,181.4 38.5,214Z", 59, 207], ["phutho", "Phú Thọ", "q11", "772", ["11", "15"], "P11, 15 Quận 11 cũ", "M60.6,188 64.8,190.9 72.4,195.6 84,201.9 82.5,220.4 126.8,195.9 106.8,123.3 94.7,136.1 89.5,170.6 88.5,169.6Z", 91, 178], ["hoabinh", "Hoà Bình", "q11", "772", ["5", "14"], "P14 và một phần P5 Quận 11 cũ", "M68.1,140.8 52.8,165.1 40.3,181.4 42.1,181.7 60.6,188 88.5,169.6Z", 65, 164], ["q5", "Quận 5", "q5", "774", "*", "Dải phía bắc Quận 5 cũ (tạm lấy cả quận)", "M81.8,247.2 81.8,248.1 86.2,248.5 96.4,246.8 107.8,245 118.3,243.8 149.3,237.7 170.9,228.7 198.9,210.2 172.3,215.8 135.3,222.8 83.8,233.1Z", 132, 235], ["hoahung", "Hoà Hưng", "q10", "771", ["12", "13", "15"], "P12, 13, 15 Quận 10 cũ", "M149.3,80.4 148.1,79.8 149.2,80.4Z M149.2,80.4 128,104 134.8,122.6 144.7,132.5 162.3,176.6 223.1,140.2 232.4,126Z", 175, 127], ["tandinh", "Tân Định", "q1", "760", ["tan dinh"], "Tân Định Quận 1 cũ", "M340.2,53.2 322.8,49.5 308.6,48.9 301,49.8 297,48.3 296.2,43 281.5,39.4 266.9,41.1 263.5,43.2 257.6,36.8 256.1,32.2 253.4,33.4 254.6,42.3 260.2,48.6 259.1,52.7 304.6,91.1Z", 296, 60]];
  const BD_NHOM = { q1: ['Quận 1 cũ', '#c2185b'], q3: ['Quận 3 cũ', '#689f38'], q5: ['Quận 5 cũ', '#9c27b0'], q10: ['Quận 10 cũ', '#e6b800'], q11: ['Quận 11 cũ', '#1e88e5'], tb: ['Tân Bình cũ', '#f57c00'] };
  const BD = (window.SODO_BD = { so: null, tai: false, loi: '', luc: 0, chon: 'tandinh', to: false, kv: {} });
  const gonPh = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/^(phuong|p\.?)\s*/, '').replace(/^0+(?=\d)/, '').trim();
  async function taiBd(ep) {
    if (BD.tai || (!ep && BD.so && Date.now() - BD.luc < 60000)) return;
    BD.tai = true;
    try {
      const [r, k] = await Promise.all([sb.rpc('ban_do_vung'), sb.from('vung_du_lieu').select('ma,du_lieu').eq('loai', 'kv')]);
      if (r.error) throw r.error;
      BD.so = r.data || []; BD.loi = ''; BD.luc = Date.now();
      if (!k.error) { BD.kv = {}; for (const x of k.data || []) BD.kv[x.ma] = (x.du_lieu || {}).phong || ''; }
    } catch (e) { BD.loi = loiVi(e); }
    BD.tai = false;
    if (APP.S.view === 'bd') veLai();
  }
  /* mã phường ĐTK của 1 vùng (cần bộ tuỳ chọn ĐTK để đổi tên phường → mã) */
  function bdWard(px) {
    if (px[4] === '*') return null;
    const q = dsQuan().find((x) => x.id === px[3]); if (!q) return [];
    return q.phuong.filter((w) => px[4].includes(gonPh(w.name))).map((w) => String(w.id));
  }
  function bdSo(px) {
    const o = { so: 0, giam: 0, min: 0, max: 0 }; if (!BD.so) return o;
    const wd = bdWard(px);
    for (const r of BD.so) {
      if (String(r.quan) !== px[3]) continue;
      if (wd && !wd.includes(String(r.phuong))) continue;
      o.so += +r.so; o.giam += +r.giam;
      if (+r.gia_min > 0 && (!o.min || +r.gia_min < o.min)) o.min = +r.gia_min;
      if (+r.gia_max > o.max) o.max = +r.gia_max;
    }
    return o;
  }
  const tyBd = (tr) => (+(tr / 1000).toFixed(tr >= 100000 ? 0 : 1)).toLocaleString('vi-VN');
  function vBd() {
    taiBd(); taiTc();
    const ql = QL.includes(LIVE.me && LIVE.me.vai_tro), dang = !BD.so;
    const S0 = {}; for (const px of BD_PX) S0[px[0]] = bdSo(px);
    const px = BD_PX.find((x) => x[0] === BD.chon) || BD_PX[0], s = S0[px[0]], nh = BD_NHOM[px[2]];
    const tong = (BD.so || []).reduce((a, r) => a + +r.so, 0);
    const svg = `<svg class="map bdmap" viewBox="0 0 ${BD_W} ${BD_H}" role="img" aria-label="Bản đồ khu vực Vùng Trung Tâm">${BD_PX.map((p) => `<g data-a="bdChon" data-id="${p[0]}" role="button" tabindex="0" aria-label="Phường ${esc(p[1])}"${p[0] === px[0] ? ' class="on"' : ''}><path d="${p[6]}" style="fill:${BD_NHOM[p[2]][1]}"/></g>`).join('')}${BD_PX.map((p) => `<text x="${p[7]}" y="${p[8] - 2.5}">${esc(p[1])}</text><text x="${p[7]}" y="${p[8] + 7.5}" class="c">${dang ? '…' : S0[p[0]].so + ' căn'}</text>`).join('')}</svg>`;
    const phong = BD.kv[px[0]] || '';
    const chonPh = ql ? `<div class="row g8 mt"><select id="bdPh" aria-label="Phòng phụ trách"><option value="">— Chưa giao phòng —</option>${APP.PH.map((p) => `<option${p.p === phong ? ' selected' : ''}>${esc(p.p)}</option>`).join('')}</select><button class="mini" data-a="bdGiao" data-id="${px[0]}">Giao phòng</button></div>${APP.PH.length ? '' : '<p class="mut sm">Chưa có phòng nào. Thêm phòng ở Quản lý vận hành → Danh sách phòng của Vùng.</p>'}` : '';
    const nhom = Object.keys(BD_NHOM).map((g) => { const ds = BD_PX.filter((p) => p[2] === g); return `<div class="card"><div class="row"><b><i class="lg" style="background:${BD_NHOM[g][1]}"></i>${BD_NHOM[g][0]}</b><span class="mut sm">${dang ? '…' : ds.reduce((a, p) => a + S0[p[0]].so, 0) + ' căn'}</span></div>${ds.map((p) => `<button class="bdli" data-a="bdChon" data-id="${p[0]}"><span>Phường ${esc(p[1])}<br><small class="mut">${esc(p[5])}${BD.kv[p[0]] ? ' · Phòng ' + esc(BD.kv[p[0]]) : ''}</small></span><b>${dang ? '…' : S0[p[0]].so}</b></button>`).join('')}</div>`; }).join('');
    return `<div class="in pad">
 <div class="bdwrap${BD.to ? ' to' : ''}">${svg}</div>
 <div class="row sm mt" style="flex-wrap:wrap;gap:6px 14px;justify-content:flex-start">${Object.values(BD_NHOM).map((g) => `<span><i class="lg" style="background:${g[1]}"></i>${g[0]}</span>`).join('')}</div>
 <div class="row g8 mt" style="flex-wrap:wrap"><button class="mini" data-a="bdTo">${BD.to ? '🔍 Thu nhỏ bản đồ' : '🔍 Phóng to bản đồ'}</button><button class="mini" data-a="bdMoi">↻ Cập nhật số căn</button><span class="mut sm">${BD.tai ? 'Đang tải…' : BD.loi ? '⚠️ ' + esc(BD.loi) : 'Toàn Vùng: <b>' + tong.toLocaleString('vi-VN') + '</b> căn trong kho'}</span></div>
 <div class="card ann mt" id="bdCard" style="border-left-color:${nh[1]}"><div class="row"><h3>Phường ${esc(px[1])}</h3><span class="tag" style="background:${nh[1]};color:#fff">${nh[0]}</span></div><p class="mut sm">${esc(px[5])}</p>
 <p>Phòng phụ trách: <b>${phong ? esc(phong) : 'Chưa giao'}</b></p>${chonPh}
 <div class="row mt"><span>Căn trong kho: <b>${dang ? '…' : s.so}</b></span><span>Đang giảm chào: <b>${dang ? '…' : s.giam}</b></span></div>
 <p>Giá từ <b>${s.so && s.min ? tyBd(s.min) : 0}</b> – <b>${s.so ? tyBd(s.max) : 0} tỷ</b></p>
 <div class="row g8"><button class="btn" data-a="bdXem" data-id="${px[0]}">Xem nhà ${esc(px[1])}</button></div></div>
 <h2>Các phường trong Vùng</h2><div class="list">${nhom}</div>
 <p class="mut sm mt">Vẽ theo bản đồ “Địa giới Vùng Trung Tâm” trên Google Maps. Số căn lấy thật từ kho Đại Thế Kỷ của Sổ Đỏ (nhà đăng từ 01/01/2026, đang còn hiện). Giảm chào = căn hạ giá trong 30 ngày qua. Kho ĐTK vẫn ghi theo phường cũ nên phường “một phần” được tính trọn các phường cũ của nó.</p></div>`;
  }
  const vBdCu = V.bd;
  V.bd = () => banThat() ? vBd() : vBdCu();
  Object.assign(ACT, {
    bdChon: (k) => { BD.chon = k; render(); const c = document.getElementById('bdCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); },
    bdTo: () => { BD.to = !BD.to; render(); },
    bdMoi: () => { taiBd(true); render(); },
    bdGiao: async (k) => {
      if (!QL.includes(LIVE.me && LIVE.me.vai_tro)) return toast('Chỉ quản lý mới giao phòng được');
      const el = document.getElementById('bdPh'), p = el ? el.value : '';
      const { error } = p ? await sb.from('vung_du_lieu').upsert({ loai: 'kv', ma: k, du_lieu: { phong: p } }, { onConflict: 'loai,ma' }) : await sb.from('vung_du_lieu').delete().eq('loai', 'kv').eq('ma', k);
      if (error) return toast('Chưa lưu được: ' + loiVi(error));
      BD.kv[k] = p; render(); toast(p ? 'Đã giao phường cho phòng ' + p : 'Đã bỏ phòng phụ trách');
    },
    bdXem: (k) => {
      const px = BD_PX.find((x) => x[0] === k); if (!px) return;
      const wd = bdWard(px);
      DL.f = fMoi(); DL.f.d1 = px[3]; DL.f.dm = []; DL.f.wd = wd && wd.length ? wd : [];
      ACT.go('loc'); timDtk(false);
    }
  });

  /* ================= 7 ô chức năng chạy thật (Di 20/12/2026) ================= */
  const tenToi = () => (LIVE.me && (LIVE.me.ho_ten || LIVE.me.gmail)) || '';
  const idDtk = (it) => String((it && (it.id || it._id)) || '');
  const tyTxt = (v) => v >= 1 ? (Math.round(v * 100) / 100).toLocaleString('vi-VN') + ' tỷ' : Math.round(v * 1000) + ' triệu';
  const gTy = (v) => (+(+v || 0).toFixed(2)).toLocaleString('vi-VN');
  const luiNgay = (t) => { const x = ms(t); if (!x) return ''; const p = Math.floor((Date.now() - x) / 6e4); return p < 1 ? 'vừa xong' : p < 60 ? p + ' phút trước' : p < 1440 ? Math.floor(p / 60) + ' giờ trước' : Math.floor(p / 1440) + ' ngày trước'; };
  const conCt = () => (DL.ct ? veCt() : '');
  /* mở Chi tiết nhà cho 1 căn bất kỳ (Lọc nhà, Giỏ hàng, Nhà giảm chào) */
  async function moCt(it) {
    if (!it) return;
    const c = (DL.ct = { it, bk: it, tai: true, loi: '', bai: '', hn: null, cu: [] }); render();
    try {
      const r = await tram({ viec: 'chi_tiet', id: it.id || it._id });
      if (DL.ct !== c) return;
      c.bk = Object.assign({}, it, (r && r.bk) || {}); c.bai = dlDep((r && r.bai_ai) || ''); c.hn = r && r.hinh_nha;
    } catch (e) { c.loi = e.message; }
    c.tai = false; if (DL.ct === c) render();
  }

  /* ---------- Giỏ hàng của tôi = kho hàng cá nhân (giống app Hoa Vinh) ---------- */
  const GIO = (window.SODO_GIO = { ds: null, tai: false, loi: '', q: '', xoa: '' });
  const gonIt = (it) => {
    const o = {};
    for (const k of ['id', 'title', 'description', 'price', 'area', 'location', 'created', 'published', 'transfer_title', 'transfer_status', 'approval_house_label', '_giam']) if (it[k] != null) o[k] = k === 'description' ? String(it[k]).slice(0, 2000) : it[k];
    o.images = (Array.isArray(it.images) ? it.images : []).slice(0, 30);
    return o;
  };
  async function taiGio(ep) {
    if (!banThat() || GIO.tai || (GIO.ds && !ep)) return;
    GIO.tai = true;
    try {
      const { data, error } = await sb.from('gio_hang').select('dtk_id,du_lieu,ghi_chu,tao_luc').order('tao_luc', { ascending: false });
      if (error) throw error; GIO.ds = data || []; GIO.loi = '';
    } catch (e) { GIO.loi = loiVi(e); }
    GIO.tai = false;
    if (['gio', 'loc', 'giam'].includes(APP.S.view)) veLai();
  }
  const coGio = (it) => !!(GIO.ds && GIO.ds.some((r) => r.dtk_id === idDtk(it)));
  async function themGio(it) {
    const id = idDtk(it); if (!id) return;
    if (!GIO.ds) await taiGio();
    if (coGio(it)) { toast('🛒 Căn này đã có trong Giỏ hàng rồi nha'); render(); return; }
    const row = { dtk_id: id, du_lieu: gonIt(it) };
    const { error } = await sb.from('gio_hang').insert(row);
    if (error && !/23505|duplicate/i.test(String(error.code) + error.message)) { toast('Chưa thêm được: ' + loiVi(error)); return; }
    (GIO.ds || (GIO.ds = [])).unshift(Object.assign({ tao_luc: new Date().toISOString() }, row));
    veLai(); toast('🛒 Đã thêm vào Giỏ hàng của tôi');
  }
  const nutGio = (it, a, id) => coGio(it) ? '<div class="dlgio">✅ Đã có trong Giỏ hàng</div>' : `<button class="btn cg" data-a="${a}" data-id="${esc(String(id))}">🛒 Thêm vào Giỏ hàng</button>`;
  function theNha(it, i, a, them) {
    const img = anhUrl(Array.isArray(it.images) && it.images[0]), c = ngayDang(it), tt = field(it.title) || 'Tin nhà';
    const mo = String(it.description || '').replace(/\s+/g, ' ').trim(), ttg = ttTin(it);
    const meta = [['💰', giaTy(it)], ['📐', it.area ? field(it.area) + ' m²' : ''], ['📍', tenQuan((it.location || {}).district)], ['📅', ago(c)]].filter((x) => x[1] && String(x[1]).trim() && String(x[1]).trim() !== '0');
    return `<div class="card dlit mt"><button class="dlt" data-a="${a}" data-id="${i}">${esc(tt)}</button>${mo && mo !== tt ? `<p class="dlmo">${esc(mo.slice(0, 180))}</p>` : ''}
      <div class="dlrow">${img ? `<button class="dlimg" data-a="${a}" data-id="${i}" aria-label="Xem chi tiết"><img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>` : ''}<div class="dlmeta">${meta.map((m) => `<div><span>${m[0]}</span>${esc(String(m[1]))}</div>`).join('')}${ttg ? `<div><span>🏷️</span><b class="dltag ${ttLoai(ttg)}">${esc(ttg)}</b></div>` : ''}</div></div>
      <div class="grid2 mt"><button class="btn g" data-a="${a}" data-id="${i}">📄 Xem chi tiết</button>${them}</div></div>`;
  }
  function vGio() {
    taiGio(); taiTc();
    if (!GIO.ds) return `<div class="in pad"><div class="card">${GIO.loi ? '⚠️ ' + esc(GIO.loi) : '⏳ Đang mở Giỏ hàng…'}</div></div>`;
    const qs = {}; for (const r of GIO.ds) { const q = String(((r.du_lieu || {}).location || {}).district || ''); if (q) qs[q] = (qs[q] || 0) + 1; }
    const L = GIO.ds.filter((r) => !GIO.q || String(((r.du_lieu || {}).location || {}).district) === GIO.q);
    return `<div class="in pad hvloc"><div class="card hl"><b>🛒 Giỏ hàng của ${esc(tenToi())}</b> · ${GIO.ds.length} căn. Căn nào ưng ở <b>Lọc nhà</b> hay <b>Nhà giảm chào</b> thì bấm “🛒 Thêm vào Giỏ hàng”. Giỏ của ai nấy thấy.</div>
      <div class="row g8 mt"><button class="btn" data-a="go" data-id="loc">🔍 Lọc thêm nhà</button><button class="btn g" data-a="go" data-id="giam">📉 Nhà giảm chào</button></div>
      ${Object.keys(qs).length > 1 ? `<div class="pkchip gioq mt"><button class="${GIO.q ? '' : 'on'}" data-a="gioQ" data-id="">Tất cả · ${GIO.ds.length}</button>${Object.entries(qs).map(([q, n]) => `<button class="${GIO.q === q ? 'on' : ''}" data-a="gioQ" data-id="${esc(q)}">${esc(tenQuan(q) || q)} · ${n}</button>`).join('')}</div>` : ''}
      ${L.map((r) => theNha(r.du_lieu || {}, esc(r.dtk_id), 'gioCt', `<button class="btn g" data-a="gioXoa" data-id="${esc(r.dtk_id)}">${GIO.xoa === r.dtk_id ? '⚠️ Bấm lần nữa để bỏ' : '🗑 Bỏ khỏi giỏ'}</button>`).replace('<div class="dlrow">', `<div class="mut sm">🛒 Thêm vào giỏ ${esc(luiNgay(r.tao_luc))}</div><div class="dlrow">`)).join('') || '<div class="card mut mt">Giỏ đang trống. Vào Lọc nhà, căn nào ưng thì bấm “🛒 Thêm vào Giỏ hàng” nha.</div>'}
    </div>${conCt()}`;
  }

  /* ---------- Nhà giảm chào: y như app Hoa Vinh, chỉ trong Vùng Trung Tâm ---------- */
  const GC_MAX_Q = 3, GC_MAX_KHOANG = 4, GC_PHUT = 10;
  const GC = (window.SODO_GC = { r: null, dang: false });
  let GCS = null;
  const gcKhoa = () => 'sodo-gc-' + (LIVE.me ? LIVE.me.id : '');
  const gcS = () => {
    if (GCS && GCS._k === gcKhoa()) return GCS;
    let o = null; try { o = JSON.parse(localStorage.getItem(gcKhoa()) || 'null'); } catch (e) {}
    GCS = Object.assign({ q: [], tu: null, den: null, on: true, seen: [], moi: [], last: 0, init: false, key: '' }, o || {}); GCS._k = gcKhoa(); return GCS;
  };
  const gcLuu = () => { try { const o = Object.assign({}, GCS); delete o._k; localStorage.setItem(gcKhoa(), JSON.stringify(o)); } catch (e) {} };
  const gcLoi = (p) => {
    if (!p.q.length) return 'Chọn ít nhất 1 khu vực';
    if (p.tu == null || p.den == null) return 'Nhập giá Từ và Đến';
    if (p.tu < 0 || p.den > 10000) return 'Kho Sổ Đỏ có căn 0 – 10.000 tỷ, chọn giá trong khoảng này nha';
    if (p.den <= p.tu) return 'Giá Đến phải lớn hơn giá Từ';
    if (p.den - p.tu > GC_MAX_KHOANG + 1e-9) return 'Khoảng giá tối đa ' + GC_MAX_KHOANG + ' tỷ (ví dụ 4 đến 8 tỷ)';
    return '';
  };
  const gcKey = (p) => JSON.stringify([p.q.map((x) => x.id).sort(), p.tu, p.den]);
  const gcGia = (it) => { const p = it.price || {}; const g = Number(p.absolute); return g > 0 ? g / 1000 : (Number(p.value) || 0); };
  async function gcLay(p, offset, size) {
    const Q = dsQuan(), q0 = Q.find((x) => x.id === p.q[0].id);
    const j = await tram({ viec: 'tim', size, offset: offset || 0, location: { province: q0 ? q0.tinh : undefined, district: p.q.map((x) => x.id), ward: [] }, price: { from: Math.round(p.tu * 1000), to: Math.round(p.den * 1000) }, giam: true, sorts: { created: -1 } });
    if (j && j.success === false) throw new Error(j.message || 'Đại Thế Kỷ chưa trả được tin');
    const dd = (j && j.detail) || {}; const L = Array.isArray(dd.data) ? dd.data : [];
    return { L, het: dd.het != null ? !!dd.het : L.length < size, next: dd.next_offset != null ? dd.next_offset : (offset || 0) + L.length };
  }
  async function gcLayHet(p) {
    let L = [], o = 0, het = false;
    for (let i = 0; i < 10 && !het; i++) { const k = await gcLay(p, o, 60); L = L.concat(k.L); het = k.het || !k.L.length; o = k.next; }
    const seen = new Set(); L = L.filter((it) => { const id = idDtk(it); if (!id || seen.has(id)) return false; seen.add(id); return true; });
    const m = {};
    try { const { data, error } = await sb.rpc('dtk_giam_luc', { p_ids: L.map(idDtk).slice(0, 800) }); if (!error) for (const x of data || []) m[x.id] = x; } catch (e) {}
    const s2 = (v) => Math.floor(ms(v) / 1000) || 0;
    for (const it of L) {
      const x = m[idDtk(it)], g = it._giam || (it._giam = { moi: gcGia(it) });
      if (!g.moi) g.moi = gcGia(it);
      if (x && x.gia_cu && !g.cu) { const cu = +x.gia_cu / 1000; if (cu > g.moi && cu < g.moi * 2) g.cu = cu; }
      const gl = x && x.giam_luc ? Math.floor(Date.parse(x.giam_luc) / 1000) : 0;
      g.luc = gl || Math.max(s2(it.published), s2(it.created)); g.kieu = gl ? 'giam' : 'cap_nhat';
    }
    L.sort((a, b) => (b._giam.luc - a._giam.luc) || (ms(b.created) - ms(a.created)));
    return L;
  }
  async function gcTim() {
    const p = gcS(); if (gcLoi(p)) return;
    const r = (GC.r = { key: gcKey(p), dang: true, list: [], hien: 5 }); veLai();
    try { r.list = await gcLayHet(p); } catch (e) { r.loi = e.message || 'Chưa lọc được, thử lại sau ít phút nha'; }
    if (GC.r !== r) return; r.dang = false;
    const ids = r.list.map(idDtk); p.seen = [...new Set(ids.concat(p.seen))].slice(0, 500); p.init = true; p.key = r.key; p.moi = []; p.last = Date.now(); gcLuu();
    if (APP.S.view === 'giam') veLai();
  }
  function gcIt(it, i) {
    const g = it._giam || {}, gm = g.moi || gcGia(it), cu = g.cu, img = anhUrl(Array.isArray(it.images) && it.images[0]), tt = field(it.title) || 'Tin nhà';
    const mo = String(it.description || '').replace(/\s+/g, ' ').trim(), q = tenQuan((it.location || {}).district), dt = Number(it.area) || 0, c = ngayDang(it), ttg = ttTin(it);
    return `<div class="card pk72it mt">${img ? `<button class="pkimg" data-a="gcCt" data-id="${i}"><img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer"><b class="gcb">⬇ ${cu ? 'Giảm ' + tyTxt(cu - gm) : 'Giảm giá'}</b></button>` : ''}
      <div class="pkgia">${cu ? `<span class="cu">${tyTxt(cu)}</span><span class="mt0">→</span>` : ''}<b class="moi">${tyTxt(gm)}</b>${cu ? `<span class="tag r">-${Math.round((cu - gm) / cu * 100)}%</span>` : ''}</div>
      <button class="dlt" data-a="gcCt" data-id="${i}">${esc(tt)}</button>
      <div class="pkmeta">${q ? `<span>📍 ${esc(q)}</span>` : ''}${dt ? `<span>📐 ${dt.toLocaleString('vi-VN')} m²</span>` : ''}${g.luc ? `<span>📉 ${g.kieu === 'giam' ? 'Giảm' : 'Cập nhật'} ${esc(luiNgay(g.luc))}</span>` : ''}${c ? `<span>📅 Đăng ${esc(luiNgay(c))}</span>` : ''}${ttg ? `<b class="dltag ${ttLoai(ttg)}">${esc(ttg)}</b>` : ''}</div>
      ${g.txt ? `<div class="pkghi">🔻 Tin ghi: “${esc(g.txt)}”</div>` : ''}${mo && mo !== tt ? `<p class="dlmo">${esc(mo.slice(0, 220))}</p>` : ''}
      <div class="grid2 mt pkbt"><button class="btn g" data-a="gcCt" data-id="${i}">📄 Xem đầy đủ</button>${nutGio(it, 'gcThem', i)}</div></div>`;
  }
  const nhacQuyen = () => { try { return typeof Notification === 'undefined' ? 'khong' : Notification.permission; } catch (e) { return 'khong'; } };
  async function nhacBao(t, nd) {
    toast(t + (nd ? ' · ' + nd : ''));
    if (nhacQuyen() !== 'granted') return;
    try { const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (r) { await r.showNotification(t, { body: nd, tag: 'sodo-gc' }); return; } } catch (e) {}
    try { new Notification(t, { body: nd, tag: 'sodo-gc' }); } catch (e) {}
  }
  function gcBao() {
    const p = gcS(), n = (p.moi || []).length, q = nhacQuyen(), ok = !gcLoi(p);
    return `<div class="gc98"><div class="grow"><b>🔔 Báo khi có căn giảm chào mới</b>${n ? `<span class="gc98moi">🆕 ${n} căn mới</span>` : ''}<div class="sub">${!p.on ? 'Đang tắt. Bật lên để không lỡ căn giảm chào.' : !ok ? 'Chọn khu vực và tầm giá ở trên, app sẽ báo khi có căn giảm chào mới.' : `App kiểm tra mỗi ${GC_PHUT} phút khi đang mở, có căn mới là báo lên điện thoại.${q === 'denied' ? ' ⚠️ Điện thoại đang chặn thông báo của app, nên chỉ báo trong app.' : ''}`}</div></div><button class="tg${p.on ? ' on' : ''}" data-a="gcBat" role="switch" aria-checked="${p.on}" aria-label="Báo căn giảm chào mới"></button></div>`;
  }
  async function gcQuet(ep) {
    if (!banThat() || GC.dang) return;
    const p = gcS(); if (!p.on || gcLoi(p)) return;
    const key = gcKey(p); if (p.key !== key) { p.key = key; p.seen = []; p.init = false; p.moi = []; p.last = 0; }
    if (!ep && Date.now() - (p.last || 0) < GC_PHUT * 6e4) return;
    let L; GC.dang = true; try { L = await gcLayHet(p); } catch (e) { return; } finally { GC.dang = false; }
    p.last = Date.now(); const ids = L.map(idDtk), cu = new Set(p.seen), moi = L.filter((it) => !cu.has(idDtk(it)));
    if (!p.init) { p.init = true; p.seen = ids.slice(0, 500); gcLuu(); return; }
    if (moi.length) {
      p.seen = [...new Set(ids.concat(p.seen))].slice(0, 500); p.moi = [...new Set(moi.map(idDtk).concat(p.moi || []))].slice(0, 50); gcLuu();
      nhacBao('🔻 ' + moi.length + ' căn giảm chào mới', p.q.map((x) => x.name).join(', ') + ' · ' + tyTxt(p.tu) + ' đến ' + tyTxt(p.den));
      if (GC.r && GC.r.key === key) { GC.r.list = L; GC.r.dang = false; } if (APP.S.view === 'giam') veLai();
    } else gcLuu();
  }
  setTimeout(() => gcQuet(), 20000); setInterval(() => gcQuet(), 5 * 6e4);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => gcQuet(), 3000); });
  document.addEventListener('change', (e) => {
    const k = e.target && e.target.dataset && e.target.dataset.gc; if (!k) return;
    const p = gcS(), t = String(e.target.value).trim().replace(',', '.'), v = t === '' ? null : parseFloat(t);
    p[k] = v != null && isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null; gcLuu(); veLai();
  });
  function vGiam() {
    taiTc(); taiGio();
    const p = gcS(), Q = dsQuan(), loi = gcLoi(p), r = GC.r, xong = !loi, chon = p.q.map((x) => x.id);
    if (xong && (!r || r.key !== gcKey(p)) && !(r && r.dang)) setTimeout(gcTim, 0);
    const ket = !xong ? '' : (!r || r.dang) ? `<div class="pktt" role="status"><span class="spin72"></span><div><b>🤖 AI đang lọc nhà giảm giá…</b><div class="mut sm">${esc(p.q.map((x) => x.name).join(', '))} · ${tyTxt(p.tu)} đến ${tyTxt(p.den)}. Lần đầu có thể mất 20 đến 40 giây.</div></div></div>`
      : r.loi ? `<div class="card ann mt">${esc(r.loi)}</div><button class="btn g mt" style="width:100%" data-a="gcLai">Thử lại</button>`
      : `<div class="row" style="margin:14px 2px 6px"><h3 style="margin:0">🔻 ${r.list.length} căn giảm giá hợp với bạn</h3><button class="mini" data-a="gcLai">↻ Lọc lại</button></div>${r.list.slice(0, r.hien).map(gcIt).join('') || '<p class="mut sm">Chưa thấy căn nào giảm giá trong khu vực và tầm giá này. App sẽ lọc lại mỗi lần bạn mở nha.</p>'}${r.list.length > r.hien ? `<button class="btn g mt" style="width:100%" data-a="gcThemDs">⬇️ Xem thêm 5 căn nữa (còn ${r.list.length - r.hien} căn)</button>` : ''}`;
    return `<div class="in pad hvloc"><div class="card pk72"><h2 style="color:#fff;margin:2px 0 4px">📉 Nhà Giảm Chào</h2>
      <p class="sm" style="color:#F8E6D2;margin:0 0 10px">Chọn tối đa ${GC_MAX_Q} khu vực và tầm giá (cách nhau tối đa ${GC_MAX_KHOANG} tỷ). Chọn xong là AI tự lọc nhà <b>giảm giá</b> trong Vùng Trung Tâm cho bạn.</p>
      <details class="dlm pkq"><summary>📍 ${p.q.length ? esc(p.q.map((x) => x.name).join(', ')) : 'Chọn khu vực'} <small>${p.q.length}/${GC_MAX_Q}</small></summary><div class="dlmb">${Q.length ? Q.map((q) => `<label><input type="checkbox" data-a="gcQ" data-id="${esc(q.id)}" ${chon.includes(q.id) ? 'checked' : ''} ${!chon.includes(q.id) && p.q.length >= GC_MAX_Q ? 'disabled' : ''}> ${esc(q.name)}</label>`).join('') : `<p class="mut sm">${DL.tcLoi ? esc(DL.tcLoi) : '⏳ Đang tải khu vực…'}</p>`}</div></details>
      ${p.q.length ? `<div class="pkchip">${p.q.map((x) => `<button data-a="gcQ" data-id="${esc(x.id)}" aria-label="Bỏ ${esc(x.name)}">${esc(x.name)} ✕</button>`).join('')}</div>` : ''}
      <div class="grid2 mt"><label class="pkgiain"><span>Từ</span><input class="in" inputmode="decimal" data-gc="tu" value="${p.tu != null ? String(p.tu).replace('.', ',') : ''}" placeholder="4" aria-label="Giá từ (tỷ)"><em>tỷ</em></label><label class="pkgiain"><span>Đến</span><input class="in" inputmode="decimal" data-gc="den" value="${p.den != null ? String(p.den).replace('.', ',') : ''}" placeholder="8" aria-label="Giá đến (tỷ)"><em>tỷ</em></label></div>
      ${loi && (p.q.length || p.tu != null || p.den != null) ? `<div class="pkloi">⚠️ ${esc(loi)}</div>` : xong ? `<div class="pkok">✓ ${esc(p.q.map((x) => x.name).join(', '))} · ${tyTxt(p.tu)} đến ${tyTxt(p.den)}</div>` : ''}${gcBao()}</div>${ket}
      <p class="mut sm mt">Nhà giảm chào lấy từ Đại Thế Kỷ, chỉ trong Vùng Trung Tâm (Q1, Q3, Q5, Q10, Q11, Tân Bình). Căn có ghi giảm giá trong tin hoặc được kho Sổ Đỏ ghi nhận hạ giá.</p></div>${conCt()}`;
  }

  /* ---------- Nhập nhà mới (CG - ĐC) + Bảng vàng quảng cáo nhà ---------- */
  const NL_VAO = ['ct', 'gdv', 'tkv', 'tl', 'sep', 'cg'];
  const QUAN_SD = ['Quận 1', 'Quận 3', 'Quận 5', 'Quận 10', 'Quận 11', 'Tân Bình'];
  const LOAI_SD = ['Nhà phố', 'Hẻm xe hơi', 'Hẻm ba gác', 'Mặt tiền', 'Nhà nát · đất', 'Căn hộ dịch vụ', 'Biệt thự'];
  const PL_SD = ['Sổ hồng riêng', 'Sổ chung', 'Giấy tay', 'Đang chờ sổ'];
  const HUONG_SD = ['Chưa rõ', 'Đông', 'Tây', 'Nam', 'Bắc', 'Đông Nam', 'Đông Bắc', 'Tây Nam', 'Tây Bắc'];
  const HT_SD = ['Chủ đang ở', 'Đang cho thuê', 'Nhà trống'];
  const opt = (n, a) => `<select name="${n}">${a.map((x) => `<option>${esc(x)}</option>`).join('')}</select>`;
  const tsCua = (x) => +x.ts || (typeof x.id === 'number' && x.id > 1e12 ? x.id : 0) || Date.parse(x.day || '') || 0;
  const duongCua = (dc) => String(dc || '').replace(/^\s*(số\s*)?[\d/]+[a-z]?\s*/i, '').trim() || String(dc || '');
  const nlDs = () => (APP.S.nl || []).slice().sort((a, b) => tsCua(b) - tsCua(a));
  function vNl() {
    const vao = NL_VAO.includes(LIVE.me && LIVE.me.vai_tro), all = nlDs(), my = all.filter((x) => x.byId === LIVE.me.id || x.by === tenToi());
    const ql = QL.includes(LIVE.me.vai_tro);
    const tot = all.reduce((a, x) => a + (+x.gia || 0), 0);
    const phs = BD_PX.map((p) => p[1]).concat(['Phường khác']);
    return `<div class="in pad">${ql ? `<div class="grid">${[[all.length, 'Căn đã nhập'], [gTy(tot) + ' tỷ', 'Tổng giá chủ chào'], [all.length ? gTy(tot / all.length) + ' tỷ' : '0', 'Giá chào trung bình']].map(([a, b]) => `<div class="tile"><b style="font-size:24px;color:var(--red)">${a}</b><span>${b}</span></div>`).join('')}</div>` : ''}
      ${vao ? `<h2>Nhập căn mới để quảng bá</h2><form class="card form" data-f="nl"><p class="mut sm">Căn lưu xong sẽ lên <b>Bảng vàng quảng cáo nhà</b> cho cả Vùng thấy, và được cộng điểm thi đua “Nhập nguồn hàng · Ký nhà”.</p><div class="fg">${F('Địa chỉ', '<input name="dc" required placeholder="VD: 12/4 Bàn Cờ">')}${F('Phường', `<input name="phuong" list="nlPh" placeholder="VD: Bàn Cờ"><datalist id="nlPh">${phs.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`)}${F('Quận cũ', opt('q', QUAN_SD))}${F('Loại nhà', opt('l', LOAI_SD))}${F('Pháp lý', opt('pl', PL_SD))}${F('Diện tích đất (m²)', '<input name="dtd" type="number" step="0.1" required>')}${F('Diện tích sàn (m²)', '<input name="dts" type="number" step="0.1">')}${F('Ngang (m)', '<input name="ngang" type="number" step="0.1" required>')}${F('Dài (m)', '<input name="dai" type="number" step="0.1">')}${F('Số tầng', '<input name="tang" type="number" value="1">')}${F('Hướng', opt('h', HUONG_SD))}${F('Hẻm / đường rộng (m)', '<input name="hem" type="number" step="0.5">')}${F('Giá chủ chào (tỷ)', '<input name="gia" type="number" step="0.01" required>')}${F('Phí môi giới (%)', '<input name="phi" type="number" step="0.1" value="1">')}${F('Tên chủ nhà', '<input name="chu">')}${F('SĐT chủ nhà (không hiện trên Bảng vàng)', '<input name="sdt" inputmode="tel">')}${F('Hiện trạng', opt('ht', HT_SD))}</div>${F('Điểm nổi bật (hiện trên Bảng vàng)', '<input name="nb" placeholder="VD: hẻm 6 m thông, chủ cần bán gấp">')}${F('Ghi chú', '<textarea name="note" rows="2"></textarea>')}${F('Hình nhà (lưu lên Google Drive của Sổ Đỏ)', '<input type="file" name="hinh" accept="image/*" multiple>')}<label class="row sm" style="justify-content:flex-start;gap:8px;margin:6px 0"><input type="checkbox" name="bv" checked style="width:auto"> Đưa lên Bảng vàng quảng cáo nhà</label><button class="btn">Lưu & quảng bá căn này</button></form>` : '<div class="card hl">Ô này dành cho Chuyên gia nhập căn mới. Bạn xem các căn mới ở <b>Bảng vàng quảng cáo nhà</b> nha.</div>'}
      <h2>${vao ? 'Căn tôi đã nhập' : 'Căn mới nhập'} (${(vao ? my : all).length})</h2><div class="list">${(vao ? my : all).slice(0, 50).map((x) => `<div class="card"><div class="row"><b>${esc(x.dc)}${x.phuong ? ', ' + esc(x.phuong) : ''}, ${esc(x.q)}</b><span class="price">${gTy(x.gia)} tỷ</span></div><div class="mut sm">${esc(x.ma || '')} · ${esc(x.l || '')} · ${esc(x.pl || '')} · ${esc(x.dtd || '')} m² · ${esc(x.by || '')} · ${esc(luiNgay(tsCua(x)) || x.day || '')}${x.bv === false ? ' · đã gỡ khỏi Bảng vàng' : ''}</div></div>`).join('') || '<div class="card mut">Chưa có căn nào.</div>'}</div>
      </div>`;
  }
  const vlBv = (x) => `🏆 ${x.l || 'Nhà'} ${duongCua(x.dc)}${x.phuong ? ', P. ' + x.phuong : ''}, ${x.q}\n📐 ${x.dtd} m²${x.ngang ? ' · ngang ' + x.ngang + ' m' : ''}${x.tang ? ' · ' + x.tang + ' tầng' : ''}${x.h && x.h !== 'Chưa rõ' ? ' · hướng ' + x.h : ''}${x.hem ? ' · hẻm ' + x.hem + ' m' : ''}\n📜 ${x.pl || ''}\n💰 ${gTy(x.gia)} tỷ${x.nb ? '\n✨ ' + x.nb : ''}\n👤 CG ${x.by}${x.phong ? ' · phòng ' + x.phong : ''}`;
  function vQc() {
    const L = nlDs().filter((x) => x.bv !== false), ql = QL.includes(LIVE.me.vai_tro), moi = Date.now() - 7 * 864e5;
    return `<div class="in pad"><div class="gold"><div class="row"><h3>🏆 Bảng vàng quảng cáo nhà</h3><span class="tag y">${L.length} căn</span></div><p class="sm">Căn mới nhất của Chuyên gia lên đầu bảng. Anh chị em bấm “Copy” để đăng quảng cáo, cần thêm thông tin thì nhắn CG nhập căn.</p>
      ${L.length ? `<div class="row g8"><button class="btn g" data-a="bvCopyHet">📋 Copy cả bảng</button>${NL_VAO.includes(LIVE.me.vai_tro) ? '<button class="btn" data-a="go" data-id="nl">➕ Nhập nhà mới</button>' : ''}</div>` : ''}</div>
      <div class="list mt">${L.map((x, i) => `<div class="card bvc${tsCua(x) > moi ? ' moi' : ''}">${tsCua(x) > moi ? '<b class="dlnew">MỚI</b>' : ''}${(x.hinh || []).length ? `<div class="bvimg">${x.hinh.slice(0, 6).map((u) => `<a href="${esc(u.replace('thumbnail?id=', 'file/d/').replace(/&sz=.*$/, '/view'))}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>`).join('')}</div>` : ''}<div class="row"><b class="bvdc">${esc(x.l || 'Nhà')} · ${esc(duongCua(x.dc))}</b><span class="price">${gTy(x.gia)} tỷ</span></div>
        <div class="mut sm">${esc(x.phuong ? 'P. ' + x.phuong + ', ' : '')}${esc(x.q)} · ${esc(x.dtd)} m²${x.ngang ? ' · ngang ' + esc(x.ngang) + ' m' : ''}${x.tang ? ' · ' + esc(x.tang) + ' tầng' : ''}${x.h && x.h !== 'Chưa rõ' ? ' · ' + esc(x.h) : ''}${x.hem ? ' · hẻm ' + esc(x.hem) + ' m' : ''} · ${esc(x.pl || '')}</div>
        ${x.nb ? `<p>✨ ${esc(x.nb)}</p>` : ''}<div class="row sm"><span>👤 <b>${esc(x.by || '')}</b>${x.phong ? ' · phòng ' + esc(x.phong) : ''}</span><span class="mut">${esc(luiNgay(tsCua(x)) || x.day || '')}</span></div>
        <div class="row g8 mt"><button class="mini" data-a="bvCopy" data-id="${i}">📋 Copy</button>${ql || x.byId === LIVE.me.id ? `<button class="mini" data-a="bvGo" data-id="${esc(String(x.id))}">Gỡ khỏi bảng</button>` : ''}</div></div>`).join('') || `<div class="card mut">Chưa có căn nào trên Bảng vàng. Chuyên gia vào <b>Nhập nhà mới</b> để đưa căn lên nha.</div>`}</div></div>`;
  }

  /* ---------- Vinh danh tuần · tháng · năm + Vinh danh vụ chốt (Top 10 thật) ---------- */
  const KY = [['tuan', 'Tuần này'], ['thang', 'Tháng này'], ['nam', 'Năm nay']];
  const batDauKy = (k) => { const d = new Date(); d.setHours(0, 0, 0, 0); if (k === 'tuan') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); else if (k === 'thang') d.setDate(1); else { d.setMonth(0, 1); } return d.getTime(); };
  const phongCua = (ten) => (APP.PERS[ten] || '').trim();
  const khoiCua = (ph) => { const p = APP.PH.find((x) => String(x.p).trim().toLowerCase() === String(ph).trim().toLowerCase()); return p && p.khoi ? String(p.khoi).trim() : ''; };
  const dealTs = (d) => +d.ts || (d._ma ? parseInt(String(d._ma).slice(0, 8), 36) : 0) || 0;
  function xepHang(ds, khoa, gt) { const m = {}; for (const x of ds) { const k = khoa(x); if (!k) continue; const o = m[k] || (m[k] = { ten: k, so: 0, phu: 0 }); o.so += gt(x); o.phu += +(x.gia || 0); } return Object.values(m).filter((o) => o.so > 0).sort((a, b) => b.so - a.so || b.phu - a.phu).slice(0, 10); }
  const NHOM_VD = [['cn', '⭐ Cá nhân', 'Top cá nhân điểm thi đua cao nhất', 'điểm'], ['team', '👥 Team', 'Top Team (Phòng) xuất sắc', 'điểm'], ['super', '🏢 Super Team', 'Top Super Team (Khối) xuất sắc', 'điểm'], ['ky', '✍️ Ký nhà', 'Top người ký nhiều nhà nhất', 'căn'], ['chot', '🤝 Chốt nhà', 'Top người chốt nhiều nhất', 'vụ']];
  function bangVd(k, g) {
    const t0 = batDauKy(k), S = APP.S;
    const pts = (S.pts || []).filter((p) => p.st === 'ok' && Date.parse(p.day || '') >= t0 - 864e5 / 3);
    const nl = (S.nl || []).filter((x) => tsCua(x) >= t0), dl = (S.deals || []).filter((d) => dealTs(d) >= t0);
    if (g === 'cn') return xepHang(pts, (p) => p.ai, (p) => +p.d || 0);
    if (g === 'team') return xepHang(pts, (p) => phongCua(p.ai), (p) => +p.d || 0);
    if (g === 'super') return xepHang(pts, (p) => khoiCua(phongCua(p.ai)), (p) => +p.d || 0);
    if (g === 'ky') return xepHang(nl, (x) => x.by, () => 1);
    return boChot(dl, 'cn');
  }
  /* Di 25/12/2026: vụ chốt ghi 4 người (TP CTV, TP Chuyên gia, CTV, Chuyên gia).
     Mỗi người có tên trong vụ được tính 1 vụ; Team/Super Team tính 1 vụ cho mỗi phòng/khối có người tham gia. */
  const VAI_CHOT = [['tpctv', 'Trưởng phòng CTV'], ['tpcg', 'Trưởng phòng Chuyên gia'], ['ctv', 'CTV'], ['cg', 'Chuyên gia']];
  const nguoiChot = (d) => (Array.isArray(d.nguoi) && d.nguoi.length ? d.nguoi : (d.ai ? [{ ten: d.ai, ph: d.ph || phongCua(d.ai) }] : []));
  function boChot(dl, g) {
    const o = [];
    for (const d of dl) {
      const ng = nguoiChot(d);
      const keys = g === 'cn' ? ng.map((n) => n.ten) : g === 'team' ? ng.map((n) => n.ph || phongCua(n.ten)) : ng.map((n) => khoiCua(n.ph || phongCua(n.ten)) || (d.nguoi ? '' : d.khoi));
      for (const k of new Set(keys.filter(Boolean))) o.push({ k, gia: 0 });
    }
    return xepHang(o, (x) => x.k, () => 1);
  }
  function bangChot(k, g) {
    const t0 = batDauKy(k), dl = (APP.S.deals || []).filter((d) => dealTs(d) >= t0);
    return boChot(dl, g);
  }
  const viTat = (n) => String(n).split(/\s+/).filter(Boolean).map((w) => w[0]).slice(-2).join('').toUpperCase();
  function veBxh(L, dv, tien, tienTo) {
    if (!L.length) return '<div class="bxhtrong">Chưa có ai trong bảng kỳ này. Cùng cố gắng để lên Top nha! 💪</div>';
    const ten = (o) => (tienTo || '') + o.ten, phu = (o) => tien && o.phu ? ' · ' + gTy(o.phu) + ' tỷ' : '';
    const col = (o, r) => o ? `<div class="pc p${r}"><span class="crown">${r === 1 ? '♛' : ''}</span><div class="av">${esc(viTat(o.ten))}</div><b>${esc(ten(o))}</b><small>${o.so.toLocaleString('vi-VN')} ${dv}${phu(o)}</small><div class="base">${r}</div></div>` : '<div></div>';
    const mx = L[0].so;
    return `<div class="pod">${col(L[1], 2)}${col(L[0], 1)}${col(L[2], 3)}</div>${L.slice(3).map((o, i) => `<div class="bxhr"><span class="bxhs">${i + 4}</span><div class="bxht"><div class="row"><b>${esc(ten(o))}</b><b>${o.so.toLocaleString('vi-VN')} ${dv}</b></div><div class="bar"><b style="width:${Math.max(6, o.so / mx * 100)}%"></b></div>${phu(o) ? `<small>${esc(phu(o).slice(3))}</small>` : ''}</div></div>`).join('')}`;
  }
  function vVd() {
    const k = APP.S.tab.vdk || 'thang', g = APP.S.tab.vdg || 'cn', n = NHOM_VD.find((x) => x[0] === g);
    const L = bangVd(k, g), tienTo = g === 'team' ? 'Phòng ' : g === 'super' ? 'Khối ' : '';
    return `<div class="in pad"><div class="honf"><div class="hft"><div class="tabs">${KY.map(([v, l]) => `<button class="${v === k ? 'on' : ''}" data-a="tab" data-k="vdk" data-id="${v}">${l}</button>`).join('')}</div></div>
      <div class="hcat">${NHOM_VD.map(([c, l]) => `<button class="${c === g ? 'on' : ''}" data-a="tab" data-k="vdg" data-id="${c}">${l}</button>`).join('')}</div><h3>🏆 ${esc(n[2])}</h3><p class="bxhky">${esc(KY.find((x) => x[0] === k)[1])} · Top 10</p>${veBxh(L, n[3], g === 'chot', tienTo)}</div>
      <p class="mut sm mt">Điểm lấy từ <b>Thi đua tính điểm</b> (điểm đã duyệt). Team = Phòng, Super Team = Khối (theo Danh sách phòng của Vùng). Ký nhà = căn nhập ở Nhập nhà mới. Chốt nhà = vụ chốt đã ghi nhận.</p></div>`;
  }
  function vChot() {
    const k = APP.S.tab.chk || 'thang', g = APP.S.tab.chg || 'cn', S = APP.S;
    const L = bangChot(k, g), tienTo = g === 'team' ? 'Phòng ' : g === 'super' ? 'Khối ' : '';
    const ds = (S.deals || []).slice().sort((a, b) => dealTs(b) - dealTs(a)), ghi = ['ct', 'gdv', 'tkv', 'tl', 'sep'].includes(LIVE.me.vai_tro);
    const ten = [...new Set(VUNG.nhanSu.map((u) => u.ho_ten).filter(Boolean))];
    return `<div class="in pad"><div class="honf"><div class="hft"><div class="tabs">${KY.map(([v, l]) => `<button class="${v === k ? 'on' : ''}" data-a="tab" data-k="chk" data-id="${v}">${l}</button>`).join('')}</div></div>
      <div class="hcat">${[['cn', '⭐ Cá nhân'], ['team', '👥 Team'], ['super', '🏢 Super Team']].map(([c, l]) => `<button class="${c === g ? 'on' : ''}" data-a="tab" data-k="chg" data-id="${c}">${l}</button>`).join('')}</div><h3>🤝 Top 10 nhiều vụ chốt nhất</h3><p class="bxhky">${esc(KY.find((x) => x[0] === k)[1])}</p>${veBxh(L, 'vụ', true, tienTo)}</div>
      <h2>Các vụ chốt</h2><div class="list">${ds.map((d) => { const i = S.deals.indexOf(d); return `<div class="card deal">${d.img ? `<img class="dimg" src="${esc(d.img)}" alt="Vụ chốt ${esc(d.ai)}">` : ''}<span class="tag y">${esc(luiNgay(dealTs(d)) || d.ngay || '')}</span><h3 class="mt">${esc(d.tt || 'Chúc mừng ' + d.ai)}</h3>${Array.isArray(d.nguoi) && d.nguoi.length ? `<div class="sm">${d.nguoi.map((n) => `<div>${esc(n.vt)}: <b>${esc(n.ten)}</b>${n.ph ? ' <span class="mut">· phòng ' + esc(n.ph) + '</span>' : ''}</div>`).join('')}</div>` : `<div class="mut sm">${esc(d.ai)}${d.ph ? ' · phòng ' + esc(d.ph) : ''}${d.khoi ? ' · khối ' + esc(d.khoi) : ''}</div>`}${d.nha ? `<p>${esc(d.nha)}</p>` : ''}${d.msg ? `<details><summary>Lời chúc mừng</summary>${String(d.msg).split(/\n\s*\n/).map((x) => `<p>${esc(x)}</p>`).join('')}</details>` : ''}<div class="row"><span class="price">${d.gia ? gTy(d.gia) + ' tỷ' : ''}</span><button class="btn g" data-a="like" data-id="${i}">Chúc mừng · ${d.like || 0}</button></div></div>`; }).join('') || '<div class="card mut">Chưa có vụ chốt nào được ghi nhận.</div>'}</div>
      ${ghi ? `<h2>Ghi nhận vụ chốt mới</h2><form class="card form" data-f="deal"><datalist id="vcTen">${ten.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>${VAI_CHOT.map(([n, l]) => F(l, `<input name="${n}" list="vcTen" placeholder="Chọn hoặc gõ tên">`)).join('')}${F('Thêm hình ảnh', '<input name="img" type="file" accept="image/*">')}<button class="btn">Vinh danh vụ chốt</button></form>` : ''}</div>`;
  }

  /* ---------- gắn vào app ---------- */
  const vCu = { gio: V.gio, giam: V.giam, nl: V.nl, qc: V.qc, vd: V.vd, chot: V.chot };
  V.gio = () => banThat() ? vGio() : vCu.gio();
  V.giam = () => banThat() ? vGiam() : vCu.giam();
  V.nl = () => banThat() ? vNl() : vCu.nl();
  V.qc = () => banThat() ? vQc() : vCu.qc();
  V.vd = () => banThat() ? vVd() : vCu.vd();
  V.chot = () => banThat() ? vChot() : vCu.chot();
  const fCu = { nl: FORM.nl, deal: FORM.deal };
  FORM.nl = (d, f) => {
    if (!banThat()) return fCu.nl(d, f);
    const S = APP.S, now = Date.now(), ph = (LIVE.me.phong || '').trim();
    const x = { id: now, ma: 'SD-' + now.toString(36).toUpperCase().slice(-6), dc: d.dc, phuong: d.phuong || '', q: d.q, l: d.l, pl: d.pl, dtd: +d.dtd || 0, dts: +d.dts || 0, ngang: +d.ngang || 0, dai: +d.dai || 0, tang: +d.tang || 0, h: d.h, hem: +d.hem || 0, gia: +d.gia || 0, phi: +d.phi || 0, chu: d.chu || '', sdt: d.sdt || '', ht: d.ht, nb: d.nb || '', note: d.note || '', bv: !!d.bv, by: tenToi(), byId: LIVE.me.id, phong: ph, khoi: khoiCua(ph), day: new Date().toISOString().slice(0, 10), ts: now };
    const hs = [...(f.querySelector('[name=hinh]') || {}).files || []].slice(0, 20);
    voiDrive(f, async () => {
      x.hinh = hs.length ? await luuNhieu(hs, 'nha_moi', d.dc) : [];
      S.nl.unshift(x);
      S.pts.unshift({ id: 'p' + now + Math.random().toString(36).slice(2, 5), ai: tenToi(), byId: LIVE.me.id, ts: now, vc: 'Nhập nguồn hàng · Ký nhà', d: 5, note: d.dc, st: 'cho', day: new Date().toISOString().slice(0, 10) });
      APP.save(); f.reset(); render(); toast(x.bv ? '🏆 Đã lưu và đưa lên Bảng vàng · +5 điểm chờ duyệt' : 'Đã lưu căn · +5 điểm chờ duyệt');
    });
  };
  FORM.deal = async (d, f) => {
    if (!banThat()) return fCu.deal(d, f);
    const S = APP.S, fl = f.querySelector('[name=img]').files[0];
    const nguoi = VAI_CHOT.map(([n, l]) => { const ten = String(d[n] || '').trim(); return ten ? { vai: n, vt: l, ten, ph: phongCua(ten) } : null; }).filter(Boolean);
    if (!nguoi.length) return toast('Điền ít nhất 1 người trong vụ chốt nha');
    const ai = nguoi.map((n) => n.ten).join(', '), ph = (nguoi[0] || {}).ph || '';
    const x = { id: 'vc' + Date.now(), ai, nguoi, ph, khoi: khoiCua(ph), ngay: new Date().toLocaleDateString('vi-VN'), ts: Date.now(), like: 0, img: '', tt: 'Chúc mừng vụ chốt' };
    voiDrive(f, async () => {
      if (fl) x.img = (await luuNhieu([fl], 'vu_chot', nguoi[0].ten))[0];
      S.deals.unshift(x); APP.save(); f.reset(); render(); toast('🎉 Đã vinh danh vụ chốt!');
    });
  };
  Object.assign(ACT, {
    dlCt: (i) => moCt(DL.list[+i]),
    dlGio: (i) => themGio(DL.list[+i]),
    dlGioCt: () => { const c = DL.ct; if (c) themGio(c.bk || c.it); },
    gioQ: (q) => { GIO.q = q; render(); },
    gioCt: (id) => { const r = (GIO.ds || []).find((x) => x.dtk_id === id); if (r) moCt(r.du_lieu); },
    gioXoa: async (id) => {
      if (GIO.xoa !== id) { GIO.xoa = id; render(); setTimeout(() => { if (GIO.xoa === id) { GIO.xoa = ''; render(); } }, 5000); return; }
      GIO.xoa = '';
      const { error } = await sb.from('gio_hang').delete().eq('nguoi_dung_id', LIVE.me.id).eq('dtk_id', id);
      if (error) return toast('Chưa bỏ được: ' + loiVi(error));
      GIO.ds = GIO.ds.filter((x) => x.dtk_id !== id); render(); toast('Đã bỏ căn khỏi Giỏ hàng');
    },
    gcQ: (id) => {
      const p = gcS(), i = p.q.findIndex((x) => x.id === id);
      if (i >= 0) p.q.splice(i, 1);
      else { if (p.q.length >= GC_MAX_Q) { toast('Chọn tối đa ' + GC_MAX_Q + ' khu vực thôi nha'); render(); return; } const q = dsQuan().find((x) => x.id === id); if (q) p.q.push({ id: q.id, name: q.name }); }
      gcLuu(); veLai();
    },
    gcLai: () => { GC.r = null; gcTim(); },
    gcThemDs: () => { if (GC.r) { GC.r.hien += 5; veLai(); } },
    gcCt: (i) => moCt(GC.r && GC.r.list[+i]),
    gcThem: (i) => themGio(GC.r && GC.r.list[+i]),
    gcBat: async () => {
      const p = gcS(); p.on = !p.on; gcLuu(); render();
      if (p.on) { if (nhacQuyen() === 'default') { try { await Notification.requestPermission(); } catch (e) {} } toast('🔔 Đã bật báo căn giảm chào mới'); gcQuet(true); } else toast('Đã tắt báo căn giảm chào');
    },
    bvCopy: (i) => { const x = nlDs().filter((y) => y.bv !== false)[+i]; if (x) { copy(vlBv(x)); } },
    bvCopyHet: () => { copy(nlDs().filter((y) => y.bv !== false).map(vlBv).join('\n\n———\n\n')); },
    bvGo: (id) => { const x = (APP.S.nl || []).find((y) => String(y.id) === id); if (x) { x.bv = false; APP.save(); render(); toast('Đã gỡ căn khỏi Bảng vàng'); } }
  });

  /* ================= Lưu hình lên Google Drive RIÊNG của Sổ Đỏ (Di 20/12/2026) =================
     Cách làm giống app Hoa Vinh: điện thoại gửi thẳng hình lên Drive qua trạm luu-drive.
     Khảo sát nhà, Nhập nhà mới, Vụ chốt, Kỷ niệm vùng đều lưu vào Drive. */
  const DRV = (window.SODO_DRIVE = { tt: null, tai: false, ve: null });
  async function goiDrive(body) {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(SB_URL + '/functions/v1/luu-drive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + ((session && session.access_token) || SB_KEY) },
      body: JSON.stringify(body)
    });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 404) throw new Error('Trạm lưu Google Drive chưa được cài trên Supabase Sổ Đỏ');
    if (!r.ok || !j || j.loi) { const e = new Error((j && j.loi) || 'Trạm Google Drive lỗi (' + r.status + ')'); e.chua = !!(j && j.chua_ket_noi); throw e; }
    return j;
  }
  async function taiTtDrive(ep) {
    if (!banThat() || DRV.tai || (DRV.tt && !ep)) return;
    DRV.tai = true;
    try { DRV.tt = await goiDrive({ viec: 'trang_thai' }); } catch (e) { DRV.tt = { loi: e.message }; }
    DRV.tai = false; if (APP.S.view === 'ketnoi') render();
  }
  const veApp = () => location.origin + location.pathname;
  /* thu nhỏ hình trước khi gửi (cạnh dài tối đa 2048px) cho nhanh và đỡ tốn chỗ Drive */
  function nenAnh(file) {
    if (!/^image\/(jpe?g|png|webp|heic|heif)/i.test(file.type || '')) return Promise.resolve(file);
    return new Promise((ok) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, 2048 / Math.max(img.width, img.height));
        if (s === 1 && file.size < 1.5e6) { URL.revokeObjectURL(img.src); ok(file); return; }
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => { URL.revokeObjectURL(img.src); ok(b && b.size < file.size ? new File([b], String(file.name || 'hinh').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file); }, 'image/jpeg', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(img.src); ok(file); };
      img.src = URL.createObjectURL(file);
    });
  }
  const anhDrive = (id) => 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600';
  async function luuDrive(file, loai, ten) {
    const f = await nenAnh(file), ty = f.type || 'image/jpeg';
    const m = await goiDrive({ viec: 'mo', loai, size: f.size, type: ty, ten: String(ten || '').slice(0, 60) });
    const res = await new Promise((ok, no) => {
      const x = new XMLHttpRequest(); x.open('PUT', m.upload_url); x.setRequestHeader('Content-Type', ty);
      x.onload = () => { if (x.status >= 200 && x.status < 300) { try { ok(JSON.parse(x.responseText)); } catch (e) { ok({}); } } else no(new Error('Google Drive báo lỗi ' + x.status)); };
      x.onerror = () => no(new Error('Mạng bị ngắt khi gửi hình lên Drive')); x.send(f);
    });
    if (!res || !res.id) throw new Error('Google Drive chưa nhận hình');
    await goiDrive({ viec: 'xong', loai, file_id: res.id });
    return anhDrive(res.id);
  }
  let DRV_DANG = false;
  async function luuNhieu(files, loai, ten) {
    const ds = files.filter(Boolean), out = [];
    for (let k = 0; k < ds.length; k++) { toast('⏳ Đang lưu hình ' + (k + 1) + '/' + ds.length + ' lên Google Drive…'); out.push(await luuDrive(ds[k], loai, ten)); }
    return out;
  }
  const loiDrive = (e) => toast((e && e.chua) ? '⚠️ Google Drive của Sổ Đỏ chưa kết nối. Quản lý vào Kết nối hệ thống bấm “Kết nối Google Drive” nha' : 'Chưa lưu được hình: ' + ((e && e.message) || 'lỗi mạng'));
  const nutKhoa = (f, on) => { const b = f && f.querySelector('button.btn'); if (b) { b.disabled = on; if (on) { b.dataset.cu = b.textContent; b.textContent = '⏳ Đang lưu hình lên Google Drive…'; } else if (b.dataset.cu) b.textContent = b.dataset.cu; } };
  async function voiDrive(f, viec) {
    if (DRV_DANG) { toast('Đang lưu hình, chờ xíu nha'); return; }
    DRV_DANG = true; nutKhoa(f, true);
    try { await viec(); } catch (e) { loiDrive(e); } finally { DRV_DANG = false; nutKhoa(f, false); }
  }

  /* Kết nối Google Drive (quản lý) — Google trả về app với ?code=…&state=sodo-drive:… */
  {
    const q = new URLSearchParams(location.search);
    if (/^sodo-drive:/.test(q.get('state') || '')) {
      DRV.ve = { code: q.get('code') || '', state: q.get('state'), loi: q.get('error') || '' };
      try { history.replaceState(null, '', veApp() + location.hash); } catch (e) {}
      const t0 = Date.now(), cho = setInterval(async () => {
        if (!banThat()) { if (Date.now() - t0 > 90000) clearInterval(cho); return; }
        clearInterval(cho); const v = DRV.ve; DRV.ve = null;
        if (v.loi || !v.code) { toast('Chưa kết nối Google Drive: ' + (v.loi || 'chưa đồng ý cấp quyền')); return; }
        toast('⏳ Đang hoàn tất kết nối Google Drive…');
        try { const r = await goiDrive({ viec: 'ket_noi', code: v.code, state: v.state, ve: veApp() }); DRV.tt = null; toast('🎉 Đã kết nối Google Drive ' + (r.email || '')); APP.S.view = 'ketnoi'; render(); taiTtDrive(true); }
        catch (e) { toast('Chưa kết nối được Google Drive: ' + e.message); }
      }, 500);
    }
  }
  const vKnDrive = V.ketnoi;
  V.ketnoi = () => {
    const h = vKnDrive(); if (!banThat()) return h;
    taiTtDrive();
    const t = DRV.tt, ql = QL.includes(LIVE.me.vai_tro);
    const tt = !t ? '⏳ Đang kiểm tra…' : t.loi ? '⚠️ ' + esc(t.loi) : t.ket_noi ? `✅ Đã kết nối <b>${esc(t.email || '')}</b>${t.loi ? '' : ''}` : '⚪ Chưa kết nối';
    const nut = ql && t && !t.loi ? (t.co_khoa ? `<button class="btn${t.ket_noi ? ' g' : ''} mt" style="width:100%" data-a="drvKetNoi">${t.ket_noi ? 'Kết nối lại Google Drive' : '🔗 Kết nối Google Drive của Sổ Đỏ'}</button>` : '<p class="mut sm">⚙️ Chưa cài khoá Google (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) trong Supabase Secrets của Sổ Đỏ.</p>') : '';
    return h + `<div class="in pad"><div class="card"><h3>📁 Google Drive lưu hình</h3><p>${tt}</p><p class="mut sm">Hình ở Khảo sát nhà, Nhập nhà mới, Vụ chốt, Kỷ niệm vùng lưu vào thư mục “Sổ Đỏ Vùng Trung Tâm - Hình anh em” trên Google Drive riêng của Sổ Đỏ.${ql ? ' Khi kết nối, nhớ đăng nhập Gmail Sổ Đỏ Vùng Trung Tâm nha.' : ''}</p>${nut}</div></div>`;
  };
  ACT.drvKetNoi = async () => {
    if (!QL.includes(LIVE.me && LIVE.me.vai_tro)) return toast('Chỉ quản lý mới kết nối Google Drive');
    try { const r = await goiDrive({ viec: 'bat_dau', ve: veApp() }); location.href = r.url; } catch (e) { toast(e.message); }
  };

  /* Các ô có tải hình: lưu Drive rồi mới ghi dữ liệu chung */
  const fDrv = { survey: FORM.survey, kn: FORM.kn };
  FORM.survey = (d, f) => {
    if (!banThat()) return fDrv.survey(d, f);
    const fs = [0, 1, 2].map((i) => f.querySelector(`[name=p${i}]`).files[0]), err = document.getElementById('kserr');
    if (fs.some((x) => !x)) { if (err) err.textContent = 'Cần đủ 3 ảnh: trước nhà, đường trước nhà và hướng.'; return; }
    voiDrive(f, async () => {
      const ph = await luuNhieu(fs, 'khao_sat', d.dc);
      const S = APP.S, n = new Date(), p2 = (x) => String(x).padStart(2, '0'), day = n.getFullYear() + '-' + p2(n.getMonth() + 1) + '-' + p2(n.getDate());
      S.surveys.unshift({ id: Date.now(), by: tenToi(), byId: LIVE.me.id, dc: d.dc, q: d.q, h: d.h, nx: d.nx, ph, ok: false, day, t: p2(n.getHours()) + ':' + p2(n.getMinutes()) });
      S.pts.unshift({ id: 'p' + Date.now() + Math.random().toString(36).slice(2, 5), ai: tenToi(), byId: LIVE.me.id, ts: Date.now(), vc: 'Khảo sát nhà', d: 3, note: d.dc, st: 'cho', day });
      APP.save(); render(); toast('Đã gửi khảo sát, hình lưu trên Google Drive · +3 điểm (chờ duyệt)');
    });
  };
  FORM.kn = (d, f) => {
    if (!banThat()) return fDrv.kn(d, f);
    const fl = f.querySelector('[name=img]').files[0];
    voiDrive(f, async () => {
      const src = fl ? (await luuNhieu([fl], 'ky_niem', d.t))[0] : '';
      APP.S.gal.unshift({ id: 'kn' + Date.now(), t: d.t, y: d.y, st: d.st, c: '#c8102e', src, by: tenToi() });
      APP.save(); render(); toast('Đã lưu kỷ niệm' + (src ? ', hình trên Google Drive' : ''));
    });
  };

  /* ================= Khảo sát nhà · Thông báo vùng · Chat riêng · Rập rình · Vận động trường (Di 20/12/2026) ================= */
  const NS = () => VUNG.nhanSu || [];
  const nguoi = (id) => NS().find((u) => u.id === id) || null;
  const tenNg = (id) => { const u = nguoi(id); return u ? (u.ho_ten || 'Anh em') : (id === (LIVE.me && LIVE.me.id) ? tenToi() : 'Anh em'); };
  const vtNg = (id) => { const u = nguoi(id); return u ? (VT[u.vai_tro] || '') + (u.phong ? ' · ' + u.phong : '') : ''; };
  const avt = (ten, lon) => `<span class="cav${lon ? ' lon' : ''}">${esc(viTat(ten || '?'))}</span>`;
  const gioPhut = (t) => { const d = new Date(t); const p = (x) => String(x).padStart(2, '0'); const hn = new Date(); return (d.toDateString() === hn.toDateString() ? '' : p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ') + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const xemDrive = (u) => String(u || '').replace('thumbnail?id=', 'file/d/').replace(/&sz=.*$/, '/view');
  const idDriveCua = (u) => (String(u || '').match(/[?&]id=([A-Za-z0-9_-]+)/) || [])[1] || '';

  /* ---------- Khảo sát nhà: hình lên Drive, mỗi người xem lại + xoá khảo sát của mình ---------- */
  const KS = { xoa: '', mo: '' };
  function ksThe(s, ql) {
    const cua = s.byId === LIVE.me.id || s.by === tenToi(), mo = KS.mo === String(s.id);
    return `<div class="card ksc"><div class="row"><b>${esc(s.dc)}${s.q ? ', ' + esc(s.q) : ''}</b><span class="tag ${s.ok ? 'k' : 'y'}">${s.ok ? 'Đã duyệt' : 'Chờ duyệt'}</span></div>
      <div class="mut sm">${s.h && s.h !== 'Chưa rõ' ? 'Hướng ' + esc(s.h) + ' · ' : ''}${esc(s.by || '')} · ${esc(s.t || '')} ${esc(s.day || '')} · +3 điểm</div>
      <div class="ksimg${mo ? ' lon' : ''}">${(s.ph || []).map((p, i) => /^(https:|blob:)/.test(p) ? `<a href="${esc(xemDrive(p))}" target="_blank" rel="noopener"><img src="${esc(p)}" alt="${esc(PHN3[i] || 'Hình')}" loading="lazy" referrerpolicy="no-referrer"><small>${esc(PHN3[i] || '')}</small></a>` : `<span class="ksno">${esc(PHN3[i] || '')}</span>`).join('')}</div>
      ${s.nx ? `<p>${esc(s.nx)}</p>` : ''}
      <div class="row g8 mt" style="justify-content:flex-start;flex-wrap:wrap"><button class="mini" data-a="ksMo" data-id="${esc(String(s.id))}">${mo ? 'Thu nhỏ hình' : '🔍 Xem lại'}</button>${ql && !s.ok ? `<button class="mini" data-a="ksok" data-id="${esc(String(s.id))}">✓ Duyệt</button>` : ''}${cua || ql ? `<button class="mini" data-a="ksXoa" data-id="${esc(String(s.id))}">${KS.xoa === String(s.id) ? '⚠️ Bấm lần nữa để xoá' : '🗑 Xoá'}</button>` : ''}</div></div>`;
  }
  const PHN3 = ['Ảnh trước nhà', 'Ảnh đường trước nhà', 'Ảnh hướng (la bàn)'];
  function vKs() {
    const ql = QL.includes(LIVE.me.vai_tro), all = (APP.S.surveys || []).slice().sort((a, b) => (+b.id || 0) - (+a.id || 0));
    const mine = all.filter((s) => s.byId === LIVE.me.id || s.by === tenToi()), cho = all.filter((s) => !s.ok && !(s.byId === LIVE.me.id || s.by === tenToi()));
    return `<div class="in pad"><form class="card form" data-f="survey"><h3>Khảo sát nhanh</h3><p class="mut sm">Chỉ cần địa chỉ và 3 tấm hình. Hình lưu vào Google Drive của Sổ Đỏ, chỉ khảo sát của bạn mới xoá được.</p><div class="fg">${F('Địa chỉ căn', '<input name="dc" required placeholder="VD: 12/4 Bàn Cờ">')}${F('Quận cũ', opt('q', QUAN_SD))}${F('Hướng (nếu biết)', opt('h', HUONG_SD))}</div>
      <div class="phs">${PHN3.map((n, i) => `<label class="phl"><input type="file" name="p${i}" accept="image/*" capture="environment" hidden data-ph><span>${n}</span></label>`).join('')}</div>
      ${F('Nhận xét hiện trạng, pháp lý (không bắt buộc)', '<textarea name="nx" rows="2"></textarea>')}<p class="err bad" id="kserr"></p><button class="btn">Gửi khảo sát · +3 điểm</button></form>
      <h2>Nhà tôi đã khảo sát (${mine.length})</h2><div class="list">${mine.map((s) => ksThe(s, ql)).join('') || '<div class="card mut">Bạn chưa khảo sát căn nào.</div>'}</div>
      ${ql ? `<h2>Khảo sát anh em chờ duyệt (${cho.length})</h2><div class="list">${cho.map((s) => ksThe(s, ql)).join('') || '<div class="card mut">Không có khảo sát nào chờ duyệt.</div>'}</div>` : ''}</div>`;
  }

  /* ---------- Thông báo vùng: bấm vào là điền thông tin để thông báo ---------- */
  const TB_MUC = ['Quan trọng', 'Công việc', 'Thông tin'];
  const TB = { xoa: '' };
  function vTb() {
    const ds = (APP.S.notices || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)), ql = QL.includes(LIVE.me.vai_tro);
    return `<div class="in pad"><form class="card form" data-f="notice"><h3>📣 Đăng thông báo cho cả Vùng</h3><p class="mut sm">Thông báo hiện ở dải chữ chạy trên đầu app và ở danh sách dưới đây cho mọi anh em.</p>${F('Tiêu đề', '<input name="t" required placeholder="VD: Họp Vùng sáng thứ Hai">')}${F('Nội dung', '<textarea name="m" rows="4" required></textarea>')}<div class="fg">${F('Mức độ', opt('p', TB_MUC))}${F('Hình kèm (không bắt buộc)', '<input type="file" name="img" accept="image/*">')}</div><button class="btn">Gửi toàn Vùng</button></form>
      <h2>Thông báo (${ds.length})</h2><div class="list">${ds.map((n) => { const i = APP.S.notices.indexOf(n), cua = n.byId === LIVE.me.id; return `<div class="card ann"><div class="row"><span class="tag ${n.p === 'Quan trọng' ? 'r' : n.p === 'Công việc' ? 'y' : ''}">${esc(n.p || 'Thông tin')}</span><span class="mut sm">${esc(n.ai || '')} · ${esc(n.ts ? luiNgay(n.ts) : n.ngay || '')}</span></div><h3 class="mt">${esc(n.t)}</h3><p style="white-space:pre-line">${esc(n.m)}</p>${n.img ? `<a href="${esc(xemDrive(n.img))}" target="_blank" rel="noopener"><img class="tbimg" src="${esc(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>` : ''}${cua || ql ? `<button class="mini mt" data-a="tbXoa" data-id="${i}">${TB.xoa === String(i) ? '⚠️ Bấm lần nữa để gỡ' : 'Gỡ thông báo'}</button>` : ''}</div>`; }).join('') || '<div class="card mut">Chưa có thông báo nào.</div>'}</div></div>`;
  }

  /* ---------- Chat riêng + Rập rình: nhắn tin thời gian thực, gửi hình (Supabase Realtime) ---------- */
  const CH = (window.SODO_CHAT = { phong: null, tv: {}, tin: {}, mo: null, tai: false, loi: '', kenh: null, tim: '', chon: [], ten: '', lap: false, them: false, gui: false });
  async function taiPhong() {
    if (CH.tai) return; CH.tai = true;
    try {
      const [p, t] = await Promise.all([sb.from('chat_phong').select('*').order('tin_cuoi_luc', { ascending: false }).limit(300), sb.from('chat_thanh_vien').select('phong_id,nguoi_id,doc_luc')]);
      if (p.error) throw p.error;
      CH.phong = p.data || []; CH.tv = {}; for (const r of (t.data || [])) (CH.tv[r.phong_id] || (CH.tv[r.phong_id] = [])).push(r);
      CH.loi = '';
    } catch (e) { CH.loi = loiVi(e); if (!CH.phong) CH.phong = []; }
    CH.tai = false; if (['chat', 'rr'].includes(APP.S.view)) veLai();
  }
  const tvCua = (pid) => CH.tv[pid] || [];
  const tenPhong = (p) => p.loai === 'nhom' ? (p.ten || 'Nhóm') : tenNg((tvCua(p.id).find((x) => x.nguoi_id !== LIVE.me.id) || {}).nguoi_id);
  const chuaDoc = (p) => { const m = tvCua(p.id).find((x) => x.nguoi_id === LIVE.me.id); return !!(m && p.tin_cuoi && Date.parse(p.tin_cuoi_luc) > Date.parse(m.doc_luc) + 500); };
  async function taiTin(pid) {
    const { data, error } = await sb.from('chat_tin').select('*').eq('phong_id', pid).order('id', { ascending: false }).limit(200);
    if (error) { toast('Chưa tải được tin nhắn: ' + loiVi(error)); return; }
    CH.tin[pid] = (data || []).reverse(); veChat(true);
  }
  async function daDoc(pid) {
    const m = tvCua(pid).find((x) => x.nguoi_id === LIVE.me.id), now = new Date().toISOString();
    if (m) m.doc_luc = now;
    await sb.from('chat_thanh_vien').update({ doc_luc: now }).eq('phong_id', pid).eq('nguoi_id', LIVE.me.id);
  }
  function veChat(cuon) {
    if (!['chat', 'rr'].includes(APP.S.view)) return;
    const o = document.getElementById('chMsgs'), cuoi = !o || o.scrollHeight - o.scrollTop - o.clientHeight < 120;
    const dang = document.activeElement && document.activeElement.id === 'chNhap' ? document.activeElement.value : null;
    veLai();
    const n = document.getElementById('chMsgs'); if (n && (cuon || cuoi)) n.scrollTop = n.scrollHeight;
    if (dang != null) { const i = document.getElementById('chNhap'); if (i) { i.value = dang; i.focus(); } }
  }
  function batRealtime() {
    if (CH.kenh || !sb.channel) return;
    CH.kenh = sb.channel('sodo-chat').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_tin' }, (ev) => {
      const r = ev.new; if (!r || !r.phong_id) return;
      const L = CH.tin[r.phong_id]; if (L && !L.some((x) => x.id === r.id)) L.push(r);
      const p = (CH.phong || []).find((x) => x.id === r.phong_id);
      if (!p) { taiPhong(); } else { p.tin_cuoi_luc = r.tao_luc; p.tin_cuoi = r.noi_dung || '📷 Hình ảnh'; CH.phong.sort((a, b) => Date.parse(b.tin_cuoi_luc) - Date.parse(a.tin_cuoi_luc)); }
      const dangXem = CH.mo === r.phong_id && ['chat', 'rr'].includes(APP.S.view) && !document.hidden;
      if (dangXem) daDoc(r.phong_id);
      else if (r.nguoi_id !== LIVE.me.id) toast('💬 ' + tenNg(r.nguoi_id) + ': ' + String(r.noi_dung || '📷 Hình ảnh').slice(0, 60));
      veChat(false);
    }).subscribe();
  }
  async function moPhong(pid) {
    CH.mo = pid; CH.them = false; APP.S.view = (CH.phong || []).some((p) => p.id === pid && p.loai === 'nhom') ? 'rr' : 'chat';
    if (!(CH.phong || []).some((p) => p.id === pid)) await taiPhong();
    render(); await taiTin(pid); daDoc(pid);
  }
  function vPhong(p) {
    const L = CH.tin[p.id], toi = LIVE.me.id, nhom = p.loai === 'nhom';
    const tv = tvCua(p.id);
    const msgs = !L ? '<p class="mut sm" style="text-align:center">⏳ Đang tải tin nhắn…</p>' : L.map((m, i) => {
      const minh = m.nguoi_id === toi, dau = !L[i - 1] || L[i - 1].nguoi_id !== m.nguoi_id;
      return `<div class="cb${minh ? ' toi' : ''}">${!minh && nhom && dau ? `<small class="cbt">${esc(tenNg(m.nguoi_id))}</small>` : ''}${(m.hinh || []).length ? `<div class="cbh">${m.hinh.map((u) => `<a href="${esc(xemDrive(u))}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Hình" loading="lazy" referrerpolicy="no-referrer"></a>`).join('')}</div>` : ''}${m.noi_dung ? `<div class="cbn">${esc(m.noi_dung)}</div>` : ''}<small class="cbg">${esc(gioPhut(m.tao_luc))}</small></div>`;
    }).join('') || '<p class="mut sm" style="text-align:center">Chưa có tin nào. Gửi lời chào đầu tiên nha 👋</p>';
    const themDs = CH.them ? `<div class="card mt"><b>Thêm người vào nhóm</b>${chonNguoi(tv.map((x) => x.nguoi_id))}<button class="btn mt" style="width:100%" data-a="chThemXong">Thêm ${CH.chon.length || ''} người</button></div>` : '';
    return `<div class="in pad chwrap"><div class="chhead"><button class="mini" data-a="chVe">‹</button>${avt(tenPhong(p))}<div class="grow"><b>${esc(tenPhong(p))}</b><div class="mut sm">${nhom ? tv.length + ' thành viên: ' + esc(tv.map((x) => tenNg(x.nguoi_id)).join(', ')).slice(0, 140) : esc(vtNg((tv.find((x) => x.nguoi_id !== toi) || {}).nguoi_id))}</div></div>${nhom ? `<button class="mini" data-a="chThem">${CH.them ? 'Đóng' : '＋ Người'}</button>` : ''}</div>${themDs}
      <div class="chmsgs" id="chMsgs">${msgs}</div>
      <form class="chsend" data-f="chGui"><label class="att" aria-label="Gửi hình">📷<input type="file" name="hinh" accept="image/*" multiple hidden data-chh></label><textarea id="chNhap" name="m" rows="1" placeholder="Nhắn tin…" aria-label="Nhập tin nhắn"></textarea><button class="btn"${CH.gui ? ' disabled' : ''}>${CH.gui ? '⏳' : 'Gửi'}</button></form><div id="chHinh" class="mut sm"></div></div>`;
  }
  function chonNguoi(boQua) {
    const tim = gonPh(CH.tim), ds = NS().filter((u) => u.id !== LIVE.me.id && !(boQua || []).includes(u.id) && (!tim || gonPh((u.ho_ten || '') + ' ' + (u.phong || '') + ' ' + (VT[u.vai_tro] || '')).includes(tim)));
    return `<input class="mt" data-chtim value="${esc(CH.tim)}" placeholder="🔍 Tìm tên, phòng, vai trò…" aria-label="Tìm người"><div class="chds">${ds.map((u) => `<label class="chng"><input type="checkbox" data-a="chChon" data-id="${u.id}"${CH.chon.includes(u.id) ? ' checked' : ''}>${avt(u.ho_ten)}<span><b>${esc(u.ho_ten || 'Anh em')}</b><small>${esc(VT[u.vai_tro] || '')}${u.phong ? ' · ' + esc(u.phong) : ''}</small></span></label>`).join('') || '<p class="mut sm">Không thấy ai.</p>'}</div>`;
  }
  function dsPhong(loai) {
    const L = (CH.phong || []).filter((p) => p.loai === loai);
    return L.map((p) => `<button class="chli" data-a="chMo" data-id="${p.id}">${avt(tenPhong(p), true)}<span class="grow"><b>${esc(tenPhong(p))}</b><small>${esc(p.tin_cuoi || (loai === 'nhom' ? tvCua(p.id).length + ' thành viên' : 'Chưa có tin nhắn'))}</small></span><span class="chgio">${p.tin_cuoi ? esc(gioPhut(p.tin_cuoi_luc)) : ''}${chuaDoc(p) ? '<i class="chdot"></i>' : ''}</span></button>`).join('');
  }
  function vChat() {
    if (!CH.phong) taiPhong(); batRealtime();
    const p = CH.mo && (CH.phong || []).find((x) => x.id === CH.mo && x.loai === 'rieng');
    if (p) return vPhong(p);
    if (CH.lap) return `<div class="in pad"><div class="row"><h3 style="margin:0">✏️ Nhắn tin riêng với…</h3><button class="mini" data-a="chHuy">Huỷ</button></div><p class="mut sm">Bấm vào một người để mở cuộc trò chuyện.</p><input class="mt" data-chtim value="${esc(CH.tim)}" placeholder="🔍 Tìm tên, phòng, vai trò…" aria-label="Tìm người"><div class="chds">${NS().filter((u) => u.id !== LIVE.me.id && (!CH.tim || gonPh((u.ho_ten || '') + ' ' + (u.phong || '') + ' ' + (VT[u.vai_tro] || '')).includes(gonPh(CH.tim)))).map((u) => `<button class="chng" data-a="chRieng" data-id="${u.id}">${avt(u.ho_ten)}<span><b>${esc(u.ho_ten || 'Anh em')}</b><small>${esc(VT[u.vai_tro] || '')}${u.phong ? ' · ' + esc(u.phong) : ''}</small></span></button>`).join('')}</div></div>`;
    const nhom = (CH.phong || []).filter((x) => x.loai === 'nhom'), cd = nhom.filter(chuaDoc).length;
    return `<div class="in pad"><button class="btn" style="width:100%" data-a="chLap">✏️ Tin nhắn mới</button>${CH.loi ? `<div class="card ann mt">${esc(CH.loi)}</div>` : ''}
      <h2>Tin nhắn riêng</h2><div class="list">${!CH.phong ? '<p class="mut">⏳ Đang tải…</p>' : dsPhong('rieng') || '<div class="card mut">Chưa có cuộc trò chuyện nào. Bấm “Tin nhắn mới” để nhắn với Sếp, CG hay CTV nha.</div>'}</div>
      <button class="card dlgo mt" data-a="go" data-id="rr"><b>⚡ Rập rình · nhóm nhắn tin (${nhom.length})${cd ? ` <i class="chdot"></i>` : ''}</b><span class="mut sm">Lập nhóm nhanh với Sếp, CG, CTV để nhắn tin và gửi hình</span></button></div>`;
  }
  function vRr() {
    if (!CH.phong) taiPhong(); batRealtime();
    const p = CH.mo && (CH.phong || []).find((x) => x.id === CH.mo && x.loai === 'nhom');
    if (p) return vPhong(p);
    if (CH.lap) return `<div class="in pad"><div class="row"><h3 style="margin:0">⚡ Lập group nhanh</h3><button class="mini" data-a="chHuy">Huỷ</button></div><label class="f mt">Tên nhóm<input data-chten value="${esc(CH.ten)}" placeholder="VD: Chốt căn Bàn Cờ 9,5 tỷ"></label><p class="mut sm mt">Chọn Sếp, CG, CTV vào nhóm (đã chọn ${CH.chon.length}):</p>${chonNguoi([])}<button class="btn mt" style="width:100%" data-a="chTaoNhom"${CH.chon.length ? '' : ' disabled'}>Lập nhóm ${CH.chon.length ? 'với ' + CH.chon.length + ' người' : ''}</button></div>`;
    return `<div class="in pad"><button class="btn" style="width:100%" data-a="chLap">⚡ Lập group nhanh</button>${CH.loi ? `<div class="card ann mt">${esc(CH.loi)}</div>` : ''}<h2>Nhóm của tôi</h2><div class="list">${!CH.phong ? '<p class="mut">⏳ Đang tải…</p>' : dsPhong('nhom') || '<div class="card mut">Chưa có nhóm nào. Bấm “Lập group nhanh” để gom anh em vào 1 nhóm nhắn tin nha.</div>'}</div></div>`;
  }
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.chtim != null) { CH.tim = t.value; const pos = t.selectionStart; veLai(); const n = document.querySelector('[data-chtim]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }
    else if (t.dataset.chten != null) CH.ten = t.value;
    else if (t.id === 'chNhap') { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; }
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t && t.dataset && t.dataset.chh != null) { const n = document.getElementById('chHinh'); if (n) n.textContent = t.files.length ? '📷 Đã chọn ' + t.files.length + ' hình, bấm Gửi nha' : ''; } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'chNhap' && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
  FORM.chGui = (d, f) => {
    if (CH.gui || !CH.mo) return;
    const m = String(d.m || '').trim(), fs = [...(f.querySelector('[name=hinh]').files || [])].slice(0, 10), pid = CH.mo;
    if (!m && !fs.length) return;
    CH.gui = true; nutKhoa(f, true);
    (async () => {
      try {
        const hinh = fs.length ? await luuNhieu(fs, 'chat', 'Chat') : [];
        const { data, error } = await sb.from('chat_tin').insert({ phong_id: pid, noi_dung: m || null, hinh }).select('*').single();
        if (error) throw error;
        const L = CH.tin[pid] || (CH.tin[pid] = []); if (!L.some((x) => x.id === data.id)) L.push(data);
        const p = (CH.phong || []).find((x) => x.id === pid); if (p) { p.tin_cuoi = m || '📷 Hình ảnh'; p.tin_cuoi_luc = data.tao_luc; }
        const i = document.getElementById('chNhap'); if (i) i.value = '';
      } catch (e) { e.chua ? loiDrive(e) : toast('Chưa gửi được: ' + loiVi(e)); }
      CH.gui = false; veChat(true); const i = document.getElementById('chNhap'); if (i && !fs.length) i.focus();
    })();
  };

  /* ---------- Vận động trường: y chang app Hoa Vinh City ---------- */
  const VD_MON = [['da_banh', '⚽', 'Đá banh'], ['chay_bo', '🏃', 'Chạy bộ'], ['dap_xe', '🚴', 'Đạp xe'], ['cau_long', '🏸', 'Cầu lông'], ['pickleball', '🏓', 'Pickleball']];
  const VD_THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const VD = (window.SODO_VD = { lich: null, tg: [], tai: false, f: '', form: false, mon: 'da_banh', loi: '' });
  const vdMon = (k) => VD_MON.find((x) => x[0] === k) || VD_MON[0];
  const isoD = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const vdLoc = (d) => isoD(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  function vdNext(l) { const d = new Date(l.at); if (isNaN(d)) return null; if (!l.wk) return d; const now = Date.now() - 3 * 36e5; while (d.getTime() < now) d.setDate(d.getDate() + 7); return d; }
  async function taiVd() {
    if (VD.tai) return; VD.tai = true;
    try {
      const [l, t] = await Promise.all([sb.from('van_dong_lich').select('*').order('bat_dau').limit(300), sb.from('van_dong_tham_gia').select('lich_id,ngay,nguoi_id').gte('ngay', isoD(new Date(Date.now() - 2 * 864e5))).limit(5000)]);
      if (l.error) throw l.error;
      VD.lich = (l.data || []).map((r) => ({ id: r.id, mon: r.mon, at: vdLoc(new Date(r.bat_dau)), wk: !!r.hang_tuan, place: r.dia_diem || '', note: r.ghi_chu || '', cho: r.so_cho, by: r.nguoi_tao_id }));
      VD.tg = (t.error ? [] : (t.data || [])).map((r) => ({ lich: r.lich_id, ngay: r.ngay, who: r.nguoi_id })); VD.loi = '';
    } catch (e) { VD.loi = loiVi(e); if (!VD.lich) VD.lich = []; }
    VD.tai = false; if (APP.S.view === 'vdt') veLai();
  }
  function vdItems() { const lim = Date.now() - 3 * 36e5; return (VD.lich || []).map((l) => { const d = vdNext(l); if (!d) return null; const ngay = isoD(d); return { l, d, ngay, ppl: VD.tg.filter((t) => t.lich === l.id && t.ngay === ngay).map((t) => t.who) }; }).filter((x) => x && x.d.getTime() >= lim).sort((a, b) => a.d - b.d); }
  function vdKhi(d) { const t = new Date(); t.setHours(0, 0, 0, 0); const x = new Date(d); x.setHours(0, 0, 0, 0); const n = Math.round((x - t) / 864e5); const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); return { txt: VD_THU[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' · ' + hm, tag: n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : n > 1 && n < 7 ? 'Còn ' + n + ' ngày' : '' }; }
  function vdCard(it) {
    const { l, d, ppl } = it, [k, ic, ten] = vdMon(l.mon), w = vdKhi(d), toi = LIVE.me.id, joined = ppl.includes(toi), full = l.cho && ppl.length >= l.cho && !joined;
    const canDel = l.by === toi || QL.includes(LIVE.me.vai_tro) || LIVE.me.vai_tro === 'sep';
    return `<div class="card mt"><div class="vdc"><div class="vdi vd-${k}" aria-hidden="true">${ic}</div><div class="grow" style="min-width:0">
      <div class="row"><b>${ten}</b>${w.tag ? `<span class="tag ${w.tag === 'Hôm nay' ? 'r' : 'y'}">${w.tag}</span>` : ''}</div>
      <div class="sm" style="font-weight:700">🕒 ${w.txt}${l.wk ? ' · <span class="tag k">Hằng tuần</span>' : ''}</div>
      ${l.place ? `<div class="mut sm">📍 <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.place)}" target="_blank" rel="noopener">${esc(l.place)}</a></div>` : ''}
      ${l.note ? `<div class="mut sm">📝 ${esc(l.note)}</div>` : ''}
      <div class="mut sm">👤 Tạo bởi ${esc(tenNg(l.by))} · <b>${ppl.length}${l.cho ? '/' + l.cho : ''}</b> người tham gia</div>
      ${ppl.length ? `<div class="vdppl">${ppl.map((p) => `<span class="tag">${esc(tenNg(p))}</span>`).join('')}</div>` : ''}
      <div class="vdbar"><button class="btn${joined ? ' dlxanhbg' : ' cg'}" data-a="vdJoin" data-id="${l.id}|${it.ngay}" ${full ? 'disabled' : ''}>${joined ? '✓ Đã tham gia' : full ? 'Đã đủ người' : '🙋 Tham gia'}</button><button class="btn g" data-a="vdIcs" data-id="${l.id}">📅 Lưu lịch</button>${canDel ? `<button class="btn g" data-a="vdDel" data-id="${l.id}" aria-label="Xoá lịch">🗑️</button>` : ''}</div>
    </div></div></div>`;
  }
  function vVdt() {
    if (!VD.lich) taiVd();
    const f = VD.f, all = vdItems(), L = all.filter((x) => !f || x.l.mon === f), toi = LIVE.me.id;
    const mine = all.filter((x) => x.ppl.includes(toi)).length, wk = all.filter((x) => x.d.getTime() <= Date.now() + 7 * 864e5).length;
    const m = VD.mon, t = new Date(); t.setDate(t.getDate() + 1);
    const form = VD.form ? `<div class="card mt"><b>Tạo lịch vận động mới</b><div class="vdmon mt">${VD_MON.map(([k, ic, ten]) => `<button class="${m === k ? 'on' : ''}" data-a="vdPick" data-id="${k}" aria-pressed="${m === k}"><span>${ic}</span>${ten}</button>`).join('')}</div>
      <div class="grid2 mt"><label class="f">Ngày<input type="date" id="vdNgay" value="${isoD(t)}"></label><label class="f">Giờ<input type="time" id="vdGio" value="${m === 'chay_bo' || m === 'dap_xe' ? '05:30' : '19:00'}"></label></div>
      <label class="row sm mt" style="justify-content:flex-start;gap:8px"><input type="checkbox" id="vdWk" checked style="width:auto"> Lặp lại hằng tuần (cùng thứ, cùng giờ)</label>
      <input class="mt" id="vdNoi" placeholder="Địa điểm (sân, công viên, điểm hẹn…)"><div class="grid2 mt"><input id="vdCho" type="number" min="1" max="200" inputmode="numeric" placeholder="Số người tối đa"><input id="vdNote" placeholder="Ghi chú (chia tiền sân…)"></div>
      <div class="grid2 mt"><button class="btn cg" data-a="vdAdd">Tạo lịch</button><button class="btn g" data-a="vdForm">Huỷ</button></div></div>` : `<button class="btn cg mt" style="width:100%" data-a="vdForm">＋ Tạo lịch vận động</button>`;
    return `<div class="in pad"><p class="mut" style="margin-top:0">Khỏe để chạy việc! Anh em hẹn nhau đá banh, chạy bộ, đạp xe, cầu lông, pickleball. Bấm <b>Tham gia</b> để cả Vùng biết bạn đi.</p>
      <div class="grid2"><div class="card" style="text-align:center"><b style="font-size:22px">${wk}</b><div class="mut sm">buổi trong 7 ngày tới</div></div><div class="card" style="text-align:center"><b style="font-size:22px">${mine}</b><div class="mut sm">buổi bạn tham gia</div></div></div>
      ${VD.loi ? `<div class="card ann mt">${esc(VD.loi)}</div>` : ''}${form}
      <div class="pkchip gioq mt"><button class="${!f ? 'on' : ''}" data-a="vdFilter" data-id="">Tất cả</button>${VD_MON.map(([k, ic, ten]) => `<button class="${f === k ? 'on' : ''}" data-a="vdFilter" data-id="${k}">${ic} ${ten}</button>`).join('')}</div>
      ${!VD.lich ? '<p class="mut mt">⏳ Đang tải lịch…</p>' : L.map(vdCard).join('') || `<div class="card mut mt">Chưa có lịch ${f ? vdMon(f)[2].toLowerCase() + ' ' : ''}nào sắp tới. Tạo lịch đầu tiên rủ anh em nha! 💪</div>`}</div>`;
  }
  const valId = (i) => { const e = document.getElementById(i); return e ? String(e.value || '').trim() : ''; };

  /* ---------- gắn vào app ---------- */
  const vCu2 = { ks: V.ks, tb: V.tb, chat: V.chat, rr: V.rr, vdt: V.vdt };
  V.ks = () => banThat() ? vKs() : vCu2.ks();
  V.tb = () => banThat() ? vTb() : vCu2.tb();
  V.chat = () => banThat() ? vChat() : vCu2.chat();
  V.rr = () => banThat() ? vRr() : vCu2.rr();
  V.vdt = () => banThat() ? vVdt() : vCu2.vdt();
  const fCu2 = { notice: FORM.notice };
  FORM.notice = (d, f) => {
    if (!banThat()) return fCu2.notice(d, f);
    const fl = f.querySelector('[name=img]') && f.querySelector('[name=img]').files[0];
    voiDrive(f, async () => {
      const img = fl ? (await luuNhieu([fl], 'thong_bao', d.t))[0] : '';
      const n = new Date();
      APP.S.notices.unshift({ id: 'tb' + Date.now(), t: d.t, m: d.m, p: d.p, ai: tenToi(), byId: LIVE.me.id, ngay: String(n.getDate()).padStart(2, '0') + '/' + String(n.getMonth() + 1).padStart(2, '0'), ts: Date.now(), img });
      APP.save(); f.reset(); render(); toast('📣 Đã gửi thông báo tới toàn Vùng');
    });
  };
  const ksokCu = ACT.ksok;
  Object.assign(ACT, {
    ksok: (id) => { if (!banThat()) return ksokCu(id); const s = (APP.S.surveys || []).find((x) => String(x.id) === String(id)); if (!s) return; s.ok = true; const p = APP.S.pts.find((x) => x.ai === s.by && x.vc === 'Khảo sát nhà' && x.note === s.dc && x.st !== 'ok'); if (p) p.st = 'ok'; APP.save(); render(); toast('Đã duyệt khảo sát, cộng điểm cho ' + s.by); },
    ksMo: (id) => { KS.mo = KS.mo === id ? '' : id; render(); },
    ksXoa: (id) => {
      if (KS.xoa !== id) { KS.xoa = id; render(); setTimeout(() => { if (KS.xoa === id) { KS.xoa = ''; render(); } }, 5000); return; }
      KS.xoa = ''; const S = APP.S, i = S.surveys.findIndex((x) => String(x.id) === id); if (i < 0) return;
      const s = S.surveys[i], ids = (s.ph || []).map(idDriveCua).filter(Boolean);
      S.surveys.splice(i, 1);
      const p = S.pts.findIndex((x) => x.ai === s.by && x.vc === 'Khảo sát nhà' && x.note === s.dc && x.st !== 'ok'); if (p >= 0) S.pts.splice(p, 1);
      APP.save(); render(); toast('Đã xoá khảo sát');
      if (ids.length) goiDrive({ viec: 'bo', file_ids: ids }).catch(() => {});
    },
    tbXoa: (i) => {
      if (TB.xoa !== i) { TB.xoa = i; render(); setTimeout(() => { if (TB.xoa === i) { TB.xoa = ''; render(); } }, 5000); return; }
      TB.xoa = ''; const n = APP.S.notices[+i]; if (!n) return; APP.S.notices.splice(+i, 1); APP.save(); render(); toast('Đã gỡ thông báo');
      const fid = idDriveCua(n.img); if (fid) goiDrive({ viec: 'bo', file_ids: [fid] }).catch(() => {});
    },
    chLap: () => { CH.lap = true; CH.chon = []; CH.tim = ''; CH.ten = ''; render(); },
    chHuy: () => { CH.lap = false; CH.chon = []; CH.tim = ''; render(); },
    chVe: () => { CH.mo = null; CH.them = false; render(); },
    chMo: (id) => moPhong(id),
    chChon: (id) => { const i = CH.chon.indexOf(id); if (i >= 0) CH.chon.splice(i, 1); else CH.chon.push(id); veLai(); },
    chRieng: async (id) => { const { data, error } = await sb.rpc('mo_chat_rieng', { p_nguoi: id }); if (error) return toast('Chưa mở được: ' + loiVi(error)); CH.lap = false; CH.tim = ''; await taiPhong(); moPhong(data); },
    chTaoNhom: async () => {
      if (!CH.chon.length) return toast('Chọn ít nhất 1 người nha');
      const { data, error } = await sb.rpc('tao_nhom_chat', { p_ten: CH.ten || 'Nhóm Rập rình', p_ds: CH.chon });
      if (error) return toast('Chưa lập được nhóm: ' + loiVi(error));
      CH.lap = false; CH.chon = []; CH.tim = ''; await taiPhong(); toast('⚡ Đã lập nhóm'); moPhong(data);
    },
    chThem: () => { CH.them = !CH.them; CH.chon = []; CH.tim = ''; render(); },
    chThemXong: async () => {
      if (!CH.chon.length) return toast('Chọn người để thêm nha');
      const { error } = await sb.rpc('them_vao_nhom', { p_phong: CH.mo, p_ds: CH.chon });
      if (error) return toast('Chưa thêm được: ' + loiVi(error));
      CH.them = false; CH.chon = []; await taiPhong(); render(); toast('Đã thêm người vào nhóm');
    },
    vdFilter: (k) => { VD.f = k; render(); },
    vdForm: () => { VD.form = !VD.form; render(); },
    vdPick: (k) => { const keep = {}; ['vdNgay', 'vdNoi', 'vdCho', 'vdNote'].forEach((i) => keep[i] = valId(i)); const wk = (document.getElementById('vdWk') || {}).checked; VD.mon = k; render(); for (const i in keep) { const e = document.getElementById(i); if (e && keep[i]) e.value = keep[i]; } const w = document.getElementById('vdWk'); if (w && wk === false) w.checked = false; },
    vdAdd: async () => {
      const ng = valId('vdNgay'), gio = valId('vdGio'); if (!ng || !gio) return toast('Chọn ngày và giờ nhé');
      const at = ng + 'T' + gio; if (isNaN(new Date(at))) return toast('Ngày giờ chưa đúng');
      const wk = !!(document.getElementById('vdWk') || {}).checked; if (!wk && new Date(at).getTime() < Date.now()) return toast('Giờ này đã qua rồi, chọn giờ sắp tới nha');
      const c = parseInt(valId('vdCho'), 10);
      const { data, error } = await sb.from('van_dong_lich').insert({ mon: VD.mon, bat_dau: new Date(at).toISOString(), hang_tuan: wk, dia_diem: valId('vdNoi').slice(0, 200), ghi_chu: valId('vdNote').slice(0, 300), so_cho: c > 0 ? Math.min(c, 200) : null }).select('id').single();
      if (error) return toast('Chưa tạo được lịch: ' + loiVi(error));
      await sb.from('van_dong_tham_gia').insert({ lich_id: data.id, ngay: isoD(vdNext({ at, wk })) });
      VD.form = false; await taiVd(); render(); toast('Đã tạo lịch ' + vdMon(VD.mon)[2].toLowerCase() + ', bạn đã tự tham gia 💪');
    },
    vdJoin: async (v) => {
      const [id, ngay] = v.split('|'), on = VD.tg.some((t) => t.lich === +id && t.ngay === ngay && t.who === LIVE.me.id);
      const { error } = on ? await sb.from('van_dong_tham_gia').delete().eq('lich_id', +id).eq('ngay', ngay).eq('nguoi_id', LIVE.me.id) : await sb.from('van_dong_tham_gia').insert({ lich_id: +id, ngay });
      if (error && error.code !== '23505') return toast(loiVi(error));
      await taiVd(); render(); toast(on ? 'Đã huỷ tham gia buổi này' : 'Đã tham gia, hẹn gặp ở sân nha! 🙌');
    },
    vdDel: async (id) => { const { error } = await sb.from('van_dong_lich').delete().eq('id', +id); if (error) return toast(loiVi(error)); await taiVd(); render(); toast('Đã xoá lịch'); },
    vdIcs: (id) => {
      const l = (VD.lich || []).find((x) => x.id === +id); if (!l) return; const d = vdNext(l), [, ic, ten] = vdMon(l.mon);
      const z = (x) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), e = new Date(d.getTime() + (l.mon === 'dap_xe' ? 3 : l.mon === 'chay_bo' ? 1.5 : 2) * 36e5);
      const tx = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//So Do Vung Trung Tam//Van dong truong//VI', 'BEGIN:VEVENT', 'UID:vd-' + l.id + '-' + isoD(d) + '@sodovungtrungtam', 'DTSTAMP:' + z(new Date()), 'DTSTART:' + z(d), 'DTEND:' + z(e), ...(l.wk ? ['RRULE:FREQ=WEEKLY'] : []), 'SUMMARY:' + tx(ic + ' ' + ten + ' cùng Sổ Đỏ Vùng Trung Tâm'), 'LOCATION:' + tx(l.place), 'DESCRIPTION:' + tx(l.note), 'BEGIN:VALARM', 'TRIGGER:-PT60M', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(ten + ' sau 1 tiếng nữa'), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a'); a.href = url; a.download = 'so-do-' + l.mon + '.ics'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000); toast('Mở file vừa tải để thêm vào lịch, có nhắc trước 1 tiếng');
    }
  });
  /* tin nhắn mới đến cả khi đang ở màn hình khác */
  { const t0 = setInterval(() => { if (banThat() && VUNG.san) { clearInterval(t0); batRealtime(); taiPhong(); } }, 1500); }

  /* ================= Thi đua · Chăm khách · Thời gian biểu · Góp ý · Trang chủ · Phòng của tôi chạy thật (Di 20/12/2026) ================= */
  const uidToi = () => (LIVE.me && LIVE.me.id) || '';
  const laQL = () => QL.includes(LIVE.me && LIVE.me.vai_tro);
  const PTS_SD = { 'Khảo sát nhà': 3, 'Lưu khách': 1, 'Đăng quảng cáo': 1, 'Dẫn khách': 5, 'Nhập nguồn hàng · Ký nhà': 5, 'Tuyển CTV': 10 };
  const PTK_SD = { sep: ['Tuyển CTV', 'Nhập nguồn hàng · Ký nhà', 'Đăng quảng cáo', 'Dẫn khách', 'Lưu khách', 'Khảo sát nhà'], cg: ['Nhập nguồn hàng · Ký nhà', 'Dẫn khách', 'Khảo sát nhà', 'Đăng quảng cáo', 'Lưu khách'], ctv: ['Khảo sát nhà', 'Dẫn khách', 'Đăng quảng cáo', 'Lưu khách'] };
  const DUA = { sep: 'Đường đua các sếp', cg: 'Đường đua chuyên gia', ctv: 'Đường đua cộng tác viên' };
  const duaCua = (vt) => (vt === 'cg' ? 'cg' : vt === 'ctv' ? 'ctv' : 'sep');
  const ngayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const tsDiem = (p) => +p.ts || Date.parse(p.day || '') || 0;
  const cuaNguoi = (x, u) => (x.byId ? x.byId === u.id : (x.ai || x.by) === u.ho_ten);
  const laCuaToi = (x) => (x.byId ? x.byId === uidToi() : (x.ai || x.by) === tenToi());
  function themDiem(vc, note) {
    APP.S.pts.unshift({ id: 'p' + Date.now() + Math.random().toString(36).slice(2, 5), ai: tenToi(), byId: LIVE.me.id, ts: Date.now(), byId: uidToi(), vc, d: PTS_SD[vc] || 0, note: note || '', st: 'cho', day: ngayISO(), ts: Date.now() });
  }
  const cachNgay = (ts) => { const n = Math.floor((Date.now() - ts) / 864e5); return n <= 0 ? 'hôm nay' : n === 1 ? 'hôm qua' : n + ' ngày trước'; };

  /* ---------- Thi đua tính điểm ---------- */
  function vTd() {
    const S = APP.S, me = LIVE.me, ql = laQL(), toiDua = duaCua(me.vai_tro);
    const g = S.tab.rg || toiDua, k = S.tab.tdk || 'thang', t0 = batDauKy(k);
    const ok = (S.pts || []).filter((p) => p.st === 'ok' && tsDiem(p) >= t0 - 864e5 / 3);
    const nguoiDua = NS().filter((u) => duaCua(u.vai_tro) === g);
    if (g === toiDua && !nguoiDua.some((u) => u.id === me.id)) nguoiDua.push({ id: me.id, ho_ten: tenToi(), vai_tro: me.vai_tro });
    const bang = nguoiDua.map((u) => [u, ok.filter((p) => cuaNguoi(p, u)).reduce((a, p) => a + (+p.d || 0), 0)]).sort((a, b) => b[1] - a[1] || String(a[0].ho_ten).localeCompare(String(b[0].ho_ten), 'vi'));
    const mx = Math.max(bang[0] ? bang[0][1] : 1, 1);
    const cuaToi = (S.pts || []).filter(laCuaToi), tong = (st) => cuaToi.filter((p) => p.st === st && (st !== 'ok' || tsDiem(p) >= t0 - 864e5 / 3)).reduce((a, p) => a + (+p.d || 0), 0);
    const bangToi = NS().filter((u) => duaCua(u.vai_tro) === toiDua).map((u) => [u.id, ok.filter((p) => cuaNguoi(p, u)).reduce((a, p) => a + (+p.d || 0), 0)]).sort((a, b) => b[1] - a[1]);
    const hang = bangToi.findIndex((x) => x[0] === me.id) + 1;
    const cho = (S.pts || []).filter((p) => p.st === 'cho').sort((a, b) => tsDiem(b) - tsDiem(a));
    const lane = ([u, v], i) => `<div class="lane${u.id === me.id ? ' me' : ''}"><span class="lr">${i + 1}</span><span class="ln">${esc(u.ho_ten || 'Anh em')}</span><div class="trk2"><i style="width:${Math.max(4, v / mx * 100)}%"><em>${esc(viTat(u.ho_ten || '?'))}</em></i></div><b>${v}</b></div>`;
    const kyTen = KY.find((x) => x[0] === k)[1];
    const st = { ok: ['k', 'Đã duyệt'], cho: ['y', 'Chờ duyệt'], no: ['r', 'Bị loại'] };
    return `<div class="in pad"><div class="grid"><div class="tile"><b style="font-size:30px;color:var(--red)">${tong('ok')}</b><span>Điểm đã duyệt của tôi · ${esc(kyTen.toLowerCase())}${hang ? ' · hạng ' + hang + '/' + bangToi.length : ''}</span></div><div class="tile"><b style="font-size:30px;color:#b8860b">${tong('cho')}</b><span>Điểm đang chờ sếp duyệt</span></div></div>
      <div class="race mt"><div class="tabs">${KY.map(([v, l]) => `<button class="${v === k ? 'on' : ''}" data-a="tab" data-k="tdk" data-id="${v}">${l}</button>`).join('')}</div>
      <div class="tabs mt">${[['sep', 'Các sếp'], ['cg', 'Chuyên gia'], ['ctv', 'Cộng tác viên']].map(([v, l]) => `<button class="${v === g ? 'on' : ''}" data-a="tab" data-k="rg" data-id="${v}">${l}</button>`).join('')}</div>
      <h3>${DUA[g]} · ${esc(kyTen.toLowerCase())}</h3><div class="rules">${PTK_SD[g].map((x) => `<span>${esc(x)} <b>+${PTS_SD[x]}</b></span>`).join('')}</div>
      <div class="lanes">${bang.map(lane).join('') || '<p class="sm">Chưa có anh em nào trong đường đua này.</p>'}</div><p class="sm" style="opacity:.8">Vụ chốt không tính điểm thi đua. Điểm được cộng sau khi sếp duyệt.</p></div>
      ${ql ? `<div class="row"><h2>Chờ xét duyệt (${cho.length})</h2>${cho.length > 1 ? '<button class="mini" data-a="tdHet">✓ Duyệt hết</button>' : ''}</div><div class="list">${cho.map((p) => `<div class="card"><div class="row"><b>${esc(p.ai || 'Anh em')} · ${esc(p.vc)}</b><span class="tag y">+${+p.d || 0}</span></div><div class="mut sm">${esc(cachNgay(tsDiem(p)))}${p.note ? ' · ' + esc(p.note) : ''}</div><div class="row g8"><button class="btn" data-a="pt" data-k="ok" data-id="${esc(String(p.id))}">Duyệt</button><button class="btn g" data-a="pt" data-k="no" data-id="${esc(String(p.id))}">Loại</button></div></div>`).join('') || '<div class="card mut">Đã duyệt hết rồi nha 👍</div>'}</div>` : ''}
      <h2>Ghi nhận nhiệm vụ</h2><form class="card form" data-f="pt"><div class="fg">${F('Nhiệm vụ', `<select name="vc">${PTK_SD[toiDua].map((x) => `<option value="${esc(x)}">${esc(x)} (+${PTS_SD[x]})</option>`).join('')}</select>`)}${F('Chi tiết', '<input name="note" placeholder="VD: dẫn chị Lan xem căn Cộng Hòa">')}</div><button class="btn">Gửi sếp duyệt</button></form>
      <p class="mut sm mt">Khảo sát nhà, lưu khách, dẫn khách (Chăm khách lên bước) và nhập nhà mới làm trên app sẽ tự ghi điểm chờ duyệt.</p>
      <h2>Điểm của tôi gần đây</h2><div class="list">${cuaToi.slice().sort((a, b) => tsDiem(b) - tsDiem(a)).slice(0, 15).map((p) => `<div class="card"><div class="row"><b>${esc(p.vc)}</b><span class="tag ${st[p.st] ? st[p.st][0] : ''}">${st[p.st] ? st[p.st][1] : esc(p.st)} · +${+p.d || 0}</span></div><div class="mut sm">${esc(cachNgay(tsDiem(p)))}${p.note ? ' · ' + esc(p.note) : ''}</div></div>`).join('') || '<div class="card mut">Chưa có điểm nào. Ghi nhận nhiệm vụ đầu tiên ở trên nha!</div>'}</div></div>`;
  }

  /* ---------- Chăm khách ---------- */
  const STG_SD = ['V1 · Tiếp nhận nhu cầu', 'V2 · Dẫn xem lần 1', 'V3 · Dẫn xem lần 2', 'V4 · Thương lượng', 'V5 · Đặt cọc', 'Đã chốt'];
  const CTV_VAO = ['ct', 'gdv', 'tkv', 'tl', 'sep', 'cg'];
  const CK = { xoa: '' };
  const khachToi = () => (APP.S.clients || []).filter(laCuaToi);
  const ngayChua = (c) => Math.max(0, Math.floor((Date.now() - (+c.last || 0)) / 864e5));
  const ccCon = (c) => (c.cc ? Math.round((new Date(c.cc + 'T00:00') - new Date(ngayISO() + 'T00:00')) / 864e5) : null);
  const ngayVN = (s) => { const p = String(s || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : s; };
  const ycTxt = (c) => `${esc(c.q || 'Mọi quận')} · ${esc(c.l || 'mọi loại')} · ${gTy(c.min)}–${+c.max >= 999 ? '…' : gTy(c.max)} tỷ${+c.dt ? ' · từ ' + esc(c.dt) + ' m²' : ''}${c.yc ? ' · ' + esc(c.yc) : ''}`;
  const khopNl = (r) => nlDs().filter((x) => (!r.q || x.q === r.q) && (!r.l || x.l === r.l) && (+x.gia || 0) >= (+r.min || 0) && (+x.gia || 0) <= (+r.max || 999) && (+x.dtd || 0) >= (+r.dt || 0));
  function theKhach(c) {
    const a = ngayChua(c), d = ccCon(c), id = esc(String(c.id));
    return `<div class="card ck${c.hot ? ' hotc' : ''}"><div class="row"><b>${esc(c.ten)} ${c.hot ? '<span class="tag r">Nóng</span>' : ''}</b><button class="mini" data-a="hot" data-id="${id}">${c.hot ? 'Bỏ nóng' : 'Đánh dấu nóng'}</button></div>
      ${c.sdt ? `<div class="sm">📞 <a href="tel:${esc(String(c.sdt).replace(/[^\d+]/g, ''))}">${esc(c.sdt)}</a></div>` : ''}<div class="mut sm">${ycTxt(c)}</div>
      <p class="sm">Bước: <b class="red">${STG_SD[c.v] || ''}</b></p><div class="stg">${STG_SD.map((_, i) => `<i class="${i < c.v ? 'done' : i === c.v ? 'on' : ''}"></i>`).join('')}</div>
      <div class="chips2"><span class="${a >= 3 && c.v < 5 ? 'bad' : ''}">${a ? a + ' ngày chưa tương tác' : 'Đã tương tác hôm nay'}</span>${d !== null ? `<span class="${d >= 0 && d <= 3 ? 'bad' : ''}">${d > 0 ? 'Công chứng sau ' + d + ' ngày (' + ngayVN(c.cc) + ')' : d === 0 ? 'Hôm nay công chứng' : 'Đã công chứng ' + ngayVN(c.cc)}</span>` : ''}</div>
      <div class="row g8 mt"><button class="btn g" data-a="ckTim" data-id="${id}">🔎 Tìm nhà khớp khách</button></div>
      ${c.v >= 4 ? `<form class="send mt" data-f="cc" data-id="${id}"><label class="fld" style="margin:0"><span>Ngày công chứng (app sẽ nhắc)</span><input type="date" name="cc" value="${esc(c.cc || '')}"></label><button class="btn g">Lưu</button></form>` : ''}
      <form class="send mt" data-f="note" data-id="${id}"><input name="note" value="${esc(c.note || '')}" placeholder="Ghi chú lần chăm gần nhất…" aria-label="Ghi chú"><button class="btn g">Lưu</button></form>
      <div class="row g8"><button class="btn g" data-a="touch" data-id="${id}">Đã tương tác hôm nay</button>${c.v > 0 ? `<button class="btn g" data-a="mv" data-k="-1" data-id="${id}">Lùi bước</button>` : ''}${c.v < 5 ? `<button class="btn" data-a="mv" data-k="1" data-id="${id}">Lên bước tiếp: ${STG_SD[c.v + 1].split(' · ').pop()}</button>` : '<span class="tag k">Đã chốt · báo vụ chốt cho trợ lý</span>'}</div>
      <div class="row g8 mt"><button class="mini" data-a="ckXoa" data-id="${id}">${CK.xoa === String(c.id) ? '⚠️ Ấn lần nữa để xoá' : '🗑 Xoá khách'}</button></div></div>`;
  }
  function vCtv() {
    const S = APP.S, l = (S.ctvreq || []).filter(laCuaToi).sort((a, b) => (+b.ts || 0) - (+a.ts || 0)), ctvs = NS().filter((u) => u.vai_tro === 'ctv');
    return `<div class="card hl sm">Lưu lại nhà mà CTV nhờ tìm. Khi anh chị nhập căn ở <b>Nhập nhà mới</b> khớp yêu cầu, app tự báo ở đây, bấm một nút là gửi thông tin căn qua Chat riêng cho CTV đó.</div>
      <div class="list mt">${l.map((r) => { const m = khopNl(r).filter((x) => x.byId === uidToi()), sent = r.sent || []; return `<div class="card ctvr${m.some((x) => !sent.includes(String(x.id))) ? ' fire' : ''}"><div class="row"><b>${esc(r.ctv)}</b>${r.phong ? `<span class="tag">Phòng ${esc(r.phong)}</span>` : ''}</div>
        <div class="mut sm">Cần: ${ycTxt(r)}</div>${r.note ? `<p class="sm">${esc(r.note)}</p>` : ''}<div class="chips2"><span>Nhận yêu cầu ${esc(ngayVN(r.day))}</span>${m.length ? `<span class="new">${m.length} căn anh chị nhập khớp</span>` : '<span>Chưa có căn khớp</span>'}</div>
        ${m.slice(0, 6).map((x) => `<div class="kym mt"><div class="sm"><b>${esc(x.dc)}, ${esc(x.q)}</b> · ${esc(x.dtd)} m² · ${gTy(x.gia)} tỷ</div>${sent.includes(String(x.id)) ? '<span class="tag k">Đã gửi qua chat</span>' : `<button class="btn" data-a="ckGuiCtv" data-id="${esc(String(r.id))}|${esc(String(x.id))}">Gửi cho ${esc(r.ctv)}</button>`}</div>`).join('')}
        <div class="row g8 mt"><button class="mini" data-a="ckXoaYc" data-id="${esc(String(r.id))}">Xoá yêu cầu</button></div></div>`; }).join('') || '<div class="card mut">Chưa lưu yêu cầu nào của CTV.</div>'}</div>
      <h2>Lưu yêu cầu tìm nhà của CTV</h2><form class="card form" data-f="ckYc"><div class="fg">${F('Cộng tác viên', ctvs.length ? `<select name="ctv">${ctvs.map((u) => `<option value="${esc(u.id)}">${esc(u.ho_ten || 'CTV')}${u.phong ? ' · ' + esc(u.phong) : ''}</option>`).join('')}</select>` : '<input disabled value="Chưa có CTV nào được duyệt">')}${F('Quận', '<select name="q"><option value="">Bất kỳ</option>' + QUAN_SD.map((q) => `<option>${q}</option>`).join('') + '</select>')}${F('Loại nhà', '<select name="l"><option value="">Bất kỳ</option>' + LOAI_SD.map((q) => `<option>${esc(q)}</option>`).join('') + '</select>')}${F('Giá từ (tỷ)', '<input name="min" inputmode="decimal" value="5">')}${F('Giá đến (tỷ)', '<input name="max" inputmode="decimal" value="10">')}${F('Diện tích tối thiểu (m²)', '<input name="dt" inputmode="decimal" value="40">')}</div>${F('Yêu cầu riêng', '<input name="yc" placeholder="VD: nở hậu, gần trường">')}${F('Ghi chú về khách của CTV', '<input name="note" placeholder="VD: khách mua ở, có sẵn 6 tỷ">')}<button class="btn"${ctvs.length ? '' : ' disabled'}>Lưu yêu cầu</button></form>`;
  }
  function vCk() {
    const S = APP.S, cl = khachToi().sort((a, b) => (b.hot - a.hot) || (a.v - b.v)), ctv = CTV_VAO.includes(LIVE.me.vai_tro);
    let k = S.tab.ckf || 'all'; if (k === 'ctv' && !ctv) k = 'all';
    const l = cl.filter((c) => k === 'all' || (k === 'hot' && c.hot) || (k === 'cold' && c.v < 5 && ngayChua(c) >= 3) || (k === 'cc' && ccCon(c) !== null && ccCon(c) >= 0));
    const soYc = (S.ctvreq || []).filter(laCuaToi).length;
    return `<div class="in pad"><div class="card hl sm">5 vòng dẫn khách: Tiếp nhận nhu cầu → Dẫn xem lần 1 → Dẫn xem lần 2 → Thương lượng → Đặt cọc → Đã chốt. Khách của ai nấy thấy, sếp chỉ thấy số lượng theo vòng.</div>
      <div class="pipe mt">${STG_SD.map((s, i) => `<div><b>${cl.filter((c) => c.v === i).length}</b><span>${s.split(' · ').pop()}</span></div>`).join('')}</div>
      <div class="mt"><div class="tabs">${[['all', 'Tất cả (' + cl.length + ')'], ['hot', 'Khách nóng'], ['cold', 'Cần tương tác'], ['cc', 'Lịch công chứng'], ...(ctv ? [['ctv', 'CTV tiềm năng (' + soYc + ')']] : [])].map(([v, t]) => `<button class="${v === k ? 'on' : ''}" data-a="tab" data-k="ckf" data-id="${v}">${t}</button>`).join('')}</div></div>
      ${k === 'ctv' ? vCtv() : `<div class="list">${l.map(theKhach).join('') || '<div class="card mut">Không có khách trong mục này.</div>'}</div>
      <h2>Thêm khách</h2><form class="card form" data-f="client"><div class="fg">${F('Tên khách', '<input name="ten" required placeholder="VD: Anh Tuấn">')}${F('Số điện thoại', '<input name="sdt" inputmode="tel" placeholder="Không bắt buộc">')}${F('Quận', '<select name="q"><option value="">Bất kỳ</option>' + QUAN_SD.map((q) => `<option>${q}</option>`).join('') + '</select>')}${F('Loại nhà', '<select name="l"><option value="">Bất kỳ</option>' + LOAI_SD.map((q) => `<option>${esc(q)}</option>`).join('') + '</select>')}${F('Giá từ (tỷ)', '<input name="min" inputmode="decimal" placeholder="VD: 7">')}${F('Giá đến (tỷ)', '<input name="max" inputmode="decimal" placeholder="VD: 10">')}${F('Diện tích tối thiểu (m²)', '<input name="dt" inputmode="decimal" placeholder="VD: 40">')}</div>${F('Yêu cầu riêng', '<input name="yc" placeholder="VD: hẻm xe hơi, gần trường">')}<label class="chk2"><input type="checkbox" name="hot"> Khách nóng</label><button class="btn">Lưu khách · +${PTS_SD['Lưu khách']} điểm</button></form>`}</div>`;
  }
  const soTy = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return isNaN(n) ? 0 : n; };

  /* ---------- Thời gian biểu ---------- */
  const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], TUAN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], GIO_LB = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
  const LICH_CHUNG = [['sep', 'Các sếp'], ['tl', 'Trợ lý'], ['cg', 'Chuyên gia'], ['ctv', 'CTV']];
  const nhomLich = (vt) => (['ct', 'gdv', 'tkv', 'sep'].includes(vt) ? 'sep' : vt);
  const lichCua = (x, own) => x.ai === own;
  const suaLich = (x) => laQL() || x.byId === uidToi() || x.ai === 'u:' + uidToi();
  function vLich() {
    const S = APP.S, toi = 'u:' + uidToi(), own = S.tab.lo || toi, dn = THU[new Date().getDay()], day = S.tab.ld || dn;
    const items = (S.sched || []).filter((x) => lichCua(x, own)), cell = (d, h) => items.filter((x) => x.day === d && +String(x.gio).slice(0, 2) === h);
    const list = items.filter((x) => x.day === day).sort((a, b) => String(a.gio).localeCompare(String(b.gio)));
    const nhom = nhomLich(LIVE.me.vai_tro), choThem = own === toi || laQL();
    return `<div class="in pad"><div class="tabs">${[[toi, '🙋 Của tôi'], ...LICH_CHUNG].map(([v, t]) => `<button class="${v === own ? 'on' : ''}" data-a="tab" data-k="lo" data-id="${v}">${t}${v === nhom ? ' ·' : ''}</button>`).join('')}</div>
      <div class="grid7 mt"><span class="gh"></span>${TUAN.map((d) => `<button class="gh${d === dn ? ' td' : ''}${d === day ? ' sd' : ''}" data-a="tab" data-k="ld" data-id="${d}">${d}</button>`).join('')}
      ${GIO_LB.map((h) => `<span class="gt0">${h}h</span>${TUAN.map((d) => { const c = cell(d, h); return `<button class="gc${c.length ? ' has' : ''}${d === dn ? ' tdc' : ''}" data-a="${choThem ? 'slot' : 'tab'}" ${choThem ? `data-id="${d}|${String(h).padStart(2, '0')}"` : `data-k="ld" data-id="${d}"`} aria-label="${d} ${h} giờ${c.length ? ': ' + esc(c.map((x) => x.vc).join(', ')) : ', trống'}">${c.map((x) => `<i>${esc(x.vc)}</i>`).join('')}</button>`; }).join('')}`).join('')}</div>
      <h2>${day === dn ? 'Hôm nay (' + day + ')' : day}</h2><div class="list">${list.map((x) => `<div class="card sch"><b class="t">${esc(x.gio)}</b><span>${esc(x.vc)}${x.nhac ? `<small class="mut"> · nhắc trước ${x.nhac} phút</small>` : ''}${x.ai !== toi && x.by ? `<small class="mut"> · ${esc(x.by)}</small>` : ''}</span>${suaLich(x) ? `<button class="back" style="font-size:18px" data-a="dels" data-id="${esc(String(x.id))}" aria-label="Xóa">×</button>` : '<span></span>'}</div>`).join('') || `<div class="card mut">Ngày này chưa có lịch.${choThem ? ' Bấm vào ô trống trên lưới để thêm.' : ''}</div>`}</div>
      ${choThem ? `<h2 id="addsch">Thêm lịch</h2><form class="card form" data-f="sched"><div class="fg">${laQL() ? F('Lịch của', `<select name="ai"><option value="${toi}"${own === toi ? ' selected' : ''}>Của tôi</option>${LICH_CHUNG.map(([v, t]) => `<option value="${v}"${v === own ? ' selected' : ''}>Lịch chung · ${t}</option>`).join('')}</select>`) : ''}${F('Ngày', `<select name="day">${TUAN.map((d) => `<option${d === (S.tab.sd || day) ? ' selected' : ''}>${d}</option>`).join('')}</select>`)}${F('Giờ', `<input name="gio" type="time" value="${esc(S.tab.sg || '09:00')}" required>`)}${F('Nhắc trước', '<select name="nhac"><option value="0">Đúng giờ</option><option value="15" selected>15 phút</option><option value="30">30 phút</option><option value="60">1 tiếng</option></select>')}</div>${F('Việc', '<input name="vc" id="vcin" required placeholder="VD: dẫn khách xem nhà Tân Bình">')}<button class="btn">Thêm vào lịch</button></form>` : '<p class="mut sm mt">Lịch chung do quản lý Vùng sắp xếp. Lịch riêng của bạn ở mục 🙋 Của tôi.</p>'}
      <p class="mut sm mt">Lịch lặp lại hằng tuần. Tới giờ nhắc, app hiện thông báo ở đầu màn hình khi app đang mở (lịch của tôi và lịch chung nhóm mình).</p></div>`;
  }

  /* ---------- Góp ý app ---------- */
  const TT_GY = ['Mới', 'Đang xử lý', 'Đã xong'];
  function vGy() {
    const S = APP.S, ql = laQL(), l = (S.fb || []).filter((f) => ql || laCuaToi(f)).sort((a, b) => (+b.ts || +b.id || 0) - (+a.ts || +a.id || 0));
    return `<div class="in pad"><form class="card form" data-f="fb"><h3>Góp ý để app tốt hơn</h3>${F('Loại góp ý', '<select name="loai"><option>Lỗi app</option><option>Đề xuất chức năng</option><option>Giao diện</option><option>Khác</option></select>')}${F('Nội dung', '<textarea name="m" rows="3" required></textarea>')}<button class="btn">Gửi trợ lý vùng</button></form>
      <h2>${ql ? 'Hộp góp ý toàn vùng' : 'Góp ý của tôi'} (${l.length})</h2><div class="list">${l.map((f) => `<div class="card"><div class="row"><b>${esc(f.loai)}</b><span class="tag ${f.st === 'Đã xong' ? 'k' : f.st === 'Mới' ? 'r' : 'y'}">${esc(f.st)}</span></div><div class="mut sm">${esc(f.ai || '')} · ${esc(f.day || '')}</div><p>${esc(f.m)}</p>${f.rep ? `<p class="sm"><b>Trợ lý trả lời${f.repBy ? ' (' + esc(f.repBy) + ')' : ''}:</b> ${esc(f.rep)}</p>` : ''}
        ${ql && f.st !== 'Đã xong' ? `<form class="send" data-f="fbrep" data-id="${esc(String(f.id))}"><input name="rep" placeholder="Trả lời người góp ý…" aria-label="Trả lời"><button class="btn g">Trả lời</button></form><div class="row g8">${TT_GY.filter((s) => s !== f.st).map((s) => `<button class="btn${s === 'Đã xong' ? '' : ' g'}" data-a="fbst" data-k="${s}" data-id="${esc(String(f.id))}">${s}</button>`).join('')}</div>` : ''}
        ${laCuaToi(f) && f.st === 'Mới' ? `<div class="row g8 mt"><button class="mini" data-a="gyXoa" data-id="${esc(String(f.id))}">Rút lại góp ý</button></div>` : ''}</div>`).join('') || '<div class="card mut">Chưa có góp ý.</div>'}</div></div>`;
  }

  /* ---------- Phòng của tôi (Sếp phòng) ---------- */
  const PK = { ds: null, tai: false, loi: '' };
  async function taiPk() {
    if (PK.tai) return; PK.tai = true;
    const { data, error } = await sb.rpc('dem_khach_vong');
    PK.ds = data || []; PK.loi = error ? loiVi(error) : ''; PK.tai = false; PK.luc = Date.now();
    if (['phong', 'home'].includes(APP.S.view)) render();
  }
  function vPhong() {
    if (!PK.ds || Date.now() - (PK.luc || 0) > 60000) taiPk();
    const ph = String(LIVE.me.phong || '').trim(), p = APP.PH.find((x) => String(x.p).trim().toLowerCase() === ph.toLowerCase());
    const mem = NS().filter((u) => String(u.phong || '').trim().toLowerCase() === ph.toLowerCase());
    const dem = (u) => STG_SD.map((_, i) => (PK.ds || []).filter((r) => r.nguoi_id === u.id && +r.v === i).reduce((a, r) => a + (+r.so || 0), 0));
    const tong = STG_SD.map((_, i) => mem.reduce((a, u) => a + dem(u)[i], 0)), VT_TEN = { ct: 'Chủ tịch', gdv: 'Giám đốc vùng', tkv: 'Trưởng khu vực', tl: 'Trợ lý', sep: 'Sếp phòng', cg: 'Chuyên gia', ctv: 'CTV' };
    if (!ph) return `<div class="in pad"><div class="card ann"><h3>Bạn chưa có phòng</h3><p>Nhờ Trợ lý Vùng vào <b>Duyệt tài khoản</b> chọn phòng cho bạn nha.</p></div></div>`;
    return `<div class="in pad"><div class="card hl"><div class="row"><b>Phòng ${esc(ph)}${p && p.ma ? ' · ' + esc(p.ma) : ''}</b>${p ? `<span class="tag">${esc(p.khoi || '')}${p.kv ? ' · ' + esc(p.kv) : ''}</span>` : ''}</div><div class="row sm mt"><span><b>${mem.length}</b> nhân sự: ${mem.filter((u) => u.vai_tro === 'cg').length} chuyên gia · ${mem.filter((u) => u.vai_tro === 'ctv').length} CTV</span><b>${tong.reduce((a, b) => a + b, 0)} khách</b></div>
      <div class="pipe mt">${STG_SD.map((s, i) => `<div><b>${tong[i]}</b><span>${s.split(' · ').pop()}</span></div>`).join('')}</div></div>
      <div class="row g8 mt"><button class="btn" data-a="go" data-id="qc">Bảng vàng</button><button class="btn g" data-a="go" data-id="nl">Nhập nhà mới</button></div>
      <h2>Anh em trong phòng</h2><div class="scroll"><table class="gt mem"><thead><tr><th>Tên</th><th>Vai trò</th><th>Tổng khách</th>${['V1', 'V2', 'V3', 'V4', 'V5', 'Chốt'].map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${mem.map((u) => { const l = dem(u); return `<tr><td><b>${esc(u.ho_ten || '')}</b></td><td>${VT_TEN[u.vai_tro] || ''}</td><td><b class="price">${l.reduce((a, b) => a + b, 0)}</b></td>${l.map((v) => `<td class="${v ? 'nz' : ''}">${v || '·'}</td>`).join('')}</tr>`; }).join('') || '<tr><td colspan="9">Chưa có ai trong phòng.</td></tr>'}</tbody></table></div>
      ${PK.loi ? `<p class="bad sm">${esc(PK.loi)}</p>` : ''}<p class="mut sm mt">Sếp phòng chỉ thấy số lượng khách theo từng vòng, không xem được chi tiết khách anh em đang chăm.</p></div>`;
  }

  /* ---------- Trang chủ: thay phần mẫu bằng số thật ---------- */
  function homeThat(h) {
    const S = APP.S, me = LIVE.me, t0 = batDauKy('thang');
    h = h.replace(/<p class="mt"><button class="btn g" data-a="reset">[^<]*<\/button><\/p>/, '');
    /* Vinh danh: top 3 cá nhân tháng này */
    const i1 = h.indexOf('<h2>Vinh danh</h2>'), hero = h.indexOf('<section class="hero">');
    if (i1 > 0 && hero > i1) {
      const a = h.indexOf('</div>', i1) + 6, b = h.lastIndexOf('</div>', hero);
      const L = bangVd('thang', 'cn').slice(0, 3);
      h = h.slice(0, a) + `<div class="honf"><h3>🏆 Top cá nhân tháng này</h3>${veBxh(L, 'điểm')}<button class="btn g mt" data-a="go" data-id="vd">Xem bảng vinh danh</button></div>` + h.slice(b);
    }
    /* Hero: số thật */
    const s1 = h.indexOf('<div class="in"><p>Chào'), s2 = h.indexOf('</section>');
    if (s1 > 0 && s2 > s1) {
      const ql = laQL(), nl = nlDs(), dl = (S.deals || []).filter((d) => dealTs(d) >= t0), kpi = APP.PH.reduce((a, p) => a + (+p.kpi || 0), 0);
      const chao = `<p>Chào ${esc(tenToi())} · ${esc(VT[me.vai_tro] || '')}${me.phong ? ' · phòng ' + esc(me.phong) : ''}</p>`;
      const nut = `<div class="row g8">${(me.vai_tro === 'ctv' ? [['ks', 'Khảo sát nhà'], ['ck', 'Thêm khách']] : me.vai_tro === 'sep' ? [['phong', 'Phòng của tôi'], ['nl', 'Nhập nhà mới']] : [['loc', 'Lọc nhà'], ['nl', 'Nhập nhà mới']]).map(([k, l]) => `<button class="btn wq" data-a="go" data-id="${k}">${l}</button>`).join('')}</div>`;
      const fig = (a) => `<div class="figs">${a.map(([x, y]) => `<div><b>${x}</b><span>${y}</span></div>`).join('')}</div>`;
      const giua = ql ? `<h1>${kpi ? 'Mục tiêu doanh số tháng ' + (new Date().getMonth() + 1) + ': ' + kpi.toLocaleString('vi-VN') + ' triệu' : 'Cùng Vùng Trung Tâm về đích tháng ' + (new Date().getMonth() + 1)}</h1>${fig([[dl.length, 'Vụ chốt trong tháng'], [nl.filter((x) => tsCua(x) >= t0).length, 'Căn nhập mới trong tháng'], [NS().length, 'Anh em đang hoạt động'], [APP.PH.length, 'Phòng trong Vùng']])}${nut}`
        : `<h1>Cùng Vùng Trung Tâm về đích tháng ${new Date().getMonth() + 1}</h1>${fig([[khachToi().filter((c) => c.v < 5).length, 'Khách tôi đang chăm'], [(S.pts || []).filter((p) => laCuaToi(p) && p.st === 'ok' && tsDiem(p) >= t0).reduce((a, p) => a + (+p.d || 0), 0), 'Điểm thi đua tháng này'], [dl.length, 'Vụ chốt của Vùng tháng này']])}${nut}`;
      h = h.slice(0, s1) + `<div class="in">${chao}${giua}</div>` + h.slice(s2);
    }
    /* Quảng cáo nhà: Bảng vàng thật + Việc hôm nay thật */
    const q1 = h.indexOf('<h2>Quảng cáo nhà</h2>'), q2 = h.indexOf('<h2>Chức năng</h2>');
    if (q1 > 0 && q2 > q1) {
      const bv = nlDs().filter((x) => x.bv).slice(0, 5);
      const bvH = `<div class="gold"><div class="row"><h3 style="margin:0">Bảng vàng · căn mới của CG</h3><span class="tag y">${nlDs().filter((x) => x.bv).length} căn</span></div><div class="list mt">${bv.map((x) => `<div class="row sm" style="padding:6px 0;border-top:1px solid #0001"><span><b>${esc(x.dc)}, ${esc(x.q)}</b><br><span class="mut">${esc(x.dtd)} m² · ${esc(x.by || '')}</span></span><b class="price">${gTy(x.gia)} tỷ</b></div>`).join('') || '<p class="sm">Chưa có căn nào trên Bảng vàng.</p>'}</div><div class="row g8">${NL_VAO.includes(me.vai_tro) ? '<button class="btn" data-a="go" data-id="nl">+ Nhập nhà mới</button>' : ''}<button class="btn g" data-a="go" data-id="qc">Xem Bảng vàng</button></div></div>`;
      const dn = THU[new Date().getDay()], nhom = nhomLich(me.vai_tro), lich = (S.sched || []).filter((x) => x.day === dn && (x.ai === 'u:' + me.id || x.ai === nhom)).sort((a, b) => String(a.gio).localeCompare(String(b.gio)));
      const cl = khachToi().filter((c) => c.v < 5), lanh = cl.filter((c) => ngayChua(c) >= 3).sort((a, b) => ngayChua(b) - ngayChua(a)), cc = khachToi().filter((c) => { const d = ccCon(c); return d !== null && d >= 0 && d <= 7; });
      const dong = (a, b, c) => `<div class="wr"><b>${a}</b><span>${b}</span>${c || ''}</div>`;
      const cho = laQL() ? (S.pts || []).filter((p) => p.st === 'cho').length : 0, gy = 0;
      const viec = `<h2>Việc hôm nay của bạn</h2><div class="wk">
        <div class="card wb"><h3>Lịch hôm nay · ${dn}</h3>${lich.length ? lich.slice(0, 4).map((x) => dong(esc(x.gio), esc(x.vc), x.nhac ? `<small>nhắc ${x.nhac}’</small>` : '')).join('') : '<p class="mut sm">Chưa có lịch hôm nay.</p>'}<button class="lk2" data-a="go" data-id="lich">Mở thời gian biểu</button></div>
        <div class="card wb${lanh.length ? ' warn' : ''}"><h3>Khách lâu chưa tương tác</h3>${cl.length ? (lanh.length ? lanh.slice(0, 4).map((c) => dong(`<em class="bad">${ngayChua(c)} ngày</em>`, esc(c.ten) + ' · ' + STG_SD[c.v].split(' · ')[0], `<button class="mini" data-a="touch" data-id="${esc(String(c.id))}">Đã gọi</button>`)).join('') : '<p class="mut sm">Khách nào cũng được chăm trong 3 ngày qua.</p>') : '<p class="mut sm">Chưa có khách nào.</p>'}<button class="lk2" data-a="go" data-id="ck">Mở chăm khách</button></div>
        ${cc.length ? `<div class="card wb warn"><h3>Nhắc công chứng</h3>${cc.map((c) => dong(`<em class="bad">${ccCon(c) ? ccCon(c) + ' ngày nữa' : 'Hôm nay'}</em>`, esc(c.ten) + ' · ' + ngayVN(c.cc))).join('')}</div>` : ''}
        ${cho || gy ? `<div class="card wb hot"><h3>Việc của quản lý</h3>${cho ? dong(cho + ' điểm', 'thi đua chờ duyệt', '<button class="mini" data-a="go" data-id="td">Duyệt</button>') : ''}${gy ? dong(gy + ' góp ý', 'mới chưa xử lý', '<button class="mini" data-a="go" data-id="gy">Xem</button>') : ''}</div>` : ''}</div>`;
      h = h.slice(0, q1) + `<h2>Quảng cáo nhà</h2>${bvH}${viec}` + h.slice(q2);
    }
    return h;
  }

  /* ---------- Gắn vào app ---------- */
  const vTdCu = V.td, vCkCu = V.ck, vLichCu = V.lich, vGyCu = V.gy, vPhongCu = V.phong, vHomeCu = V.home;
  V.td = () => (banThat() ? vTd() : vTdCu());
  V.ck = () => (banThat() ? vCk() : vCkCu());
  V.lich = () => (banThat() ? vLich() : vLichCu());
  V.gy = () => (banThat() ? vGy() : vGyCu());
  V.phong = () => (banThat() ? vPhong() : vPhongCu());
  V.home = () => (banThat() ? homeThat(vHomeCu()) : vHomeCu());
  /* Di 25/12/2026: bỏ ô Kết nối hệ thống và Góp ý app khỏi trang chủ (mọi vai trò).
     Google Drive vẫn chạy như cũ. Thẻ tài khoản + nút Đăng xuất chuyển xuống cuối trang chủ;
     riêng Admin còn lối nhỏ vào trang kết nối để kết nối lại Drive khi cần. */
  for (const k of ['ketnoi', 'gy']) { const i = MODS.findIndex((m) => m[0] === k); if (i >= 0) MODS.splice(i, 1); }
  const ADMIN_GMAIL = 'sodovungtrungtam@gmail.com';
  const laAdminToi = () => String((LIVE.me && LIVE.me.gmail) || '').toLowerCase() === ADMIN_GMAIL;
  const theTk = () => `<div class="card mt"><div class="row"><div><b>${esc(tenToi())}</b><div class="mut sm">${esc(LIVE.me.gmail || '')} · ${esc(VT[LIVE.vaiThat || LIVE.me.vai_tro] || '')}${LIVE.me.phong ? ' · phòng ' + esc(LIVE.me.phong) : ''}</div></div><button class="btn g" data-a="tkOut">Đăng xuất</button></div>${laAdminToi() ? '<div class="row g8 mt"><button class="mini" data-a="go" data-id="ketnoi">⚙️ Kết nối hệ thống (chỉ Admin)</button></div>' : ''}<p class="mut sm">Mỗi tài khoản chỉ dùng trên 1 thiết bị. Đăng xuất để đổi sang máy khác.</p></div>`;
  const vHomeThat = V.home;
  V.home = () => { const h = vHomeThat(); if (!banThat()) return h; const i = h.lastIndexOf('</div>'); return h.slice(0, i) + theTk() + h.slice(i); };
  const vKnCu2 = V.ketnoi;
  V.ketnoi = () => (banThat() && !laAdminToi() ? '<div class="in pad"><div class="card mut">Trang này chỉ dành cho Admin.</div></div>' : vKnCu2());
  /* Admin xem app theo vai trò khác: quyền trong từng ô cũng đổi theo (máy chủ vẫn giữ quyền thật) */
  window.SODO_DOI_VAI = (v) => {
    if (!banThat() || !laAdminToi() || !VT[v]) return;
    if (!LIVE.vaiThat) LIVE.vaiThat = LIVE.me.vai_tro;
    LIVE.me.vai_tro = v; ROLES[v].n = LIVE.me.ho_ten || ROLES[v].n;
  };
  window.SODO_LICH_TOI = () => (banThat() ? ['u:' + uidToi(), nhomLich(LIVE.me.vai_tro)] : null);
  const cu = { pt: FORM.pt, client: FORM.client, sched: FORM.sched, fb: FORM.fb, fbrep: FORM.fbrep, cc: FORM.cc, note: FORM.note };
  const tim = (l, id) => (APP.S[l] || []).find((x) => String(x.id) === String(id));
  Object.assign(FORM, {
    pt: (d, f) => { if (!banThat()) return cu.pt(d, f); if (!PTS_SD[d.vc]) return toast('Chọn nhiệm vụ nha'); themDiem(d.vc, d.note); APP.save(); toast('Đã gửi, chờ sếp duyệt'); render(); },
    client: (d, f) => {
      if (!banThat()) return cu.client(d, f);
      const mn = soTy(d.min), mx = soTy(d.max);
      if (mx && mn > mx) return toast('Giá từ phải nhỏ hơn giá đến nha');
      const c = { id: Date.now(), ten: String(d.ten).trim(), sdt: d.sdt || '', q: d.q || '', l: d.l || '', min: mn, max: mx || 999, dt: soTy(d.dt), yc: d.yc || '', hot: !!d.hot, v: 0, by: tenToi(), byId: uidToi(), note: '', last: Date.now(), cc: '', ts: Date.now() };
      APP.S.clients.unshift(c); themDiem('Lưu khách', c.ten); APP.save(); toast('Đã lưu khách ' + c.ten + ' · +1 điểm chờ duyệt'); render();
    },
    cc: (d, f) => { if (!banThat()) return cu.cc(d, f); const c = tim('clients', f.dataset.id); if (!c) return; c.cc = d.cc || ''; APP.save(); toast(d.cc ? 'Đã lưu ngày công chứng ' + ngayVN(d.cc) : 'Đã xoá ngày công chứng'); render(); },
    note: (d, f) => { if (!banThat()) return cu.note(d, f); const c = tim('clients', f.dataset.id); if (!c) return; c.note = d.note || ''; c.last = Date.now(); APP.save(); toast('Đã lưu ghi chú'); },
    ckYc: (d) => {
      const u = NS().find((x) => x.id === d.ctv); if (!u) return toast('Chọn CTV nha');
      const mn = soTy(d.min), mx = soTy(d.max);
      APP.S.ctvreq = APP.S.ctvreq || [];
      APP.S.ctvreq.unshift({ id: Date.now(), by: tenToi(), byId: uidToi(), ctv: u.ho_ten || 'CTV', ctvId: u.id, phong: u.phong || '', q: d.q || '', l: d.l || '', min: mn, max: mx || 999, dt: soTy(d.dt), yc: d.yc || '', note: d.note || '', day: ngayISO(), ts: Date.now(), sent: [] });
      APP.save(); toast('Đã lưu yêu cầu của ' + (u.ho_ten || 'CTV') + ' · nhập căn khớp app sẽ báo'); render();
    },
    sched: (d, f) => {
      if (!banThat()) return cu.sched(d, f);
      const ai = laQL() && d.ai ? d.ai : 'u:' + uidToi();
      APP.S.sched = APP.S.sched || [];
      APP.S.sched.push({ id: Date.now(), ai, day: d.day, gio: d.gio, vc: d.vc, nhac: +d.nhac || 0, by: tenToi(), byId: uidToi(), ts: Date.now() });
      Object.assign(APP.S.tab, { ld: d.day, lo: ai, sd: '', sg: '' }); APP.save(); toast('Đã thêm lịch, app sẽ nhắc trước ' + (+d.nhac || 0) + ' phút'); render();
    },
    fb: (d, f) => {
      if (!banThat()) return cu.fb(d, f);
      const n = new Date();
      APP.S.fb.unshift({ id: Date.now(), ai: tenToi(), byId: uidToi(), loai: d.loai, m: d.m, st: 'Mới', rep: '', day: String(n.getDate()).padStart(2, '0') + '/' + String(n.getMonth() + 1).padStart(2, '0'), ts: Date.now() });
      APP.save(); toast('Cảm ơn góp ý, trợ lý vùng sẽ phản hồi 💕'); render();
    },
    fbrep: (d, f) => { if (!banThat()) return cu.fbrep(d, f); if (!laQL()) return; const x = tim('fb', f.dataset.id); if (!x || !d.rep) return; x.rep = d.rep; x.repBy = tenToi(); if (x.st === 'Mới') x.st = 'Đang xử lý'; APP.save(); toast('Đã trả lời'); render(); }
  });
  const ca = { pt: ACT.pt, mv: ACT.mv, dels: ACT.dels, fbst: ACT.fbst, hot: ACT.hot, touch: ACT.touch };
  Object.assign(ACT, {
    pt: (id, b) => { if (!banThat()) return ca.pt(id, b); if (!laQL()) return toast('Chỉ quản lý Vùng mới duyệt điểm'); const p = tim('pts', id); if (!p) return; p.st = b.dataset.k; p.duyetBoi = tenToi(); p.duyetLuc = Date.now(); APP.save(); toast(p.st === 'ok' ? 'Đã duyệt +' + p.d + ' cho ' + (p.ai || 'anh em') : 'Đã loại'); render(); },
    tdHet: () => { if (!laQL()) return; let n = 0; for (const p of APP.S.pts || []) if (p.st === 'cho') { p.st = 'ok'; p.duyetBoi = tenToi(); p.duyetLuc = Date.now(); n++; } APP.save(); toast('Đã duyệt ' + n + ' mục'); render(); },
    hot: (id, b) => { if (!banThat()) return ca.hot(id, b); const c = tim('clients', id); if (!c) return; c.hot = !c.hot; APP.save(); render(); },
    touch: (id, b) => { if (!banThat()) return ca.touch(id, b); const c = tim('clients', id); if (!c) return; c.last = Date.now(); APP.save(); toast('Đã ghi nhận tương tác với ' + c.ten); render(); },
    mv: (id, b) => {
      if (!banThat()) return ca.mv(id, b);
      const c = tim('clients', id); if (!c) return; const nv = Math.max(0, Math.min(5, c.v + (+b.dataset.k)));
      c.last = Date.now();
      if (nv > c.v) { if (nv === 1 || nv === 2) { c.dan = c.dan || []; if (!c.dan.includes(nv)) { c.dan.push(nv); themDiem('Dẫn khách', c.ten); toast('Lên bước · +5 điểm Dẫn khách chờ duyệt'); } } if (nv === 5) toast('🎉 Chúc mừng chốt khách ' + c.ten + '! Báo trợ lý ghi nhận vụ chốt nha.'); }
      c.v = nv; APP.save(); render();
    },
    ckXoa: (id) => {
      if (CK.xoa !== id) { CK.xoa = id; render(); setTimeout(() => { if (CK.xoa === id) { CK.xoa = ''; render(); } }, 5000); return; }
      CK.xoa = ''; APP.S.clients = APP.S.clients.filter((x) => String(x.id) !== id); APP.save(); toast('Đã xoá khách'); render();
    },
    ckTim: (id) => {
      const c = tim('clients', id); if (!c) return;
      const kw = [c.l || 'nhà', c.q, (+c.min ? 'từ ' + c.min + ' tỷ' : ''), (+c.max && +c.max < 999 ? 'đến ' + c.max + ' tỷ' : ''), (+c.dt ? 'diện tích từ ' + c.dt + 'm2' : ''), c.yc].filter(Boolean).join(' ');
      c.last = Date.now(); APP.save();
      DL.f = fMoi(); DL.f.kw = kw; ACT.go('loc'); timDtk(false);
    },
    ckXoaYc: (id) => { APP.S.ctvreq = (APP.S.ctvreq || []).filter((x) => String(x.id) !== id); APP.save(); toast('Đã xoá yêu cầu'); render(); },
    ckGuiCtv: async (id) => {
      const [rid, hid] = id.split('|'), r = tim('ctvreq', rid), x = nlDs().find((n) => String(n.id) === hid);
      if (!r || !x) return;
      const { data: pid, error } = await sb.rpc('mo_chat_rieng', { p_nguoi: r.ctvId });
      if (error) return toast('Chưa mở được chat: ' + loiVi(error));
      const m = `Chào ${r.ctv}, anh/chị vừa nhập căn khớp yêu cầu khách của em nè:\n🏠 ${x.dc}${x.phuong ? ', P. ' + x.phuong : ''}, ${x.q}\n📐 ${x.dtd} m²${x.ngang ? ' · ngang ' + x.ngang + ' m' : ''}${x.tang ? ' · ' + x.tang + ' tầng' : ''}\n💰 ${gTy(x.gia)} tỷ · ${x.pl || ''}\n${x.nb ? '✨ ' + x.nb + '\n' : ''}Em báo khách xem nha!`;
      const { error: e2 } = await sb.from('chat_tin').insert({ phong_id: pid, noi_dung: m, hinh: (x.hinh || []).slice(0, 10) });
      if (e2) return toast('Chưa gửi được: ' + loiVi(e2));
      r.sent = r.sent || []; r.sent.push(String(x.id)); APP.save(); toast('Đã gửi cho ' + r.ctv + ' qua Chat riêng');
      await taiPhong(); moPhong(pid);
    },
    dels: (id, b) => { if (!banThat()) return ca.dels(id, b); const x = tim('sched', id); if (!x || !suaLich(x)) return toast('Lịch này do quản lý sắp, bạn không xoá được'); APP.S.sched = APP.S.sched.filter((y) => String(y.id) !== String(id)); APP.save(); toast('Đã xoá lịch'); render(); },
    fbst: (id, b) => { if (!banThat()) return ca.fbst(id, b); if (!laQL()) return; const x = tim('fb', id); if (!x) return; x.st = b.dataset.k; APP.save(); render(); },
    gyXoa: (id) => { APP.S.fb = APP.S.fb.filter((x) => String(x.id) !== id); APP.save(); toast('Đã rút lại góp ý'); render(); }
  });
  ACC.phong = ['sep', ...QL];

  const vLocCu = V.loc;
  V.loc = () => { if (banThat()) taiGio(); return vLocCu(); };

  /* Kết nối hệ thống: thêm tài khoản đang đăng nhập + nút đăng xuất */
  const vKn = V.ketnoi;
  V.ketnoi = () => (banThat() ? vKn().replace('Khi chưa bật, app vẫn chạy bằng dữ liệu mẫu lưu trên máy này.', 'Tài khoản đã đăng nhập nên mọi chức năng đang chạy dữ liệu thật trên Supabase của Sổ Đỏ.') : vKn()) + (sb && LIVE.me ? `<div class="in pad"><div class="card"><div class="row"><div><b>${esc(LIVE.me.ho_ten || LIVE.me.gmail)}</b><div class="mut sm">${esc(LIVE.me.gmail)} · ${esc(VT[LIVE.me.vai_tro] || '')} · ${esc(tenMay())}</div></div><button class="btn g" data-a="tkOut">Đăng xuất</button></div><p class="mut sm">Đăng xuất để nhường tài khoản cho máy khác (mỗi tài khoản chỉ 1 thiết bị).</p></div></div>` : '');
  if (window.SODO) {
    const st = window.SODO.status;
    window.SODO.status = () => [...st(), ['Tài khoản Sổ Đỏ', !!(LIVE.me && LIVE.me.trang_thai === 'hoat_dong'), LIVE.me ? (LIVE.me.ho_ten || LIVE.me.gmail) + ' · ' + (VT[LIVE.me.vai_tro] || TT[LIVE.me.trang_thai]) : 'Chưa đăng nhập']];
  }

  /* ---------- Trợ lý AI (Di 28/12/2026): hỏi đáp qua trạm tro-ly-ai ---------- */
  MODS.splice(MODS.findIndex((m) => m[0] === 'loc') + 1, 0, ['tla', 'Trợ lý AI', 'AI']);
  IC.tla = 'M12 3v3M6 7h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 12h.01M15 12h.01M9.5 15.5h5M2 12v3M22 12v3';
  const TLA = { uid: '', tin: [], ban: false, nhap: '', tt: null, dangTai: false, loi: '', nap: false, xoa: false };
  const TLA_GOI = ['Khách đòi xem sổ trước khi đi xem nhà thì trả lời sao?', 'Trước khi khách cọc mình cần kiểm tra gì?', 'Khách xem nhiều căn mà vẫn chưa chốt thì làm sao?', 'Chỉ mình cách chăm khách trên Zalo với'];
  const TLA_PV = [['ql', 'Chỉ quản lý Vùng'], ['sep', 'Quản lý Vùng + Sếp phòng'], ['tat_ca', 'Cả Vùng']];
  const tlaKhoa = () => 'sodo-tro-ly-ai-' + LIVE.me.id;
  const tlaLuu = () => { try { localStorage.setItem(tlaKhoa(), JSON.stringify(TLA.tin.slice(-40))); } catch (e) {} };
  function tlaMo() {
    if (TLA.uid === LIVE.me.id) return;
    Object.assign(TLA, { uid: LIVE.me.id, tin: [], nhap: '', tt: null, loi: '' });
    try { const v = JSON.parse(localStorage.getItem(tlaKhoa())); if (Array.isArray(v)) TLA.tin = v; } catch (e) {}
  }
  async function tlaTram(body) {
    const { data: { session } } = await sb.auth.getSession();
    let r;
    try {
      r = await fetch(SB_URL + '/functions/v1/tro-ly-ai', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + ((session && session.access_token) || SB_KEY) }, body: JSON.stringify(body) });
    } catch (e) { throw new Error('Mạng đang yếu, bạn thử lại giúp mình nha'); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error((j && j.loi) || 'Trợ lý AI chưa trả lời được, bạn thử lại sau ít phút nha');
    return j;
  }
  async function tlaTrangThai() {
    if (TLA.dangTai) return; TLA.dangTai = true;
    try { TLA.tt = await tlaTram({ viec: 'trang_thai' }); TLA.loi = ''; } catch (e) { TLA.tt = TLA.tt || {}; TLA.loi = e.message; }
    TLA.dangTai = false; tlaVe();
  }
  /* Chữ AI trả về: bỏ dấu tiêu đề, giữ in đậm */
  const tlaChu = (t) => esc(t).replace(/^#{1,6}\s+(.*)$/gm, '**$1**').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^(\s*)[*-]\s+/gm, '$1• ');
  const tlaTin = () => TLA.tin.map((m, i) => `<div class="cb${m.who === 'me' ? ' toi' : ''}"><div class="cbn">${m.who === 'me' ? esc(m.t) : tlaChu(m.t)}</div>${m.who === 'ai' ? `<div class="tlac"><small>${m.bai ? '📚 Theo kho bài học' : '💡 Hiểu biết chung'}</small><button class="lk2" data-a="tlaChep" data-id="${i}">Sao chép</button></div>` : ''}</div>`).join('')
    + (TLA.ban ? '<div class="cb"><div class="cbn">⏳ Mình đang tìm câu trả lời…</div></div>' : '')
    || `<div class="cb"><div class="cbn">Dạ chào ${esc(LIVE.me.ho_ten || 'bạn')}! Mình là Trợ lý AI của Vùng. Bạn hỏi mình về kiếm khách, chăm khách, dẫn khách, đàm phán hay pháp lý nhà đất đều được nha 💕</div></div><div class="chips2">${TLA_GOI.map((g, i) => `<button data-a="tlaGoi" data-id="${i}">${esc(g)}</button>`).join('')}</div>`;
  const tlaCuon = () => { const o = document.getElementById('tlaMsgs'); if (o) o.scrollTop = o.scrollHeight; };
  function tlaKho() {
    const t = TLA.tt;
    if (TLA.loi) return `<div class="card ann mt"><p class="sm">${esc(TLA.loi)}</p><button class="mini" data-a="tlaLai">Thử lại</button></div>`;
    if (!t || !t.la_admin || LIVE.vaiThat && LIVE.me.vai_tro !== LIVE.vaiThat) return '';
    return `<details class="card mt"${t.co_kho ? '' : ' open'}><summary><b>📚 Kho bài học</b> <span class="mut sm">· chỉ Admin thấy</span></summary>
      <p class="sm">${t.co_kho ? `Đang dùng <b>${t.so_bai} bài</b> (${t.so_muc} mục), nạp lúc ${esc(ago(t.nap_luc))}.` : 'Chưa có bài học nào, Trợ lý AI đang trả lời bằng hiểu biết chung. Bạn chọn tệp .zip kiến thức để nạp nha.'}</p>
      <label class="btn${TLA.nap ? ' g' : ''}" style="width:100%">${TLA.nap ? '⏳ Đang nạp…' : t.co_kho ? 'Nạp tệp .zip mới (thay kho cũ)' : 'Chọn tệp .zip kiến thức'}<input type="file" accept=".zip,application/zip" hidden data-tlazip${TLA.nap ? ' disabled' : ''}></label>
      <div class="mt">${F('Ai được hỏi kho bài học', `<select data-tlapv>${TLA_PV.map(([k, n]) => `<option value="${k}"${t.pham_vi === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}</div>
      <p class="mut sm">Người ngoài phạm vi vẫn hỏi được, nhưng Trợ lý chỉ trả lời bằng hiểu biết chung.</p></details>`;
  }
  /* Chỉ vẽ lại phần thay đổi để không mất chữ đang gõ */
  function tlaVe() {
    if (APP.S.view !== 'tla' || !banThat()) return;
    const o = document.getElementById('tlaMsgs'), k = document.getElementById('tlaKho'), n = document.getElementById('tlaGui'), x = document.getElementById('tlaMoi');
    if (!o) return;
    const mo = k.querySelector('details[open]');
    o.innerHTML = tlaTin(); k.innerHTML = tlaKho(); if (mo && k.firstElementChild) k.firstElementChild.open = true; n.disabled = TLA.ban; x.hidden = !TLA.tin.length; x.textContent = TLA.xoa ? 'Bấm lần nữa để xoá' : '＋ Cuộc trò chuyện mới';
    tlaCuon();
  }
  V.tla = () => {
    if (!banThat()) return '<div class="in pad"><div class="card">🤖 Đăng nhập tài khoản Sổ Đỏ để hỏi Trợ lý AI nha.</div></div>';
    tlaMo(); if (!TLA.tt) tlaTrangThai();
    setTimeout(tlaCuon, 0);
    return `<div class="in pad chwrap"><div class="row"><span class="mut sm">Hỏi gì cũng được, mình trả lời liền</span><button class="mini" id="tlaMoi" data-a="tlaMoi"${TLA.tin.length ? '' : ' hidden'}>＋ Cuộc trò chuyện mới</button></div>
      <div class="chmsgs" id="tlaMsgs" aria-live="polite">${tlaTin()}</div>
      <form class="chsend" data-f="tlaHoi"><textarea id="tlaNhap" name="m" rows="1" maxlength="1500" placeholder="Nhập câu hỏi…" aria-label="Nhập câu hỏi">${esc(TLA.nhap)}</textarea><button class="btn" id="tlaGui"${TLA.ban ? ' disabled' : ''}>Gửi</button></form>
      <p class="mut sm">AI có thể nhầm. Pháp lý, thuế, vay ngân hàng thì kiểm tra lại trước khi cọc nha.</p>
      <div id="tlaKho">${tlaKho()}</div></div>`;
  };
  async function tlaHoi(cau) {
    if (TLA.ban || !cau) return;
    const uid = TLA.uid, ls = TLA.tin.slice(-8).map((m) => ({ who: m.who, t: m.t }));
    TLA.tin.push({ who: 'me', t: cau }); TLA.ban = true; TLA.nhap = '';
    const i = document.getElementById('tlaNhap'); if (i) { i.value = ''; i.style.height = 'auto'; }
    tlaVe();
    const tin = TLA.tin;
    try {
      const j = await tlaTram({ viec: 'hoi', cau_hoi: cau, lich_su: ls });
      if (TLA.uid === uid && TLA.tin === tin) { tin.push({ who: 'ai', t: j.tra_loi, bai: j.theo_bai ? 1 : 0 }); tlaLuu(); }
    } catch (e) {
      /* Lỗi thì trả câu hỏi lại ô nhập để bấm gửi lại */
      if (TLA.uid === uid && TLA.tin === tin) {
        tin.pop(); if (!TLA.nhap) { TLA.nhap = cau; const o = document.getElementById('tlaNhap'); if (o) o.value = cau; }
      }
      toast(e.message);
    }
    TLA.ban = false; tlaVe();
  }
  FORM.tlaHoi = (d) => tlaHoi(String(d.m || '').trim());
  Object.assign(ACT, {
    tlaGoi: (id) => tlaHoi(TLA_GOI[+id]),
    tlaChep: (id) => { const m = TLA.tin[+id]; if (m) copy(m.t.replace(/\*\*/g, '')); },
    tlaLai: () => tlaTrangThai(),
    tlaMoi: () => {
      if (TLA.ban) return;
      if (!TLA.xoa) { TLA.xoa = true; tlaVe(); setTimeout(() => { TLA.xoa = false; tlaVe(); }, 4000); return; }
      TLA.xoa = false; TLA.tin = []; tlaLuu(); tlaVe();
    }
  });
  document.addEventListener('input', (e) => { const t = e.target; if (t.id === 'tlaNhap') { TLA.nhap = t.value; t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.id === 'tlaNhap' && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-tlapv]')) {
      try { await tlaTram({ viec: 'pham_vi', gia_tri: t.value }); TLA.tt.pham_vi = t.value; toast('Đã đổi: ' + TLA_PV.find((x) => x[0] === t.value)[1]); } catch (x) { toast(x.message); }
      tlaVe();
    } else if (t.matches('[data-tlazip]') && t.files[0]) {
      const f = t.files[0];
      if (f.size > 10e6) return toast('Tệp lớn hơn 10 MB');
      TLA.nap = true; tlaVe();
      try {
        const b64 = await new Promise((ok, loi) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => loi(new Error('Máy chưa đọc được tệp này')); r.readAsDataURL(f); });
        const j = await tlaTram({ viec: 'nap', ten: f.name, du_lieu: b64 });
        toast('Đã nạp ' + j.so_bai + ' bài học 🎉'); await tlaTrangThai();
      } catch (x) { toast(x.message); }
      TLA.nap = false; tlaVe();
    }
  });

  /* ---------- Khởi động ---------- */
  if (!sb) return;
  /* Máy đã lưu phiên đăng nhập thì chỉ hiện "Đang mở app…" trong lúc kiểm tra, không hiện nhầm trang đăng nhập */
  try { LIVE.dangMo = Object.keys(localStorage).some((k) => k === 'sodo-vtt-phien' || /^sb-.*-auth-token$/.test(k)); } catch (e) {}
  veAuth();
  (async () => {
    try { const m = await taiToi(); LIVE.dangMo = false; vaoApp(m); } catch (e) { LIVE.dangMo = false; LIVE.loi = loiVi(e); veAuth(); }
    if (LIVE.dangMo) { LIVE.dangMo = false; veAuth(); }
  })();
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { LIVE.me = null; const ra = $1('#tkRa'); if (ra) ra.hidden = true; veAuth(); } });
})();
