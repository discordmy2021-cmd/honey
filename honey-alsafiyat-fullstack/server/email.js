import { escapeHtml, formatPrice, isLiveEmailConfigured } from "./security.js";

export const ORDER_STATUS_META = {
  pending: { label: "قيد المراجعة", color: "#d97706", bg: "#fef3c7", desc: "تم استلام طلبك وهو الآن قيد المراجعة من فريقنا." },
  confirmed: { label: "تم تأكيد الطلب", color: "#0284c7", bg: "#e0f2fe", desc: "تم تأكيد طلبك بنجاح وسيبدأ تجهيزه قريباً." },
  preparing: { label: "قيد التجهيز والتغليف", color: "#7c3aed", bg: "#ede9fe", desc: "نقوم حالياً بتجهيز وتغليف منتجاتك بعناية." },
  shipping: { label: "تم التسليم للتوصيل", color: "#ea580c", bg: "#ffedd5", desc: "طلبك الآن في طريقه إليك مع شركة التوصيل." },
  delivered: { label: "تم التوصيل", color: "#059669", bg: "#d1fae5", desc: "تم توصيل طلبك بنجاح. نتمنى لك تجربة رائعة!" },
  cancelled: { label: "ملغي", color: "#dc2626", bg: "#fee2e2", desc: "تم إلغاء الطلب. لأي استفسار يرجى التواصل معنا." },
};

function wrapLayout({ storeName, title, preheader, bodyHtml, footerNote, siteUrl }) {
  const safeStore = escapeHtml(storeName || "عسل ومناحل صفو الصافيات");
  const safeTitle = escapeHtml(title);
  const safeUrl = escapeHtml(siteUrl || "https://honeyalsafiyat.com");
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background:#fff8eb;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#292019;direction:rtl;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader || title)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fff8eb;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #fde68a;box-shadow:0 8px 30px rgba(28,20,16,0.08);">
          <tr>
            <td style="background:#1c1410;padding:24px 28px;text-align:center;border-bottom:4px solid #f59e0b;">
              <div style="font-size:22px;font-weight:900;color:#ffffff;letter-spacing:0;">${safeStore}</div>
              <div style="font-size:12px;color:#fcd34d;margin-top:4px;">عسل طبيعي ومنتجات نحل • عمّان، الأردن</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;text-align:right;line-height:1.8;font-size:15px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#fafaf9;padding:18px 28px;text-align:center;border-top:1px solid #f3f4f6;font-size:12px;color:#78716c;">
              <div>${escapeHtml(footerNote || `شكراً لاختيارك ${storeName || "صفو الصافيات"}.`)}</div>
              <div style="margin-top:6px;">
                <a href="${safeUrl}" style="color:#b45309;text-decoration:none;font-weight:700;">زيارة المتجر</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(db, { to, subject, html, text = "", category = "general", maskedHtml = null, maskedText = null }) {
  const from = (process.env.EMAIL_FROM || "عسل ومناحل صفو الصافيات <orders@honeyalsafiyat.com>").trim();
  const live = isLiveEmailConfigured();
  const logHtml = live && maskedHtml ? maskedHtml : html;
  const logText = live && maskedText ? maskedText : text;

  if (!live) {
    const info = db
      .prepare(
        `INSERT INTO email_logs (to_email, subject, category, html, text_body, status, error_message)
         VALUES (?, ?, ?, ?, ?, 'preview', ?)`
      )
      .run(to, subject, category, html, text, "وضع المعاينة: أضف RESEND_API_KEY في ملف .env للإرسال الفعلي");
    return { ok: true, mode: "preview", logId: info.lastInsertRowid };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text: text || undefined }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = data?.message || data?.error || `HTTP ${res.status}`;
      const info = db
        .prepare(
          `INSERT INTO email_logs (to_email, subject, category, html, text_body, status, error_message)
           VALUES (?, ?, ?, ?, ?, 'failed', ?)`
        )
        .run(to, subject, category, logHtml, logText, String(errMsg));
      console.error("[EMAIL] Resend error:", errMsg);
      return { ok: false, mode: "failed", error: String(errMsg), logId: info.lastInsertRowid };
    }
    const info = db
      .prepare(
        `INSERT INTO email_logs (to_email, subject, category, html, text_body, status, provider_id)
         VALUES (?, ?, ?, ?, ?, 'sent', ?)`
      )
      .run(to, subject, category, logHtml, logText, data?.id || null);
    return { ok: true, mode: "sent", providerId: data?.id, logId: info.lastInsertRowid };
  } catch (err) {
    const errMsg = err?.message || "Network error";
    const info = db
      .prepare(
        `INSERT INTO email_logs (to_email, subject, category, html, text_body, status, error_message)
         VALUES (?, ?, ?, ?, ?, 'failed', ?)`
      )
      .run(to, subject, category, logHtml, logText, String(errMsg));
    console.error("[EMAIL] Fetch error:", errMsg);
    return { ok: false, mode: "failed", error: String(errMsg), logId: info.lastInsertRowid };
  }
}

export async function sendOtpEmail(db, settings, { to, name, code, purpose }) {
  const isReset = purpose === "reset_password";
  const subject = isReset
    ? `رمز إعادة تعيين كلمة المرور — ${settings.storeName}`
    : `رمز تأكيد بريدك الإلكتروني — ${settings.storeName}`;
  const heading = isReset ? "إعادة تعيين كلمة المرور" : "أهلاً بك! أكّد بريدك الإلكتروني";
  const intro = isReset
    ? `مرحباً ${name}، استخدم الرمز المؤقت التالي لإعادة تعيين كلمة مرور حسابك:`
    : `مرحباً ${name}، شكراً لتسجيلك في ${settings.storeName}. أدخل الرمز المؤقت التالي لإتمام تفعيل حسابك:`;

  const render = (displayCode) =>
    wrapLayout({
      storeName: settings.storeName,
      title: subject,
      preheader: `${heading}: ${displayCode}`,
      siteUrl: process.env.SITE_URL,
      bodyHtml: `
        <h2 style="margin:0 0 12px;font-size:20px;color:#1c1410;">${escapeHtml(heading)}</h2>
        <p style="margin:0 0 20px;color:#44403c;">${escapeHtml(intro)}</p>
        <div style="background:#fef3c7;border:2px dashed #f59e0b;border-radius:16px;padding:18px;text-align:center;margin:20px 0;">
          <div style="font-size:34px;font-weight:900;letter-spacing:10px;color:#1c1410;direction:ltr;display:inline-block;">${escapeHtml(displayCode)}</div>
        </div>
        <p style="margin:0;font-size:13px;color:#78716c;">هذا الرمز صالح لمدة <strong>10 دقائق</strong> فقط. إذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة بأمان.</p>
      `,
    });

  return sendEmail(db, {
    to,
    subject,
    category: isReset ? "reset_otp" : "verify_otp",
    html: render(code),
    text: `${intro}\n\n${code}\n\nالرمز صالح لمدة 10 دقائق.`,
    maskedHtml: render("••••••"),
    maskedText: `${intro}\n\n••••••`,
  });
}

function renderItemsTable(items) {
  const rows = items
    .map(
      (it) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;font-weight:700;color:#1c1410;">
          ${escapeHtml(it.name)}${it.sizeLabel ? ` <span style="color:#b45309;font-size:12px;">(${escapeHtml(it.sizeLabel)})</span>` : ""}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;text-align:center;color:#57534e;">× ${it.qty}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #f3f4f6;text-align:left;font-weight:700;color:#1c1410;white-space:nowrap;">${escapeHtml(formatPrice(it.lineTotal))}</td>
      </tr>`
    )
    .join("");

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:16px 0;font-size:14px;">
    <thead>
      <tr style="background:#fafaf9;">
        <th style="padding:10px 8px;text-align:right;border-bottom:2px solid #fde68a;color:#57534e;">المنتج</th>
        <th style="padding:10px 8px;text-align:center;border-bottom:2px solid #fde68a;color:#57534e;">الكمية</th>
        <th style="padding:10px 8px;text-align:left;border-bottom:2px solid #fde68a;color:#57534e;">السعر</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

export async function sendOrderConfirmationEmail(db, settings, order) {
  const siteUrl = (process.env.SITE_URL || "https://honeyalsafiyat.com").replace(/\/$/, "");
  const subject = `تم استلام طلبك #${order.id} — ${settings.storeName}`;
  const isCliq = order.paymentMethod === "cliq";
  const cliqBox = isCliq
    ? `<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:14px;padding:14px 16px;margin:16px 0;font-size:14px;color:#0c4a6e;">
         <strong>تعليمات الدفع عبر CliQ كليك:</strong><br/>
         يرجى تحويل مبلغ <strong>${escapeHtml(formatPrice(order.total))}</strong> إلى رقم الهاتف:
         <span style="direction:ltr;display:inline-block;font-weight:900;font-size:16px;color:#0369a1;">${escapeHtml(settings.cliqNumber)}</span>
         ${order.cliqReference ? `<br/>المرجع المسجّل: <strong>${escapeHtml(order.cliqReference)}</strong>` : "<br/>مع كتابة رقم الطلب في ملاحظة التحويل."}
       </div>`
    : "";

  const html = wrapLayout({
    storeName: settings.storeName,
    title: subject,
    preheader: `شكراً يا ${order.name}! تم استلام طلبك رقم ${order.id} بقيمة ${formatPrice(order.total)}.`,
    siteUrl,
    bodyHtml: `
      <h2 style="margin:0 0 8px;font-size:21px;color:#1c1410;">شكراً لطلبك يا ${escapeHtml(order.name)}!</h2>
      <p style="margin:0 0 14px;color:#44403c;">تم تسجيل طلبك في نظامنا بنجاح وهو الآن <strong>قيد المراجعة</strong>. سنرسل لك تحديثات حالة الطلب مباشرة على هذا البريد الإلكتروني.</p>
      <div style="background:#fef3c7;border-radius:14px;padding:12px 16px;margin:14px 0;display:flex;justify-content:space-between;">
        <span style="font-size:13px;color:#78350f;">رقم الطلب: </span>
        <strong style="font-size:18px;color:#1c1410;direction:ltr;display:inline-block;">${escapeHtml(order.id)}</strong>
      </div>
      ${renderItemsTable(order.items)}
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;margin-top:8px;">
        <tr><td style="padding:4px 0;color:#57534e;">المجموع الفرعي</td><td style="text-align:left;font-weight:700;">${escapeHtml(formatPrice(order.subtotal))}</td></tr>
        <tr><td style="padding:4px 0;color:#57534e;">التوصيل (${escapeHtml(order.governorate)})</td><td style="text-align:left;font-weight:700;">${escapeHtml(formatPrice(order.shipping))}</td></tr>
        <tr><td style="padding:10px 0 4px;border-top:2px dashed #fde68a;font-size:17px;font-weight:900;color:#1c1410;">الإجمالي</td><td style="padding:10px 0 4px;border-top:2px dashed #fde68a;text-align:left;font-size:19px;font-weight:900;color:#b45309;">${escapeHtml(formatPrice(order.total))}</td></tr>
      </table>
      ${cliqBox}
      <div style="background:#fafaf9;border-radius:14px;padding:14px 16px;margin:16px 0;font-size:13px;color:#57534e;">
        <strong>بيانات التوصيل:</strong> ${escapeHtml(order.governorate)} — ${escapeHtml(order.address)}<br/>
        <strong>الهاتف:</strong> <span dir="ltr">${escapeHtml(order.phone)}</span><br/>
        <strong>طريقة الدفع:</strong> ${isCliq ? "CliQ كليك" : "الدفع عند الاستلام"}
        ${order.notes ? `<br/><strong>ملاحظاتك:</strong> ${escapeHtml(order.notes)}` : ""}
      </div>
      <div style="text-align:center;margin-top:22px;">
        <a href="${escapeHtml(siteUrl)}/#/account" style="display:inline-block;background:#1c1410;color:#ffffff;text-decoration:none;font-weight:800;padding:12px 28px;border-radius:12px;font-size:14px;">متابعة طلبي من حسابي</a>
      </div>
    `,
  });

  return sendEmail(db, {
    to: order.email,
    subject,
    category: "order_confirmation",
    html,
    text: `شكراً ${order.name}! تم استلام طلبك #${order.id} بقيمة ${formatPrice(order.total)}.`,
  });
}

export async function sendAdminNewOrderEmail(db, settings, order) {
  const adminTo = (settings.adminNotifyEmail || settings.contactEmail || "").trim();
  if (!adminTo) return { ok: false, mode: "failed", error: "No admin notify email configured" };
  const siteUrl = (process.env.SITE_URL || "https://honeyalsafiyat.com").replace(/\/$/, "");
  const subject = `🛒 طلب جديد #${order.id} — ${formatPrice(order.total)} (${order.name})`;
  const html = wrapLayout({
    storeName: settings.storeName,
    title: subject,
    preheader: `طلب جديد من ${order.name} (${order.governorate}) بقيمة ${formatPrice(order.total)}`,
    siteUrl,
    bodyHtml: `
      <h2 style="margin:0 0 8px;font-size:20px;color:#1c1410;">وصلك طلب جديد في لوحة الإدارة!</h2>
      <div style="background:#fef3c7;border-radius:14px;padding:14px 16px;margin:14px 0;font-size:14px;">
        <strong>رقم الطلب:</strong> <span dir="ltr">${escapeHtml(order.id)}</span><br/>
        <strong>العميل:</strong> ${escapeHtml(order.name)}<br/>
        <strong>البريد:</strong> ${escapeHtml(order.email)}<br/>
        <strong>الهاتف:</strong> <span dir="ltr">${escapeHtml(order.phone)}</span><br/>
        <strong>العنوان:</strong> ${escapeHtml(order.governorate)} — ${escapeHtml(order.address)}<br/>
        <strong>الدفع:</strong> ${order.paymentMethod === "cliq" ? "CliQ كليك" : "عند الاستلام"}
        ${order.cliqReference ? `<br/><strong>مرجع كليك:</strong> ${escapeHtml(order.cliqReference)}` : ""}
        ${order.notes ? `<br/><strong>ملاحظات:</strong> ${escapeHtml(order.notes)}` : ""}
      </div>
      ${renderItemsTable(order.items)}
      <p style="font-size:17px;font-weight:900;color:#b45309;margin:8px 0;">الإجمالي شامل التوصيل: ${escapeHtml(formatPrice(order.total))}</p>
      <div style="text-align:center;margin-top:20px;">
        <a href="${escapeHtml(siteUrl)}/#/admin" style="display:inline-block;background:#f59e0b;color:#1c1410;text-decoration:none;font-weight:900;padding:12px 28px;border-radius:12px;font-size:14px;">فتح لوحة الإدارة</a>
      </div>
    `,
  });
  return sendEmail(db, {
    to: adminTo,
    subject,
    category: "admin_new_order",
    html,
    text: `طلب جديد #${order.id} من ${order.name} (${order.phone}) بقيمة ${formatPrice(order.total)}.`,
  });
}

export async function sendOrderStatusUpdateEmail(db, settings, order, { status, note, paymentStatus }) {
  const meta = ORDER_STATUS_META[status] || ORDER_STATUS_META.pending;
  const siteUrl = (process.env.SITE_URL || "https://honeyalsafiyat.com").replace(/\/$/, "");
  const subject = `تحديث على طلبك #${order.id}: ${meta.label} — ${settings.storeName}`;
  const html = wrapLayout({
    storeName: settings.storeName,
    title: subject,
    preheader: `حالة طلبك #${order.id} أصبحت: ${meta.label}`,
    siteUrl,
    bodyHtml: `
      <h2 style="margin:0 0 10px;font-size:20px;color:#1c1410;">مرحباً ${escapeHtml(order.name)}،</h2>
      <p style="margin:0 0 16px;color:#44403c;">إليك آخر تحديث على طلبك رقم <strong dir="ltr">${escapeHtml(order.id)}</strong>:</p>
      <div style="background:${meta.bg};border:1px solid ${meta.color}44;border-radius:16px;padding:18px;text-align:center;margin:16px 0;">
        <div style="font-size:12px;color:#57534e;margin-bottom:4px;">الحالة الحالية للطلب</div>
        <div style="font-size:22px;font-weight:900;color:${meta.color};">${escapeHtml(meta.label)}</div>
        <div style="font-size:13px;color:#44403c;margin-top:6px;">${escapeHtml(meta.desc)}</div>
      </div>
      ${note ? `<div style="background:#fffbeb;border-right:4px solid #f59e0b;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px;color:#292019;">
        <strong style="color:#92400e;">رسالة من الإدارة:</strong><br/>
        ${escapeHtml(note).replace(/\n/g, "<br/>")}
      </div>` : ""}
      <div style="background:#fafaf9;border-radius:14px;padding:12px 16px;margin:16px 0;font-size:13px;color:#57534e;">
        <strong>حالة الدفع:</strong> ${paymentStatus === "paid" ? "تم الدفع ✓" : order.paymentMethod === "cliq" ? "بانتظار تأكيد تحويل CliQ" : "عند الاستلام"}<br/>
        <strong>الإجمالي:</strong> ${escapeHtml(formatPrice(order.total))}<br/>
        <strong>التوصيل إلى:</strong> ${escapeHtml(order.governorate)} — ${escapeHtml(order.address)}
      </div>
      <div style="text-align:center;margin-top:20px;">
        <a href="${escapeHtml(siteUrl)}/#/account" style="display:inline-block;background:#1c1410;color:#ffffff;text-decoration:none;font-weight:800;padding:12px 28px;border-radius:12px;font-size:14px;">عرض تفاصيل طلبي</a>
      </div>
    `,
  });
  return sendEmail(db, {
    to: order.email,
    subject,
    category: "order_update",
    html,
    text: `مرحباً ${order.name}، حالة طلبك #${order.id} الآن: ${meta.label}.${note ? `\n\nملاحظة الإدارة: ${note}` : ""}`,
  });
}

export async function sendContactReplyEmail(db, settings, msg, replyText) {
  const subject = `رد على رسالتك (${msg.topic}) — ${settings.storeName}`;
  const html = wrapLayout({
    storeName: settings.storeName,
    title: subject,
    siteUrl: process.env.SITE_URL,
    bodyHtml: `
      <h2 style="margin:0 0 10px;font-size:20px;color:#1c1410;">مرحباً ${escapeHtml(msg.name)}،</h2>
      <p style="margin:0 0 14px;color:#44403c;">شكراً لتواصلك معنا. إليك ردنا على استفسارك:</p>
      <div style="background:#fffbeb;border-right:4px solid #f59e0b;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:15px;color:#1c1410;">
        ${escapeHtml(replyText).replace(/\n/g, "<br/>")}
      </div>
      <div style="background:#fafaf9;border-radius:10px;padding:12px 14px;margin-top:16px;font-size:12px;color:#78716c;">
        <strong>رسالتك الأصلية:</strong><br/>
        ${escapeHtml(msg.message).replace(/\n/g, "<br/>")}
      </div>
    `,
  });
  return sendEmail(db, {
    to: msg.email,
    subject,
    category: "contact_reply",
    html,
    text: `مرحباً ${msg.name}،\n\n${replyText}\n\n---\nرسالتك: ${msg.message}`,
  });
}

export async function sendAdminContactNotification(db, settings, msg) {
  const adminTo = (settings.adminNotifyEmail || settings.contactEmail || "").trim();
  if (!adminTo) return null;
  const subject = `✉️ رسالة تواصل جديدة من ${msg.name} — ${msg.topic}`;
  const html = wrapLayout({
    storeName: settings.storeName,
    title: subject,
    siteUrl: process.env.SITE_URL,
    bodyHtml: `
      <h2 style="margin:0 0 10px;font-size:19px;color:#1c1410;">رسالة جديدة من صفحة تواصل معنا</h2>
      <p style="font-size:14px;"><strong>الاسم:</strong> ${escapeHtml(msg.name)}<br/>
      <strong>البريد:</strong> ${escapeHtml(msg.email)}<br/>
      <strong>الهاتف:</strong> <span dir="ltr">${escapeHtml(msg.phone || "—")}</span><br/>
      <strong>الموضوع:</strong> ${escapeHtml(msg.topic)}</p>
      <div style="background:#fafaf9;border-radius:12px;padding:14px;font-size:14px;margin-top:10px;">${escapeHtml(msg.message).replace(/\n/g, "<br/>")}</div>
    `,
  });
  return sendEmail(db, {
    to: adminTo,
    subject,
    category: "admin_contact",
    html,
    text: `رسالة من ${msg.name} (${msg.email}): ${msg.message}`,
  });
}
