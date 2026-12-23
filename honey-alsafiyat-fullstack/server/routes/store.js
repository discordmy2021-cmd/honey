import { Router } from "express";
import { mapProductRow, publicSettings, getSettings } from "../db.js";
import { sendAdminContactNotification } from "../email.js";
import { getAuthUser, isValidEmail, normalizeEmail, normalizePhone, rateLimit, isLiveEmailConfigured } from "../security.js";

export function createStoreRouter(db) {
  const router = Router();

  router.get("/bootstrap", (_req, res) => {
    const categories = db
      .prepare(
        `SELECT id, name, short, description AS desc, icon, color, bg
         FROM categories ORDER BY sort_order ASC, id ASC`
      )
      .all();
    const products = db
      .prepare(
        `SELECT * FROM products WHERE active = 1 ORDER BY sort_order ASC, created_at DESC`
      )
      .all()
      .map(mapProductRow);
    const settings = publicSettings(db);
    res.json({
      categories,
      products,
      settings,
      emailLive: isLiveEmailConfigured(),
    });
  });

  router.get("/products/:id", (req, res) => {
    const row = db
      .prepare("SELECT * FROM products WHERE id = ? AND active = 1")
      .get(req.params.id);
    if (!row) return res.status(404).json({ error: "المنتج غير موجود" });
    res.json({ product: mapProductRow(row) });
  });

  router.post(
    "/contact",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 12 }),
    async (req, res) => {
      const authUser = getAuthUser(db, req);
      const name = String(req.body?.name ?? authUser?.name ?? "").trim();
      const email = normalizeEmail(req.body?.email ?? authUser?.email);
      const phone = normalizePhone(req.body?.phone ?? authUser?.phone ?? "");
      const topic = String(req.body?.topic ?? "استفسار عن منتج").trim().slice(0, 80);
      const message = String(req.body?.message ?? "").trim();

      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ error: "يرجى إدخال الاسم الكامل" });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "يرجى إدخال بريد إلكتروني صحيح لنتمكن من الرد عليك" });
      }
      if (message.length < 5 || message.length > 3000) {
        return res.status(400).json({ error: "يرجى كتابة رسالتك (5 أحرف على الأقل)" });
      }

      const info = db
        .prepare(
          `INSERT INTO contact_messages (user_id, name, email, phone, topic, message)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(authUser?.id ?? null, name, email, phone, topic, message);

      const settings = getSettings(db);
      await sendAdminContactNotification(db, settings, { name, email, phone, topic, message }).catch(() => null);

      res.status(201).json({
        id: info.lastInsertRowid,
        message: "تم استلام رسالتك بنجاح! سنرد عليك عبر البريد الإلكتروني بأقرب وقت.",
      });
    }
  );

  return router;
}
