// Kho bài học của Trợ lý AI: đọc tệp .zip Admin nạp, và tìm mục liên quan tới câu hỏi.
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";

export type Doan = { bai: string; muc: string; nd: string; _k?: string; _t?: string };
export type Kho = { muc_luc: string; thuat_ngu: string; mau_cau: string; doan: Doan[] };

const DAI_MUC = 6000; // mục dài hơn thì cắt theo đoạn, để một mục không chiếm hết chỗ

function catDoan(nd: string): string[] {
  if (nd.length <= DAI_MUC) return [nd];
  const ra: string[] = [];
  let dang = "";
  for (const dong of nd.split("\n")) {
    if (dang && dang.length + dong.length > DAI_MUC) { ra.push(dang); dang = ""; }
    dang += (dang ? "\n" : "") + dong;
  }
  if (dang.trim()) ra.push(dang);
  return ra;
}

// Mỗi bài là một tệp trong bai-hoc/, chia mục theo tiêu đề "###"
export function tachBai(chu: string): Doan[] {
  const dong = chu.replace(/\r/g, "").split("\n");
  const bai = (dong.find((d) => /^# /.test(d)) || "Bài học").replace(/^# /, "").trim();
  const ra: Doan[] = [];
  let muc = "Giới thiệu", gom: string[] = [];
  const chot = () => {
    const nd = gom.join("\n").trim();
    if (nd) catDoan(nd).forEach((x, i) => ra.push({ bai, muc: muc + (i ? ` (tiếp ${i + 1})` : ""), nd: x }));
    gom = [];
  };
  for (const d of dong) {
    if (/^# /.test(d)) continue;
    if (/^#{2,3} /.test(d)) { chot(); muc = d.replace(/^#+ /, "").trim(); } else gom.push(d);
  }
  chot();
  return ra;
}

export function docZip(tep: Uint8Array): Kho & { so_bai: number } {
  let so = 0;
  const ds = unzipSync(tep, {
    filter: (f) => /(^|\/)(bai-hoc\/[^/]+|muc-luc-chu-de|thuat-ngu|mau-cau)\.md$/i.test(f.name) && f.originalSize < 1e6 && ++so <= 300,
  });
  const doc = (duoi: string) => { const k = Object.keys(ds).find((n) => n.endsWith(duoi)); return k ? strFromU8(ds[k]).trim() : ""; };
  const bai = Object.keys(ds).filter((n) => /(^|\/)bai-hoc\//.test(n)).sort();
  if (!bai.length) throw new Error("Trong tệp zip không thấy thư mục bai-hoc với các bài .md");
  return {
    muc_luc: doc("muc-luc-chu-de.md"), thuat_ngu: doc("thuat-ngu.md"), mau_cau: doc("mau-cau.md"),
    doan: bai.flatMap((n) => tachBai(strFromU8(ds[n]))), so_bai: bai.length,
  };
}

// ---- Tìm mục liên quan (không dấu, theo từ và cụm 2 từ; từ càng hiếm càng nặng ký) ----
const boDau = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase();
const tachTu = (s: string) => boDau(s).split(/[^a-z0-9]+/).filter(Boolean);
const BO = new Set(("la cua va co cho khong thi ma nhu nao gi sao the nay do minh em anh chi ban toi duoc mot nhung cac voi khi neu " +
  "de tu trong ra vao lai con cung rat qua da se dang bi hay nhe nha a oi ah vay hoi lam").split(" "));

export function chuanBi(kho: Kho): Kho {
  for (const d of kho.doan) {
    d._k = " " + tachTu(d.bai + " " + d.muc + " " + d.nd).join(" ") + " ";
    d._t = " " + tachTu(d.muc).join(" ") + " ";
  }
  return kho;
}

export function timDoan(kho: Kho, cau: string, toiDa: number, toiDaChu: number): Doan[] {
  const w = tachTu(cau);
  const khoa = new Map<string, number>();
  for (const x of w) if (x.length > 1 && !BO.has(x)) khoa.set(` ${x} `, 1);
  for (let i = 0; i + 1 < w.length; i++) if (!BO.has(w[i]) || !BO.has(w[i + 1])) khoa.set(` ${w[i]} ${w[i + 1]} `, 2.5);
  const nang = [...khoa].map(([t, he]) => {
    const c = kho.doan.filter((d) => d._k!.includes(t)).length;
    return [t, c ? he * Math.log(1 + kho.doan.length / c) : 0] as const;
  }).filter(([, n]) => n > 0);
  const diem = kho.doan
    .map((d) => ({ d, s: nang.reduce((a, [t, n]) => a + (d._k!.includes(t) ? n : 0) + (d._t!.includes(t) ? n * 1.3 : 0), 0) }))
    .filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const ra: Doan[] = [];
  let dai = 0;
  for (const { d } of diem) {
    if (ra.length >= toiDa) break;
    if (dai + d.nd.length > toiDaChu) continue;
    ra.push(d); dai += d.nd.length;
  }
  return ra;
}
