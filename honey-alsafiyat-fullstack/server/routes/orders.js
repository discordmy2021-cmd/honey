import crypto from "crypto";
import { Router } from "express";
import { getSettings, mapOrderRow, mapProductRow } from "../db.js";
import { sendOrderConfirmationEmail, sendAdminNewOrderEmail } from "../email.js";
import {
  requireAuth,
  requireVerified,
  normalizePhone,
  isValidJordanPhone,
  roundMoney,
} from "../security.js";

function generateOrderId(db) {
  for (let i = 0; i < 10; i++) {
    const id = "SF-" + crypto.randomInt(100000, 1000000);
    if (!db.prepare("SELECT 1 FROM orders WHERE id = ?").get(id)) return id;
  }
  return "SF-" + Date.now().toString().slice(-8);
}

export function createOrdersRouter(db) {
  const router = Router();
  const auth = requireAuth(db);

  // Create order (requires authenticated + verified email)
  router.post("/", auth, requireVerified, async (req, res) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const name = String(req.body?.name ?? req.user.name ?? "").trim();
    const phone = normalizePhone(req.body?.phone ?? req.user.phone ?? "");
    const governorate = String(req.body?.governorate ?? "").trim();
    const address = String(req.body?.address ?? "").trim();
    const notes = String(req.body?.notes ?? "").trim().slice(0, 1000);
    const paymentMethod = req.body?.paymentMethod === "cliq" ? "cliq" : "cod";
    const cliqReference = paymentMethod === "cliq" ? String(req.body?.cliqReference ?? "").trim().slice(0, 120) : "";
    const saveAddress = Boolean(req.body?.saveAddress);

    if (rawItems.length === 0) {
      return res.status(400).json({ error: "سلة التسوق فارغة" });
    }
    if (rawItems.length > 50) {
      return res.status(400).json({ error: "عدد الأصناف في الطلب كبير جداً" });
    }
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: "يرجى إدخال الاسم الكامل" });
    }
    if (!isValidJordanPhone(phone)) {
      return res.status(400).json({ error: "يرجى إدخال رقم هاتف أردني صحيح (مثال: 0791234567)" });
    }
    if (!governorate || governorate.length > 60) {
      return res.status(400).json({ error: "يرجى اختيار المحافظة" });
    }
    if (address.length < 5 || address.length > 300) {
      return res.status(400).json({ error: "يرجى كتابة عنوان توصيل واضح" });
    }

    const settings = getSettings(db);
    const resolvedItems = [];
    let subtotal = 0;

    for (const ri of rawItems) {
      const productId = String(ri?.productId ?? "").trim();
      const qty = Math.floor(Number(ri?.qty ?? 0));
      const sizeLabel = ri?.sizeLabel ? String(ri.sizeLabel).trim() : null;
      if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 50) {
        return res.status(400).json({ error: "بيانات أحد المنتجات أو الكمية غير صالحة" });
      }
      const row = db.prepare("SELECT * FROM products WHERE id = ?").get(productId);
      if (!row || !row.active) {
        return res.status(400).json({ error: "أحد المنتجات في السلة لم يعد متاحاً. يرجى تحديث السلة." });
      }
      if (!row.in_stock) {
        return res.status(400).json({ error: `المنتج «${row.name}» غير متوفر حالياً.` });
      }
      const prod = mapProductRow(row);
      let unitPrice = prod.price;
      let finalLabel = prod.unit ?? null;
      if (prod.sizes && prod.sizes.length > 0) {
        const matched = prod.sizes.find((s) => s.label === sizeLabel);
        if (!matched) {
          return res.status(400).json({ error: `الحجم المختار للمنتج «${prod.name}» غير صالح.` });
        }
        unitPrice = matched.price;
        finalLabel = matched.label;
      }
      const lineTotal = roundMoney(unitPrice * qty);
      subtotal = roundMoney(subtotal + lineTotal);
      resolvedItems.push({
        productId: prod.id,
        name: prod.name,
        image: prod.image,
        sizeLabel: finalLabel,
        unitPrice: roundMoney(unitPrice),
        qty,
        lineTotal,
      });
    }

    const shipping = roundMoney(settings.shippingFee);
    const total = roundMoney(subtotal + shipping);
    const orderId = generateOrderId(db);

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO orders (
          id, user_id, customer_name, customer_email, phone, governorate, address,
          notes, payment_method, payment_status, cliq_reference, subtotal, shipping, total, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?, ?, ?, ?, 'pending')`
      ).run(
        orderId,
        req.user.id,
        name,
        req.user.email,
        phone,
        governorate,
        address,
        notes,
        paymentMethod,
        cliqReference,
        subtotal,
        shipping,
        total
      );

      const insItem = db.prepare(
        `INSERT INTO order_items (order_id, product_id, name, image, size_label, unit_price, qty, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const it of resolvedItems) {
        insItem.run(orderId, it.productId, it.name, it.image, it.sizeLabel, it.unitPrice, it.qty, it.lineTotal);
      }

      db.prepare(
        `INSERT INTO order_status_history (order_id, status, note, email_sent, updated_by)
         VALUES (?, 'pending', ?, 1, 'النظام')`
      ).run(orderId, "تم استلام الطلب وهو قيد المراجعة من قبل الإدارة.");

      if (saveAddress) {
        db.prepare(
          "UPDATE users SET phone = ?, governorate = ?, address = ? WHERE id = ?"
        ).run(phone, governorate, address, req.user.id);
      }
    });
    tx();

    const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
    const order = mapOrderRow(db, orderRow);

    // Send confirmation email to customer + notification email to admin
    const [custEmail] = await Promise.all([
      sendOrderConfirmationEmail(db, settings, order).catch(() => ({ ok: false, mode: "failed" })),
      sendAdminNewOrderEmail(db, settings, order).catch(() => ({ ok: false, mode: "failed" })),
    ]);

    res.status(201).json({
      order,
      emailMode: custEmail.mode,
      message: "تم إرسال طلبك للإدارة بنجاح!",
    });
  });

  // Get customer's own orders
  router.get("/mine", auth, (req, res) => {
    const rows = db
      .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC")
      .all(req.user.id);
    res.json({ orders: rows.map((r) => mapOrderRow(db, r)) });
  });

  // Get single own order
  router.get("/:id", auth, (req, res) => {
    const row = db
      .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);
    if (!row) return res.status(404).json({ error: "الطلب غير موجود" });
    res.json({ order: mapOrderRow(db, row) });
  });

  // Cancel own order (only while pending)
  router.post("/:id/cancel", auth, (req, res) => {
    const row = db
      .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
      .get(req.params.id, req.user.id);
    if (!row) return res.status(404).json({ error: "الطلب غير موجود" });
    if (row.status !== "pending") {
      return res.status(400).json({ error: "لا يمكن إلغاء الطلب بعد تأكيده أو بدء تجهيزه. يرجى التواصل مع الإدارة." });
    }
    const reason = String(req.body?.reason ?? "تم الإلغاء بناءً على طلب العميل").trim().slice(0, 300);
    db.prepare("UPDATE orders SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(row.id);
    db.prepare(
      `INSERT INTO order_status_history (order_id, status, note, email_sent, updated_by)
       VALUES (?, 'cancelled', ?, 0, ?)`
    ).run(row.id, reason, req.user.name);
    const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(row.id);
    res.json({ order: mapOrderRow(db, updated), message: "تم إلغاء الطلب بنجاح" });
  });

  return router;
}
