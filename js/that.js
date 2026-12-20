/* ==========================================================================
   BẢN THẬT · Sổ Đỏ Vùng Trung Tâm
   - Đăng nhập bằng Gmail (mã 6 số gửi về Gmail), Trợ lý Vùng duyệt tài khoản
   - Lọc nhà Đại Thế Kỷ qua trạm dtk-tim-nha (mang từ app Hoa Vinh City)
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
  MODS.splice(iLoc + 1, 0, ['dtk', 'Lọc nhà Đại Thế Kỷ', 'ĐT']);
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
      if (r) { r.value = m.vai_tro; r.hidden = !QL.includes(m.vai_tro); }
      render();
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
      ${u.id !== LIVE.me.id ? `<div class="row g8">${(DUYET.may || {})[u.id] ? `<button class="mini" data-a="dtReset" data-id="${u.id}">🔄 Reset đăng nhập</button>` : ''}<button class="mini" data-a="dtMoKhoa" data-id="${esc(u.gmail || '')}">🔓 Mở khóa nhập mã</button></div>` : ''}</div>`;
    return `<div class="in pad">${DUYET.loi ? `<div class="card ann">${esc(DUYET.loi)}</div>` : ''}
      <div class="row"><h2>Chờ duyệt (${cho.length})</h2><button class="mini" data-a="dtTai">↻ Tải lại</button></div>
      <div class="list">${cho.map(the).join('') || `<div class="card mut">${DUYET.tai ? 'Đang tải…' : 'Không có ai đang chờ duyệt.'}</div>`}</div>
      <h2>Anh chị em trong vùng (${con.length})</h2><div class="list">${con.map(the).join('')}</div></div>`;
  };
  Object.assign(ACT, {
    dtTai: () => { DUYET.ds = null; render(); },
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
  const DL = (window.SODO_DTK = { f: { cau: '', quan: '', g0: '', g1: '', d0: '', d1: '', sort: '0' }, tc: null, tcLoi: '', list: [], total: null, hieu: '', next: 0, het: true, tai: false, loi: '', tim: false, ct: null });

  async function tram(body) {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(SB_URL + '/functions/v1/dtk-tim-nha', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + ((session && session.access_token) || SB_KEY) },
      body: JSON.stringify(body)
    });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 404) throw new Error('Trạm lọc nhà ĐTK chưa được cài trên Supabase Sổ Đỏ.');
    if (!r.ok || (j && j.loi)) throw new Error((j && j.loi) || 'Trạm ĐTK lỗi (' + r.status + ')');
    return j;
  }
  const field = (v) => v == null ? '' : typeof v === 'object' ? (v.value != null ? v.value + (v.unit ? ' ' + v.unit : '') : v.name || v.title || v.text || '') : '' + v;
  const anhUrl = (im, lon) => !im ? '' : typeof im === 'string' ? im : lon ? (im.image || im.medium || im.big || im.url || im.thumb || '') : (im.thumb || im.medium || im.image || im.url || '');
  const ms = (t) => { if (t == null || t === '') return 0; if (typeof t === 'number' || /^\d+$/.test(String(t))) { const n = +t; return n < 1e12 ? n * 1000 : n; } const x = Date.parse(t); return isNaN(x) ? 0 : x; };
  const ago = (t) => { const x = ms(t); if (!x) return ''; const p = Math.floor((Date.now() - x) / 6e4); if (p < 60) return p + ' phút trước'; if (p < 1440) return Math.floor(p / 60) + ' giờ trước'; const d = new Date(x); return d.getDate() + '/' + (d.getMonth() + 1); };
  const giaTy = (it) => { const p = it && it.price; if (!p) return ''; const tr = typeof p === 'object' ? Number(p.absolute != null ? p.absolute : (Number(p.value) || 0) * (Number(p.unit) === 2 ? 1 : 1e3)) : Number(p); return tr > 0 ? (+(tr / 1e3).toFixed(2)).toLocaleString('vi-VN') + ' tỷ' : ''; };
  const dsQuan = () => { const o = []; for (const t of (DL.tc && DL.tc.tinh) || []) for (const q of t.quan || []) o.push({ id: String(q.id), name: q.name, tinh: t.id }); return o; };
  const tenQuan = (id) => (dsQuan().find((q) => q.id === String(id)) || {}).name || '';

  async function taiTc() {
    if (DL.tc || DL.tcTai) return;
    DL.tcTai = true;
    try { DL.tc = await tram({ viec: 'tuy_chon' }); DL.tcLoi = ''; } catch (e) { DL.tcLoi = e.message; }
    DL.tcTai = false;
    if (APP.S.view === 'dtk' || APP.S.view === 'loc') render();
  }
  function docForm() {
    document.querySelectorAll('[data-dl]').forEach((e) => { DL.f[e.dataset.dl] = e.value; });
  }
  document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.dl; if (k) DL.f[k] = e.target.value; });
  document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.dl; if (k) DL.f[k] = e.target.value; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && DL.ct) { DL.ct = null; render(); } });
  function body(off) {
    const f = DL.f, tc = DL.tc || {}, q = dsQuan().find((x) => x.id === f.quan);
    const so = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
    const g0 = so(f.g0), g1 = so(f.g1), d0 = so(f.d0), d1 = so(f.d1);
    const s = (tc.sort || [])[+f.sort || 0];
    return {
      size: 20, offset: off || 0, keyword: '', thong_minh: f.cau.trim(),
      location: { province: q ? q.tinh : null, district: q ? [q.id] : [], ward: [] },
      price: g0 || g1 ? { from: g0 ? Math.round(g0 * 1000) : undefined, to: g1 ? Math.round(g1 * 1000) : undefined } : undefined,
      area: d0 || d1 ? { from: d0 || 0, to: d1 || null } : undefined,
      sorts: s ? { [s.field]: s.value } : undefined
    };
  }
  async function timDtk(them) {
    if (DL.tai) return;
    docForm();
    if (!them) { DL.list = []; DL.total = null; DL.hieu = ''; DL.next = 0; DL.het = true; }
    DL.tai = true; DL.loi = ''; DL.tim = true; render();
    try {
      const j = await tram(body(them ? DL.next : 0));
      const d = (j && j.detail) || {};
      const L = Array.isArray(d.data) ? d.data : [];
      DL.list = them ? DL.list.concat(L) : L;
      DL.total = d.total != null ? d.total : null; DL.hieu = d.hieu || ''; DL.next = d.next_offset != null ? d.next_offset : DL.list.length; DL.het = d.het !== false && !(L.length >= 20 && d.het == null);
    } catch (e) { DL.loi = e.message; }
    DL.tai = false; render();
  }

  V.dtk = () => {
    if (!sb) return `<div class="in pad"><div class="card ann"><h3>Chưa nối Supabase</h3><p>Lọc nhà ĐTK cần kết nối Supabase của Sổ Đỏ.</p></div></div>`;
    if (!LIVE.me || LIVE.me.trang_thai !== 'hoat_dong') return `<div class="in pad"><div class="card ann"><h3>Cần đăng nhập Sổ Đỏ</h3><p>Lọc nhà Đại Thế Kỷ dùng tài khoản ĐTK chung của vùng, nên chỉ anh chị em đã được duyệt mới dùng được.</p><button class="btn mt" data-a="tkVao">Đăng nhập bằng Gmail</button></div></div>`;
    taiTc();
    const f = DL.f, tc = DL.tc || {}, Q = dsQuan();
    const o = (arr, v) => arr.map(([val, l]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('');
    const pv = tc.pham_vi ? `<p class="mut sm">${esc(tc.pham_vi.ghi_chu || '')}</p>` : '';
    const head = DL.tim ? `<div class="card hl mt"><div class="row"><div><b class="dlso">${DL.tai && !DL.list.length ? '…' : (DL.total != null ? Number(DL.total).toLocaleString('vi-VN') : DL.list.length)}</b> <span class="mut">căn từ Đại Thế Kỷ</span></div></div>${DL.hieu ? `<div class="sm mt">🤖 Đã hiểu: <b>${esc(DL.hieu)}</b></div>` : ''}</div>` : '';
    const loi = DL.loi ? `<div class="card ann mt">${esc(DL.loi)}<div class="row g8"><button class="btn g" data-a="dlTim">Thử lại</button></div></div>` : '';
    const ds = DL.list.map((it, i) => {
      const img = anhUrl(Array.isArray(it.images) && it.images[0]);
      const tt = field(it.title) || 'Tin nhà', mo = String(it.description || '').replace(/\s+/g, ' ').trim();
      const loc = it.location || {}, qn = tenQuan(loc.district);
      const tag = String(it.transfer_title || '').trim();
      return `<div class="card dli">${img ? `<button class="dlimg" data-a="dlCt" data-id="${i}" aria-label="Xem chi tiết"><img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>` : ''}
        <div><button class="dlt" data-a="dlCt" data-id="${i}">${esc(tt)}</button>
        <div class="row g8">${giaTy(it) ? `<span class="tag r">${esc(giaTy(it))}</span>` : ''}${it.area ? `<span class="tag">${esc(field(it.area))} m²</span>` : ''}${qn ? `<span class="tag">${esc(qn)}</span>` : ''}${tag ? `<span class="tag y">${esc(tag)}</span>` : ''}</div>
        ${mo && mo !== tt ? `<p class="mut sm">${esc(mo.slice(0, 160))}${mo.length > 160 ? '…' : ''}</p>` : ''}
        <div class="row g8"><span class="mut sm">📅 ${esc(ago(it.created || it.published))}</span><button class="mini" data-a="dlCt" data-id="${i}">📄 Chi tiết</button></div></div></div>`;
    }).join('');
    const rong = DL.tim && !DL.tai && !DL.loi && !DL.list.length ? `<div class="card mut mt">Không có căn nào khớp, thử bỏ bớt điều kiện nha.</div>` : '';
    const them = DL.list.length && !DL.het ? `<button class="btn g mt" style="width:100%" data-a="dlThem"${DL.tai ? ' disabled' : ''}>${DL.tai ? 'Đang tải…' : 'Xem thêm 20 căn'}</button>` : '';
    return `<div class="in pad"><div class="card hl sm">Nhà thật từ kho Đại Thế Kỷ, robot cập nhật mỗi 10 phút. Gõ câu nói của khách, AI (Gemini + Groq) tự hiểu và lọc giúp bạn.</div>
      <form class="card form mt" data-f="dlTim">
        ${F('Khách cần gì? (nói tự nhiên)', `<textarea data-dl="cau" rows="2" placeholder="VD: khách cần Tân Phú 6–8 tỷ, hẻm xe hơi, 4 tầng, hướng Đông Nam">${esc(f.cau)}</textarea>`)}
        <div class="fg">${F('Quận', `<select data-dl="quan"><option value="">${DL.tc ? 'Tất cả quận' : DL.tcLoi ? 'Chưa tải được' : 'Đang tải…'}</option>${o(Q.map((q) => [q.id, q.name]), f.quan)}</select>`)}
        ${F('Giá từ (tỷ)', `<input data-dl="g0" inputmode="decimal" value="${esc(f.g0)}" placeholder="VD: 5">`)}${F('Giá đến (tỷ)', `<input data-dl="g1" inputmode="decimal" value="${esc(f.g1)}" placeholder="VD: 8">`)}
        ${F('Diện tích từ (m²)', `<input data-dl="d0" inputmode="decimal" value="${esc(f.d0)}">`)}${F('Diện tích đến (m²)', `<input data-dl="d1" inputmode="decimal" value="${esc(f.d1)}">`)}
        ${(tc.sort || []).length ? F('Sắp xếp', `<select data-dl="sort">${o(tc.sort.map((s, i) => [i, s.title]), f.sort)}</select>`) : ''}</div>
        ${DL.tcLoi ? `<p class="aloi">${esc(DL.tcLoi)}</p>` : ''}${pv}
        <div class="row g8"><button class="btn"${DL.tai ? ' disabled' : ''}>${DL.tai && !DL.list.length ? '⏳ Đang tìm…' : '🔎 Tìm kiếm'}</button><button type="button" class="btn g" data-a="dlXoa">Xóa bộ lọc</button></div>
      </form>${head}${loi}<div class="list mt">${ds}</div>${rong}${them}</div>${DL.ct ? veCt() : ''}`;
  };

  function veCt() {
    const c = DL.ct, it = c.bk || c.it || {};
    const imgs = (Array.isArray(it.images) ? it.images : []).filter((im, i) => !Array.isArray(c.hn) || c.hn[i] !== false);
    const loc = it.location || {};
    const dc = [field(loc.street) || field(loc.address), tenQuan(loc.district)].filter(Boolean).join(', ');
    return `<div class="dlsheet" role="dialog" aria-modal="true" aria-label="Chi tiết căn nhà"><div class="dlbox">
      <div class="row"><b>${esc(field(it.title) || 'Chi tiết căn nhà')}</b><button class="back" data-a="dlDong" aria-label="Đóng">×</button></div>
      <div class="row g8">${giaTy(it) ? `<span class="tag r">${esc(giaTy(it))}</span>` : ''}${it.area ? `<span class="tag">${esc(field(it.area))} m²</span>` : ''}${it.transfer_title ? `<span class="tag y">${esc(it.transfer_title)}</span>` : ''}</div>
      ${dc ? `<p class="sm mt">📍 ${esc(dc)}</p>` : ''}
      ${imgs.length ? `<div class="dlgal mt">${imgs.slice(0, 20).map((im) => `<a href="${esc(anhUrl(im, 1))}" target="_blank" rel="noopener"><img src="${esc(anhUrl(im))}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>`).join('')}</div>` : ''}
      ${c.tai ? '<p class="mut mt">⏳ AI đang đọc tin và viết mô tả…</p>' : ''}${c.loi ? `<p class="aloi mt">${esc(c.loi)}</p>` : ''}
      ${c.bai ? `<h3 class="mt">Mô tả AI viết sẵn</h3><div class="card dlbai">${esc(c.bai).replace(/\n/g, '<br>')}</div><div class="row g8"><button class="btn" data-a="dlCopy">📋 Copy mô tả</button><button class="btn g" data-a="dlVietLai"${c.viet ? ' disabled' : ''}>${c.viet ? 'Đang viết…' : '✨ Viết bản khác'}</button></div>` : ''}
      ${it.description ? `<details class="mt"><summary>Tin gốc trên ĐTK</summary><p class="sm">${esc(String(it.description)).replace(/\n/g, '<br>')}</p></details>` : ''}
    </div></div>`;
  }

  Object.assign(FORM, { dlTim: () => timDtk(false) });
  Object.assign(ACT, {
    dlTim: () => timDtk(false),
    dlThem: () => timDtk(true),
    dlXoa: () => { DL.f = { cau: '', quan: '', g0: '', g1: '', d0: '', d1: '', sort: '0' }; render(); },
    dlDong: () => { DL.ct = null; render(); },
    dlCt: async (i) => {
      docForm();
      const it = DL.list[+i]; if (!it) return;
      const c = (DL.ct = { it, bk: it, tai: true, loi: '', bai: '', hn: null, cu: [] }); render();
      try {
        const r = await tram({ viec: 'chi_tiet', id: it.id || it._id });
        if (DL.ct !== c) return;
        c.bk = Object.assign({}, it, (r && r.bk) || {}); c.bai = (r && r.bai_ai) || ''; c.hn = r && r.hinh_nha;
      } catch (e) { c.loi = e.message; }
      c.tai = false; if (DL.ct === c) render();
    },
    dlVietLai: async () => {
      const c = DL.ct; if (!c || c.viet) return;
      c.viet = true; render();
      try {
        c.cu.push(c.bai);
        const r = await tram({ viec: 'viet_lai', id: c.bk.id || c.bk._id, cu: c.cu });
        if (r && r.bai_ai) c.bai = r.bai_ai;
      } catch (e) { toast(e.message); }
      c.viet = false; if (DL.ct === c) render();
    },
    dlCopy: () => { const c = DL.ct; if (!c) return; navigator.clipboard.writeText(c.bai).then(() => toast('Đã copy mô tả, dán lên Facebook/Zalo nhé'), () => toast('Không copy được, giữ ngón tay để chọn chữ')); }
  });

  /* Lọc nhà mẫu: thêm lối sang Lọc nhà ĐTK */
  /* Đã đăng nhập: màn Lọc nhà là nhà thật ĐTK, bỏ nhà mẫu. Xem thử bản mẫu thì vẫn giữ nhà mẫu. */
  const vLoc = V.loc;
  const banThat = () => !!(sb && LIVE.me && LIVE.me.trang_thai === 'hoat_dong');
  V.loc = () => banThat() ? V.dtk() : vLoc().replace('<div class="in pad">', `<div class="in pad"><button class="card dlgo" data-a="go" data-id="dtk"><b>🏠 Lọc nhà thật từ Đại Thế Kỷ</b><span class="mut sm">Kho ĐTK cập nhật mỗi 10 phút, AI hiểu câu nói của khách</span></button>`);

  /* Kết nối hệ thống: thêm tài khoản đang đăng nhập + nút đăng xuất */
  const vKn = V.ketnoi;
  V.ketnoi = () => vKn() + (sb && LIVE.me ? `<div class="in pad"><div class="card"><div class="row"><div><b>${esc(LIVE.me.ho_ten || LIVE.me.gmail)}</b><div class="mut sm">${esc(LIVE.me.gmail)} · ${esc(VT[LIVE.me.vai_tro] || '')} · ${esc(tenMay())}</div></div><button class="btn g" data-a="tkOut">Đăng xuất</button></div><p class="mut sm">Đăng xuất để nhường tài khoản cho máy khác (mỗi tài khoản chỉ 1 thiết bị).</p></div></div>` : '');
  if (window.SODO) {
    const st = window.SODO.status;
    window.SODO.status = () => [...st(), ['Tài khoản Sổ Đỏ', !!(LIVE.me && LIVE.me.trang_thai === 'hoat_dong'), LIVE.me ? (LIVE.me.ho_ten || LIVE.me.gmail) + ' · ' + (VT[LIVE.me.vai_tro] || TT[LIVE.me.trang_thai]) : 'Chưa đăng nhập']];
  }

  /* ---------- Khởi động ---------- */
  if (!sb) return;
  veAuth();
  (async () => {
    try { vaoApp(await taiToi()); } catch (e) { LIVE.loi = loiVi(e); veAuth(); }
  })();
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { LIVE.me = null; veAuth(); } });
})();
