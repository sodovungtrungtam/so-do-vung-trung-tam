/* Liên hệ với Trưởng khu vực, Giám đốc Vùng (Di 28/12/2026)
   Danh bạ nằm trong bảng lien_he trên Supabase: chỉ anh em đã đăng nhập và được duyệt mới xem được,
   chỉ quản lý Vùng sửa được. Không ghi số điện thoại hay hình của ai vào mã nguồn (repo công khai). */
(function () {
  const APP = window.SODO_APP, LIVE = window.SODO_LIVE;
  if (!APP || !LIVE) return;
  const { V, ACT, FORM, MODS, IC, render, toast, esc, F } = APP;
  const sb = window.SODO && window.SODO.sb;
  const CHUC = ['Trưởng khu vực', 'Giám đốc Vùng'];
  const LH = { ds: null, tai: false, loi: '', sua: null, ban: false };
  const banThat = () => !!(sb && LIVE.me && LIVE.me.trang_thai === 'hoat_dong');
  const laQL = () => banThat() && ['ct', 'gdv', 'tkv', 'tl'].includes(LIVE.me.vai_tro);
  const veLai = () => { if (APP.S.view === 'lh') render(); };
  const so = (s) => String(s || '').replace(/\D/g, '');
  const dep = (s) => { const n = so(s); return n.length === 10 ? n.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3') : String(s || ''); };

  MODS.splice(MODS.findIndex((m) => m[0] === 'phong') + 1, 0, ['lh', 'Liên hệ với Trưởng khu vực, Giám đốc Vùng', 'LH']);
  IC.lh = 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 12l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 5a2 2 0 0 1 2-2z';

  async function tai(ep) {
    if (!banThat() || LH.tai || (!ep && (LH.ds || LH.loi))) return;
    LH.tai = true;
    try {
      const { data, error } = await sb.from('lien_he').select('*').order('thu_tu').order('ten');
      if (error) throw error;
      LH.ds = data || []; LH.loi = '';
    } catch (e) { LH.loi = 'Chưa tải được danh bạ. Kiểm tra mạng rồi thử lại nha.'; }
    LH.tai = false;
    veLai();
  }

  function the(x) {
    const s = so(x.sdt), z = so(x.zalo);
    const anh = /^data:image\//.test(x.hinh) ? `<img class="lhanh" src="${esc(x.hinh)}" alt="${esc(x.ten)}">` : `<span class="lhanh" aria-hidden="true">${esc(x.ten.trim().split(/\s+/).pop()[0] || '')}</span>`;
    return `<div class="card lh"><div class="lhd">${anh}<div><h3>${esc(x.ten)}</h3><span class="tag y">${esc(x.chuc)}</span>${s ? `<a class="lhso" href="tel:${s}">${esc(dep(x.sdt))}</a>` : ''}</div></div>
      <div class="lhn">${s ? `<a class="btn" href="tel:${s}">Gọi</a>` : ''}${z ? `<a class="btn zl" href="https://zalo.me/${z}" target="_blank" rel="noopener">Zalo</a>` : ''}${/^https:\/\//.test(x.fb) ? `<a class="btn fbk" href="${esc(x.fb)}" target="_blank" rel="noopener">Facebook</a>` : ''}</div>
      ${laQL() ? `<div class="row g8"><button class="mini" data-a="lhSua" data-id="${esc(x.id)}">Sửa</button><button class="mini" data-a="lhXoa" data-id="${esc(x.id)}">Xoá</button></div>` : ''}</div>`;
  }

  function form() {
    if (!laQL()) return '';
    if (!LH.sua) return `<div class="card mt"><h3>Quản lý danh bạ</h3><p class="mut sm">Chỉ quản lý Vùng thấy phần này.</p><div class="row g8"><button class="btn" data-a="lhSua" data-id="">+ Thêm người</button><label class="btn g">Nạp từ tệp<input type="file" id="lhTep" hidden></label></div></div>`;
    const v = LH.sua;
    return `<form class="form card mt" data-f="lhLuu" id="lhForm"><h3>${v.id ? 'Sửa ' + esc(v.ten) : 'Thêm người'}</h3><div class="fg">
      ${F('Tên', `<input name="ten" required value="${esc(v.ten || '')}" placeholder="VD: Sếp Vi">`)}
      ${F('Chức vụ', `<select name="chuc">${CHUC.map((c) => `<option${c === v.chuc ? ' selected' : ''}>${c}</option>`).join('')}</select>`)}
      ${F('Số điện thoại', `<input name="sdt" type="tel" inputmode="tel" value="${esc(v.sdt || '')}">`)}
      ${F('Số Zalo', `<input name="zalo" type="tel" inputmode="tel" value="${esc(v.zalo || '')}" placeholder="Để trống = giống số điện thoại">`)}
      ${F('Link Facebook', `<input name="fb" type="url" pattern="https://.*" title="Link bắt đầu bằng https://" value="${esc(v.fb || '')}" placeholder="https://www.facebook.com/…">`)}
      ${F(v.hinh ? 'Đổi hình (không chọn thì giữ hình cũ)' : 'Hình', '<input name="hinh" type="file" accept="image/*">')}</div>
      <button class="btn"${LH.ban ? ' disabled' : ''}>${LH.ban ? 'Đang lưu…' : 'Lưu'}</button><button type="button" class="btn g mt" data-a="lhHuy">Huỷ</button></form>`;
  }

  V.lh = () => {
    if (!banThat()) return '<div class="in pad"><div class="card ann"><h3>Đăng nhập để xem liên hệ</h3><p>Số điện thoại, Zalo và Facebook của các Sếp chỉ hiện cho anh em đã đăng nhập và được duyệt.</p></div></div>';
    tai();
    if (LH.loi) return `<div class="in pad"><div class="card"><p>${esc(LH.loi)}</p><button class="btn" data-a="lhTai">Thử lại</button></div></div>`;
    if (!LH.ds) return '<div class="in pad"><p class="mut">Đang tải danh bạ…</p></div>';
    const nhom = CHUC.map((c) => [c, LH.ds.filter((x) => x.chuc === c)]).filter(([, a]) => a.length);
    return `<div class="in pad lhp">${nhom.map(([c, a]) => `<h2>${c}</h2><div class="lhg">${a.map(the).join('')}</div>`).join('') || '<div class="card"><p>Danh bạ chưa có ai. Quản lý Vùng sẽ thêm sớm nha.</p></div>'}${form()}</div>`;
  };

  /* Cắt vuông ở giữa, thu còn 480px cho nhẹ */
  async function hinhNho(tep) {
    const url = URL.createObjectURL(tep);
    try {
      const im = new Image(); im.src = url; await im.decode();
      const c = Math.min(im.naturalWidth, im.naturalHeight), k = document.createElement('canvas');
      k.width = k.height = Math.min(480, c);
      k.getContext('2d').drawImage(im, (im.naturalWidth - c) / 2, (im.naturalHeight - c) / 2, c, c, 0, 0, k.width, k.height);
      return k.toDataURL('image/jpeg', 0.85);
    } finally { URL.revokeObjectURL(url); }
  }
  const dongSach = (d) => ({ ten: String(d.ten || '').trim(), chuc: CHUC.includes(d.chuc) ? d.chuc : CHUC[0], sdt: so(d.sdt), zalo: so(d.zalo) || so(d.sdt), fb: String(d.fb || '').trim() });

  Object.assign(ACT, {
    lhTai: () => { LH.loi = ''; tai(true); render(); },
    lhSua: (id) => { LH.sua = id ? Object.assign({}, LH.ds.find((x) => x.id === id)) : { chuc: CHUC[0] }; render(); const f = document.getElementById('lhForm'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    lhHuy: () => { LH.sua = null; render(); },
    lhXoa: async (id, b) => {
      if (b.dataset.chac !== '1') { b.dataset.chac = '1'; b.textContent = 'Bấm lần nữa để xoá'; setTimeout(() => { if (b.isConnected) { b.dataset.chac = ''; b.textContent = 'Xoá'; } }, 4000); return; }
      const { error } = await sb.from('lien_he').delete().eq('id', id);
      if (error) return toast('Chưa xoá được, thử lại giúp mình nha');
      if (LH.sua && LH.sua.id === id) LH.sua = null;
      toast('Đã xoá khỏi danh bạ'); tai(true);
    }
  });
  FORM.lhLuu = async (d, f) => {
    if (LH.ban || !LH.sua) return;
    const o = dongSach(d), tep = f.querySelector('[name=hinh]').files[0], id = LH.sua.id;
    if (!o.ten) return toast('Điền tên giúp mình nha');
    LH.ban = true;
    try {
      if (tep) { try { o.hinh = await hinhNho(tep); } catch (e) { toast('Hình này không đọc được, chọn hình khác nha'); return; } }
      const { error } = await (id ? sb.from('lien_he').update(o).eq('id', id) : sb.from('lien_he').insert(o));
      if (error) { toast('Chưa lưu được, thử lại giúp mình nha'); return; }
      LH.sua = null; toast('Đã lưu ' + o.ten); await tai(true);
    } finally { LH.ban = false; }
  };
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'lhTep' || !e.target.files[0]) return;
    const o = e.target, tep = o.files[0];
    try {
      const j = JSON.parse(await tep.text());
      if (j.loai !== 'sodo-lien-he' || !Array.isArray(j.ds) || !j.ds.length) throw new Error('sai tệp');
      const ds = j.ds.map((x, i) => Object.assign(dongSach(x), { id: String(x.id), thu_tu: i + 1, hinh: String(x.hinh || '') }));
      const { error } = await sb.from('lien_he').upsert(ds, { onConflict: 'id' });
      if (error) toast('Chưa nạp được, thử lại giúp mình nha');
      else { toast('Đã nạp ' + ds.length + ' người vào danh bạ'); tai(true); }
    } catch (err) { toast('Tệp này không phải tệp danh bạ Sổ Đỏ'); }
    o.value = '';
  });
  if (APP.S.view === 'home') render();
})();
