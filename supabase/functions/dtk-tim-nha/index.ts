// @ts-nocheck
// Trạm ĐTK của Sổ Đỏ Vùng Trung Tâm. Mang từ trạm dtk-tim-nha của app Hoa Vinh City (bản 35 · 16/12/2026).
// Tài khoản ĐTK, khóa Gemini, khóa Groq lấy từ Secrets của dự án Supabase RIÊNG của Sổ Đỏ:
//   DTK_USERNAME, DTK_PASSWORD, GEMINI_API_KEY, GROQ_API_KEY (tùy chọn DTK_SUM).
var GROQ_CHU = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"];
var GROQ_HINH = ["qwen/qwen3.8-27b"];
var TPM = { "openai/gpt-oss-120b": 8e3, "qwen/qwen3.8-27b": 7e3 };
var URL_GROQ = "https://api.groq.com/openai/v1/chat/completions";
var nghiToi = new Map();
function khuon(s) {
  if (!s || typeof s !== "object") return s;
  if (Array.isArray(s)) return s.map(khuon);
  const o = {};
  for (const [k, v] of Object.entries(s))
    o[k] = k === "type" && typeof v === "string" ? v.toLowerCase() : khuon(v);
  return o;
}
async function goiGroq(payload, opt = {}) {
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) return { loi: "Chưa có GROQ_API_KEY" };
  const gc = payload?.generationConfig ?? {};
  const laJson = gc.responseMimeType === "application/json";
  let he = (payload?.systemInstruction?.parts ?? [])
    .map((p) => p?.text ?? "")
    .join("\n")
    .trim();
  if (laJson) {
    he +=
      (he ? "\n\n" : "") +
      "CHỈ trả về MỘT đối tượng JSON hợp lệ, không thêm chữ nào ngoài JSON." +
      (gc.responseSchema
        ? " Đúng khuôn (JSON Schema): " +
          JSON.stringify(khuon(gc.responseSchema))
        : "");
  }
  let coHinh = false,
    soHinh = 0,
    dem = he.length;
  const msgs = he ? [{ role: "system", content: he }] : [];
  for (const c of payload?.contents ?? []) {
    const role = c?.role === "model" ? "assistant" : "user";
    const parts = [];
    for (const p of c?.parts ?? []) {
      const d = p?.inlineData ?? p?.inline_data;
      if (d?.data) {
        const mime = d.mimeType ?? d.mime_type ?? "image/jpeg";
        if (!String(mime).startsWith("image/"))
          return { loi: "Groq không nhận loại tệp " + mime };
        parts.push({
          type: "image_url",
          image_url: { url: `data:${mime};base64,${d.data}` },
        });
        coHinh = true;
        soHinh++;
      } else if (typeof p?.text === "string") {
        parts.push({ type: "text", text: p.text });
        dem += p.text.length;
      }
    }
    if (!parts.length) continue;
    const chiChu = parts.every((x) => x.type === "text");
    msgs.push({
      role,
      content:
        chiChu || role === "assistant"
          ? parts.map((x) => x.text ?? "").join("\n")
          : parts,
    });
  }
  if (laJson && !coHinh && !msgs.some((m) => m.role === "system"))
    msgs.unshift({ role: "system", content: "Trả về JSON." });
  const vao = Math.ceil(dem / 2.5) + soHinh * 1800;
  const ds = opt.models ?? (coHinh ? GROQ_HINH : GROQ_CHU);
  let loi = "",
    status = 0;
  for (const model of ds) {
    if ((nghiToi.get(model) ?? 0) > Date.now()) {
      loi = "Groq " + model + " đang nghỉ (hết lượt phút này)";
      continue;
    }
    const tran = TPM[model] ?? 7e3;
    let ra = Math.min(Number(gc.maxOutputTokens) || 2e3, 4e3);
    if (vao + ra > tran) ra = tran - vao - 200;
    if (ra < 700) {
      console.log("[groq] bo qua", model, "yeu cau lon", vao);
      loi = "Yêu cầu quá dài cho Groq";
      continue;
    }
    const body = {
      model,
      messages: msgs,
      max_tokens: ra,
      temperature: gc.temperature ?? 0.7,
    };
    if (laJson) body.response_format = { type: "json_object" };
    if (model.startsWith("openai/gpt-oss")) {
      body.reasoning_effort = "low";
      body.include_reasoning = false;
    }
    try {
      const t0 = Date.now();
      const r = await fetch(URL_GROQ, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(opt.timeoutMs ?? 25e3),
      });
      status = r.status;
      if (!r.ok) {
        const t = await r.text();
        console.error("[groq]", model, r.status, t.slice(0, 200));
        if (r.status === 429) {
          const s = Number(r.headers.get("retry-after")) || 20;
          nghiToi.set(model, Date.now() + Math.min(s, 120) * 1e3);
        }
        loi = "Groq báo lỗi " + r.status;
        if (r.status === 401) break;
        continue;
      }
      const j = await r.json();
      let chu = String(j?.choices?.[0]?.message?.content ?? "")
        .replace(/<think>[\s\S]*?<\/think>/g, "")
        .trim();
      if (laJson) {
        const m = chu.match(/\{[\s\S]*\}/);
        chu = m ? m[0] : chu;
        try {
          JSON.parse(chu);
        } catch {
          console.error("[groq]", model, "JSON hong");
          loi = "Groq trả JSON hỏng";
          continue;
        }
      }
      if (!chu) {
        loi = "Groq trả về trống";
        continue;
      }
      console.log("[groq] ok", model, Date.now() - t0, "ms");
      return {
        out: {
          candidates: [
            {
              content: { parts: [{ text: chu }] },
              finishReason: j?.choices?.[0]?.finish_reason,
            },
          ],
          _ai: "groq/" + model,
        },
      };
    } catch (e) {
      console.error("[groq] loi", model, e.name);
      loi = "Không gọi được Groq";
    }
  }
  return { loi, status };
}
import { createClient } from "npm:@supabase/supabase-js@2.119.2";
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
var json = (o, status = 200) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
var SUPABASE_URL = Deno.env.get("SUPABASE_URL");
function khoaMoi(ten) {
  try {
    const o = JSON.parse(Deno.env.get(ten) || "{}");
    return (o && (o.default || Object.values(o)[0])) || "";
  } catch (e) {
    return "";
  }
}
var ANON = Deno.env.get("SUPABASE_ANON_KEY") || khoaMoi("SUPABASE_PUBLISHABLE_KEYS");
var DTK = "https://api-dtk.thangbk.com";
var SUM = Deno.env.get("DTK_SUM") || "sodo-vung-trung-tam-tram-chung";
var token = "";
var tokenLuc = 0;
var GIU_TOKEN_MS = 6 * 60 * 60 * 1e3;
async function dangNhap() {
  const username = Deno.env.get("DTK_USERNAME");
  const password = Deno.env.get("DTK_PASSWORD");
  if (!username || !password)
    throw Object.assign(new Error("Vùng chưa cài tài khoản ĐTK chung"), {
      chuaCai: true,
    });
  const r = await fetch(DTK + "/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: username.trim(),
      password: password.trim(),
      sum: SUM,
    }),
  });
  const j = await r.json().catch(() => null);
  const tk = j?.data?.access_token || j?.data?.accessToken || j?.access_token;
  if (!r.ok || !tk)
    throw new Error(
      "Trạm không đăng nhập được ĐTK: " + (j?.message || r.status),
    );
  token = tk;
  tokenLuc = Date.now();
  return tk;
}
var TOI_DA_CUNG_LUC = 2;
var CACH_MS = 150;
var dangGoi = 0;
var lanCuoi = 0;
var hangCho = [];
async function xinLuot() {
  if (dangGoi >= TOI_DA_CUNG_LUC) await new Promise((r) => hangCho.push(r));
  dangGoi++;
  const doi = lanCuoi + CACH_MS - Date.now();
  lanCuoi = Math.max(Date.now(), lanCuoi + CACH_MS);
  if (doi > 0) await new Promise((r) => setTimeout(r, doi));
}
function traLuot() {
  dangGoi--;
  const r = hangCho.shift();
  if (r) r();
}
var ngu = (ms) => new Promise((r) => setTimeout(r, ms));
var LOI_BAN =
  "Đại Thế Kỷ đang bận vì nhiều người tìm cùng lúc, đợi khoảng 10 giây rồi bấm Thử lại nha";
async function goiDtk(path, body, thuLai = true, ver = "") {
  await xinLuot();
  try {
    return await goiDtk1(path, body, thuLai, ver);
  } finally {
    traLuot();
  }
}
async function goiDtk1(path, body, thuLai = true, ver = "") {
  if (!token || Date.now() - tokenLuc > GIU_TOKEN_MS) await dangNhap();
  const r = await fetch(DTK + path, {
    method: body === void 0 ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
      ...(ver ? { "x-api-version": ver } : {}),
    },
    body: body === void 0 ? void 0 : JSON.stringify(body),
  });
  const t = await r.text();
  let j = null;
  try {
    j = JSON.parse(t);
  } catch {
    j = t ? { message: t.slice(0, 200) } : null;
  }
  const hetMa =
    r.status === 401 ||
    r.status === 403 ||
    (r.status === 400 && /jwt|token/i.test(t));
  if (hetMa && thuLai) {
    token = "";
    return goiDtk1(path, body, false, ver);
  }
  return { ok: r.ok && !!j && typeof j === "object", status: r.status, j };
}
var soHoacNull = (v) =>
  v === null || v === void 0 || v === ""
    ? null
    : Number.isFinite(Number(v))
      ? Number(v)
      : null;
var chuoi = (v, n = 120) => (v == null ? "" : String(v).slice(0, n));
var mang = (v, n = 40) =>
  Array.isArray(v)
    ? v.slice(0, n).map((x) => (typeof x === "number" ? x : chuoi(x, 60)))
    : [];
var khongDau = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
var boNho = new Map();
var dangQuet = new Map();
var GIU_KQ_MS = 5 * 60 * 1e3;
var TRANG_LON = 200;
var TOI_DA_TRANG = 40;
var SONG_SONG = 2;
var layTruong = (o, path) =>
  path.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
async function layTrang(body) {
  let x = null;
  for (let lan = 0; lan < 3; lan++) {
    x = await goiDtk("/bi-kip-tong/search", body, true, "v2").catch(() => null);
    if (x?.ok && Array.isArray(x.j?.detail?.data)) return x.j.detail.data;
    await ngu(1e3 * 2 ** lan);
  }
  console.log(
    "[dtk] trang loi",
    body.offset,
    x?.status,
    JSON.stringify(x?.j ?? null).slice(0, 160),
  );
  return null;
}
async function quetTuKhoa(kw, sorts, serial) {
  const mk = (off, size) => {
    const g = { size, offset: off, keyword: kw };
    if (sorts) g.sorts = sorts;
    if (serial) g.serial = serial;
    return g;
  };
  let r = await goiDtk("/bi-kip-tong/search", mk(0, TRANG_LON), true, "v2");
  for (let lan = 0; !r.ok && lan < 3; lan++) {
    console.log(
      "[dtk] trang dau loi",
      r.status,
      JSON.stringify(r.j ?? null).slice(0, 160),
    );
    await ngu(1500 * (lan + 1));
    if (lan === 2 && sorts) sorts = void 0;
    r = await goiDtk(
      "/bi-kip-tong/search",
      mk(0, lan ? 60 : TRANG_LON),
      true,
      "v2",
    );
  }
  if (!r.ok) throw new Error(LOI_BAN);
  const d = r.j?.detail || {};
  const dau = Array.isArray(d.data) ? d.data : [];
  const tong = Number(d.total) || dau.length;
  const P = Math.max(dau.length, 1);
  const soTrang = Math.min(Math.ceil(tong / P), TOI_DA_TRANG);
  const trang = [dau];
  let du = true;
  for (let i = 1; i < soTrang; i += SONG_SONG) {
    const lo = await Promise.all(
      Array.from({ length: Math.min(SONG_SONG, soTrang - i) }, (_, k) =>
        layTrang(mk((i + k) * P, P)),
      ),
    );
    if (lo.some((x) => x === null)) {
      du = false;
      for (const x of lo) if (x) trang.push(x);
      break;
    }
    trang.push(...lo);
  }
  return { ds: trang.flat(), du: du && soTrang * P >= tong };
}
var kieuTot = -1;
var kieuThuLuc = 0;
function thanGoc(k, o) {
  const prov = k === 1 ? String(o.prov) : o.prov;
  const b = {
    size: o.size,
    offset: o.offset,
    keyword: o.kw,
    content: "",
    sorts: o.sorts || { published: "desc" },
    location: { province: prov, district: o.quan, ward: o.phuong },
    area: { from: o.dTu ?? 0, to: o.dDen ?? 0 },
    price: {
      from: o.gTu > -Infinity ? o.gTu : 0,
      to: o.gDen < Infinity ? o.gDen : null,
    },
    segment: o.seg ?? null,
    attribute: o.attrTen ? [o.attrTen] : [],
    serial: o.serial || "",
    zone_group: o.zg || null,
    owner: null,
    approval_house_label: o.nhan || null,
  };
  if (k === 2) {
    b.location.district1 = o.quan[0] ?? null;
  }
  if (k === 3) {
    b.attribute = o.attrTen || null;
  }
  if (k === 4) {
    b.location = {
      province: prov,
      district: o.quan.map(Number),
      ward: o.phuong.map(Number),
    };
  }
  return b;
}
async function timGoc(o) {
  const thu =
    kieuTot >= 0
      ? [kieuTot]
      : Date.now() - kieuThuLuc > 10 * 60 * 1e3
        ? [0, 1, 2, 3, 4]
        : [];
  if (kieuTot < 0 && thu.length) kieuThuLuc = Date.now();
  for (const k of thu) {
    const body = thanGoc(k, o);
    const r = await goiDtk("/bi-kip-tong/search", body, true, "v2");
    const d = r.j?.detail || {};
    console.log(
      "[dtk] goc kieu",
      k,
      r.status,
      r.ok ? "total=" + d.total : JSON.stringify(r.j).slice(0, 160),
      "| body:",
      JSON.stringify(body).slice(0, 400),
    );
    if (r.ok && r.j?.success !== false && Array.isArray(d.data)) {
      kieuTot = k;
      return d;
    }
    if (kieuTot === k) kieuTot = -1;
  }
  return null;
}
var HUONG_TEN = {
  "dong bac": "Đông Bắc",
  "dong nam": "Đông Nam",
  "tay bac": "Tây Bắc",
  "tay nam": "Tây Nam",
  dong: "Đông",
  tay: "Tây",
  nam: "Nam",
  bac: "Bắc",
};
var HUONG_TAT = {
  db: "dong bac",
  dn: "dong nam",
  tb: "tay bac",
  tn: "tay nam",
};
var RE_HUONG =
  "(dong bac|dong nam|tay bac|tay nam|dong|tay|nam|bac|db|dn|tb|tn)";
var RE_SO = "(\\d+(?:[.,]\\d+)?)";
var so = (s) => Number(String(s).replace(",", "."));
var nd = (s) =>
  khongDau(String(s || ""))
    .replace(/[–—]/g, "-")
    .replace(/m²/g, "m2")
    .replace(/\s+/g, " ");
var GIA_TD_RE =
  /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*ty(?![a-z])(?:\s*(\d{1,3})(?:\s*(trieu|tr)(?![a-z]))?)?/g;
var GIA_TD_BO =
  /(giam|ha|bot|lo|chenh|coc|vay|no|den|tu|tren|duoi|khoang|tam|hon|nhinh|thuong|phi)\s*(gia|chao|them|ngay|con)?\s*$/;
function giaTieuDe(title) {
  const t = khongDau(chuoi(title, 400)).toLowerCase().replace(/\s+/g, " ");
  for (const m of t.matchAll(GIA_TD_RE)) {
    const truoc = t.slice(Math.max(0, (m.index ?? 0) - 14), m.index ?? 0);
    if (GIA_TD_BO.test(truoc)) continue;
    const sau = t.slice(
      (m.index ?? 0) + m[0].length,
      (m.index ?? 0) + m[0].length + 6,
    );
    if (/^\s*(\/|m2|m\b|tren|1 ?m)/.test(sau)) continue;
    let g = Number(m[1].replace(",", "."));
    if (
      m[2] &&
      !/[.,]/.test(m[1]) &&
      !/^\s*(pn|phong|tang|lau|wc|m\b|m2|x|t\b)/.test(sau)
    )
      g += m[3] ? Number(m[2]) / 1e3 : Number("0." + m[2]);
    if (g >= 0.1 && g <= 5e3) return Math.round(g * 1e3);
  }
  return null;
}
function khucTieuDe(title) {
  const t = khongDau(chuoi(title, 400)).replace(/\s+/g, " ");
  const L = [];
  if (/\bnho (hon )?3\b/.test(t)) L.push([0, 3]);
  if (/\b(tren 100|dai ty phu)\b/.test(t)) L.push([100, 1e6]);
  for (const m of t.matchAll(
    /\b(?:tu )?(\d{1,3}) (?:den|-) (\d{1,3})\b(?! ?(?:m|tang|lau|pn|phong))/g,
  )) {
    const a = Number(m[1]),
      b = Number(m[2]);
    if (
      [
        [0, 3],
        [3, 6],
        [6, 10],
        [10, 20],
        [20, 50],
        [50, 100],
        [3, 20],
      ].some(([x, y]) => x === a && y === b)
    )
      L.push([a, b]);
  }
  return L;
}
var GIA_MIN = 0; // Di 20/12/2026: 0 – 10.000 tỷ
var GIA_MAX = 1e7;
/* Địa giới Vùng Trung Tâm (Di 20/12/2026, bản đồ "ĐỊA GIỚI VÙNG TRUNG TÂM" trên Google My Maps).
   Mã quận cũ của ĐTK: Q1 760, Q3 770, Q10 771, Q11 772, Q5 774, Tân Bình 766.
   "*" = lấy cả quận; danh sách = chỉ các phường cũ trong vùng. */
var VUNG = {
  "760": "*", // Q1 cũ: P. Sài Gòn, Bến Thành, Cầu Ông Lãnh, Tân Định
  "771": "*", // Q10 cũ: P. Diên Hồng, Vườn Lài, Hoà Hưng
  "774": "*", // Q5 cũ (bản đồ khoanh 1 dải phía bắc, tạm lấy cả quận)
  "770": ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "vo thi sau"], // Q3 cũ: Bàn Cờ, Xuân Hoà, một phần Nhiêu Lộc
  "766": ["1", "2", "3", "5", "7", "10", "11", "12", "13", "14"], // Tân Bình cũ: Tân Hoà, Bảy Hiền, Tân Bình, Tân Sơn Nhất (một phần)
  "772": ["1", "5", "7", "8", "10", "11", "14", "15", "16"], // Q11 cũ: Minh Phụng, Bình Thới, Phú Thọ, Hoà Bình (một phần)
};
var QUAN_VUNG = new Set(Object.keys(VUNG));
var QUAN_VUNG_SQL = `(${[...QUAN_VUNG].join(",")})`;
var quanNgoaiVung = (q) => !!q && !QUAN_VUNG.has(String(q));
var QUAN_BO_TXT = "quận ngoài Vùng Trung Tâm (chỉ có Q1, Q3, Q5, Q10, Q11, Tân Bình)";
var RE_QUAN_VUNG = /(quan|q\.?)\s*0?(1|3|5|10|11)(?![\d.,])|tan binh/;
var tenPhuongGon = (n) => khongDau(String(n || "")).replace(/^(phuong|p\.?)\s*/, "").replace(/^0+(?=\d)/, "").trim();
var phuongDuocLay = (qid, ten) => { const v = VUNG[String(qid)]; return v === "*" || (Array.isArray(v) && v.includes(tenPhuongGon(ten))); };
/* mã phường → được lấy hay không, dựng từ bộ lọc ĐTK (tuyChon) */
var phuongVung = null, phuongVungTu = null;
function bangPhuongVung() {
  if (!tuyChon || !tuyChon.tinh) return null;
  if (phuongVungTu === tuyChon) return phuongVung;
  const m = new Map();
  for (const t of tuyChon.tinh || []) for (const q of t.quan || []) {
    if (!Array.isArray(VUNG[String(q.id)])) continue;
    for (const w of q.phuong || []) m.set(String(w.id), phuongDuocLay(q.id, w.name));
  }
  phuongVung = m; phuongVungTu = tuyChon;
  return m;
}
function hopLeKho(it) {
  if (!it) return false;
  suaGia(it);
  const g = Number(it.price?.absolute ?? (Number(it.price?.value) || 0) * 1e3);
  if (!(g >= GIA_MIN && g <= GIA_MAX)) return false;
  const tao = Number(it.created);
  if (tao && tao < MOC_LAY_NHA) return false;
  const q = it.location?.district != null ? String(it.location.district) : "";
  if (quanNgoaiVung(q)) return false;
  if (q && Array.isArray(VUNG[q])) {
    const bang = bangPhuongVung(), w = it.location?.ward != null ? String(it.location.ward) : "";
    if (bang && w && bang.has(w) && !bang.get(w)) return false;
  }
  if (
    !q &&
    !RE_QUAN_VUNG.test(
      khongDau(
        String(it.title || "") + " " + String(it.location?.address || ""),
      ),
    )
  )
    return false;
  return true;
}
function suaGia(it) {
  if (
    !it ||
    typeof it !== "object" ||
    !it.price ||
    typeof it.price !== "object" ||
    it.price._goc
  )
    return it;
  const p = it.price;
  const cu = Number(
    p.absolute ?? (Number(p.value) || 0) * (Number(p.unit) === 2 ? 1 : 1e3),
  );
  let moi = cu;
  const td = giaTieuDe(it.title);
  if (td && (!(cu > 0) || td / cu < 0.85 || td / cu > 1.18)) moi = td;
  const pk = khucTieuDe(it.title);
  const trongKhuc = (x) =>
    pk.some(([a, b]) => x / 1e3 >= a * 0.8 && x / 1e3 <= b * 1.25);
  if (pk.length && moi > 0 && !trongKhuc(moi)) {
    const c = [moi / 1e3, moi / 1e6, moi / 1e9].find(
      (x) => x >= 100 && trongKhuc(x),
    );
    if (c) moi = Math.round(c);
  } else if (!pk.length && moi >= 1e8) {
    while (moi >= 1e5) moi = moi / 1e3;
    moi = Math.round(moi);
  }
  if (moi > 0 && moi !== cu)
    it.price = {
      ...p,
      absolute: moi,
      value: moi / 1e3,
      unit: 1,
      _goc: { absolute: p.absolute, value: p.value, unit: p.unit },
    };
  return it;
}
var TRUOC_TU = /(tren|hon|tu|it nhat|toi thieu|>=|>)\s*$/;
var TRUOC_DEN = /(duoi|toi da|khong qua|<=|<)\s*$/;
var TRUOC_KHOANG = /(khoang|tam|gan|co)\s*$/;
var SAU_TU = /^\s*(tro len|\+|tro len|hon)/;
var SAU_DEN = /^\s*(tro xuong|tro lai|do lai|do xuong|xuong)/;
function bat(st, donVi, mem) {
  const reKhoang = new RegExp(
    `(?:tu\\s*)?${RE_SO}\\s*(?:${donVi})?\\s*(?:-|den|toi|~)\\s*${RE_SO}\\s*(?:${donVi})\\b`,
  );
  let m = st.q.match(reKhoang);
  if (m) {
    st.q = st.q.replace(m[0], " , ");
    const a = so(m[1]),
      b = so(m[2]);
    return { tu: Math.min(a, b), den: Math.max(a, b) };
  }
  const re = new RegExp(`${RE_SO}\\s*(?:${donVi})\\b`);
  m = st.q.match(re);
  if (!m) return void 0;
  const i = st.q.indexOf(m[0]);
  const trc = st.q.slice(0, i),
    sau = st.q.slice(i + m[0].length);
  const n = so(m[1]);
  let xoaTruoc = "",
    xoaSau = "";
  let k;
  const mt = trc.match(TRUOC_TU),
    md = trc.match(TRUOC_DEN),
    mk = trc.match(TRUOC_KHOANG);
  const st1 = sau.match(SAU_TU),
    sd = sau.match(SAU_DEN);
  if (mt) {
    k = { tu: n };
    xoaTruoc = mt[0];
  } else if (md) {
    k = { den: n };
    xoaTruoc = md[0];
  } else if (st1) {
    k = { tu: n };
    xoaSau = st1[0];
  } else if (sd) {
    k = { den: n };
    xoaSau = sd[0];
  } else {
    k = mem ? { tu: n * 0.9, den: n * 1.1 } : { tu: n, den: n };
    if (mk) xoaTruoc = mk[0];
  }
  if (!xoaSau) {
    const x = sau.match(SAU_TU) || sau.match(SAU_DEN);
    if (x) xoaSau = x[0];
  }
  st.q =
    trc.slice(0, trc.length - xoaTruoc.length) +
    " , " +
    sau.slice(xoaSau.length);
  return k;
}
var TU_THUA = new Set([
  "nha",
  "can",
  "ban",
  "tim",
  "minh",
  "cho",
  "co",
  "o",
  "tai",
  "khu",
  "vuc",
  "va",
  "voi",
  "gia",
  "la",
  "cac",
  "nhung",
  "mua",
  "muon",
  "khach",
  "kiem",
  "can tim",
  "loai",
  "dang",
  "cua",
  "the",
  "nhe",
  "nha",
  "a",
  "anh",
  "chi",
  "em",
  "oi",
  "giup",
  "hien",
  "thi",
  "dien",
  "tich",
  "dt",
  "huong",
  "khoang",
  "tam",
  "quan",
  "phuong",
  "duong",
  "so",
  "it",
  "nhat",
  "voi",
  "mot",
  "hoac",
  "kem",
  "lien",
  "ngay",
  "hem",
  "rong",
  "ngang",
  "dai",
  "m",
  "ty",
  "ti",
  "trieu",
  "tr",
  "phong",
  "tang",
  "lau",
  "wc",
  "pn",
  "re",
  "dep",
  "moi",
  "ngon",
  "gan",
  "cach",
  "sat",
  "tro",
  "len",
  "xuong",
  "tret",
  "lung",
  "khu",
  "tp",
  "hcm",
  "sach",
  "thoang",
  "tu",
  "den",
  "tren",
  "duoi",
  "hon",
  "the",
  "duoc",
  "phu",
  "hop",
  "rat",
  "nhu",
  "can",
  "dung",
]);
function cat(chu) {
  return chu
    .split(/[,;.!?/()\n]+|\s(?:va|voi|hoac|kem)\s/)
    .map((s) => {
      const w = s.trim().split(/\s+/).filter(Boolean);
      while (w.length && TU_THUA.has(w[0])) w.shift();
      while (w.length && TU_THUA.has(w[w.length - 1])) w.pop();
      return w.join(" ");
    })
    .filter((s) => s.length >= 2 && !/^\d+$/.test(s));
}
var DUONG_KHONG =
  /^(rong|lon|nho|be|xe|o to|oto|truoc|hem|nhua|be tong|thong|dep|chinh|lon nho|noi bo|vao|ra|di|dan|cut|2 chieu|1 chieu|hai chieu|mot chieu|\d)/;
var TAT_DUONG = [
  [/^huong lo\s*(\w+)$/, "huong lo", "hl"],
  [/^tinh lo\s*(\w+)$/, "tinh lo", "tl"],
  [/^quoc lo\s*(\w+)$/, "quoc lo", "ql"],
  [/^lien khu\s*(.+)$/, "lien khu", "lk"],
];
function bienTheDuong(ten) {
  let t = ten
    .replace(/^(duong|d\.)\s+/, "")
    .replace(/[^a-z0-9 \-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return [];
  for (const [re, dai, tat] of TAT_DUONG) {
    const m = t.match(re) || t.match(new RegExp(`^${tat}\\s*(\\d\\w*)$`));
    if (m) {
      const n = m[1].trim();
      return [
        ...new Set([
          `${dai} ${n}`,
          `${tat} ${n}`,
          `${tat}${n}`,
          `${tat}.${n}`,
          `${tat}. ${n}`,
        ]),
      ];
    }
  }
  return [t];
}
function layDuong(st, tm, dsQuanTc = []) {
  const tenQ = dsQuanTc
    .map((q) =>
      nd(q.name)
        .trim()
        .replace(/^(quan|huyen|thanh pho|tp|thi xa)\s+/, ""),
    )
    .filter((x) => x.length >= 3 && !/^\d+$/.test(x));
  const ds = [];
  st.q = st.q.replace(/["“”„«»]([^"“”„«»]{2,50})["“”„«»]/g, (_m, x) => {
    ds.push(String(x).trim());
    return " , ";
  });
  st.q = st.q.replace(
    /\b(?:tren |o |thuoc |khu |mat tien |mt |gan )?duong\s+([^;.!?\n]+)/g,
    (m0, x) => {
      const cat0 = String(x).search(
        /\s*,?\s*\b(?:tai chinh|ngan sach|gia (?=\d|tu|tam|khoang|duoi|tren|den)|tam \d|khoang \d|ngang|be ngang|dien tich|dt\b|huong (?:dong|tay|nam|bac)|hem|quan \d|q\.?\s*\d|phuong |co (?=\d|hem|san|gara|thang)|duoi \d|tren \d|tu \d|den \d|\d+(?:[.,]\d+)?\s*(?:ty|ti|tr|trieu|m|m2|met)\b)/,
      );
      let cum = cat0 >= 0 ? String(x).slice(0, cat0) : String(x);
      for (const n of tenQ) {
        const i = (" " + cum + " ").search(
          new RegExp(`\\s(?:quan |huyen |q\\.? ?)?${n}(?=\\s)`),
        );
        if (i >= 0) cum = cum.slice(0, i);
      }
      const ten = cum
        .split(/\s*(?:,|\/|\bhoac\b|\bva\b|\bhay\b|\bvoi\b)\s*/)
        .map((s) => s.trim().split(/\s+/).slice(0, 6).join(" "))
        .filter(
          (s) =>
            s.length >= 2 &&
            !DUONG_KHONG.test(s) &&
            !/^\d+(?:[.,]\d+)?$/.test(s),
        );
      if (!ten.length) return m0;
      ds.push(...ten);
      return " , " + String(x).slice(cum.length);
    },
  );
  const sach = [
    ...new Set(
      ds
        .map((s) =>
          s
            .replace(/^(duong|d\.)\s+/, "")
            .replace(/\s+/g, " ")
            .trim(),
        )
        .filter((s) => s.length >= 2),
    ),
  ].slice(0, 8);
  if (sach.length) {
    tm.duongTen = sach;
    tm.duong = [...new Set(sach.flatMap(bienTheDuong))];
  }
}
var RE_GOC =
  /\b(can goc|lo goc|nha goc|vi tri goc|goc 2 mat|goc hai mat|goc nga|2 mat hem|hai mat hem|2 mat tien|hai mat tien|2 mat duong|hai mat duong|2 mt|2mt|2 mat hxh|2 hem|hai hem|nha 2 mat|nha hai mat|can 2 mat|can hai mat|lo 2 mat)\b/;
var RE_GOC_HOI =
  /\b(?:can |lo |nha |vi tri )?goc(?:\s+(?:hoac|hay|\/|,)\s*(?:can |lo |nha )?(?:2|hai) mat(?: (?:hem|tien|duong|hxh))?)?\b|\b(?:can |lo |nha )?(?:2|hai) mat (?:hem|tien|duong|hxh)\b|\b2 ?mt\b/g;
function khopDuong(it, ds) {
  const t =
    " " +
    nd(
      [
        dtkChu(it?.title),
        dtkChu(it?.location?.address),
        dtkChu(it?.address),
      ].join(" | "),
    ) +
    " ";
  return ds.some((v) =>
    new RegExp(
      `(?:^|[^a-z0-9])${v.replace(/[.]/g, "\\.").replace(/\s+/g, "\\s*")}(?![a-z0-9])`,
    ).test(t),
  );
}
function hieuCau(cau, dsQuanTc) {
  const SOK = "(\\d+(?:[.,]\\d+)?(?:\\s*(?:-|den|toi)\\s*\\d+(?:[.,]\\d+)?)?)";
  const CMP = "((?:tu|tren|duoi|hon|it nhat|toi thieu|toi da|khoang|tam)\\s*)?";
  let q0 = " " + nd(cau) + " ";
  let mau;
  q0 = q0.replace(
    /\b(?:tuong tu|giong|giong nhu|na na)\s+(?:nhu\s+|voi\s+)?(?:can\s+|nha\s+|cai\s+)?([^,;!?]*\d[^,;!?]*)/,
    (_m, x) => {
      mau = String(x).trim();
      return " , ";
    },
  );
  let dongTien,
    loiSuat,
    coDT = false;
  let xep;
  q0 = q0.replace(
    /\b(?:sap xep|xep)\s+(?:lai\s+)?(?:theo\s+)?(?:thu tu\s+)?(?:theo\s+)?(?:muc\s+)?(dong tien|thu nhap|tien thue|loi suat|gia ban|gia|dien tich|dt)\b(?:\s*(?:tu\s+)?(lon (?:toi|den|xuong|ve) (?:be|nho)|cao (?:toi|den|xuong|ve) thap|giam dan|nhieu (?:toi|den|xuong) it|lon nhat (?:len|o) (?:dau|tren)|cao nhat (?:len|o) (?:dau|tren)|(?:be|nho) (?:toi|den|len|ve) lon|thap (?:toi|den|len|ve) cao|tang dan|it (?:toi|den|len) nhieu|(?:nho|thap|re) nhat (?:len|o) (?:dau|tren)))?/,
    (_m, k, h) => {
      const f = /^(dong tien|thu nhap|tien thue|loi suat)$/.test(k)
        ? "dong_tien"
        : /^gia/.test(k)
          ? "price"
          : "area";
      xep = { f, tang: !!h && /^(be|nho|thap|tang|it|re)/.test(h) };
      return " , ";
    },
  );
  q0 = q0.replace(
    /(?:\b(?:co\s+)?(?:dong tien|cho thue|thu nhap|doanh thu|tien thue|loi nhuan)\s*(?:cho thue\s*)?(?:on dinh\s*)?(?:hang thang\s*)?(?:la\s*)?:?\s*)?(?:(tu|tren|hon|khoang|tam|it nhat|toi thieu|duoi|toi da|khong qua)\s*)?(\d+(?:[.,]\d+)?)(?:\s*(?:-|den|toi)\s*(\d+(?:[.,]\d+)?))?\s*(?:trieu|tr|cu)\s*(?:\/|mot|moi|1)?\s*(thang|th|nam)\b(?:\s*(tro len|tro xuong|tro lai|do xuong|do lai|hon))?/g,
    (_m, c, a, z, ky, sau) => {
      const k = ky === "nam" ? 1 / 12 : 1,
        n = so(a) * k;
      if (z)
        dongTien = { tu: Math.min(n, so(z) * k), den: Math.max(n, so(z) * k) };
      else if (
        /^(duoi|toi da|khong qua)$/.test(c || "") ||
        /^(tro xuong|tro lai|do xuong|do lai)$/.test(sau || "")
      )
        dongTien = { den: n };
      else dongTien = { tu: n };
      return " , ";
    },
  );
  q0 = q0.replace(
    /\b(?:co\s+)?(?:dong tien|loi suat|ty suat|sinh loi|loi nhuan)\s*(?:cho thue\s*)?(?:(tu|tren|hon|it nhat|toi thieu|duoi|toi da|khoang)\s*)?(\d+(?:[.,]\d+)?)\s*%(?:\s*(?:\/|mot|moi)?\s*nam)?(?:\s*(tro len|tro xuong|hon))?/g,
    (_m, c, a, sau) => {
      loiSuat =
        /^(duoi|toi da)$/.test(c || "") || sau === "tro xuong"
          ? { den: so(a) }
          : { tu: so(a) };
      return " , ";
    },
  );
  if (
    /\b(co dong tien|co san dong tien|dong tien|dang cho thue|co thu nhap|thu nhap cho thue)\b/.test(
      q0,
    )
  ) {
    coDT = true;
    q0 = q0.replace(
      /\b(?:nha |can )?(?:co san |co |dang co )?(?:dong tien|dang cho thue|thu nhap cho thue|co thu nhap)(?: cho thue)?(?: ghi (?:ro )?(?:trong|o) (?:bai|tin))?\b/g,
      " , ",
    );
  }
  q0 = q0.replace(
    /\b(?:nha |can )?ghi (?:ro )?(?:trong|o) (?:bai|tin)\b/g,
    " , ",
  );
  const tm0 = { huong: [], quan: [], chu: [] };
  if (RE_GOC.test(q0) || /\b(can|lo|nha) goc\b/.test(q0)) {
    tm0.goc = true;
    q0 = q0.replace(RE_GOC_HOI, " , ");
  }
  {
    const s0 = { q: q0 };
    layDuong(s0, tm0, dsQuanTc);
    q0 = s0.q;
  }
  q0 = q0.replace(/\b(tai chinh|ngan sach|tam tien|so tien|von)\b/g, " , ");
  q0 = q0.replace(
    /(\d+)\s*(ty|ti)\s*(\d{1,3})\b(?!\s*(?:m|tang|lau|pn|wc|phong|ty|ti|trieu))/g,
    (_m, a, u, b) => `${a}.${b} ${u}`,
  );
  q0 = q0.replace(
    new RegExp(
      `(?:be ngang|mat ngang|chieu ngang|ngang)\\s*:?\\s*${CMP}${SOK}\\s*(?:m|met)?\\b`,
      "g",
    ),
    (_m, c, n) => ` ${c || ""}${n} mngang `,
  );
  q0 = q0.replace(
    new RegExp(
      `(?:chieu dai|be dai|dai)\\s*:?\\s*${CMP}${SOK}\\s*(?:m|met)\\b`,
      "g",
    ),
    (_m, c, n) => ` ${c || ""}${n} mdai `,
  );
  q0 = q0.replace(
    new RegExp(
      `(?:dien tich|dt|cong nhan|cn)\\s*:?\\s*${CMP}${SOK}\\s*(?:m2|m|met vuong)?\\b`,
      "g",
    ),
    (_m, c, n) => ` ${c || ""}${n} m2 `,
  );
  const st = { q: q0 };
  const tm = {
    huong: [],
    quan: [],
    chu: [],
    mau,
    duong: tm0.duong,
    duongTen: tm0.duongTen,
    goc: tm0.goc,
    dongTien,
    loiSuat,
    coDT: coDT || void 0,
    xep,
  };
  tm.pn = bat(st, "pn|phong ngu|p\\.? ?ngu|phong", false);
  tm.wc = bat(st, "wc|toilet|toilets|ve sinh|nha ve sinh|nvs|tolet", false);
  const lau = bat(st, "lau", false);
  tm.tang = bat(st, "tang|tam", false);
  if (!tm.tang && lau)
    tm.tang = {
      tu: lau.tu != null ? lau.tu + 1 : void 0,
      den: lau.den != null ? lau.den + 1 : void 0,
    };
  if (!tm.tang && /\bcap 4\b/.test(st.q)) {
    tm.tang = { tu: 1, den: 1 };
    st.q = st.q.replace(/\bcap 4\b/, " , ");
  }
  const kt = st.q.match(new RegExp(`${RE_SO}\\s*m?\\s*x\\s*${RE_SO}\\s*m?\\b`));
  if (kt) {
    const a = Math.min(so(kt[1]), so(kt[2])),
      z = Math.max(so(kt[1]), so(kt[2]));
    tm.ngang = { tu: a * 0.9, den: a * 1.1 };
    tm.dai = { tu: z * 0.9, den: z * 1.1 };
    st.q = st.q.replace(kt[0], " , ");
  }
  if (!tm.ngang) tm.ngang = bat(st, "mngang|m ngang|met ngang", true);
  tm.dai = tm.dai ?? bat(st, "mdai", true);
  tm.dt = bat(st, "m2|m vuong|met vuong", true);
  tm.gia = bat(st, "ty|ti", true);
  if (tm.gia)
    tm.gia = {
      tu: tm.gia.tu != null ? tm.gia.tu * 1e3 : void 0,
      den: tm.gia.den != null ? tm.gia.den * 1e3 : void 0,
    };
  else {
    const tr = bat(st, "trieu|tr", true);
    if (tr) tm.gia = tr;
  }
  const reH = new RegExp(
    `huong\\s*(?:chinh\\s*)?:?\\s*${RE_HUONG}(?:\\s*(?:,|va|hoac|\\/|-)\\s*${RE_HUONG})?\\b`,
    "g",
  );
  st.q = st.q.replace(reH, (_m, a, b) => {
    for (const h of [a, b]) if (h) tm.huong.push(HUONG_TAT[h] || h);
    return " , ";
  });
  if (
    /\b(hem xe hoi|hxh|hem oto|hem o to|hem xe tai|hxt|xe hoi vao nha|oto vao nha|xe hoi ngu trong nha|oto ngu trong nha)\b/.test(
      st.q,
    )
  ) {
    tm.hxh = true;
    st.q = st.q.replace(
      /\b(hem xe hoi|hxh|hem oto|hem o to|hem xe tai|hxt|xe hoi vao nha|oto vao nha|xe hoi ngu trong nha|oto ngu trong nha)\b/g,
      " , ",
    );
  }
  if (/\b(o to|oto|xe hoi|xe tai|xe 7 cho)\b/.test(st.q)) {
    tm.hxh = true;
    st.q = st.q.replace(
      /[^,;.!?\n]*\b(o to|oto|xe hoi|xe tai|xe 7 cho)\b[^,;.!?\n]*/g,
      " , ",
    );
  }
  if (/\b(mat tien|mtd|mat duong)\b/.test(st.q)) {
    tm.mt = true;
    st.q = st.q.replace(
      /\b(nha |can )?(mat tien|mtd|mat duong)( duong)?\b/g,
      " , ",
    );
  }
  for (const q of dsQuanTc) {
    const full = nd(q.name).trim();
    const gon = full.replace(/^(quan|huyen|thanh pho|tp|thi xa)\s+/, "");
    const mau2 = /^\d+$/.test(gon)
      ? [full, "q" + gon, "q\\." + gon, "q " + gon]
      : [full, gon];
    for (const p of mau2) {
      const re = new RegExp(
        `(?:^|[\\s,])${p.replace(/\s+/g, "\\s+")}(?=$|[\\s,])`,
      );
      if (re.test(st.q)) {
        tm.quan.push(String(q.id));
        st.q = st.q.replace(re, " , ");
        break;
      }
    }
  }
  st.q = st.q.replace(
    /\b(\d\s*)?tret\b|\b(\d\s*)?lung\b|\bsan thuong\b|\bst\b/g,
    " , ",
  );
  tm.chu = cat(st.q);
  return tm;
}
var coTieuChi = (tm) =>
  !!(
    tm.xep ||
    tm.dongTien ||
    tm.loiSuat ||
    tm.coDT ||
    tm.duong?.length ||
    tm.goc ||
    tm.mau ||
    tm.pn ||
    tm.wc ||
    tm.tang ||
    tm.ngang ||
    tm.dai ||
    tm.dt ||
    tm.gia ||
    tm.huong.length ||
    tm.hxh ||
    tm.mt ||
    tm.quan.length
  );
function docKhuon(tieuDe) {
  const t = " " + nd(dtkChu(tieuDe)) + " ";
  const SO = "(\\d+(?:[.,]\\d+)?)";
  const SO2 = `${SO}(?:\\s*/\\s*\\d+(?:[.,]\\d+)?)?`;
  const m = t.match(
    new RegExp(
      `\\s${SO2}\\s+(\\d{1,2}|dat|nat|dat trong|c4|cap 4|cc|chcc|can ho)\\s+${SO2}\\s+${SO}\\s+${SO}\\s*(?:ty|ti)\\b`,
    ),
  );
  if (!m) return null;
  const dt = so(m[1]),
    ng = so(m[3]),
    dai = so(m[4]);
  if (!(dt > 5 && dt < 1e5) || !(ng > 0 && ng < 200) || !(dai > 0 && dai < 1e3))
    return null;
  const k = m[2];
  if (/^(dat|nat|dat trong|cc|chcc|can ho)$/.test(k))
    return { dat: true, ngang: ng, dai, dt };
  if (/^(c4|cap 4)$/.test(k)) return { tang: 1, ngang: ng, dai, dt };
  const n = Number(k);
  return n >= 1 && n <= 30
    ? { tang: n, ngang: ng, dai, dt }
    : { ngang: ng, dai, dt };
}
function soThat(t, re, toiDa) {
  let m;
  let best;
  re.lastIndex = 0;
  while ((m = re.exec(t))) {
    const truoc = t.slice(Math.max(0, m.index - 22), m.index);
    if (
      /(xay|xd|len|xin phep|duoc phep|cho phep|quy hoach|qh|du kien|toi da|co the|thiet ke|giay phep|gpxd)[^,.;\n]*$/.test(
        truoc,
      )
    )
      continue;
    const n = so(m[1]);
    if (n > 0 && n <= toiDa && (best == null || n > best)) best = n;
  }
  return best;
}
var tsNho = new Map();
function soMax(t, re, toiDa) {
  let m;
  let best;
  re.lastIndex = 0;
  while ((m = re.exec(t))) {
    const n = so(m[1]);
    if (n > 0 && n <= toiDa && (best == null || n > best)) best = n;
  }
  return best;
}
function truongSo(it, re) {
  for (const k of Object.keys(it || {}))
    if (re.test(k)) {
      const n = Number(it[k]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  return void 0;
}
function docThongSo(it) {
  const id = String(it?.id ?? "");
  if (id && tsNho.has(id)) return tsNho.get(id);
  const t =
    " " +
    nd(
      [dtkChu(it?.title), dtkChu(it?.description), dtkChu(it?.content)].join(
        " \n ",
      ),
    ) +
    " ";
  const ts = { huong: [], hxh: false, mt: false, chu: t };
  const them =
    it?.additional && typeof it.additional === "object" ? it.additional : {};
  const soThem = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 && n < 60 ? n : void 0;
  };
  ts.pn =
    soThem(them.room) ??
    truongSo(it, /^(bed_?rooms?|so_?phong_?ngu|phong_?ngu|rooms?)$/i) ??
    soMax(t, /(\d{1,2})\s*(?:pn|p\.?\s?ngu|phong ngu|phong nghi)\b/g, 30);
  ts.wc =
    soThem(them.toilet) ??
    truongSo(it, /^(bath_?rooms?|toilets?|wc|so_?wc)$/i) ??
    soMax(t, /(\d{1,2})\s*(?:wc|toilet|toilets|tolet|ve sinh|nvs)\b/g, 30);
  const kh = docKhuon(it?.title);
  const tang =
    kh?.tang ??
    truongSo(it, /^(floors?|so_?tang|tang)$/i) ??
    soThat(t, /(\d{1,2})\s*(?:tang|tam)\b/g, 30);
  const lau = soThat(t, /(\d{1,2})\s*lau\b/g, 30);
  ts.tang =
    tang ??
    (lau != null ? lau + 1 : /\b(cap 4|nha cap bon)\b/.test(t) ? 1 : void 0);
  if (kh?.dat) {
    ts.dat = true;
    ts.tang = 0;
  }
  let ng = kh?.ngang ?? truongSo(it, /^(width|ngang|mat_?ngang|frontage)$/i);
  if (ng == null) {
    const m2 = t.match(/ngang\s*:?\s*(\d+(?:[.,]\d+)?)/);
    if (m2) ng = so(m2[1]);
  }
  if (ng == null) {
    const m2 = t.match(/(\d+(?:[.,]\d+)?)\s*m?\s*x\s*(\d+(?:[.,]\d+)?)/);
    if (m2) ng = Math.min(so(m2[1]), so(m2[2]));
  }
  if (ng != null && ng > 0 && ng < 200) ts.ngang = ng;
  let dai = kh?.dai;
  if (dai == null) {
    const m2 = t.match(/(?:chieu dai|\bdai)\s*:?\s*(\d+(?:[.,]\d+)?)\s*m/);
    if (m2) dai = so(m2[1]);
  }
  if (dai == null) {
    const m2 = t.match(/(\d+(?:[.,]\d+)?)\s*m?\s*x\s*(\d+(?:[.,]\d+)?)/);
    if (m2) dai = Math.max(so(m2[1]), so(m2[2]));
  }
  if (dai != null && dai > 0 && dai < 1e3) ts.dai = dai;
  for (const k of Object.keys(it || {}))
    if (/^(direction|huong|house_?direction)$/i.test(k) && it[k]) {
      const v = nd(dtkChu(it[k])).trim();
      const h = HUONG_TAT[v] || v;
      if (HUONG_TEN[h]) ts.huong.push(h);
    }
  const reH = new RegExp(
    `huong\\s*(?:chinh\\s*)?(?:nha\\s*)?:?\\s*${RE_HUONG}\\b`,
    "g",
  );
  let m;
  while ((m = reH.exec(t))) ts.huong.push(HUONG_TAT[m[1]] || m[1]);
  ts.hxh =
    /\b(hem xe hoi|hxh|hem oto|hem o to|hem xe tai|hxt|xe hoi vao nha|oto vao nha|o to vao nha|xe hoi ngu|oto ngu|o to ngu|xe hoi do cua|oto do cua|o to do cua|xe hoi tan cua|oto tan cua|o to tan cua|hem 7 cho|hem xe 7 cho|duong o to|duong oto|duong xe hoi|o to do|oto do|xe hoi do|o to dau|xe hoi dau|o to tranh|xe hoi tranh|o to vao|xe hoi vao|gara|garage)\b/.test(
      t,
    );
  ts.mt =
    /\b(nha mat tien|mat tien duong|mat tien kinh doanh|mtkd|mat tien \d|mt duong|mtd)\b/.test(
      t,
    ) && !/\b(gan|cach|ra)\s+(mat tien|mt)\b/.test(t);
  if (id) {
    tsNho.set(id, ts);
    if (tsNho.size > 3e4) tsNho.delete(tsNho.keys().next().value);
  }
  return ts;
}
var dtkChu = (v) =>
  v == null
    ? ""
    : typeof v === "object"
      ? String(v.name ?? v.title ?? v.value ?? "")
      : String(v);
var trong = (n, k) =>
  !k ||
  (n != null &&
    (k.tu == null || n >= k.tu - 1e-9) &&
    (k.den == null || n <= k.den + 1e-9));
var DT_KEY =
  "dong tien|thu nhap|cho thue|doanh thu|tien thue|hop dong thue|hd thue|giao khoan|khoan|khai thac|loi nhuan";
var DT_RE = new RegExp(
  `\\b(?:${DT_KEY})\\b([^\\d|]{0,34}?)(\\d+(?:[.,]\\d+)?)(?:\\s*-\\s*(\\d+(?:[.,]\\d+)?))?\\s*(trieu|tr|cu)(?![a-z])(\\s*(?:\\/|mot|moi|1)?\\s*(?:thang|th|nam)(?![a-z]))?`,
  "g",
);
var DT_GAP_BO =
  /\b(giam|gia|ty|coc|vay|bank|ngan hang|no|phi|luong|moi phong|1 phong|mot phong|tang len|neu|du kien|uoc tinh|co the dat|tiem nang)\b/;
var dtNho = new Map();
function dongTienCua(it) {
  const id = String(it?.id ?? "");
  if (id && dtNho.has(id)) return dtNho.get(id);
  const t = docThongSo(it).chu;
  let max;
  for (const m of t.matchAll(DT_RE)) {
    const gap = m[1] || "",
      sau = t.slice(
        (m.index ?? 0) + m[0].length,
        (m.index ?? 0) + m[0].length + 10,
      );
    if (DT_GAP_BO.test(gap)) continue;
    if (/^\s*(?:\/\s*(?:phong|p\b|nguoi|m2)|moi phong|1 phong)/.test(sau))
      continue;
    const nam =
      /nam/.test(m[5] || "") ||
      /\b(hang nam|moi nam|1 nam|mot nam)\b/.test(gap);
    let n = so(m[2]);
    if (nam || (!m[5] && n >= 100)) n = n / 12;
    if (n >= 0.5 && n <= 600) max = max == null ? n : Math.max(max, n);
  }
  const at = (Array.isArray(it?.attribute) ? it.attribute : []).map((x) =>
    khongDau(String(typeof x === "object" ? (x?.title ?? x?.name ?? "") : x)),
  );
  const co =
    max != null ||
    /\b(dong tien (?:on dinh|san|cho thue|hien tai)|co san dong tien|co dong tien|dang cho thue|dang khai thac|thu nhap (?:on dinh|hang thang)|full phong|kin phong|full khach|chdv|can ho dich vu|day tro|phong tro)\b/.test(
      t,
    ) ||
    at.includes("dong tien");
  const r = { thang: max != null ? Math.round(max * 10) / 10 : void 0, co };
  if (id) {
    dtNho.set(id, r);
    if (dtNho.size > 3e4) dtNho.delete(dtNho.keys().next().value);
  }
  return r;
}
function khopThongMinh(it, tm) {
  const ts = docThongSo(it);
  if (
    !trong(ts.pn, tm.pn) ||
    !trong(ts.wc, tm.wc) ||
    !trong(ts.tang, tm.tang) ||
    !trong(ts.ngang, tm.ngang) ||
    !trong(ts.dai, tm.dai)
  )
    return false;
  if (tm.dt) {
    const a = Number(it.area) || void 0;
    if (!trong(a, tm.dt)) return false;
  }
  if (tm.gia) {
    const g =
      Number(it.price?.absolute ?? (Number(it.price?.value) || 0) * 1e3) ||
      void 0;
    if (!trong(g, tm.gia)) return false;
  }
  if (tm.huong.length && !ts.huong.some((h) => tm.huong.includes(h)))
    return false;
  if (tm.hxh && !ts.hxh) return false;
  if (tm.mt && !ts.mt) return false;
  if (tm.duong?.length && !khopDuong(it, tm.duong)) return false;
  if (tm.goc && !RE_GOC.test(ts.chu)) return false;
  if (tm.dongTien || tm.loiSuat || tm.coDT) {
    const d = dongTienCua(it);
    if (tm.coDT && !d.co) return false;
    if (tm.dongTien && !trong(d.thang, tm.dongTien)) return false;
    if (tm.loiSuat) {
      const g = Number(
        it.price?.absolute ?? (Number(it.price?.value) || 0) * 1e3,
      );
      if (!(d.thang && g > 0) || !trong(((d.thang * 12) / g) * 100, tm.loiSuat))
        return false;
    }
    if (d.thang != null) it._dong_tien = d.thang;
  }
  return true;
}
function diemChu(it, chu) {
  const c = docThongSo(it).chu;
  let d = 0;
  for (const p of chu) {
    if (c.includes(" " + p)) {
      d += 2;
      continue;
    }
    const w = p.split(/\s+/).filter((x) => x.length >= 2 && !TU_THUA.has(x));
    if (w.length) d += w.filter((x) => c.includes(" " + x)).length / w.length;
  }
  return d;
}
function moTaKhoang(k, dv, lam = 0) {
  if (!k) return "";
  const f = (n) => String(+n.toFixed(lam));
  if (k.tu != null && k.den != null)
    return Math.abs(k.tu - k.den) < 1e-9
      ? f(k.tu) + dv
      : k.tu * 1.1 > k.den * 0.9 - 1e-9 &&
          Math.abs(k.tu / 0.9 - k.den / 1.1) < 1e-6
        ? "khoảng " + f(k.tu / 0.9) + dv
        : f(k.tu) + "–" + f(k.den) + dv;
  if (k.tu != null) return "từ " + f(k.tu) + dv;
  return "dưới " + f(k.den) + dv;
}
function moTaTM(tm, tenQuan) {
  const p = [];
  if (tm.pn) p.push(moTaKhoang(tm.pn, " phòng ngủ"));
  if (tm.wc) p.push(moTaKhoang(tm.wc, " WC"));
  if (tm.tang) p.push(moTaKhoang(tm.tang, " tầng"));
  if (tm.ngang) p.push("ngang " + moTaKhoang(tm.ngang, "m", 1));
  if (tm.dai) p.push("dài " + moTaKhoang(tm.dai, "m", 1));
  if (tm.dt) p.push(moTaKhoang(tm.dt, "m²"));
  if (tm.gia) {
    const g = {
      tu: tm.gia.tu != null ? tm.gia.tu / 1e3 : void 0,
      den: tm.gia.den != null ? tm.gia.den / 1e3 : void 0,
    };
    p.push("giá " + moTaKhoang(g, " tỷ", 1));
  }
  if (tm.huong.length)
    p.push(
      "hướng " + [...new Set(tm.huong)].map((h) => HUONG_TEN[h] || h).join("/"),
    );
  if (tm.hxh) p.push("hẻm xe hơi");
  if (tm.mt) p.push("mặt tiền");
  if (tm.goc) p.push("căn góc / 2 mặt");
  if (tm.dongTien)
    p.push(
      "dòng tiền " +
        moTaKhoang(tm.dongTien, " triệu/tháng", 1) +
        " (theo tin ghi)",
    );
  if (tm.loiSuat)
    p.push("dòng tiền " + moTaKhoang(tm.loiSuat, "%/năm so với giá", 1));
  if (tm.coDT && !tm.dongTien && !tm.loiSuat)
    p.push("có dòng tiền (đang cho thuê)");
  if (tm.xep)
    p.push(
      "xếp " +
        { dong_tien: "dòng tiền", price: "giá", area: "diện tích" }[tm.xep.f] +
        (tm.xep.tang ? " nhỏ → lớn" : " lớn → nhỏ"),
    );
  if (tm.duongTen?.length)
    p.push("đường " + tm.duongTen.map((d) => "“" + d + "”").join(" hoặc "));
  for (const q of tm.quan) p.push(tenQuan(q));
  if (tm.mauTxt) p.push(tm.mauTxt);
  if (tm.chu.length)
    p.push(
      (tm.mau ? "ưu tiên " : "có chữ ") +
        tm.chu.map((c) => "“" + c + "”").join(", "),
    );
  return p.filter(Boolean).join(" · ");
}
var aiNho = new Map();
async function aiHieu(cau) {
  if (aiNho.has(cau)) return aiNho.get(cau);
  const k = {
    type: "OBJECT",
    properties: { tu: { type: "NUMBER" }, den: { type: "NUMBER" } },
  };
  const out = await Promise.race([
    goiGemini({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Môi giới nhà đất TP.HCM gõ yêu cầu tìm nhà: "${cau}". Đổi thành tiêu chí lọc JSON. Chỉ điền mục người dùng thật sự nói. pn = số phòng ngủ, wc = số toilet, tang = tổng số tầng (1 trệt 2 lầu = 3 tầng), ngang = mét mặt ngang, dai = mét chiều dài nhà/đất, dt = diện tích m², gia_ty = giá tỷ đồng. Một số cụ thể thì tu = den = số đó; "trên/từ/trở lên" chỉ điền tu; "dưới/tối đa" chỉ điền den. huong: mảng trong [dong, tay, nam, bac, dong bac, dong nam, tay bac, tay nam]. hxh = hẻm/đường xe hơi, ô tô vào/đỗ được. mt = mặt tiền. con_lai: các cụm từ khác cần có trong tin (tên đường, tiện ích...), viết không dấu chữ thường; bỏ từ vô nghĩa như nhà, căn, cần tìm.`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0,
        maxOutputTokens: 600,
        responseSchema: {
          type: "OBJECT",
          properties: {
            pn: k,
            wc: k,
            tang: k,
            ngang: k,
            dai: k,
            dt: k,
            gia_ty: k,
            huong: { type: "ARRAY", items: { type: "STRING" } },
            hxh: { type: "BOOLEAN" },
            mt: { type: "BOOLEAN" },
            con_lai: { type: "ARRAY", items: { type: "STRING" } },
          },
        },
      },
    }),
    new Promise((r) => setTimeout(() => r(null), 7e3)),
  ]).catch(() => null);
  let o = null;
  try {
    o = JSON.parse(
      (out?.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join(""),
    );
  } catch {}
  aiNho.set(cau, o);
  if (aiNho.size > 200) aiNho.delete(aiNho.keys().next().value);
  return o;
}
function hopAi(tm, o) {
  if (!o || typeof o !== "object") return tm;
  const kk = (x, nhan = 1) => {
    if (!x || typeof x !== "object") return void 0;
    const tu =
      Number.isFinite(Number(x.tu)) && x.tu != null
        ? Number(x.tu) * nhan
        : void 0;
    const den =
      Number.isFinite(Number(x.den)) && x.den != null
        ? Number(x.den) * nhan
        : void 0;
    return tu == null && den == null ? void 0 : { tu, den };
  };
  const t2 = {
    ...tm,
    huong: [...tm.huong],
    quan: [...tm.quan],
    chu: [],
    ai: true,
  };
  const hl = (k, a, b) =>
    k && [k.tu, k.den].every((x) => x == null || (x >= a && x <= b))
      ? k
      : void 0;
  t2.pn = tm.pn ?? hl(kk(o.pn), 0, 30);
  t2.wc = tm.wc ?? hl(kk(o.wc), 0, 30);
  t2.tang = tm.tang ?? hl(kk(o.tang), 0, 15);
  t2.dai = tm.dai ?? kk(o.dai);
  t2.ngang = tm.ngang ?? kk(o.ngang);
  t2.dt = tm.dt ?? kk(o.dt);
  t2.gia = tm.gia ?? hl(kk(o.gia_ty, 1e3), 300, 2e6);
  for (const h of Array.isArray(o.huong) ? o.huong : []) {
    const v = nd(h).trim();
    const x = HUONG_TAT[v] || v;
    if (HUONG_TEN[x] && !t2.huong.includes(x)) t2.huong.push(x);
  }
  if (o.hxh === true) t2.hxh = true;
  if (o.mt === true) t2.mt = true;
  const conLai = (Array.isArray(o.con_lai) ? o.con_lai : [])
    .map((s) => nd(s).trim())
    .filter((s) => s.length >= 2);
  t2.dongTien = tm.dongTien;
  t2.loiSuat = tm.loiSuat;
  t2.coDT = tm.coDT;
  t2.xep = tm.xep;
  t2.chu = tm.chu.length
    ? conLai
        .filter((c) => tm.chu.some((x) => x.includes(c) || c.includes(x)))
        .flatMap((c) => cat(c))
    : [];
  return t2;
}
var tyCua = (a, le) => so(a) + (le ? Number("0." + le) : 0);
function giamCua(it) {
  const moi =
    Number(it.price?.absolute ?? (Number(it.price?.value) || 0) * 1e3) / 1e3;
  if (!(moi > 0)) return null;
  const p = it.price && typeof it.price === "object" ? it.price : {};
  for (const k of Object.keys(p)) {
    if (!/old|cu|goc|before|origin|truoc|prev|first|init/i.test(k)) continue;
    let v = Number(p[k]);
    if (!(v > 0)) continue;
    if (v > 1e3) v = v / 1e3;
    if (v > moi * 1.003 && v < moi * 2)
      return { cu: Math.round(v * 1e3) / 1e3, moi, txt: "" };
  }
  const goc = [
    chuoi(it.title, 400),
    chuoi(it.description, 3e3),
    dtkChu(it.approval_house_label),
    chuoi(it.transfer_title, 60),
  ].join(" \n ");
  const g1 = goc.normalize("NFC").replace(/\s+/g, " ");
  const t = nd(g1);
  const bat2 = (m2) =>
    m2
      ? g1
          .slice(m2.index ?? 0, (m2.index ?? 0) + m2[0].length + 10)
          .trim()
          .slice(0, 90)
      : "";
  const TY = "(\\d+(?:[.,]\\d+)?)\\s*(?:ty|t\\b)\\s*(\\d{1,3})?";
  let m = t.match(
    new RegExp(
      "(?:tu|gia cu|truoc la|truoc day|gia goc|chao)\\s*:?\\s*" +
        TY +
        "\\s*(?:con|xuong|giam con|giam xuong|chi con|=>|->|→|ve)\\s*(?:con\\s*)?" +
        TY,
    ),
  );
  if (m) {
    const cu = tyCua(m[1], m[2]),
      mo = tyCua(m[3], m[4]);
    if (cu > mo && cu < mo * 2) return { cu, moi, txt: bat2(m) };
  }
  m = t.match(
    /(?:giam|ha|bot|cat lo)\s*(?:gia|chao|them|ngay|sau|manh|soc)?\s*(\d+(?:[.,]\d+)?)\s*(ty|trieu|tr)\b/,
  );
  if (m) {
    const x = so(m[1]) / (m[2] === "ty" ? 1 : 1e3);
    if (x > 0 && x < moi)
      return { cu: Math.round((moi + x) * 1e3) / 1e3, moi, txt: bat2(m) };
  }
  m = t.match(
    /(giam gia|giam chao|ha chao|ha gia|giam sau|giam manh|giam soc|giam them|vua giam|da giam|cat lo|bot loc|giam con|ngop|gia tot nhat thi truong|giam \d+%)/,
  );
  if (m) return { moi, txt: bat2(m) };
  return null;
}
var TT_HET = new Set(["2", "3", "5", "7", "9"]);
var CHU_HET =
  /\b(da coc|da dat coc|coc roi|vua coc|da nhan coc|da ky coc|da ban|chu da ban|da chot|da sang ten|dung ban|ngung ban|tam dung|tam ngung|dung moi|het hang|sold)\b/;
var CHU_CON =
  /\b(truot coc|huy coc|be coc|ban lai|mo ban lai|chao lai|con hang|chua coc|chua ban|khong coc)\b/;
var BO_CUM =
  /\b(da|vua|moi) ban (giao|duoc|cho chu moi|\d+\s*(lo|can|nen|cai))|\bda ban (giay tay|mot phan)|\bvua o vua ban\b|\b(ke ben|ben canh|doi dien|can ben|lo ben|hang xom|gan do|cung hem|cung duong|khu nay)[^|]{0,30}?(da|vua|moi) (ban|chot|coc)|\b(da|vua) (ban|chot) (gia |voi gia )?\d/g;
var daDau = (s, n) =>
  nd(String(s ?? ""))
    .normalize("NFC")
    .split(/\n/)[0]
    .slice(0, n)
    .replace(BO_CUM, " ");
function chuHet(it) {
  const t = daDau(it?.title, 40) + " | " + daDau(it?.description, 160);
  return CHU_HET.test(t) && !CHU_CON.test(t);
}
var khoaDc = (s) => {
  let k = nd(String(s ?? ""))
    .split(/[,;|(\n]/)[0]
    .replace(/\//g, ".")
    .replace(/[^a-z0-9. ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  k = k.replace(/^(can|nha|so|so nha|hem|hxh|dia chi)\s+/, "").trim();
  return /\d/.test(k) && /[a-z]{2}/.test(k) && k.length >= 6 ? k : "";
};
var cocApp = { luc: 0, khoa: [], id: new Set() };
async function dsCocApp() {
  if (!quanTri || Date.now() - cocApp.luc < 6e4) return cocApp;
  try {
    const { data, error } = await quanTri
      .from("nha_da_coc")
      .select("dia_chi,dtk_id")
      .order("id", { ascending: false })
      .limit(3e3);
    if (error) throw error;
    const khoa = [
      ...new Set((data || []).map((r) => khoaDc(r.dia_chi)).filter(Boolean)),
    ];
    cocApp = {
      luc: Date.now(),
      khoa,
      id: new Set(
        (data || []).map((r) => String(r.dtk_id ?? "")).filter(Boolean),
      ),
    };
  } catch (e) {
    cocApp = { ...cocApp, luc: Date.now() };
    console.log("[dtk] nha_da_coc", e.message);
  }
  return cocApp;
}
function daCoc(it) {
  if (!it) return false;
  if (it.transfer_status != null && TT_HET.has(String(it.transfer_status)))
    return true;
  if (chuHet(it)) return true;
  if (cocApp.id.size && cocApp.id.has(String(it.id ?? ""))) return true;
  if (cocApp.khoa.length) {
    const t =
      " " +
      nd(String(it.title ?? ""))
        .replace(/\//g, ".")
        .replace(/[^a-z0-9. ]/g, " ")
        .replace(/\s+/g, " ");
    if (
      cocApp.khoa.some((k) => t.includes(" " + k + " ") || t.endsWith(" " + k))
    )
      return true;
  }
  return false;
}
var khoaCocDtk = { luc: 0, khoa: [] };
async function dsCoc() {
  await dsCocApp();
  if (quanTri && Date.now() - khoaCocDtk.luc > 15 * 6e4) {
    try {
      const out = new Set();
      const them = (rows) => {
        for (const r of rows || []) {
          const it = r.du_lieu;
          if (!daCoc(it)) continue;
          const k = khoaDc(
            String(it?.title ?? "").split(
              /\s\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)?\s+(?:\d{1,2}|dat|đất|c4|cc)\s/i,
            )[0],
          );
          if (k) out.add(k);
        }
      };
      for (let tu = 0; tu < 6e3; tu += 1e3) {
        const { data, error } = await quanTri
          .from("dtk_tin")
          .select("du_lieu")
          .eq("an", false)
          .in("du_lieu->>transfer_status", [...TT_HET])
          .range(tu, tu + 999);
        if (error) throw error;
        them(data || []);
        if (!data || data.length < 1e3) break;
      }
      for (let tu = 0; tu < 8e3; tu += 1e3) {
        const { data, error } = await quanTri
          .from("dtk_tin")
          .select("du_lieu")
          .eq("an", false)
          .or(
            "chu.ilike.*da coc*,chu.ilike.*dung ban*,chu.ilike.*ngung ban*,chu.ilike.*chu da ban*,chu.ilike.*coc roi*,chu.ilike.*tam dung*,chu.ilike.*het hang*",
          )
          .range(tu, tu + 999);
        if (error) throw error;
        them(data || []);
        if (!data || data.length < 1e3) break;
      }
      khoaCocDtk = { luc: Date.now(), khoa: [...out] };
    } catch (e) {
      console.log("[dtk] ds_coc loi", e.message);
      khoaCocDtk = { ...khoaCocDtk, luc: Date.now() - 10 * 6e4 };
    }
  }
  return json({
    khoa: [...new Set([...cocApp.khoa, ...khoaCocDtk.khoa])],
    ids: [...cocApp.id],
  });
}
async function tim(b) {
  await dsCocApp();
  const size = Math.min(Math.max(Number(b.size) || 20, 1), 60);
  const offset = Math.max(Number(b.offset) || 0, 0);
  const loc = b.location || {};
  const dsQuan = mang(loc.district).map(String);
  const dsPhuong = mang(loc.ward).map(String);
  let tc = null;
  try {
    tc = await docTuyChon();
  } catch {}
  const cauTM = chuoi(b.thong_minh ?? "", 200).trim();
  const quanTc = [];
  for (const t of tc?.tinh || [])
    for (const q of t.quan || [])
      quanTc.push({ id: String(q.id), name: String(q.name) });
  let tm = hieuCau(cauTM, quanTc);
  if (cauTM && tm.chu.length) {
    const o = await aiHieu(cauTM);
    if (o) tm = hopAi(tm, o);
  }
  for (const h of mang(b.huong, 8)) {
    const v = nd(String(h)).trim();
    const x = HUONG_TAT[v] || v;
    if (HUONG_TEN[x] && !tm.huong.includes(x)) tm.huong.push(x);
  }
  let boMau = "";
  let mauSo = null;
  if (tm.mau) {
    const mau = await layMau(tm.mau).catch(() => null);
    if (mau) {
      boMau = nd(tm.mau).trim();
      const ts = docThongSo(mau),
        g = giaCua(mau),
        a = Number(mau.area) || 0;
      const coGia =
        b.price &&
        (soHoacNull(b.price.from) != null || soHoacNull(b.price.to) != null);
      if (!tm.gia && g && !coGia) tm.gia = { tu: g * 0.85, den: g * 1.15 };
      if (!tm.dt && a > 0) tm.dt = { tu: a * 0.75, den: a * 1.25 };
      const thietKe = /\b(thiet ke|ket cau|kien truc|cong nang)\b/.test(
        nd(cauTM),
      );
      if (!tm.tang && ts.tang != null)
        tm.tang = ts.dat
          ? { tu: 0, den: 0 }
          : thietKe
            ? { tu: ts.tang, den: ts.tang }
            : { tu: Math.max(1, ts.tang - 1), den: ts.tang + 1 };
      if (thietKe && !tm.ngang && ts.ngang)
        tm.ngang = {
          tu: Math.max(0, +(ts.ngang - 0.8).toFixed(1)),
          den: +(ts.ngang + 0.8).toFixed(1),
        };
      mauSo = { ts, g: g || 0, a };
      const qm =
        mau.location?.district != null ? String(mau.location.district) : "";
      if (qm && !dsQuan.length && !tm.quan.length) tm.quan.push(qm);
      const tt = [
        g ? +(g / 1e3).toFixed(2) + " tỷ" : "",
        a ? a + "m²" : "",
        ts.dat ? "đất" : ts.tang ? ts.tang + " tầng" : "",
      ]
        .filter(Boolean)
        .join(", ");
      tm.mauTxt = "giống căn “" + tm.mau + "”" + (tt ? " (" + tt + ")" : "");
    } else {
      tm.mauTxt = "chưa thấy căn “" + tm.mau + "” trong kho";
      tm.chu.push(...cat(tm.mau));
    }
  }
  const thongMinh = coTieuChi(tm);
  if (thongMinh && !dsQuan.length) for (const q of tm.quan) dsQuan.push(q);
  const tenQ = (id) => quanTc.find((q) => q.id === id)?.name || id;
  const quanNgoai = dsQuan.filter((q) => quanNgoaiVung(q));
  const hieu =
    (thongMinh ? moTaTM(tm, tenQ) : "") +
    (quanNgoai.length
      ? (thongMinh ? " · " : "") + "⚠️ Kho Sổ Đỏ không lưu " + QUAN_BO_TXT
      : "");
  let gTu = -Infinity,
    gDen = Infinity;
  const coGiaTay = !!(
    b.price &&
    (soHoacNull(b.price.from) != null || soHoacNull(b.price.to) != null)
  );
  if (!coGiaTay && b.segment != null && b.segment !== "") {
    const sg = (tc?.segment || []).find(
      (s) => String(s.value) === String(b.segment),
    );
    if (sg?.name) {
      const [a, c] = String(sg.name).split("-").map(Number);
      if (Number.isFinite(a)) gTu = Math.max(gTu, a);
      if (Number.isFinite(c)) gDen = Math.min(gDen, c);
    }
  }
  if (b.price) {
    const a = soHoacNull(b.price.from),
      c = soHoacNull(b.price.to);
    if (a != null) gTu = Math.max(gTu, a);
    if (c != null) gDen = Math.min(gDen, c);
  }
  const dTu = soHoacNull(b.area?.from),
    dDen = soHoacNull(b.area?.to);
  const attrMa =
    b.attribute != null && b.attribute !== "" ? String(b.attribute) : "";
  const attrTen = attrMa
    ? String(
        (tc?.attribute || []).find((a) => String(a.value) === attrMa)?.title ??
          "",
      )
    : "";
  const attrs = [attrMa, attrTen]
    .filter(Boolean)
    .map((s) => khongDau(s.trim()));
  const zg =
    b.zone_group != null && b.zone_group !== "" ? String(b.zone_group) : "";
  const nhan =
    b.approval_house_label != null && b.approval_house_label !== ""
      ? String(b.approval_house_label)
      : "";
  const coLoc =
    thongMinh ||
    !!(
      dsQuan.length ||
      dsPhuong.length ||
      gTu > -Infinity ||
      gDen < Infinity ||
      dTu != null ||
      dDen != null ||
      attrMa ||
      zg ||
      nhan
    );
  const sorts =
    b.sorts && typeof b.sorts === "object"
      ? Object.fromEntries(
          Object.entries(b.sorts)
            .slice(0, 2)
            .map(([k, v]) => [
              chuoi(k, 40),
              chuoi(String(v).split("-").pop(), 10),
            ]),
        )
      : void 0;
  const serial = chuoi(b.serial, 40);
  const kwNguoi = thongMinh
    ? ""
    : cauTM
      ? gonKw(cauTM)
      : chuoi(b.keyword).trim();
  const giam = b.giam === true;
  const tenQuanCua = new Map();
  if (dsQuan.length && tc?.tinh) {
    for (const t of tc.tinh)
      for (const q of t.quan || [])
        if (dsQuan.includes(String(q.id)))
          tenQuanCua.set(String(q.id), String(q.name));
  }
  const tenQuan = [...tenQuanCua.values()];
  const san = await khoDaSan();
  if (!coLoc && san) {
    const k = await demKho(kwNguoi, sorts, offset, size);
    if (k) {
      const con = k.ds.filter((it) => hopLeKho(it) && !daCoc(it));
      return json({
        success: true,
        detail: {
          data: ganTinhTrang(con, tc),
          total: k.total,
          du: true,
          kho: true,
          next_offset: offset + k.ds.length,
          het: k.ds.length < size,
          bo_coc: k.ds.length - con.length,
        },
      });
    }
  }
  if (!coLoc) {
    const g = { size, offset, keyword: kwNguoi };
    if (sorts) g.sorts = sorts;
    if (serial) g.serial = serial;
    let r = await goiDtk("/bi-kip-tong/search", g, true, "v2");
    if (!r.ok && g.sorts) {
      delete g.sorts;
      r = await goiDtk("/bi-kip-tong/search", g, true, "v2");
    }
    if (!r.ok) {
      console.log(
        "[dtk] tim loi",
        r.status,
        JSON.stringify(r.j ?? null).slice(0, 160),
      );
      return json({ loi: LOI_BAN }, 502);
    }
    const d = r.j?.detail || {};
    const ds = Array.isArray(d.data) ? d.data : [];
    const total = d.total != null ? Number(d.total) : null;
    return json({
      success: true,
      detail: {
        data: ganTinhTrang(
          ds.filter((it) => hopLeKho(it) && !daCoc(it)),
          tc,
        ),
        total,
        du: true,
        next_offset: offset + ds.length,
        het: ds.length < size || (total != null && offset + ds.length >= total),
      },
    });
  }
  const hop = (it) => {
    suaGia(it);
    if (!hopLeKho(it)) return false;
    if (daCoc(it)) return false;
    const l = it.location || {};
    if (dsQuan.length && !dsQuan.includes(String(l.district ?? ""))) {
      if (
        l.district ||
        !tenQuan.some((n) =>
          khongDau(String(it.title || "")).includes(khongDau(n)),
        )
      )
        return false;
    }
    if (dsPhuong.length && !dsPhuong.includes(String(l.ward ?? "")))
      return false;
    const g = Number(
      it.price?.absolute ?? (Number(it.price?.value) || 0) * 1e3,
    );
    if ((gTu > -Infinity || gDen < Infinity) && !(g >= gTu && g <= gDen))
      return false;
    const dt = Number(it.area);
    if (dTu != null && !(dt >= dTu)) return false;
    if (dDen != null && dDen > 0 && !(dt <= dDen)) return false;
    if (attrs.length) {
      const a = (Array.isArray(it.attribute) ? it.attribute : [it.attribute])
        .filter((x) => x != null)
        .map((x) =>
          khongDau(
            String(
              typeof x === "object" ? (x.title ?? x.name ?? x.value ?? "") : x,
            ).trim(),
          ),
        );
      if (!a.some((x) => attrs.includes(x))) return false;
    }
    if (zg && String(it.zone_group ?? "") !== zg) return false;
    if (nhan && String(it.approval_house_label ?? "") !== nhan) return false;
    if (boMau && nd(dtkChu(it.title)).includes(boMau)) return false;
    if (thongMinh && !khopThongMinh(it, tm)) return false;
    if (giam) {
      const g2 = giamCua(it);
      if (!g2) return false;
      it._giam = g2;
    }
    return true;
  };
  const prov = (() => {
    for (const t of tc?.tinh || [])
      for (const q of t.quan || [])
        if (dsQuan.includes(String(q.id))) return t.id;
    return b.location?.province ?? tc?.tinh?.[0]?.id ?? null;
  })();
  const segGoc =
    !coGiaTay && b.segment != null && b.segment !== "" ? b.segment : null;
  const goc =
    thongMinh || giam || san
      ? null
      : await timGoc({
          size,
          offset,
          kw: kwNguoi,
          sorts,
          prov,
          quan: dsQuan,
          phuong: dsPhuong,
          dTu,
          dDen,
          gTu,
          gDen,
          seg: segGoc,
          attrTen,
          serial,
          zg,
          nhan,
        }).catch(() => null);
  const sai = goc
    ? goc.data.filter((it) => hopLeKho(it) && !daCoc(it) && !hop(it)).length
    : 0;
  if (goc && goc.data.length && sai > goc.data.length * 0.3) {
    console.log(
      "[dtk] goc loc chua dung",
      sai,
      "/",
      goc.data.length,
      "-> tram tu loc",
    );
    kieuTot = -1;
    kieuThuLuc = Date.now();
  } else if (goc) {
    const ds = goc.data.filter((it) => hopLeKho(it) && !daCoc(it));
    const total = goc.total != null ? Number(goc.total) : null;
    return json({
      success: true,
      detail: {
        data: ganTinhTrang(ds, tc),
        total,
        du: true,
        goc: true,
        next_offset: offset + goc.data.length,
        het:
          goc.data.length < size ||
          (total != null && offset + goc.data.length >= total),
      },
    });
  }
  const khoa = JSON.stringify({
    coc: cocApp.khoa.length + cocApp.id.size,
    giam,
    tm: thongMinh ? tm : null,
    kwNguoi,
    dsQuan,
    dsPhuong,
    gTu,
    gDen,
    dTu,
    dDen,
    attrMa,
    zg,
    nhan,
    sorts,
    serial,
  });
  let kq = boNho.get(khoa);
  if ((!kq || Date.now() - kq.luc > GIU_KQ_MS) && dangQuet.has(khoa)) {
    await dangQuet.get(khoa).catch(() => null);
    kq = boNho.get(khoa);
  }
  if (!kq || Date.now() - kq.luc > GIU_KQ_MS) {
    let xong;
    const p = new Promise((r) => {
      xong = r;
    });
    dangQuet.set(khoa, p);
    try {
      const dsKw = tenQuan.length
        ? tenQuan.slice(0, 6).map((n) => [kwNguoi, n].filter(Boolean).join(" "))
        : [kwNguoi];
      const tuKho = san
        ? await layTuKho({
            dsQuan,
            dsPhuong,
            gTu,
            gDen,
            dTu,
            dDen,
            kw: kwNguoi,
            sorts,
            duong: thongMinh ? tm.duong : void 0,
          }).catch(() => null)
        : null;
      const phan = tuKho
        ? [tuKho]
        : await Promise.all(dsKw.map((k) => quetTuKhoa(k, sorts, serial)));
      const daCo = new Set();
      let ds = [];
      for (const p2 of phan)
        for (const it of p2.ds) {
          const id = String(it.id ?? "");
          if (id && daCo.has(id)) continue;
          if (id) daCo.add(id);
          if (hop(it)) ds.push(it);
        }
      {
        const [f, v] =
          tm.xep && thongMinh
            ? [tm.xep.f, tm.xep.tang ? "asc" : "desc"]
            : sorts
              ? Object.entries(sorts)[0]
              : ["created", "desc"];
        if (
          (tm.xep && thongMinh) ||
          phan.length > 1 ||
          !/^(created|published)$/.test(f)
        )
          ds = xepDs(ds, f, String(v));
      }
      if (thongMinh && tm.mau && mauSo && !tm.xep) {
        const m = mauSo;
        const kc = (it) => {
          const t = docThongSo(it);
          let d = 0;
          if (m.ts.tang != null && t.tang != null)
            d += 2 * Math.abs(t.tang - m.ts.tang);
          if (m.ts.ngang && t.ngang) d += 1.5 * Math.abs(t.ngang - m.ts.ngang);
          const a = Number(it.area) || 0;
          if (m.a && a) d += Math.abs(a - m.a) / 8;
          if (m.ts.pn && t.pn) d += 0.7 * Math.abs(t.pn - m.ts.pn);
          const g =
            Number(
              it.price?.absolute ?? (Number(it.price?.value) || 0) * 1e3,
            ) || 0;
          if (m.g && g) d += Math.abs(g - m.g) / 700;
          if (m.ts.mt !== t.mt) d += 1;
          else if (!m.ts.mt && m.ts.hxh !== t.hxh) d += 0.7;
          if (tm.chu.length) d -= 0.5 * diemChu(it, tm.chu);
          return d;
        };
        ds = ds
          .map((it, i) => ({ it, i, d: kc(it) }))
          .sort((a, b2) => a.d - b2.d || a.i - b2.i)
          .map((x) => x.it);
      } else if (thongMinh && tm.chu.length && tm.mau) {
        const dd = ds.map((it, i) => ({ it, i, d: diemChu(it, tm.chu) }));
        dd.sort((a, b2) => b2.d - a.d || a.i - b2.i);
        ds = dd.map((x) => x.it);
      }
      kq = { luc: Date.now(), ds, du: phan.every((p2) => p2.du) };
      boNho.set(khoa, kq);
      if (boNho.size > 60) boNho.delete(boNho.keys().next().value);
      if (thongMinh) {
        const m = phan.find((p2) => p2.ds.length)?.ds[0];
        if (m) console.log("[dtk] mau tin keys", Object.keys(m).join(","));
      }
      if (giam) {
        const m = phan.find((p2) => p2.ds.length)?.ds[0];
        if (m)
          console.log(
            "[dtk] mau gia",
            JSON.stringify(m.price),
            "| nhan:",
            JSON.stringify(m.approval_house_label),
            "| sale:",
            JSON.stringify(m.sale_type),
            "| them:",
            JSON.stringify(m.additional ?? null).slice(0, 200),
          );
        console.log(
          "[dtk] giam ra",
          ds.length,
          "/",
          phan.reduce((s, p2) => s + p2.ds.length, 0),
        );
      }
      console.log(
        "[dtk] tim",
        JSON.stringify({
          kho: !!tuKho,
          sorts,
          xep: tm.xep,
          hieu,
          cauTM,
          huong: tm.huong,
          dsKw,
          dsQuan,
          gTu,
          gDen,
          attrTen,
          quet: phan.map((p2) => p2.ds.length),
          ra: ds.length,
          du: kq.du,
        }),
      );
    } finally {
      dangQuet.delete(khoa);
      xong();
    }
  }
  const trang = kq.ds.slice(offset, offset + size);
  const next = offset + trang.length;
  return json({
    success: true,
    detail: {
      data: ganTinhTrang(trang, tc),
      total: kq.ds.length,
      du: kq.du,
      next_offset: next,
      het: next >= kq.ds.length,
      hieu,
      ai: !!tm.ai,
    },
  });
}
var gonTT = (t) => {
  const x = String(t || "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^T123\s+/i, "");
  return x ? x[0].toUpperCase() + x.slice(1) : x;
};
function ganTinhTrang(ds, tc) {
  const L = tc?.transfer_status || [];
  return ds.map((it) => {
    suaGia(it);
    const v = it?.transfer_status;
    const o = v == null ? null : L.find((x) => String(x.value) === String(v));
    return o ? { ...it, transfer_title: gonTT(o.title) } : it;
  });
}
var tuyChon = null;
var tuyChonLuc = 0;
function gonTuyChon(tc) {
  if (!tc) return tc;
  const seg = (tc.segment || []).filter((s) => {
    const [a, c] = String(s.name ?? "")
      .split("-")
      .map(Number);
    if (!Number.isFinite(a)) return true;
    const den = Number.isFinite(c) && c > 0 ? c : Infinity;
    return den > GIA_MIN && a < GIA_MAX;
  });
  return {
    ...tc,
    segment: seg,
    pham_vi: {
      gia_tu: GIA_MIN,
      gia_den: GIA_MAX,
      quan_vung: [...QUAN_VUNG],
      ghi_chu: "Kho Sổ Đỏ: nhà ĐTK đăng từ 01/01/2026 · giá 0 – 10.000 tỷ · trong Vùng Trung Tâm (Q1, Q3, Q5, Q10, Q11, Tân Bình)",
    },
    tinh: (tc.tinh || []).map((t) => ({
      ...t,
      quan: (t.quan || [])
        .filter((q) => QUAN_VUNG.has(String(q.id)))
        .map((q) => Array.isArray(VUNG[String(q.id)]) ? { ...q, phuong: (q.phuong || []).filter((w) => phuongDuocLay(q.id, w.name)) } : q),
    })),
  };
}
async function layTuyChon() {
  try {
    return json(gonTuyChon(await docTuyChon()));
  } catch (e) {
    return json({ loi: e.message }, 502);
  }
}
async function docTuyChon(moi = false) {
  if (!moi && tuyChon && Date.now() - tuyChonLuc < GIU_TOKEN_MS) return tuyChon;
  if (!moi) {
    try {
      const c2 = await docTT("tuy_chon");
      if (c2?._luc && Date.now() - c2._luc < 24 * 36e5) {
        tuyChon = c2;
        tuyChonLuc = Date.now();
        return c2;
      }
    } catch {}
  }
  const [c, l, p] = await Promise.all([
    goiDtk("/resource/config"),
    goiDtk("/resource/local"),
    goiDtk("/profile"),
  ]);
  if (!c.ok) throw new Error("Chưa lấy được bộ lọc từ ĐTK (" + c.status + ")");
  const cf = c.j.detail || c.j.data || c.j;
  const zone = p.j?.detail?.zone || p.j?.data?.zone || p.j?.zone || "nam";
  const map = (o) =>
    o && typeof o === "object"
      ? Object.keys(o).map((k) => ({ value: k, title: String(o[k]) }))
      : [];
  const zg = cf.zone_group?.[zone] || cf.zone_group?.nam || {};
  const loc = l.j?.detail || l.j?.data || [];
  const vung = Array.isArray(cf.zones?.[zone]) ? cf.zones[zone] : null;
  tuyChon = {
    zone,
    segment: (cf.segment || []).map((s) => ({
      value: s.value,
      title: s.title,
      name: s.name,
    })),
    area: (cf.area || []).map((s) => ({
      value: s.value,
      title: s.title,
      name: s.name,
    })),
    sort: (cf.sort || []).map((s) => ({
      field: s.field,
      value: s.value,
      title: s.title,
    })),
    attribute: map(cf.bikip_attribute),
    level: map(cf.level),
    zone_group: map(zg).sort((a, b) => (a.title > b.title ? 1 : -1)),
    label: map(cf.house_labels).sort((a, b) => (a.title > b.title ? 1 : -1)),
    transfer_status: map(cf.transfer_status),
    tinh: (() => {
      const all = Array.isArray(loc) ? loc : [];
      const f = all.filter(
        (t) => (vung && vung.includes(t.id)) || t.zone === zone,
      );
      return f.length ? f : all;
    })().map((t) => ({
      id: t.id,
      name: String(t.name || "").replace("Thành phố", "TP"),
      zone: t.zone,
      quan: (t.districts || []).map((q) => ({
        id: q.id,
        name: q.name,
        phuong: (q.wards || []).map((w) => ({ id: w.id, name: w.name })),
      })),
    })),
  };
  tuyChonLuc = Date.now();
  console.log(
    "[dtk] transfer_status",
    JSON.stringify(cf.transfer_status ?? null),
  );
  return tuyChon;
}
var MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "groq",
  "gemini-flash-latest",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
];
async function goiGemini(
  payload,
  tongMs = 45e3,
  ds = MODELS,
  moiLan = 3e4,
  dung,
) {
  const key = Deno.env.get("GEMINI_API_KEY");
  let geminiHong = !key;
  const than = JSON.stringify(payload);
  const het = Date.now() + tongMs;
  for (let vong = 0; vong < 2; vong++) {
    for (const m of ds) {
      if (dung && dung()) return null;
      const con = het - Date.now();
      if (con < 3e3) {
        console.error("Gemini het gio");
        return null;
      }
      if (m === "groq") {
        const g = await goiGroq(payload, { timeoutMs: Math.min(con, 25e3) });
        if (g.out) return g.out;
        continue;
      }
      if (geminiHong) continue;
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: than,
            signal: AbortSignal.timeout(Math.min(con, moiLan)),
          },
        );
        if (r.ok) return await r.json();
        console.error("Gemini", m, r.status, (await r.text()).slice(0, 160));
        if (r.status === 401 || r.status === 403) geminiHong = true;
      } catch (e) {
        console.error("Gemini loi", m, e.name);
      }
    }
    await ngu(1500);
  }
  return null;
}
async function goiNhanh(payload, tongMs = 4e4) {
  let xong = false;
  const coBai = (o) =>
    !!(o?.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
  const p1 = goiGemini(
    payload,
    tongMs,
    ["gemini-3.8-flash", "gemini-3.5-flash", "groq", "gemini-flash-latest"],
    18e3,
    () => xong,
  );
  const p2 = ngu(8e3).then(() =>
    xong
      ? null
      : goiGemini(
          payload,
          tongMs - 8e3,
          ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"],
          15e3,
          () => xong,
        ),
  );
  return await new Promise((res) => {
    let con = 2;
    for (const p of [p1, p2])
      p.then((o) => {
        if (!xong && coBai(o)) {
          xong = true;
          res(o);
        }
      })
        .catch(() => null)
        .finally(() => {
          if (--con === 0 && !xong) {
            xong = true;
            res(null);
          }
        });
  });
}
function locNhanh(bk) {
  const goc = String(bk?.description || bk?.title || "");
  const bo =
    /(\bH\s?\d{2,3}\b|\bH\s?\d+(?:[.,]\d+)?\s?%|HĐMG|HĐMGĐT|HĐMGDT|\bHĐ\b|hoa h[ồo]ng|chuy[êe]n gia|\bteam\b|ngu[ồo]n|\bSPT\b|li[êe]n h[ệe]|zalo|inbox|b[áa]o tr[ưu][ớo]c|tr[ợo] l[ýy])/i;
  const daCo = new Set();
  const dong = goc
    .split(/\n/)
    .map((x) =>
      x
        .replace(/(?:\+?84|0)(?:[\s.\-]?\d){8,10}/g, "")
        .replace(/https?:\/\/\S+|www\.\S+/gi, "")
        .trim(),
    )
    .filter((x) => {
      if (!x) return true;
      if (/^\d+[\d./\-]*[a-z]?\s+\p{L}/iu.test(x)) return false;
      if (bo.test(x)) return false;
      const k = x.toLowerCase();
      if (daCo.has(k)) return false;
      daCo.add(k);
      return true;
    });
  return dong
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
function b64(buf) {
  const u = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < u.length; i += 32768)
    s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
}
var LUAT_SACH = `Bạn biên tập tin bán nhà nội bộ của sàn môi giới TP.HCM thành bài giới thiệu căn nhà GỬI KHÁCH HÀNG, để anh em môi giới sao chép gửi khách hoặc đăng bài.
Quy tắc (bản 28 · Di duyệt 28/11/2026):
- Dòng đầu: TIÊU ĐỀ VIẾT HOA do bạn tự chọn từ 2–3 ĐIỂM MẠNH NHẤT của căn (ví dụ dòng tiền cho thuê, giá tốt/giảm chào, hẻm xe hơi/mặt tiền, diện tích hoặc mặt ngang lớn, gần địa danh nổi tiếng, nội thất…), ghép thêm đủ thông số chính (số tầng, quận, giá), hấp dẫn để người đọc phải dừng lại, có thể gây tò mò. Ví dụ đúng giọng: "DÒNG TIỀN 40 TRIỆU/THÁNG TỪ 10 PHÒNG FULL KHÁCH – NHÀ 4 TẦNG HẺM XE HƠI SÁT ĐẦM SEN, TÂN PHÚ, CHỈ 7.8 TỶ". Tiêu đề phải dựa trên điểm mạnh THẬT có trong tin, có tên quận, không bịa, không xúc phạm ai, không dùng chữ "cơ hội sở hữu".
- Ngay dưới tiêu đề là danh sách thông số, mỗi dòng 1 ý, mở đầu bằng 1 biểu tượng cảm xúc rồi tên mục và dấu hai chấm, câu chữ tự nhiên, dễ hiểu như đang giới thiệu cho khách (không viết tắt kiểu nội bộ: "CHDV" → "căn hộ dịch vụ", "DT" → "Diện tích", "HXH" → "hẻm xe hơi"). Thứ tự gợi ý: 📍 Khu vực (CHỈ phường + quận đúng như KHU VỰC CHUẨN trạm đưa, thêm gần địa danh nếu tin có; TUYỆT ĐỐI không ghi số nhà, số hẻm, tên đường) · 📐 Diện tích (ngang x dài, công nhận, hoàn công) · 🏢 Kết cấu · 🛏️ Công năng (phòng ngủ/toilet/phòng cho thuê, nội thất, tình trạng thuê) · 💵 Dòng tiền (nếu tin có thu nhập cho thuê: ghi số/tháng, rồi trong ngoặc quy ra khoảng bao nhiêu/năm và cỡ bao nhiêu %/năm so với giá bán, làm tròn) · 🚗 Hẻm/mặt tiền · 🧭 Hướng · 🛒 Tiện ích · 📜 Pháp lý · 💰 Giá bán. Mục nào tin không có thì BỎ HẲN DÒNG ĐÓ — tuyệt đối không viết "không ghi rõ", "chưa rõ", "không có thông tin", "đang cập nhật". Riêng 🧭 Hướng chỉ ghi khi tin ghi rõ hướng nhà (Đông, Tây, Nam, Bắc, Đông Nam…).
- ĐỦ THÔNG TIN: đưa vào mọi điểm có giá trị cho khách trong tin gốc (nội thất, không quy hoạch, chính chủ lâu năm, full phòng, kinh doanh được, giảm chào…), không bỏ sót.
- KHÔNG viết đoạn chào/mở đầu (kiểu "Dạ em gửi anh/chị…") và KHÔNG viết câu kết/kêu gọi (kiểu "anh/chị quan tâm thì em gửi thêm hình…"). Bài chỉ gồm tiêu đề, 1 dòng trống, rồi danh sách thông số.
- BỎ HẾT: số nhà, tên đường, số thửa/tờ, số điện thoại, Zalo, Facebook, đường link, tên người, tên team/phòng, hoa hồng (H100, H3%, HĐMG...), ghi chú nội bộ (báo trước trợ lý, quy trình công ty, nguồn...).
- Không bịa thông tin không có trong tin. Viết tiếng Việt, 80 đến 220 chữ. Chỉ trả về nội dung bài.`;
function soLieuChuan(bk) {
  const r = {};
  const t = " " + nd(dtkChu(bk?.title)) + " ";
  const N = "\\d+(?:[.,]\\d+)?",
    N2 = `${N}(?:\\s*/\\s*${N})?`;
  const m = t.match(
    new RegExp(
      `\\s(${N2})\\s+(\\d{1,2}|dat|nat|dat trong|c4|cap 4|cc|chcc|can ho)\\s+(${N2})\\s+(${N})\\s+(${N})\\s*(?:ty|ti)\\b`,
    ),
  );
  const a = Number(bk?.area);
  if (a > 5 && a < 1e5) r.dt = a;
  if (m) {
    const dt0 = so(m[1].split("/")[0]),
      ngs = m[3].split("/").map((x) => so(x.trim())),
      dai = so(m[4]);
    if (
      dt0 > 5 &&
      dt0 < 1e5 &&
      ngs.every((x) => x > 0 && x < 200) &&
      dai > 0 &&
      dai < 1e3
    ) {
      if (r.dt == null) r.dt = dt0;
      r.ngSo = ngs;
      r.ngang = ngs.map((x) => String(x)).join("/");
      r.dai = dai;
      const k = m[2];
      r.tang = /^(dat|nat|dat trong)$/.test(k)
        ? "đất"
        : /^(cc|chcc|can ho)$/.test(k)
          ? "căn hộ"
          : /^(c4|cap 4)$/.test(k)
            ? "nhà cấp 4"
            : Number(k) >= 1 && Number(k) <= 30
              ? k + " tầng (tổng số tầng, tính cả tầng trệt)"
              : void 0;
    }
  }
  const g = Number(bk?.price?.absolute);
  if (g > 0) r.gia = Math.round(g / 10) / 100;
  return r;
}
function chuSoLieu(r) {
  const p = [];
  if (r.dt) p.push(`Diện tích ${r.dt} m²`);
  if (r.ngang)
    p.push(
      r.ngSo.length > 1
        ? `Ngang ${r.ngang} m (tin ghi 2 số: ${r.ngSo.map((x) => x + "m").join(" và ")}, viết đúng cả 2 số)`
        : `Ngang ${r.ngang} m`,
    );
  if (r.dai) p.push(`Dài ${r.dai} m`);
  if (r.tang) p.push(`Kết cấu: ${r.tang}`);
  if (r.gia) p.push(`Giá ${r.gia} tỷ`);
  if (!p.length) return "";
  return `

SỐ LIỆU CHUẨN CỦA CĂN (trạm đã đọc sẵn từ ô số liệu Đại Thế Kỷ và khuôn tiêu đề "Số nhà Đường | Diện tích | Số tầng | Ngang | Dài | Giá"): ${p.join(" · ")}.
BẮT BUỘC: dòng 📐 Diện tích phải dùng ĐÚNG các số này (diện tích ${r.dt ?? "như trên"} m²${r.ngang ? `, ngang ${r.ngang}m` : ""}${r.dai ? `, dài ${r.dai}m` : ""}); KHÔNG tự đoán số khác từ tiêu đề, không đảo ngang/dài, không lấy số dài làm diện tích. Nếu mô tả có số khác (công nhận/thực tế…) thì ghi thêm, nhưng diện tích chính vẫn là số trên.`;
}
function suaDongDienTich(bai, r, goc) {
  if (!bai || !r.dt) return bai;
  const g = " " + nd(goc) + " ";
  const ls = bai.split("\n");
  const i = ls.findIndex((l2) => /📐|^\W*di[eệ]n t[ií]ch/i.test(l2));
  if (i < 0) return bai;
  const l = nd(ls[i]).toLowerCase();
  const coTrongGoc = (v) =>
    new RegExp(
      `(^|[^0-9.,])${String(v).replace(".", "[.,]")}\\s*(?:m2|m 2|met vuong)`,
    ).test(g);
  const gan = (v, c) => Math.abs(v - c) / c <= 0.05;
  let sai = "";
  const dts = [...l.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:m2|m 2|met vuong)/g)].map(
    (x) => so(x[1]),
  );
  if (dts.length && !dts.some((v) => gan(v, r.dt))) {
    const v = dts.find((v2) => !coTrongGoc(v2));
    if (v != null) sai = "dt " + v;
  }
  const ng = l.match(/ngang\s*:?\s*(\d+(?:[.,]\d+)?)/),
    dai = l.match(/dai\s*:?\s*(\d+(?:[.,]\d+)?)/);
  if (!sai && ng && r.ngSo && !r.ngSo.some((x) => gan(so(ng[1]), x)))
    sai = "ngang " + ng[1];
  if (!sai && dai && r.dai && !gan(so(dai[1]), r.dai)) sai = "dai " + dai[1];
  if (!sai) return bai;
  const ngChu = r.ngSo
    ? r.ngSo.length > 1
      ? `Ngang ${r.ngSo.map((x) => x + "m").join(" – ")}`
      : `Ngang ${r.ngSo[0]}m`
    : "";
  const moi =
    "📐 Diện tích: " +
    [ngChu && r.dai ? `${ngChu} x dài ${r.dai}m` : ngChu, `diện tích ${r.dt}m²`]
      .filter(Boolean)
      .join(", ");
  console.log("[dtk] ban30 sua dong dien tich", sai, "→", moi);
  ls[i] = moi;
  return ls.join("\n");
}
var QUAN_TEN_RIENG = new Set(["777", "765", "764", "766", "767", "768"]);
var HUYEN = new Set(["783", "784", "787", "785", "786"]);
async function khuVucChuan(bk) {
  const l = bk?.location || {};
  const qid = l.district != null ? String(l.district) : "",
    pid = l.ward != null ? String(l.ward) : "";
  if (!qid) return null;
  let tc = null;
  try {
    tc = await docTuyChon();
  } catch {
    return null;
  }
  let qn = "",
    pn = "";
  for (const t of tc?.tinh || [])
    for (const q of t.quan || [])
      if (String(q.id) === qid) {
        qn = String(q.name || "");
        for (const w of q.phuong || [])
          if (String(w.id) === pid) pn = String(w.name || "");
      }
  if (!qn) return null;
  const quan = /^(quận|huyện|thành phố|tp)\b/i.test(qn)
    ? qn
    : qid === "762"
      ? "TP Thủ Đức"
      : HUYEN.has(qid)
        ? "Huyện " + qn
        : QUAN_TEN_RIENG.has(qid)
          ? "Quận " + qn
          : qn;
  let phuong = pn.replace(/^(phường|p\.?)\s*0*(\d+)$/i, "Phường $2");
  if (phuong && !/^(phường|xã|thị trấn)\b/i.test(phuong) && !HUYEN.has(qid))
    phuong = "Phường " + phuong;
  return {
    phuong: phuong || void 0,
    quan,
    chu: [phuong, quan].filter(Boolean).join(", "),
  };
}
var chuKhuVuc = (kv) =>
  kv
    ? `
KHU VỰC CHUẨN (ô địa chỉ Đại Thế Kỷ): ${kv.chu}. Dòng 📍 Khu vực phải ghi ĐÚNG phường/quận này (không đổi sang quận khác, không ghi số nhà, số hẻm, tên đường); tiêu đề nếu có tên quận cũng phải là ${kv.quan}.`
    : "";
function soNhaCua(bk) {
  const t = String(bk?.title || "").replace(/^\s*\([^)]*\)\s*/, "");
  const m = t.match(/^\s*(?:số\s*)?(\d[0-9A-Za-z\/.\-]*)(?=[\s,(]|$)/iu);
  if (!m) return [];
  const g = m[1].replace(/[.\-\/]+$/, "");
  if (!/[.\/\-]/.test(g) && !/[a-z]/i.test(g) && g.length < 2) return [g];
  return [...new Set([g, g.replace(/\./g, "/"), g.replace(/\//g, ".")])];
}
var HUONG_CO = /(đông|tây|nam|bắc|dong|tay|bac)\b/i;
var THIEU =
  /^\s*(?:hiện\s*)?(?:không|chưa|đang)\s*(?:được\s*)?(?:ghi|rõ|có thông tin|có dữ liệu|đề cập|nêu|cập nhật|xác định|biết)/i;
var reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
function suaBai33(bai, bk, kv) {
  if (!bai) return bai;
  const nums = soNhaCua(bk);
  const duong = String(bk?.location?.street || "")
    .replace(/^(mặt phố|mặt tiền|đường|hẻm)\s+/i, "")
    .trim();
  let doi = 0;
  const ls = bai.split("\n").filter((l) => {
    const i = l.indexOf(":");
    const ten = i > 0 ? l.slice(0, i) : "";
    const gt = i > 0 ? l.slice(i + 1) : "";
    if (/🧭|hướng\s*$/i.test(ten) && (!HUONG_CO.test(gt) || THIEU.test(gt))) {
      doi++;
      return false;
    }
    if (ten && ten.length < 40 && THIEU.test(gt)) {
      doi++;
      return false;
    }
    return true;
  });
  const k = ls.findIndex((l) => /📍|^\W*khu vực/i.test(l));
  if (k >= 0) {
    const l = ls[k];
    const i = l.indexOf(":");
    const dau = i > 0 ? l.slice(0, i + 1) : "📍 Khu vực:";
    let gt = i > 0 ? l.slice(i + 1) : l;
    for (const n of nums)
      gt = gt.replace(
        new RegExp(
          `(?:số\\s*(?:nhà\\s*)?)?(?<![\\d.,/])${reEsc(n)}(?![\\d.,/]*\\d)`,
          "gi",
        ),
        " ",
      );
    gt = gt
      .replace(/(?:số\s*nhà|hẻm|hxh|ngõ|kiệt)\s*\d[\d\/.\-a-z]*/gi, " ")
      .replace(/(?<![\p{L}\d])\d+[a-z]?(?:[.\/\-]\d+[a-z]?)+(?![\d])/giu, " ");
    if (duong)
      gt = gt.replace(new RegExp(`(?:đường\\s+)?${reEsc(duong)}`, "gi"), " ");
    let them = "";
    const mg = gt.match(
      /[(,;–-]\s*(gần|cách|sát|ngay|giáp|cạnh|khu)\b[^)]*\)?/i,
    );
    if (mg)
      them = mg[0]
        .replace(/^[,;–-]\s*/, "")
        .replace(/^\(/, "")
        .replace(/\)$/, "")
        .trim();
    let moi = kv
      ? `${kv.chu}${them ? " (" + them + ")" : ""}`
      : gt
          .replace(/\s*,\s*(,\s*)+/g, ", ")
          .replace(/^[\s,]+|[\s,]+$/g, "")
          .replace(/\s{2,}/g, " ");
    moi = dau + " " + moi;
    if (moi.trim() !== l.trim()) {
      doi++;
      ls[k] = moi;
    }
  }
  let out = ls.join("\n");
  if (duong)
    for (const n of nums) {
      const re = new RegExp(
        `(?:số\\s*(?:nhà\\s*)?)?(?<![\\d.,/])${reEsc(n)}\\s+(?=(?:đường\\s+)?${reEsc(duong)})`,
        "gi",
      );
      if (re.test(out)) {
        doi++;
        out = out.replace(re, "");
      }
    }
  if (kv?.quan) {
    const ql = out.split("\n");
    const qso = (kv.quan.match(/^Quận\s+(\d+)$/i) || [])[1];
    ql[0] = ql[0].replace(
      /(?<!(?:gần|GẦN|cách|CÁCH|sát|SÁT|về|VỀ|giáp|GIÁP)\s)([,–\-]\s*)?\b(?:Q\.?\s*|QUẬN\s+|Quận\s+)(\d{1,2})\b/g,
      (m, _p, n) => {
        if (qso && n === qso) return m;
        doi++;
        return khongDau(ql[0]).includes(
          khongDau(kv.quan.replace(/^(Quận|Huyện|TP)\s+/i, "")),
        )
          ? ""
          : (_p || "") + kv.quan.toUpperCase();
      },
    );
    out = ql.join("\n");
  }
  if (doi) console.log("[dtk] ban33 sua bai", doi);
  return out.replace(/\n{3,}/g, "\n\n").trim();
}
var daLam = new Map();
var sachLoi = (bai) =>
  bai
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/(?:\+?84|0)(?:[\s.\-]?\d){8,10}/g, "")
    .replace(/https?:\/\/\S+|www\.\S+/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
async function layCan(id) {
  if (!/^[\w-]{1,64}$/.test(id))
    return { loi: json({ loi: "Mã căn không hợp lệ" }, 400) };
  let { ok, status, j } = await goiDtk(
    "/bi-kip-tong/" + encodeURIComponent(id),
    void 0,
    true,
    "v2",
  );
  if (!ok)
    ({ ok, status, j } = await goiDtk(
      "/bi-kip-tong/" + encodeURIComponent(id),
    ));
  if (!ok)
    return {
      loi: json(
        { loi: j?.message || "Chưa mở được căn này (" + status + ")" },
        502,
      ),
    };
  return { bk: suaGia(j.detail || j.data || j) };
}
async function chiTiet(id) {
  const c = await layCan(id);
  if (c.loi) return c.loi;
  const bk = c.bk;
  if (daLam.has(id)) return json({ bk, ...daLam.get(id) });
  const imgs = Array.isArray(bk.images) ? bk.images : [];
  const DOC_TOI_DA = 12;
  const parts = [];
  const coAnh = [];
  await Promise.all(
    imgs.map(async (im, i) => {
      const u =
        typeof im === "string"
          ? im
          : im?.thumb || im?.medium || im?.image || im?.url;
      if (!u || i >= DOC_TOI_DA) return;
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(8e3) });
        if (!r.ok) return;
        const buf = await r.arrayBuffer();
        if (buf.byteLength > 7e5) return;
        parts[i] = {
          inlineData: {
            mimeType:
              r.headers.get("content-type")?.split(";")[0] || "image/jpeg",
            data: b64(buf),
          },
        };
        coAnh.push(i);
      } catch {}
    }),
  );
  coAnh.sort((a, b) => a - b);
  const moTa = [bk.title, bk.description]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 6e3);
  const sl = soLieuChuan(bk);
  const kv = await khuVucChuan(bk).catch(() => null);
  const viec1 = goiNhanh({
    contents: [
      {
        role: "user",
        parts: [
          {
            text:
              LUAT_SACH +
              chuSoLieu(sl) +
              chuKhuVuc(kv) +
              "\n\nTIN GỐC:\n" +
              moTa,
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.7,
      maxOutputTokens: 3e3,
      responseSchema: {
        type: "OBJECT",
        properties: { bai: { type: "STRING" } },
        required: ["bai"],
      },
    },
  });
  const viec2 = coAnh.length
    ? goiGemini(
        {
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Có ${coAnh.length} hình tin bán nhà theo thứ tự dưới đây. Với MỖI hình trả 1 phần tử gồm:
- nha: true nếu là hình nhà/đất (nội thất, phòng, cầu thang, sân thượng, hẻm, đường, sổ). Hình selfie, chân dung, ảnh quảng cáo/banner chữ là false.
- nguoi: true nếu trong hình THẤY MẶT NGƯỜI hoặc thấy rõ một người (selfie người môi giới đứng trong nhà, người đứng/ngồi trong phòng, người đi ngoài hẻm thấy mặt…), DÙ phía sau vẫn là nhà/phòng/cầu thang. Chỉ false khi không có người nào nhìn thấy được.
- sdt: true nếu trong hình có SỐ ĐIỆN THOẠI, Zalo hoặc dãy số liên hệ (chữ in, chữ chèn, bảng/biển "bán nhà chính chủ", watermark có số...).
- mat_tien: true nếu hình chụp MẶT TIỀN / mặt diện căn nhà: đứng ngoài nhìn vào thấy cả mặt trước căn nhà (cửa chính, ban công, mặt dựng), dù chụp thẳng hay xéo. Hình hẻm/đường không thấy rõ mặt trước căn nhà là false.`,
                },
                ...coAnh.flatMap((i, k) => [
                  { text: `Hình ${k + 1}:` },
                  parts[i],
                ]),
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0,
            maxOutputTokens: 1200,
            responseSchema: {
              type: "OBJECT",
              properties: {
                hinh: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      nha: { type: "BOOLEAN" },
                      nguoi: { type: "BOOLEAN" },
                      sdt: { type: "BOOLEAN" },
                      mat_tien: { type: "BOOLEAN" },
                    },
                    required: ["nha", "nguoi", "sdt", "mat_tien"],
                  },
                },
              },
              required: ["hinh"],
            },
          },
        },
        35e3,
        [
          "gemini-3.8-flash",
          "gemini-3.5-flash-lite",
          "gemini-flash-lite-latest",
          "gemini-3.5-flash",
          "groq",
        ],
        12e3,
      )
    : Promise.resolve(null);
  const [out, outAnh] = await Promise.all([viec1, viec2]);
  const docJson = (o) => {
    try {
      return JSON.parse(
        (o?.candidates?.[0]?.content?.parts ?? [])
          .map((p) => p.text ?? "")
          .join(""),
      );
    } catch {
      return null;
    }
  };
  let bai = suaBai33(
    suaDongDienTich(sachLoi(String(docJson(out)?.bai || "").trim()), sl, moTa),
    bk,
    kv,
  );
  const dsH = Array.isArray(docJson(outAnh)?.hinh) ? docJson(outAnh).hinh : [];
  const daSoat = dsH.length > 0;
  const hinhNha = imgs.map((_, i) => {
    const k = coAnh.indexOf(i);
    if (!daSoat) return true;
    if (k < 0) return false;
    const h = dsH[k];
    return !!h && h.nha !== false && !h.nguoi && !h.sdt && !h.mat_tien;
  });
  if (daSoat)
    console.log(
      "[dtk] loc hinh",
      id,
      "giu",
      hinhNha.filter(Boolean).length,
      "/",
      imgs.length,
      "sdt",
      dsH.filter((h) => h?.sdt).length,
      "mat_tien",
      dsH.filter((h) => h?.mat_tien).length,
      "nguoi",
      dsH.filter((h) => h?.nguoi).length,
    );
  else if (coAnh.length) console.log("[dtk] loc hinh: AI ban, chua soat", id);
  if (!bai) {
    const n = suaBai33(sachLoi(locNhanh(bk)), bk, null);
    console.log("[dtk] AI ban, loc nhanh", id, n.length);
    return json({ bk, bai_ai: n, hinh_nha: hinhNha, loc_nhanh: true });
  }
  const kq = { bai_ai: bai, hinh_nha: hinhNha, da_soat_hinh: daSoat };
  if (daSoat || !coAnh.length) {
    daLam.set(id, kq);
    if (daLam.size > 300) daLam.delete(daLam.keys().next().value);
  }
  return json({ bk, ...kq });
}
var GOC_NHIN = [
  "đặt một câu hỏi ngược đời khiến người đọc phải dừng lại",
  "so sánh bất ngờ với một lựa chọn quen thuộc (căn hộ chung cư, nhà mặt tiền, đất tỉnh, gửi tiết kiệm…)",
  "góc nhìn nhà đầu tư: dòng tiền cho thuê, khả năng tăng giá",
  "góc nhìn gia đình trẻ cần chỗ ở rộng rãi, an toàn cho con",
  "thách thức một định kiến phổ biến về khu vực hoặc loại nhà này",
  "mở bằng một con số gây sốc có thật trong tin (giá/m², mặt ngang, diện tích…)",
  "gợi một nhu cầu đời thường mà căn nhà đáp ứng được",
  "nhấn mạnh sự khan hiếm, hiếm khi có căn tương tự trong khu vực",
  "góc nhìn người kinh doanh: mặt bằng, văn phòng, kho bãi",
];
async function vietLai(id, cu) {
  const c = await layCan(id);
  if (c.loi) return c.loi;
  const bk = c.bk;
  const moTa = [bk.title, bk.description]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 6e3);
  const goc = GOC_NHIN[Math.floor(Math.random() * GOC_NHIN.length)];
  const sl = soLieuChuan(bk);
  const kv = await khuVucChuan(bk).catch(() => null);
  const daViet = (Array.isArray(cu) ? cu : [])
    .map(String)
    .filter(Boolean)
    .slice(-5)
    .map(
      (x, i) => `--- Bài cũ ${i + 1} ---
${x.slice(0, 1500)}`,
    )
    .join("\n");
  const yeuCau =
    LUAT_SACH +
    `

LẦN NÀY viết một PHIÊN BẢN MỚI, khác hẳn các bài cũ: tiêu đề vẫn dựa trên 2–3 điểm mạnh nhất của căn nhưng nhấn theo hướng "${goc}"; cách diễn đạt từng dòng thông số cũng khác; không lặp lại tiêu đề nào đã dùng; vẫn KHÔNG có đoạn chào hay câu kết.` +
    (daViet
      ? `

CÁC BÀI ĐÃ VIẾT (KHÔNG ĐƯỢC TRÙNG):
${daViet}`
      : "") +
    chuSoLieu(sl) +
    chuKhuVuc(kv) +
    "\n\nTIN GỐC:\n" +
    moTa;
  const out = await goiNhanh({
    contents: [{ role: "user", parts: [{ text: yeuCau }] }],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 1,
      maxOutputTokens: 3e3,
      responseSchema: {
        type: "OBJECT",
        properties: { bai: { type: "STRING" } },
        required: ["bai"],
      },
    },
  });
  let bai = "";
  try {
    bai = String(
      JSON.parse(
        (out?.candidates?.[0]?.content?.parts ?? [])
          .map((p) => p.text ?? "")
          .join(""),
      ).bai || "",
    ).trim();
  } catch {}
  bai = suaBai33(suaDongDienTich(sachLoi(bai), sl, moTa), bk, kv);
  if (!bai) return json({ loi: "AI đang bận, bấm lại sau ít giây nhé" }, 502);
  return json({ bai_ai: bai });
}
async function taiAnh(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return json({ loi: "Link hình không hợp lệ" }, 400);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:")
    return json({ loi: "Link hình không hợp lệ" }, 400);
  const r = await fetch(u.toString());
  const ct = r.headers.get("content-type") || "";
  if (!r.ok || !ct.startsWith("image/"))
    return json({ loi: "Không tải được hình" }, 502);
  const buf = await r.arrayBuffer();
  if (buf.byteLength > 12e6) return json({ loi: "Hình quá lớn" }, 413);
  return new Response(buf, { headers: { ...CORS, "Content-Type": ct } });
}
var SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || khoaMoi("SUPABASE_SECRET_KEYS");
var quanTri = SRK
  ? createClient(SUPABASE_URL, SRK, { auth: { persistSession: false } })
  : null;
var MOC_LAY_NHA = 1767200400; // 00:00 01/01/2026 giờ VN (Di 20/12/2026: lấy nhà từ đầu năm 2026)
var TRANG_KHO = 200;
var CACH_KHO_MS = 1200;
var NGAN_SACH_MS = 11e4;
async function docTT(khoa) {
  if (!quanTri) return null;
  const { data } = await quanTri
    .from("dtk_dong_bo")
    .select("gia_tri")
    .eq("khoa", khoa)
    .maybeSingle();
  return data?.gia_tri ?? null;
}
async function ghiTT(khoa, gia_tri) {
  if (!quanTri) return;
  await quanTri
    .from("dtk_dong_bo")
    .upsert({ khoa, gia_tri, luc: new Date().toISOString() });
}
var khoSan = { luc: 0, ok: false };
async function khoDaSan() {
  if (!quanTri) return false;
  if (Date.now() - khoSan.luc < 6e4) return khoSan.ok;
  let ok = false;
  try {
    const st = await docTT("trang_thai");
    ok = !!st?.xong_lan_dau;
  } catch {
    ok = false;
  }
  khoSan = { luc: Date.now(), ok };
  return ok;
}
var giaCua = (it) => {
  const a = Number(it?.price?.absolute);
  if (a > 0) return a;
  const v = Number(it?.price?.value);
  return v > 0 ? v * 1e3 : null;
};
var hang = (it, luc) => (
  suaGia(it),
  {
    id: String(it.id),
    created: Number(it.created) || null,
    published: Number(it.published) || null,
    quan: it.location?.district != null ? String(it.location.district) : null,
    phuong: it.location?.ward != null ? String(it.location.ward) : null,
    gia: giaCua(it),
    dt: Number(it.area) > 0 ? Number(it.area) : null,
    chu: khongDau(
      [
        chuoi(it.title, 400),
        chuoi(it.description, 4e3),
        chuoi(it.address, 200),
      ].join(" "),
    ),
    du_lieu: it,
    thay_luc: luc,
    an: false,
  }
);
async function luuTrang(ds) {
  const luc = new Date().toISOString();
  const co = ds.filter((it) => it && it.id != null);
  const ngoai = co.filter((it) => !hopLeKho(it)).map((it) => String(it.id));
  if (ngoai.length && quanTri) {
    const { error: e2 } = await quanTri
      .from("dtk_tin")
      .delete()
      .in("id", ngoai);
    if (e2) console.log("[kho] xoa ngoai pham vi loi", e2.message);
  }
  const rows = co.filter((it) => hopLeKho(it)).map((it) => hang(it, luc));
  if (!rows.length || !quanTri) return 0;
  const { error } = await quanTri
    .from("dtk_tin")
    .upsert(rows, { onConflict: "id" });
  if (error) {
    console.log("[kho] luu loi", error.message);
    return 0;
  }
  return rows.length;
}
async function docTrangKho(offset, field) {
  for (let lan = 0; lan < 4; lan++) {
    const r = await goiDtk(
      "/bi-kip-tong/search",
      { size: TRANG_KHO, offset, keyword: "", sorts: { [field]: "desc" } },
      true,
      "v2",
    ).catch(() => null);
    if (r?.ok && Array.isArray(r.j?.detail?.data)) return r.j.detail.data;
    console.log(
      "[kho] trang loi",
      field,
      offset,
      r?.status,
      JSON.stringify(r?.j ?? null).slice(0, 120),
    );
    await ngu(5e3 * (lan + 1));
  }
  return null;
}
async function quetKho(o) {
  let off = o.tu,
    trang = 0,
    luu = 0,
    cham = false,
    loi = false;
  while (trang < o.soTrang && Date.now() - o.batDau < NGAN_SACH_MS) {
    const ds = await docTrangKho(off, o.field);
    if (ds === null) {
      loi = true;
      break;
    }
    if (!ds.length) {
      cham = true;
      break;
    }
    const giu = ds.filter((it) => Number(it[o.field] ?? it.created) >= o.moc);
    luu += await luuTrang(
      o.field === "created"
        ? giu
        : ds.filter((it) => Number(it.created) >= MOC_LAY_NHA),
    );
    off += ds.length;
    trang++;
    if (giu.length < ds.length || ds.length < TRANG_KHO) {
      cham = true;
      break;
    }
    await ngu(CACH_KHO_MS);
  }
  return { off, trang, luu, cham, loi };
}
async function donKho(batDau) {
  if (!quanTri) return 0;
  let tong = 0;
  const bo = QUAN_VUNG_SQL;
  while (Date.now() - batDau < 4e4) {
    const { data, error } = await quanTri
      .from("dtk_tin")
      .select("id,created,published,quan,phuong,gia,dt,chu,du_lieu,thay_luc,an")
      .or(`gia.lt.${GIA_MIN},gia.gt.${GIA_MAX},gia.is.null,quan.not.in.${bo}`)
      .limit(150);
    if (error) {
      console.log("[kho] don loi", error.message);
      break;
    }
    if (!data?.length) break;
    const luu = data.map((r) => ({
      ...r,
      ly_do: quanNgoaiVung(r.quan) ? "quan_bo" : "ngoai_gia",
      luu_luc: new Date().toISOString(),
    }));
    const { error: e1 } = await quanTri
      .from("dtk_tin_luu_tru")
      .upsert(luu, { onConflict: "id" });
    if (e1) {
      console.log("[kho] don luu tru loi", e1.message);
      break;
    }
    const { error: e2 } = await quanTri
      .from("dtk_tin")
      .delete()
      .in(
        "id",
        data.map((r) => r.id),
      );
    if (e2) {
      console.log("[kho] don xoa loi", e2.message);
      break;
    }
    tong += data.length;
    if (data.length < 150) break;
  }
  if (tong) console.log("[kho] don ngoai pham vi", tong);
  return tong;
}
async function dongBo() {
  if (!quanTri) return { loi: "thieu SUPABASE_SERVICE_ROLE_KEY" };
  const batDau = Date.now();
  const khoa = await docTT("dang_chay");
  if (khoa?.luc && Date.now() - khoa.luc < 15e4) return { bo_qua: "dang chay" };
  await ghiTT("dang_chay", { luc: Date.now() });
  try {
    try { await docTuyChon(); } catch {} // để biết mã phường nào thuộc Vùng Trung Tâm
    const st = (await docTT("trang_thai")) || {};
    if (!st.don_xong) {
      const n = await donKho(batDau);
      st.don_tong = (st.don_tong || 0) + n;
      if (n === 0) st.don_xong = new Date().toISOString();
    }
    const gioVN = (new Date().getUTCHours() + 7) % 24;
    const ngayVN = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    if (!st.tuy_chon_luc || Date.now() - st.tuy_chon_luc > 6 * 36e5) {
      try {
        const tc = await docTuyChon(true);
        await ghiTT("tuy_chon", { ...tc, _luc: Date.now() });
        st.tuy_chon_luc = Date.now();
      } catch (e) {
        console.log("[kho] tuy chon loi", e.message);
      }
    }
    let viec = "nghi",
      kq = null;
    if (!st.xong_lan_dau) {
      viec = "chep_lan_dau";
      if (!st.lan_dau_bat_dau) st.lan_dau_bat_dau = Date.now();
      kq = await quetKho({
        field: "created",
        tu: st.lan_dau_off || 0,
        moc: MOC_LAY_NHA,
        soTrang: 999,
        batDau,
      });
      st.lan_dau_off = kq.off;
      if (kq.cham) {
        st.xong_lan_dau = true;
        st.moi_luc = Date.now();
        st.ra_soat_ngay = ngayVN;
      }
    } else if (!st.moi_luc || Date.now() - st.moi_luc > 55 * 6e4) {
      viec = "moi_gio";
      const moc = Math.floor((st.moi_luc || Date.now()) / 1e3) - 3 * 3600;
      const a = await quetKho({
        field: "created",
        tu: 0,
        moc,
        soTrang: 25,
        batDau,
      });
      await ngu(CACH_KHO_MS);
      const b = await quetKho({
        field: "published",
        tu: 0,
        moc,
        soTrang: 25,
        batDau,
      });
      kq = { tin_moi: a, lam_moi: b };
      if (!a.loi) st.moi_luc = Date.now();
    } else if (gioVN < 5 && st.ra_soat_ngay !== ngayVN) {
      viec = "ra_soat_dem";
      if (!st.ra_soat_bat_dau || st.ra_soat_cho !== ngayVN) {
        st.ra_soat_bat_dau = new Date().toISOString();
        st.ra_soat_off = 0;
        st.ra_soat_cho = ngayVN;
      }
      kq = await quetKho({
        field: "created",
        tu: st.ra_soat_off || 0,
        moc: MOC_LAY_NHA,
        soTrang: 999,
        batDau,
      });
      st.ra_soat_off = kq.off;
      if (kq.cham) {
        const { error } = await quanTri
          .from("dtk_tin")
          .update({ an: true })
          .lt("thay_luc", st.ra_soat_bat_dau)
          .eq("an", false);
        if (error) console.log("[kho] an tin loi", error.message);
        st.ra_soat_ngay = ngayVN;
      }
    }
    if (kq) st.lan_cuoi = { viec, luc: new Date().toISOString(), kq };
    await ghiTT("trang_thai", st);
    khoSan = { luc: 0, ok: false };
    console.log("[kho] dong bo", viec, JSON.stringify(kq));
    return { viec, kq };
  } finally {
    await ghiTT("dang_chay", { luc: 0 });
  }
}
async function layMau(ref) {
  if (!quanTri) return null;
  const k = khongDau(ref)
    .replace(/[%_,()\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (k.length < 4) return null;
  const { data } = await quanTri
    .from("dtk_tin")
    .select("du_lieu")
    .eq("an", false)
    .ilike("chu", `%${k}%`)
    .order("created", { ascending: false })
    .limit(1);
  return data?.[0]?.du_lieu ?? null;
}
var gonKw = (s) =>
  nd(s)
    .replace(/[,;!?()]|\.(?!\d)/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !TU_THUA.has(w))
    .join(" ");
var laDt = (f) => /area|acreage|dien|^dt$|square/i.test(f);
var laGia = (f) => /price|gia/i.test(f);
function giaTriXep(it, f) {
  if (f === "dong_tien") return dongTienCua(it).thang;
  if (laDt(f)) {
    const d = docKhuon(it?.title)?.dt;
    if (d && d > 0) return d;
    const a = Number(it?.area);
    return a > 0 ? a : void 0;
  }
  if (laGia(f)) {
    const g = Number(
      it?.price?.absolute ?? (Number(it?.price?.value) || 0) * 1e3,
    );
    return g > 0 ? g : void 0;
  }
  const n = Number(layTruong(it, f));
  return Number.isFinite(n) ? n : void 0;
}
function xepDs(ds, f, v) {
  const dau = v.toLowerCase() === "asc" ? 1 : -1;
  return ds
    .map((it, i) => ({ it, i, x: giaTriXep(it, f) }))
    .sort(
      (a, b) =>
        (a.x == null ? 1 : 0) - (b.x == null ? 1 : 0) ||
        (a.x != null && b.x != null ? (a.x - b.x) * dau : 0) ||
        a.i - b.i,
    )
    .map((o) => o.it);
}
var TOI_DA_KHO = 4e3;
async function layTuKho(o) {
  if (!quanTri) return null;
  const sach = (a) =>
    a.map((x) => String(x).replace(/[^\w-]/g, "")).filter(Boolean);
  const [f0, v0] = o.sorts ? Object.entries(o.sorts)[0] : ["created", "desc"];
  const field =
    f0 === "published"
      ? "published"
      : laDt(f0)
        ? "dt"
        : laGia(f0)
          ? "gia"
          : "created";
  const tang = String(v0).toLowerCase() === "asc";
  const ds = [];
  for (let tu = 0; tu < TOI_DA_KHO; tu += 1e3) {
    let q = quanTri
      .from("dtk_tin")
      .select("du_lieu")
      .eq("an", false)
      .gte("created", MOC_LAY_NHA)
      .gte("gia", Math.max(GIA_MIN, o.gTu))
      .lte("gia", Math.min(GIA_MAX, o.gDen));
    const qn = sach(o.dsQuan).filter((x) => !quanNgoaiVung(x)),
      ph = sach(o.dsPhuong);
    if (qn.length) q = q.or(`quan.in.(${qn.join(",")}),quan.is.null`);
    else q = q.or(`quan.is.null,quan.in.${QUAN_VUNG_SQL}`);
    if (ph.length) q = q.in("phuong", ph);
    if (o.dTu != null && o.dTu > 0) q = q.gte("dt", o.dTu);
    if (o.dDen != null && o.dDen > 0) q = q.lte("dt", o.dDen);
    const kw = khongDau(o.kw || "")
      .trim()
      .replace(/[%_,()\\]/g, " ")
      .replace(/\s+/g, " ");
    if (kw)
      for (const w of kw.split(" ").slice(0, 6)) q = q.ilike("chu", `%${w}%`);
    const dg = (o.duong || [])
      .map((v) => v.replace(/[^a-z0-9 .\-]/g, " ").trim())
      .filter(Boolean);
    if (dg.length && !qn.length)
      q = q.or(dg.map((v) => `chu.ilike.*${v}*`).join(","));
    const { data, error } = await q
      .order(field, { ascending: tang, nullsFirst: false })
      .range(tu, tu + 999);
    if (error) {
      console.log("[kho] doc loi", error.message);
      return null;
    }
    for (const r of data || []) ds.push(r.du_lieu);
    if (!data || data.length < 1e3) return { ds, du: true };
  }
  return { ds, du: false };
}
async function demKho(kw, sorts, offset, size) {
  if (!quanTri) return null;
  const [f0, v0] = sorts ? Object.entries(sorts)[0] : ["created", "desc"];
  let q = quanTri
    .from("dtk_tin")
    .select("du_lieu", { count: "estimated" })
    .eq("an", false)
    .gte("created", MOC_LAY_NHA)
    .gte("gia", GIA_MIN)
    .lte("gia", GIA_MAX)
    .or(`quan.is.null,quan.in.${QUAN_VUNG_SQL}`);
  const k = khongDau(kw || "")
    .trim()
    .replace(/[%_,()\\]/g, " ")
    .replace(/\s+/g, " ");
  if (k) for (const w of k.split(" ").slice(0, 6)) q = q.ilike("chu", `%${w}%`);
  const { data, error, count } = await q
    .order(
      f0 === "published"
        ? "published"
        : laDt(f0)
          ? "dt"
          : laGia(f0)
            ? "gia"
            : "created",
      { ascending: String(v0).toLowerCase() === "asc", nullsFirst: false },
    )
    .range(offset, offset + size - 1);
  if (error) {
    console.log("[kho] dem loi", error.message);
    return null;
  }
  return { ds: (data || []).map((r) => r.du_lieu), total: count ?? null };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ loi: "Chỉ nhận POST" }, 405);
  const b = await req.json().catch(() => ({}));
  if (b.viec === "dong_bo") {
    const ma = await docTT("ma_hen_gio").catch(() => null);
    if (!ma?.ma || String(b.ma ?? "") !== ma.ma)
      return json({ loi: "Sai mã hẹn giờ" }, 401);
    const viec = dongBo().catch((e) =>
      console.log("[kho] dong bo loi", e.message),
    );
    if (typeof EdgeRuntime !== "undefined") {
      EdgeRuntime.waitUntil(viec);
      return json({ ok: true, chay_nen: true }, 202);
    }
    return json(await viec);
  }
  const auth = req.headers.get("Authorization") ?? "";
  const nguoiGoi = createClient(SUPABASE_URL, ANON, {
    global: { headers: { Authorization: auth } },
  });
  const { data: laAnhEm, error: eQuyen } = await nguoiGoi.rpc("la_anh_em");
  if (eQuyen || !laAnhEm)
    return json({ loi: "Cần đăng nhập Sổ Đỏ và được Trợ lý Vùng duyệt" }, 401);
  try {
    if (b.viec === "kho")
      return json({
        san: await khoDaSan(),
        trang_thai: await docTT("trang_thai").catch(() => null),
      });
    if (b.viec === "tuy_chon") return await layTuyChon();
    if (b.viec === "chi_tiet") return await chiTiet(String(b.id ?? ""));
    if (b.viec === "viet_lai") return await vietLai(String(b.id ?? ""), b.cu);
    if (b.viec === "anh") return await taiAnh(String(b.url ?? ""));
    if (b.viec === "ds_coc") return await dsCoc();
    if (!tuyChon) try { await docTuyChon(); } catch {}
    return await tim(b);
  } catch (e) {
    const err = e;
    if (err.chuaCai) return json({ loi: err.message, chua_cai: true }, 503);
    return json({ loi: err.message || "Trạm ĐTK lỗi" }, 502);
  }
});
