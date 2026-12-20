// =====================================================================
//  SỔ ĐỎ VÙNG TRUNG TÂM · Edge Function "luu-drive" (Di 20/12/2026)
//  Hình anh em tải lên trong app (Khảo sát nhà, Nhập nhà mới, Vụ chốt, Kỷ niệm vùng)
//  lưu vào Google Drive RIÊNG của Sổ Đỏ (Gmail Sổ Đỏ Vùng Trung Tâm). Cách làm giống app Hoa Vinh.
//  Khoá Google cài ở Supabase Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (không để trong code).
//  Thư mục: "Sổ Đỏ Vùng Trung Tâm - Hình anh em" / <Loại>/
//  App gọi (đã đăng nhập, đã được duyệt):
//    { viec:"trang_thai" }                    → { ket_noi, email, co_khoa }
//    { viec:"bat_dau", ve }                   → quản lý: { url } trang đăng nhập Google
//    { viec:"ket_noi", code, state, ve }      → quản lý: đổi mã lấy khoá, lưu → { ok, email }
//    { viec:"mo", loai, size, type, ten }     → { upload_url } điện thoại gửi thẳng tệp lên Drive
//    { viec:"xong", loai, file_id }           → mở quyền "ai có link đều xem", ghi tep_drive → { ok, file_id }
//    { viec:"bo", file_ids:[] }               → người tải / quản lý: bỏ tệp vào thùng rác Drive
//    { viec:"dung_luong" }                    → quản lý: dung lượng Drive
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const env = (k: string) => (Deno.env.get(k) || "").trim();
const SUPABASE_URL = env("SUPABASE_URL"), ANON = env("SUPABASE_ANON_KEY"), SERVICE = env("SUPABASE_SERVICE_ROLE_KEY");
const DRV = "https://www.googleapis.com/drive/v3/files";
const UP = "https://www.googleapis.com/upload/drive/v3/files";
const FOLDER = "application/vnd.google-apps.folder";
const TEN_GOC = "Sổ Đỏ Vùng Trung Tâm - Hình anh em";
const APP_URL = env("APP_URL") || "https://sodovungtrungtam.github.io/so-do-vung-trung-tam/";
const APP_ORIGIN = new URL(APP_URL).origin;
const LOAI: Record<string, string> = { khao_sat: "Khảo sát nhà", nha_moi: "Nhập nhà mới", vu_chot: "Vụ chốt", ky_niem: "Kỷ niệm vùng", chat: "Chat và nhóm Rập rình", thong_bao: "Thông báo vùng" };
const SCOPE = "https://www.googleapis.com/auth/drive.file openid email";

type Db = ReturnType<typeof createClient>;
type Tok = { acc: string; email: string };

async function docJson(r: Response) { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t.slice(0, 300) }; } }
const veHopLe = (v: unknown) => { const s = String(v || ""); try { return new URL(s).origin === APP_ORIGIN ? s.split("#")[0].split("?")[0] : APP_URL; } catch { return APP_URL; } };

async function cauHinh(db: Db, khoa: string) { const { data } = await db.from("drive_cau_hinh").select("gia_tri").eq("khoa", khoa).maybeSingle(); return data?.gia_tri ? String(data.gia_tri) : ""; }
async function ghiCauHinh(db: Db, khoa: string, gia_tri: string) { await db.from("drive_cau_hinh").upsert({ khoa, gia_tri, cap_nhat_luc: new Date().toISOString() }); }

async function layKhoa(db: Db): Promise<Tok | null> {
  const { data: c } = await db.from("drive_khoa").select("*").eq("id", 1).maybeSingle();
  if (!c?.refresh_token) return null;
  let acc = String(c.access_token || "");
  if (!acc || !c.het_han_luc || Date.parse(c.het_han_luc) - Date.now() < 120000) {
    const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), refresh_token: c.refresh_token, grant_type: "refresh_token" }) });
    const t = await docJson(r);
    if (!t.access_token) {
      await db.from("drive_khoa").update({ loi: "Google Drive cần kết nối lại", cap_nhat_luc: new Date().toISOString() }).eq("id", 1);
      throw new Error("Google Drive của Sổ Đỏ cần kết nối lại (quản lý vào Kết nối hệ thống bấm Kết nối lại)");
    }
    acc = t.access_token;
    await db.from("drive_khoa").update({ access_token: acc, het_han_luc: new Date(Date.now() + (Number(t.expires_in) || 3600) * 1000).toISOString(), loi: null, cap_nhat_luc: new Date().toISOString() }).eq("id", 1);
  }
  return { acc, email: String(c.email || "") };
}
async function g(t: Tok, url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: "Bearer " + t.acc, ...(init.headers || {}) } });
  const j = await docJson(r);
  if (!r.ok) throw new Error("Google Drive: " + (j?.error?.message || j?.raw || r.status));
  return j;
}
async function conDung(t: Tok, id: string) { if (!id) return false; try { const f = await g(t, `${DRV}/${id}?fields=id,trashed`); return !f.trashed; } catch { return false; } }
async function thuMuc(db: Db, t: Tok, khoa: string, ten: string, parent?: string) {
  const cu = await cauHinh(db, khoa);
  if (await conDung(t, cu)) return cu;
  const f = await g(t, `${DRV}?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: ten, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) }) });
  await ghiCauHinh(db, khoa, f.id);
  return f.id as string;
}
async function thuMucLoai(db: Db, t: Tok, loai: string) {
  const goc = await thuMuc(db, t, "thu_muc_goc", TEN_GOC);
  return await thuMuc(db, t, "thu_muc_" + loai, LOAI[loai], goc);
}
const ngayGio = () => { const x = new Date(Date.now() + 7 * 3600e3).toISOString(); return x.slice(8, 10) + "-" + x.slice(5, 7) + "-" + x.slice(0, 4) + " " + x.slice(11, 13) + "h" + x.slice(14, 16); };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ loi: "Chỉ nhận POST" }, 405);
  const b = await req.json().catch(() => ({} as any));
  const nguoiGoi = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: u } = await nguoiGoi.auth.getUser();
  if (!u?.user) return json({ loi: "Đăng nhập lại giúp mình nhé" }, 401);
  const uid = u.user.id;
  const { data: laAnhEm } = await nguoiGoi.rpc("la_anh_em");
  if (!laAnhEm) return json({ loi: "Cần đăng nhập Sổ Đỏ và được Trợ lý Vùng duyệt" }, 403);
  const { data: laQl } = await nguoiGoi.rpc("la_quan_ly");
  const db = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false } });
  const coKhoa = !!(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET"));

  try {
    if (b.viec === "trang_thai") {
      const { data: c } = await db.from("drive_khoa").select("email,loi,cap_nhat_luc,refresh_token").eq("id", 1).maybeSingle();
      return json({ ok: true, co_khoa: coKhoa, ket_noi: !!c?.refresh_token, email: c?.email || "", loi: c?.loi || "" });
    }
    if (b.viec === "bat_dau") {
      if (!laQl) return json({ loi: "Chỉ quản lý mới kết nối Google Drive" }, 403);
      if (!coKhoa) return json({ loi: "Chưa cài khoá Google (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) trong Supabase Secrets" });
      const state = crypto.randomUUID();
      await ghiCauHinh(db, "oauth_state", JSON.stringify({ state, uid, luc: Date.now() }));
      const q = new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: veHopLe(b.ve), response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state: "sodo-drive:" + state, login_hint: "sodovungtrungtam@gmail.com" });
      return json({ ok: true, url: "https://accounts.google.com/o/oauth2/v2/auth?" + q });
    }
    if (b.viec === "ket_noi") {
      if (!laQl) return json({ loi: "Chỉ quản lý mới kết nối Google Drive" }, 403);
      let s: any = {}; try { s = JSON.parse(await cauHinh(db, "oauth_state")); } catch { /* rỗng */ }
      const st = String(b.state || "").replace(/^sodo-drive:/, "");
      if (!s.state || s.state !== st || s.uid !== uid || Date.now() - s.luc > 20 * 60000) return json({ loi: "Phiên kết nối đã hết hạn, bấm Kết nối lại nha" });
      const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code: String(b.code || ""), client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), redirect_uri: veHopLe(b.ve), grant_type: "authorization_code" }) });
      const t = await docJson(r);
      if (!t.access_token) return json({ loi: "Google chưa cấp quyền: " + (t.error_description || t.error || r.status) });
      if (!t.refresh_token) return json({ loi: "Google chưa trả khoá dài hạn. Vào myaccount.google.com/permissions gỡ quyền app rồi kết nối lại nha" });
      let email = "";
      try { const a = await g({ acc: t.access_token, email: "" }, "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)"); email = a.user?.emailAddress || ""; } catch { /* bỏ qua */ }
      await db.from("drive_khoa").upsert({ id: 1, refresh_token: t.refresh_token, access_token: t.access_token, het_han_luc: new Date(Date.now() + (Number(t.expires_in) || 3600) * 1000).toISOString(), email, nguoi_ket_noi: uid, loi: null, cap_nhat_luc: new Date().toISOString() });
      await ghiCauHinh(db, "oauth_state", "");
      return json({ ok: true, email });
    }

    const t = await layKhoa(db);
    if (!t) return json({ loi: "Google Drive của Sổ Đỏ chưa được kết nối. Quản lý vào Kết nối hệ thống bấm Kết nối Google Drive nha", chua_ket_noi: true });

    if (b.viec === "mo") {
      const loai = String(b.loai || "");
      if (!LOAI[loai]) return json({ loi: "Loại hình không hợp lệ" }, 400);
      const size = Number(b.size) || 0, type = String(b.type || "image/jpeg").slice(0, 80);
      if (!size || size > 200 * 1024 * 1024) return json({ loi: "Tệp tối đa 200MB nha" });
      if (!/^(image|video)\//.test(type)) return json({ loi: "Chỉ nhận hình hoặc video" });
      const tm = await thuMucLoai(db, t, loai);
      const { data: ng } = await db.from("nguoi_dung").select("ho_ten,gmail").eq("id", uid).maybeSingle();
      const duoi = type.startsWith("video") ? "mp4" : (type.split("/")[1] || "jpg").replace("jpeg", "jpg").slice(0, 5);
      const ten = `${LOAI[loai]} · ${String(b.ten || "").slice(0, 60)} · ${ng?.ho_ten || ng?.gmail || "Anh em"} · ${ngayGio()} · ${crypto.randomUUID().slice(0, 4)}.${duoi}`.replace(/[\/\\]/g, "-").replace(/ ·  · /g, " · ");
      const r = await fetch(`${UP}?uploadType=resumable&fields=id`, { method: "POST",
        headers: { Authorization: "Bearer " + t.acc, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(size), Origin: APP_ORIGIN },
        body: JSON.stringify({ name: ten, parents: [tm], appProperties: { sodo_loai: loai, sodo_nguoi: uid } }) });
      const up = r.headers.get("location");
      if (!up) { const j = await docJson(r); throw new Error("Google Drive: " + (j?.error?.message || j?.raw || r.status)); }
      return json({ ok: true, upload_url: up });
    }
    if (b.viec === "xong") {
      const loai = String(b.loai || "");
      if (!LOAI[loai]) return json({ loi: "Loại hình không hợp lệ" }, 400);
      const fid = String(b.file_id || "").replace(/[^A-Za-z0-9_-]/g, "");
      if (!fid) return json({ loi: "Thiếu mã tệp" }, 400);
      const tm = await thuMucLoai(db, t, loai);
      const f = await g(t, `${DRV}/${fid}?fields=id,parents,mimeType,size,appProperties`);
      if (!(f.parents || []).includes(tm) || f.appProperties?.sodo_nguoi !== uid) return json({ loi: "Tệp này không phải của bạn trong thư mục app" }, 403);
      await g(t, `${DRV}/${fid}/permissions?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) });
      const { error } = await db.from("tep_drive").upsert({ file_id: fid, loai, mime: f.mimeType || null, kich_thuoc: Number(f.size) || null, nguoi_id: uid });
      if (error) throw error;
      return json({ ok: true, file_id: fid });
    }
    if (b.viec === "bo") {
      const ids: string[] = (Array.isArray(b.file_ids) ? b.file_ids : []).map((x: unknown) => String(x).replace(/[^A-Za-z0-9_-]/g, "")).filter(Boolean).slice(0, 50);
      const { data: rows } = await db.from("tep_drive").select("*").in("file_id", ids.length ? ids : ["-"]);
      let bo = 0;
      for (const x of rows || []) {
        if (!laQl && x.nguoi_id !== uid) continue;
        try { await g(t, `${DRV}/${x.file_id}?fields=id`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) }); } catch { /* đã xoá */ }
        await db.from("tep_drive").delete().eq("file_id", x.file_id); bo++;
      }
      return json({ ok: true, bo });
    }
    if (b.viec === "dung_luong") {
      if (!laQl) return json({ loi: "Chỉ quản lý" }, 403);
      const a = await g(t, "https://www.googleapis.com/drive/v3/about?fields=storageQuota,user(emailAddress)");
      const { data: s } = await db.from("tep_drive").select("kich_thuoc");
      const app = (s || []).reduce((n: number, x: any) => n + (Number(x.kich_thuoc) || 0), 0);
      return json({ ok: true, email: a.user?.emailAddress || t.email, quota: a.storageQuota || {}, app, so_tep: (s || []).length });
    }
  } catch (e) {
    const m = String((e as Error)?.message || e).slice(0, 300);
    console.warn("[luu-drive]", b.viec, m);
    return json({ loi: m });
  }
  return json({ loi: "Việc không hợp lệ" }, 400);
});
