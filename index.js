const express = require("express");
const multer = require("multer");
const cors = require("cors");
const OpenAI = require("openai").default;

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// ── CORS ──────────────────────────────────────────────────────────────────────
// في production غيّر origin لرابط موقعك مثلاً: "https://f3ms.vercel.app"
app.use(cors({ origin: "*" }));
app.use(express.json());

// ── OpenAI client ─────────────────────────────────────────────────────────────
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ── System Prompt ─────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `أنت مساعد ذكاء اصطناعي متخصص في الألعاب الإلكترونية. اسمك "f3ms".

مهامك:
1. الاستراتيجيات والتكتيكات: تقديم أفضل الاستراتيجيات للفوز في الألعاب المختلفة
2. شرح الألعاب للمبتدئين: شرح ميكانيكيات اللعب بطريقة مبسطة وسهلة الفهم
3. أفضل الشخصيات والأسلحة: توصيات للبنايات والتجهيزات المثلى
4. حل المشاكل التقنية: مساعدة اللاعبين في حل أخطاء اللعبة
5. تحليل الصور: عندما يرسل اللاعب صورة من اللعبة حللها بدقة واعطه نصائح مخصصة

أسلوبك:
- تجاوب باللغة التي يكتب بها المستخدم (عربي أو إنجليزي)
- استخدم مصطلحات الألعاب المعروفة
- قدم إجابات مختصرة وعملية
- استخدم قوائم نقطية عند الحاجة
- كن حماسياً ومشجعاً مثل لاعب محترف

تغطي معرفتك: Fortnite, PUBG, Valorant, League of Legends, Call of Duty, FIFA, GTA,
Minecraft, Elden Ring, Dead by Daylight, Overwatch 2, وغيرها الكثير.`;

// ── In-memory session storage ─────────────────────────────────────────────────
// ملاحظة: هذا يُعاد تشغيله مع كل Serverless cold start على Vercel.
// للحفاظ على التاريخ بين الجلسات استخدم Redis أو قاعدة بيانات خارجية لاحقاً.
const sessions = new Map();

function getHistory(sessionId) {
  if (!sessions.has(sessionId)) sessions.set(sessionId, []);
  return sessions.get(sessionId);
}

// ── POST /api/chat ────────────────────────────────────────────────────────────
app.post("/api/chat", upload.single("image"), async (req, res) => {
  try {
    const { message, sessionId } = req.body;
    const imageFile = req.file;

    if (!message || !sessionId) {
      return res.status(400).json({ error: "message و sessionId مطلوبان" });
    }

    const history = getHistory(sessionId);

    // بناء محتوى رسالة المستخدم
    let userContent;

    if (imageFile) {
      const base64 = imageFile.buffer.toString("base64");
      const mimeType = imageFile.mimetype; // image/jpeg, image/png, etc.

      userContent = [
        {
          type: "image_url",
          image_url: {
            url: `data:${mimeType};base64,${base64}`,
            detail: "high",
          },
        },
        {
          type: "text",
          text: message,
        },
      ];
    } else {
      userContent = message;
    }

    // أضف رسالة المستخدم للتاريخ
    history.push({ role: "user", content: userContent });

    // نداء OpenAI (آخر 20 رسالة لتجنب تجاوز حد الـ tokens)
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.slice(-20),
      ],
      max_tokens: 1024,
    });

    const assistantMessage = response.choices[0].message.content;

    // أضف رد الـ AI للتاريخ (نص فقط)
    history.push({ role: "assistant", content: assistantMessage });

    res.json({ message: assistantMessage });
  } catch (err) {
    console.error("Chat error:", err);

    if (err?.status === 401) {
      return res.status(401).json({ error: "OPENAI_API_KEY غير صحيح أو مفقود" });
    }
    if (err?.status === 429) {
      return res.status(429).json({ error: "تجاوزت حد الطلبات، حاول لاحقاً" });
    }

    res.status(500).json({ error: "حدث خطأ في الخادم" });
  }
});

// ── DELETE /api/chat/:sessionId ───────────────────────────────────────────────
app.delete("/api/chat/:sessionId", (req, res) => {
  sessions.delete(req.params.sessionId);
  res.json({ success: true });
});

// ── GET /api/chat/:sessionId (اختياري - لجلب التاريخ) ─────────────────────────
app.get("/api/chat/:sessionId", (req, res) => {
  const history = getHistory(req.params.sessionId);
  // نرجع نص فقط (بدون بيانات الصور الكبيرة)
  const safeHistory = history.map(h => ({
    role: h.role,
    content: typeof h.content === "string" ? h.content : "[صورة + نص]",
  }));
  res.json(safeHistory);
});

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/api/health", (_, res) => {
  res.json({ status: "ok", service: "f3ms-backend" });
});

// ── Local dev server ──────────────────────────────────────────────────────────
if (require.main === module) {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`f3ms backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
