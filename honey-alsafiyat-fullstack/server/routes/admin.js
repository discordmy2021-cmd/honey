import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Router } from "express";
import multer from "multer";
import { ROOT_DIR, getSettings, mapOrderRow, mapProductRow } from "../db.js";
import {
  sendOrderStatusUpdateEmail,
  sendContactReplyEmail,
  sendEmail,
  ORDER_STATUS_META,
} from "../email.js";
import {
  requireAuth,
  requireAdmin,
  roundMoney,
  sanitizeImageUrl,
  isValidEmail,
  normalizeEmail,
  csvCell,
  isLiveEmailConfigured,
  publicUser,
  escapeHtml,
} from "../security.js";

const VALID_STATUSES = ["pending", "confirmed", "preparing", "shipping", "delivered", "cancelled"];
const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

function hasValidImageMagic(buf, mime) {
  if (!buf || buf.length < 12) return false;
  if (mime === "image/jpeg") return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === "image/png") return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mime === "image/webp") {
    return buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}

function makeProductId(db, name) {
  const ascii = String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  const base = ascii || "prod";
  for (let i = 0; i < 10; i++) {
    const candidate = `${base}-${crypto.randomBytes(3).toString("hex")}`;
    if (!db.prepare("SELECT 1 FROM products WHERE id = ?").get(candidate)) return candidate;
  }
  return `prod-${Date.now()}`;
}

export function createAdminRouter(db, { uploadsDir }) {
  const router = Router();
  router.use(requireAuth(db), requireAdmin);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  // Dashboard stats
  router.get("/stats", (_req, res) => {
    const rev = db
      .prepare("SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status != 'cancelled'")
      .get().s;
    const totalOrders = db.prepare("SELECT COUNT(*) AS c FROM orders").get().c;
    const pendingOrders = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE status = 'pending'").get().c;
    const activeOrders = db
      .prepare("SELECT COUNT(*) AS c FROM orders WHERE status IN ('pending','confirmed','preparing','shipping')")
      .get().c;
    const deliveredOrders = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE status = 'delivered'").get().c;
    const totalProducts = db.prepare("SELECT COUNT(*) AS c FROM products").get().c;
    const outOfStock = db.prepare("SELECT COUNT(*) AS c FROM products WHERE in_stock = 0").get().c;
    const totalCustomers = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'").get().c;
    const verifiedCustomers = db
      .prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer' AND email_verified = 1")
      .get().c;
    const unreadMessages = db
      .prepare("SELECT COUNT(*) AS c FROM contact_messages WHERE status = 'unread'")
      .get().c;
    const recentOrders = db
      .prepare("SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 6")
      .all()
      .map((r) => mapOrderRow(db, r));

    res.json({
      revenue: roundMoney(rev),
      totalOrders,
      pendingOrders,
      activeOrders,
      deliveredOrders,
      totalProducts,
      outOfStock,
      totalCustomers,
      verifiedCustomers,
      unreadMessages,
      emailLive: isLiveEmailConfigured(),
      emailFrom: process.env.EMAIL_FROM || "عسل ومناحل صفو الصافيات <orders@honeyalsafiyat.com>",
      recentOrders,
    });
  });

  // ---------------- ORDERS ----------------
  router.get("/orders", (req, res) => {
    const status = String(req.query.status || "all");
    const payment = String(req.query.payment || "all");
    const q = String(req.query.q || "").trim().toLowerCase();

    const where = [];
    const params = [];
    if (status !== "all" && VALID_STATUSES.includes(status)) {
      where.push("status = ?");
      params.push(status);
    }
    if (payment === "cod" || payment === "cliq") {
      where.push("payment_method = ?");
      params.push(payment);
    }
    if (q) {
      where.push("(LOWER(id) LIKE ? OR LOWER(customer_name) LIKE ? OR LOWER(customer_email) LIKE ? OR phone LIKE ?)");
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    const sql = `SELECT * FROM orders ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY created_at DESC, id DESC`;
    const rows = db.prepare(sql).all(...params);
    res.json({ orders: rows.map((r) => mapOrderRow(db, r)) });
  });

  router.get("/orders/export.csv", (_req, res) => {
    const rows = db.prepare("SELECT * FROM orders ORDER BY created_at DESC, id DESC").all();
    const header = [
      "رقم الطلب", "التاريخ", "الاسم", "البريد الإلكتروني", "الهاتف",
      "المحافظة", "العنوان", "المنتجات", "طريقة الدفع", "حالة الدفع",
      "الحالة", "المجموع الفرعي", "التوصيل", "الإجمالي", "ملاحظات",
    ];
    const lines = [header.map(csvCell).join(",")];
    for (const r of rows) {
      const items = db
        .prepare("SELECT name, size_label, qty FROM order_items WHERE order_id = ?")
        .all(r.id)
        .map((i) => `${i.name}${i.size_label ? ` (${i.size_label})` : ""} x${i.qty}`)
        .join(" | ");
      lines.push(
        [
          r.id,
          r.created_at,
          r.customer_name,
          r.customer_email,
          r.phone,
          r.governorate,
          r.address,
          items,
          r.payment_method === "cliq" ? "CliQ" : "عند الاستلام",
          r.payment_status === "paid" ? "مدفوع" : "غير مدفوع",
          ORDER_STATUS_META[r.status]?.label || r.status,
          r.subtotal,
          r.shipping,
          r.total,
          r.notes,
        ]
          .map(csvCell)
          .join(",")
      );
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="orders-alsafiyat.csv"');
    res.send("\uFEFF" + lines.join("\n"));
  });

  router.patch("/orders/:id", async (req, res) => {
    const existing = db.prepare("SELECT * FROM orders WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "الطلب غير موجود" });

    const nextStatus = req.body?.status ? String(req.body.status) : existing.status;
    const nextPaymentStatus = req.body?.paymentStatus ? String(req.body.paymentStatus) : existing.payment_status;
    const note = String(req.body?.note ?? "").trim().slice(0, 1500);
    const shouldEmail = Boolean(req.body?.sendEmail);

    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: "حالة الطلب غير صالحة" });
    }
    if (nextPaymentStatus !== "paid" && nextPaymentStatus !== "unpaid") {
      return res.status(400).json({ error: "حالة الدفع غير صالحة" });
    }

    const statusChanged = nextStatus !== existing.status;
    const paymentChanged = nextPaymentStatus !== existing.payment_status;

    db.prepare(
      `UPDATE orders SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(nextStatus, nextPaymentStatus, existing.id);

    const updatedRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(existing.id);
    const orderForEmail = mapOrderRow(db, updatedRow);

    let emailResult = null;
    if (shouldEmail) {
      const settings = getSettings(db);
      emailResult = await sendOrderStatusUpdateEmail(db, settings, orderForEmail, {
        status: nextStatus,
        note,
        paymentStatus: nextPaymentStatus,
      });
    }

    if (statusChanged || note || shouldEmail || paymentChanged) {
      const defaultNote =
        note ||
        (paymentChanged && !statusChanged
          ? nextPaymentStatus === "paid"
            ? "تم تأكيد استلام الدفع."
            : "تم تحديث حالة الدفع إلى غير مدفوع."
          : ORDER_STATUS_META[nextStatus]?.desc || "");
      db.prepare(
        `INSERT INTO order_status_history (order_id, status, note, email_sent, updated_by)
         VALUES (?, ?, ?, ?, ?)`
      ).run(existing.id, nextStatus, defaultNote, emailResult?.ok ? 1 : 0, req.user.name);
    }

    const finalOrder = mapOrderRow(db, db.prepare("SELECT * FROM orders WHERE id = ?").get(existing.id));
    res.json({
      order: finalOrder,
      emailResult,
      message:
        emailResult?.mode === "sent"
          ? "تم تحديث الطلب وإرسال الإيميل للعميل بنجاح"
          : emailResult?.mode === "preview"
            ? "تم تحديث الطلب وحفظ الإيميل في سجل المعاينة (أضف مفتاح Resend للإرسال الفعلي)"
            : emailResult?.mode === "failed"
              ? `تم تحديث الطلب لكن فشل إرسال الإيميل: ${emailResult.error}`
              : "تم تحديث الطلب بنجاح",
    });
  });

  router.delete("/orders/:id", (req, res) => {
    const info = db.prepare("DELETE FROM orders WHERE id = ?").run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: "الطلب غير موجود" });
    res.json({ ok: true, message: "تم حذف الطلب" });
  });

  // ---------------- PRODUCTS ----------------
  router.get("/products", (_req, res) => {
    const rows = db.prepare("SELECT * FROM products ORDER BY sort_order ASC, created_at DESC").all();
    res.json({ products: rows.map(mapProductRow) });
  });

  router.get("/gallery", (_req, res) => {
    const pubImages = path.join(ROOT_DIR, "public", "images");
    const distImages = path.join(ROOT_DIR, "dist", "images");
    const bundledDir = fs.existsSync(pubImages) ? pubImages : distImages;
    const list = [];
    if (fs.existsSync(bundledDir)) {
      for (const f of fs.readdirSync(bundledDir).sort()) {
        if (/\.(jpe?g|png|webp)$/i.test(f)) list.push(`/images/${f}`);
      }
    }
    if (fs.existsSync(uploadsDir)) {
      for (const f of fs.readdirSync(uploadsDir).sort().reverse()) {
        if (/\.(jpe?g|png|webp)$/i.test(f)) list.push(`/uploads/${f}`);
      }
    }
    res.json({ images: list });
  });

  router.post("/upload", upload.single("image"), (req, res) => {
    if (!req.file) return res.status(400).json({ error: "يرجى اختيار صورة" });
    const ext = MIME_TO_EXT[req.file.mimetype];
    if (!ext || !hasValidImageMagic(req.file.buffer, req.file.mimetype)) {
      return res.status(400).json({ error: "صيغة الصورة غير مدعومة (المسموح: JPG, PNG, WebP)" });
    }
    const filename = `${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), req.file.buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  function parseProductPayload(body, isUpdate = false) {
    const name = String(body?.name ?? "").trim();
    const category = String(body?.category ?? "honey").trim();
    const image = sanitizeImageUrl(body?.image);
    const desc = String(body?.desc ?? "").trim().slice(0, 2000);
    const benefits = Array.isArray(body?.benefits)
      ? body.benefits.map((b) => String(b).trim()).filter(Boolean).slice(0, 12)
      : String(body?.benefits ?? "")
          .split("\n")
          .map((b) => b.trim())
          .filter(Boolean)
          .slice(0, 12);

    const hasSizes = Boolean(body?.hasSizes);
    let sizes = null;
    let price = roundMoney(Number(body?.price ?? 0));
    let oldPrice = body?.oldPrice !== undefined && body?.oldPrice !== "" && body?.oldPrice !== null
      ? roundMoney(Number(body.oldPrice))
      : null;
    let unit = body?.unit ? String(body.unit).trim().slice(0, 40) : null;

    if (!isUpdate || body?.name !== undefined) {
      if (name.length < 2 || name.length > 140) return { error: "يرجى إدخال اسم المنتج" };
    }
    if (!["honey", "food", "health", "care"].includes(category)) {
      return { error: "القسم غير صالح" };
    }
    if (!image) return { error: "يرجى اختيار أو رفع صورة صالحة للمنتج" };

    if (hasSizes) {
      const rawSizes = Array.isArray(body?.sizes) ? body.sizes : [];
      const cleaned = [];
      for (const s of rawSizes) {
        const label = String(s?.label ?? "").trim().slice(0, 40);
        const sPrice = roundMoney(Number(s?.price ?? 0));
        const grams = Math.max(0, Math.floor(Number(s?.grams ?? 0)));
        const sOld = s?.oldPrice !== undefined && s?.oldPrice !== "" && s?.oldPrice !== null
          ? roundMoney(Number(s.oldPrice))
          : undefined;
        if (!label || !Number.isFinite(sPrice) || sPrice <= 0) {
          return { error: "يرجى التأكد من اسم وسعر كل حجم (أكبر من صفر)" };
        }
        cleaned.push(sOld && sOld > sPrice ? { label, grams, price: sPrice, oldPrice: sOld } : { label, grams, price: sPrice });
      }
      if (cleaned.length === 0) return { error: "أضف حجماً واحداً على الأقل أو اختر «حجم واحد»" };
      sizes = cleaned;
      price = Math.min(...cleaned.map((s) => s.price));
      oldPrice = null;
      unit = null;
    } else {
      if (!Number.isFinite(price) || price <= 0) return { error: "يرجى إدخال سعر صحيح أكبر من صفر" };
      if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice <= price)) oldPrice = null;
      unit = unit || "قطعة";
    }

    const badge = body?.badge ? String(body.badge).trim().slice(0, 30) : null;
    const badgeColor = body?.badgeColor ? String(body.badgeColor).trim().slice(0, 40) : "bg-amber-500";
    const featured = body?.featured ? 1 : 0;
    const bestSeller = body?.bestSeller ? 1 : 0;
    const inStock = body?.inStock === false ? 0 : 1;
    const active = body?.active === false ? 0 : 1;

    return { name, category, image, desc, benefits, sizes, price, oldPrice, unit, badge, badgeColor, featured, bestSeller, inStock, active };
  }

  router.post("/products", (req, res) => {
    const parsed = parseProductPayload(req.body, false);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const id = makeProductId(db, parsed.name);
    const maxSort = db.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM products").get().m;
    db.prepare(
      `INSERT INTO products (
        id, name, category, image, description, benefits_json, sizes_json,
        price, old_price, unit, rating, reviews, badge, badge_color,
        featured, best_seller, in_stock, active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.0, 0, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      parsed.name,
      parsed.category,
      parsed.image,
      parsed.desc,
      JSON.stringify(parsed.benefits),
      parsed.sizes ? JSON.stringify(parsed.sizes) : null,
      parsed.price,
      parsed.oldPrice,
      parsed.unit,
      parsed.badge,
      parsed.badge ? parsed.badgeColor : null,
      parsed.featured,
      parsed.bestSeller,
      parsed.inStock,
      parsed.active,
      maxSort + 1
    );
    const created = mapProductRow(db.prepare("SELECT * FROM products WHERE id = ?").get(id));
    res.status(201).json({ product: created, message: "تمت إضافة المنتج بنجاح" });
  });

  router.put("/products/:id", (req, res) => {
    const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "المنتج غير موجود" });
    const parsed = parseProductPayload(req.body, true);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    db.prepare(
      `UPDATE products SET
        name = ?, category = ?, image = ?, description = ?, benefits_json = ?, sizes_json = ?,
        price = ?, old_price = ?, unit = ?, badge = ?, badge_color = ?,
        featured = ?, best_seller = ?, in_stock = ?, active = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      parsed.name,
      parsed.category,
      parsed.image,
      parsed.desc,
      JSON.stringify(parsed.benefits),
      parsed.sizes ? JSON.stringify(parsed.sizes) : null,
      parsed.price,
      parsed.oldPrice,
      parsed.unit,
      parsed.badge,
      parsed.badge ? parsed.badgeColor : null,
      parsed.featured,
      parsed.bestSeller,
      parsed.inStock,
      parsed.active,
      existing.id
    );
    const updated = mapProductRow(db.prepare("SELECT * FROM products WHERE id = ?").get(existing.id));
    res.json({ product: updated, message: "تم حفظ تعديلات المنتج" });
  });

  router.patch("/products/:id/flags", (req, res) => {
    const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "المنتج غير موجود" });
    const inStock = req.body?.inStock !== undefined ? (req.body.inStock ? 1 : 0) : existing.in_stock;
    const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;
    const featured = req.body?.featured !== undefined ? (req.body.featured ? 1 : 0) : existing.featured;
    const bestSeller = req.body?.bestSeller !== undefined ? (req.body.bestSeller ? 1 : 0) : existing.best_seller;
    db.prepare(
      "UPDATE products SET in_stock = ?, active = ?, featured = ?, best_seller = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(inStock, active, featured, bestSeller, existing.id);
    res.json({ product: mapProductRow(db.prepare("SELECT * FROM products WHERE id = ?").get(existing.id)) });
  });

  router.delete("/products/:id", (req, res) => {
    const info = db.prepare("DELETE FROM products WHERE id = ?").run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: "المنتج غير موجود" });
    res.json({ ok: true, message: "تم حذف المنتج" });
  });

  // ---------------- CUSTOMERS ----------------
  router.get("/customers", (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase();
    const where = ["u.role = 'customer'"];
    const params = [];
    if (q) {
      where.push("(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR u.phone LIKE ?)");
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    const rows = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.governorate, u.address,
                u.email_verified AS emailVerified, u.created_at AS createdAt,
                COUNT(o.id) AS ordersCount,
                COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS totalSpent
         FROM users u
         LEFT JOIN orders o ON o.user_id = u.id
         WHERE ${where.join(" AND ")}
         GROUP BY u.id
         ORDER BY u.created_at DESC`
      )
      .all(...params)
      .map((r) => ({ ...r, emailVerified: Boolean(r.emailVerified), totalSpent: roundMoney(r.totalSpent) }));
    res.json({ customers: rows });
  });

  router.patch("/customers/:id/verify", (req, res) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'customer'").get(req.params.id);
    if (!user) return res.status(404).json({ error: "العميل غير موجود" });
    const verified = req.body?.verified ? 1 : 0;
    db.prepare("UPDATE users SET email_verified = ? WHERE id = ?").run(verified, user.id);
    res.json({ ok: true, emailVerified: Boolean(verified) });
  });

  // ---------------- CONTACT MESSAGES ----------------
  router.get("/messages", (_req, res) => {
    const rows = db.prepare("SELECT * FROM contact_messages ORDER BY created_at DESC, id DESC").all();
    res.json({ messages: rows });
  });

  router.patch("/messages/:id/read", (req, res) => {
    const row = db.prepare("SELECT * FROM contact_messages WHERE id = ?").get(req.params.id);
    if (!row) return res.status(404).json({ error: "الرسالة غير موجودة" });
    if (row.status === "unread") {
      db.prepare("UPDATE contact_messages SET status = 'read' WHERE id = ?").run(row.id);
    }
    res.json({ message: db.prepare("SELECT * FROM contact_messages WHERE id = ?").get(row.id) });
  });

  router.post("/messages/:id/reply", async (req, res) => {
    const row = db.prepare("SELECT * FROM contact_messages WHERE id = ?").get(req.params.id);
    if (!row) return res.status(404).json({ error: "الرسالة غير موجودة" });
    const reply = String(req.body?.reply ?? "").trim();
    if (reply.length < 2) return res.status(400).json({ error: "يرجى كتابة نص الرد" });
    const settings = getSettings(db);
    const emailRes = await sendContactReplyEmail(db, settings, row, reply);
    db.prepare(
      "UPDATE contact_messages SET status = 'replied', admin_reply = ?, replied_at = datetime('now') WHERE id = ?"
    ).run(reply, row.id);
    const updated = db.prepare("SELECT * FROM contact_messages WHERE id = ?").get(row.id);
    res.json({
      record: updated,
      emailResult: emailRes,
      message:
        emailRes.mode === "sent"
          ? "تم إرسال الرد عبر البريد الإلكتروني"
          : emailRes.mode === "preview"
            ? "تم حفظ الرد في سجل الإيميلات (وضع المعاينة)"
            : `تم حفظ الرد لكن فشل الإرسال: ${emailRes.error}`,
    });
  });

  router.delete("/messages/:id", (req, res) => {
    db.prepare("DELETE FROM contact_messages WHERE id = ?").run(req.params.id);
    res.json({ ok: true });
  });

  // ---------------- EMAIL LOGS ----------------
  router.get("/email-logs", (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, to_email AS toEmail, subject, category, status, error_message AS errorMessage, created_at AS createdAt
         FROM email_logs ORDER BY id DESC LIMIT 100`
      )
      .all();
    res.json({ logs: rows, emailLive: isLiveEmailConfigured() });
  });

  router.get("/email-logs/:id", (req, res) => {
    const row = db
      .prepare(
        `SELECT id, to_email AS toEmail, subject, category, html, text_body AS textBody, status, error_message AS errorMessage, created_at AS createdAt
         FROM email_logs WHERE id = ?`
      )
      .get(req.params.id);
    if (!row) return res.status(404).json({ error: "السجل غير موجود" });
    res.json({ log: row });
  });

  // ---------------- SETTINGS & TEST EMAIL ----------------
  router.get("/settings", (_req, res) => {
    res.json({
      settings: getSettings(db),
      emailLive: isLiveEmailConfigured(),
      emailFrom: process.env.EMAIL_FROM || "عسل ومناحل صفو الصافيات <orders@honeyalsafiyat.com>",
    });
  });

  router.put("/settings", (req, res) => {
    const b = req.body || {};
    const storeName = String(b.storeName ?? "").trim() || "عسل ومناحل صفو الصافيات";
    const whatsapp = String(b.whatsapp ?? "").replace(/[^\d]/g, "");
    const phoneDisplay = String(b.phoneDisplay ?? "").trim();
    const cliqNumber = String(b.cliqNumber ?? "").trim();
    const contactEmail = normalizeEmail(b.contactEmail);
    const adminNotifyEmail = normalizeEmail(b.adminNotifyEmail);
    const shippingFee = roundMoney(Math.max(0, Number(b.shippingFee ?? 3)));
    const announcement = String(b.announcement ?? "").trim();
    const showWhatsappFloat = b.showWhatsappFloat ? "true" : "false";

    if (contactEmail && !isValidEmail(contactEmail)) {
      return res.status(400).json({ error: "بريد التواصل غير صحيح" });
    }
    if (adminNotifyEmail && !isValidEmail(adminNotifyEmail)) {
      return res.status(400).json({ error: "بريد إشعارات الإدارة غير صحيح" });
    }
    if (!Number.isFinite(shippingFee)) {
      return res.status(400).json({ error: "رسوم التوصيل غير صالحة" });
    }

    const upsert = db.prepare("INSERT INTO store_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
    const pairs = [
      ["store_name", storeName],
      ["whatsapp", whatsapp || "962798881965"],
      ["phone_display", phoneDisplay || "+962 7 9888 1965"],
      ["cliq_number", cliqNumber || "0798881965"],
      ["contact_email", contactEmail || "aime1965us@yahoo.com"],
      ["admin_notify_email", adminNotifyEmail || contactEmail || "aime1965us@yahoo.com"],
      ["shipping_fee", String(shippingFee)],
      ["announcement", announcement],
      ["show_whatsapp_float", showWhatsappFloat],
    ];
    const tx = db.transaction(() => {
      for (const [k, v] of pairs) upsert.run(k, v);
    });
    tx();
    res.json({ settings: getSettings(db), message: "تم حفظ إعدادات المتجر" });
  });

  router.patch("/account-email", (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const name = String(req.body?.name ?? req.user.name).trim();
    if (!isValidEmail(email)) return res.status(400).json({ error: "البريد الإلكتروني غير صحيح" });
    if (name.length < 2) return res.status(400).json({ error: "الاسم غير صحيح" });
    const conflict = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email, req.user.id);
    if (conflict) return res.status(409).json({ error: "هذا البريد مستخدم بحساب آخر" });
    db.prepare("UPDATE users SET email = ?, name = ? WHERE id = ?").run(email, name, req.user.id);
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    res.json({ user: publicUser(updated), message: "تم تحديث بيانات حساب الإدارة" });
  });

  router.post("/test-email", async (req, res) => {
    const settings = getSettings(db);
    const to = normalizeEmail(req.body?.to || settings.adminNotifyEmail || req.user.email);
    if (!isValidEmail(to)) return res.status(400).json({ error: "البريد الإلكتروني غير صحيح" });
    const result = await sendEmail(db, {
      to,
      subject: `رسالة اختبار البريد — ${settings.storeName}`,
      category: "test",
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;padding:24px;background:#fffbeb;border-radius:16px;border:1px solid #fde68a;">
        <h2 style="color:#1c1410;margin:0 0 8px;">إعداد البريد يعمل بنجاح!</h2>
        <p style="color:#44403c;margin:0;">هذه رسالة تجريبية من لوحة إدارة <strong>${escapeHtml(settings.storeName)}</strong>.</p>
      </div>`,
      text: "هذه رسالة تجريبية من لوحة إدارة صفو الصافيات.",
    });
    res.json({
      result,
      message:
        result.mode === "sent"
          ? `تم إرسال رسالة اختبار بنجاح إلى ${to}`
          : result.mode === "preview"
            ? "تم تسجيل رسالة الاختبار في سجل الإيميلات (وضع المعاينة — أضف RESEND_API_KEY للإرسال الفعلي)"
            : `فشل إرسال رسالة الاختبار: ${result.error}`,
    });
  });

  // Multer error handler
  router.use((err, _req, res, next) => {
    if (err?.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "حجم الصورة يجب ألا يتجاوز 5 ميجابايت" });
    }
    next(err);
  });

  return router;
}
