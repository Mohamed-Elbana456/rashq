// دالة اختيارية لتحويل شات الموقع لـ AI حقيقي (Gemini مجاني).
// خطوات التشغيل:
//   1) هات مفتاح مجاني من https://aistudio.google.com/apikey
//   2) Supabase Dashboard > Edge Functions > Secrets: أضف GEMINI_API_KEY
//   3) انشر الدالة باسم ai-chat (Deploy a new function > Via Editor والصق هذا الملف)
//   4) في assets/js/config.js غيّر aiFunction إلى "ai-chat"
// من غير الخطوات دي الموقع شغال عادي: الشات بيرد من قاعدة المعرفة المدمجة
// وبيحوّل على خدمة العملاء على واتساب.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const { message, history } = await req.json();
    const key = Deno.env.get("GEMINI_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ reply: "" }), {
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    }

    const sys = [
      "أنت مساعد خدمة عملاء في موقع رشق لخدمات السوشيال ميديا (متابعين، لايكات، مشاهدات) وشحن الألعاب.",
      "اتكلم بالعامية المصرية، باختصار ووضوح، وبدون وعود مش مضمونة.",
      "لو المشكلة محتاجة تدخل بشري أو العميل زعلان، قوله يضغط زر «كلّم خدمة العملاء» على واتساب.",
      "ماتخترعش أرقام أسعار أو مواعيد؛ لو مش متأكد قول إنه يشوف صفحة الخدمة أو يكلم خدمة العملاء.",
    ].join(" ");

    const contents = [];
    for (const h of (history || []).slice(-8)) {
      contents.push({ role: h.role === "user" ? "user" : "model", parts: [{ text: String(h.content || "") }] });
    }
    contents.push({ role: "user", parts: [{ text: String(message || "") }] });

    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + key,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents,
          generationConfig: { temperature: 0.6, maxOutputTokens: 400 },
        }),
      },
    );
    const data = await r.json();
    const reply = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("\n") || "";
    return new Response(JSON.stringify({ reply }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ reply: "", error: String(e) }), {
      status: 200,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
});
