// @ts-nocheck
// AI dự phòng Groq, chép từ trạm dtk-tim-nha (mỗi trạm Supabase đóng gói riêng).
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
export async function goiGroq(payload, opt = {}) {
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
