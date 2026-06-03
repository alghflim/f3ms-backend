# f3ms Backend

Backend خاص بمشروع f3ms — مساعد ذكاء اصطناعي للألعاب.

## الـ Endpoints

| Method | Path | الوصف |
|--------|------|-------|
| POST | `/api/chat` | إرسال رسالة (نص أو نص + صورة) |
| DELETE | `/api/chat/:sessionId` | مسح تاريخ جلسة |
| GET | `/api/chat/:sessionId` | جلب تاريخ جلسة |
| GET | `/api/health` | فحص الخادم |

## POST /api/chat

يقبل `multipart/form-data`:

| الحقل | النوع | مطلوب |
|-------|-------|--------|
| `message` | string | ✅ |
| `sessionId` | string | ✅ |
| `image` | file (صورة) | ❌ اختياري |

**الرد:**
```json
{ "message": "رد الـ AI هنا" }
```

## التشغيل محلياً

```bash
npm install
cp .env.example .env
# ضع OPENAI_API_KEY في ملف .env
npm run dev
```

السيرفر يشتغل على: `http://localhost:3001`

## النشر على Vercel

```bash
npm install -g vercel
vercel
```

ثم أضف متغير البيئة في لوحة Vercel:
- `OPENAI_API_KEY` = مفتاحك من platform.openai.com

## الاستخدام من React

```javascript
// إرسال رسالة نصية
const res = await fetch("https://YOUR-BACKEND.vercel.app/api/chat", {
  method: "POST",
  body: (() => {
    const fd = new FormData();
    fd.append("message", "أفضل بناية في Fortnite؟");
    fd.append("sessionId", "user-session-123");
    return fd;
  })(),
});
const data = await res.json();
console.log(data.message);

// إرسال رسالة مع صورة
const fd = new FormData();
fd.append("message", "وش ترى في هالصورة؟");
fd.append("sessionId", "user-session-123");
fd.append("image", imageFile); // File object
const res2 = await fetch("https://YOUR-BACKEND.vercel.app/api/chat", {
  method: "POST",
  body: fd,
});

// مسح تاريخ المحادثة
await fetch("https://YOUR-BACKEND.vercel.app/api/chat/user-session-123", {
  method: "DELETE",
});
```

## ملاحظة عن التاريخ

Vercel Serverless Functions لا تحتفظ بالذاكرة بين الطلبات على المدى البعيد.
لتاريخ دائم استخدم Redis (Upstash مجاني) أو قاعدة بيانات خارجية.
