import { Router } from "express";
import { getSettings } from "../db.js";
import { sendOtpEmail } from "../email.js";
import {
  hashPassword,
  verifyPassword,
  generateOtp,
  hashOtp,
  safeEqualHex,
  normalizeEmail,
  isValidEmail,
  normalizePhone,
  isValidJordanPhone,
  normalizeDigits,
  publicUser,
  createSession,
  requireAuth,
  extractBearer,
  sha256,
  rateLimit,
  allowOtpPreview,
} from "../security.js";

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function issueOtp(db, userId, purpose) {
  const latest = db
    .prepare("SELECT id, created_at FROM otp_codes WHERE user_id = ? AND purpose = ? ORDER BY id DESC LIMIT 1")
    .get(userId, purpose);
  if (latest) {
    const createdMs = new Date(latest.created_at + (latest.created_at.endsWith("Z") ? "" : "Z")).getTime();
    const elapsed = Date.now() - createdMs;
    if (Number.isFinite(elapsed) && elapsed < OTP_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
      return { cooldown: waitSec };
    }
  }
  // Invalidate prior unused OTPs for this purpose
  db.prepare("UPDATE otp_codes SET used = 1 WHERE user_id = ? AND purpose = ? AND used = 0").run(userId, purpose);
  const code = generateOtp();
  const codeHash = hashOtp(userId, purpose, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  db.prepare(
    "INSERT INTO otp_codes (user_id, purpose, code_hash, expires_at) VALUES (?, ?, ?, ?)"
  ).run(userId, purpose, codeHash, expiresAt);
  return { code, expiresAt };
}

function consumeOtp(db, userId, purpose, rawCode) {
  const code = normalizeDigits(rawCode).replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: "يرجى إدخال رمز التحقق المكوّن من 6 أرقام" };
  }
  const row = db
    .prepare(
      "SELECT * FROM otp_codes WHERE user_id = ? AND purpose = ? AND used = 0 ORDER BY id DESC LIMIT 1"
    )
    .get(userId, purpose);
  if (!row) {
    return { ok: false, error: "لا يوجد رمز تحقق صالح. يرجى طلب رمز جديد." };
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(row.id);
    return { ok: false, error: "انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد." };
  }
  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(row.id);
    return { ok: false, error: "تجاوزت عدد المحاولات المسموح بها. يرجى طلب رمز جديد." };
  }
  const expected = hashOtp(userId, purpose, code);
  if (!safeEqualHex(expected, row.code_hash)) {
    db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(row.id);
    const left = Math.max(0, OTP_MAX_ATTEMPTS - row.attempts - 1);
    return {
      ok: false,
      error: left > 0 ? `رمز التحقق غير صحيح (متبقي ${left} محاولات)` : "تجاوزت عدد المحاولات. اطلب رمزاً جديداً.",
    };
  }
  db.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").run(row.id);
  return { ok: true };
}

export function createAuthRouter(db) {
  const router = Router();
  const auth = requireAuth(db);

  // Register customer -> sends 6-digit OTP email
  router.post(
    "/register",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 12 }),
    async (req, res) => {
      const name = String(req.body?.name ?? "").trim();
      const email = normalizeEmail(req.body?.email);
      const password = String(req.body?.password ?? "");
      const phone = normalizePhone(req.body?.phone);
      const governorate = String(req.body?.governorate ?? "عمّان").trim() || "عمّان";
      const address = String(req.body?.address ?? "").trim();

      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ error: "يرجى إدخال الاسم الكامل (حرفان على الأقل)" });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "يرجى إدخال بريد إلكتروني صحيح" });
      }
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" });
      }
      if (phone && !isValidJordanPhone(phone)) {
        return res.status(400).json({ error: "أدخل رقم هاتف أردني صحيح (مثال: 0791234567)" });
      }

      const existing = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      let userId;
      const passHash = hashPassword(password);

      if (existing) {
        if (existing.email_verified) {
          return res.status(409).json({ error: "هذا البريد الإلكتروني مسجّل بالفعل. يمكنك تسجيل الدخول أو استعادة كلمة المرور." });
        }
        // Unverified account — allow re-registering & updating details
        db.prepare(
          `UPDATE users SET name = ?, password_hash = ?, phone = ?, governorate = ?, address = ? WHERE id = ?`
        ).run(name, passHash, phone, governorate, address, existing.id);
        userId = existing.id;
      } else {
        const info = db
          .prepare(
            `INSERT INTO users (name, email, password_hash, phone, governorate, address, role, email_verified)
             VALUES (?, ?, ?, ?, ?, ?, 'customer', 0)`
          )
          .run(name, email, passHash, phone, governorate, address);
        userId = info.lastInsertRowid;
      }

      const otp = issueOtp(db, userId, "verify_email");
      if (otp.cooldown) {
        return res.status(429).json({
          error: `تم إرسال رمز مسبقاً. انتظر ${otp.cooldown} ثانية قبل طلب رمز جديد.`,
          cooldown: otp.cooldown,
          email,
          requiresVerification: true,
        });
      }

      const settings = getSettings(db);
      const emailRes = await sendOtpEmail(db, settings, {
        to: email,
        name,
        code: otp.code,
        purpose: "verify_email",
      });

      if (!emailRes.ok && emailRes.mode === "failed") {
        return res.status(502).json({
          error: "تعذّر إرسال بريد التحقق حالياً. يرجى المحاولة لاحقاً أو التواصل مع الإدارة.",
        });
      }

      return res.status(201).json({
        requiresVerification: true,
        email,
        emailMode: emailRes.mode,
        cooldown: 60,
        ...(allowOtpPreview() ? { devOtp: otp.code } : {}),
        message: "تم إرسال رمز تحقق مكوّن من 6 أرقام إلى بريدك الإلكتروني.",
      });
    }
  );

  // Verify email OTP -> creates session and returns user
  router.post(
    "/verify-otp",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }),
    (req, res) => {
      const email = normalizeEmail(req.body?.email);
      const code = req.body?.code;
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "يرجى إدخال بريد إلكتروني صحيح" });
      }
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!user) {
        return res.status(404).json({ error: "لم نجد حساباً بهذا البريد الإلكتروني" });
      }
      if (user.email_verified) {
        return res.status(400).json({ error: "هذا الحساب موثّق بالفعل. يمكنك تسجيل الدخول." });
      }
      const check = consumeOtp(db, user.id, "verify_email", code);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(user.id);
      const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
      const session = createSession(db, updated.id);
      return res.json({
        token: session.token,
        user: publicUser(updated),
        message: "تم تأكيد بريدك الإلكتروني بنجاح!",
      });
    }
  );

  // Resend verification OTP
  router.post(
    "/resend-otp",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }),
    async (req, res) => {
      const email = normalizeEmail(req.body?.email);
      const purpose = req.body?.purpose === "reset_password" ? "reset_password" : "verify_email";
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "يرجى إدخال بريد إلكتروني صحيح" });
      }
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!user) {
        return res.json({
          message: "إذا كان البريد مسجلاً لدينا فسيصلك رمز تحقق جديد.",
          cooldown: 60,
        });
      }
      if (purpose === "verify_email" && user.email_verified) {
        return res.status(400).json({ error: "الحساب موثّق بالفعل." });
      }
      const otp = issueOtp(db, user.id, purpose);
      if (otp.cooldown) {
        return res.status(429).json({
          error: `انتظر ${otp.cooldown} ثانية قبل طلب رمز جديد.`,
          cooldown: otp.cooldown,
        });
      }
      const settings = getSettings(db);
      const emailRes = await sendOtpEmail(db, settings, {
        to: user.email,
        name: user.name,
        code: otp.code,
        purpose,
      });
      if (!emailRes.ok && emailRes.mode === "failed") {
        return res.status(502).json({ error: "تعذّر إرسال البريد الإلكتروني حالياً." });
      }
      return res.json({
        emailMode: emailRes.mode,
        cooldown: 60,
        ...(allowOtpPreview() ? { devOtp: otp.code } : {}),
        message: "تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني.",
      });
    }
  );

  // Login (customer or admin)
  router.post(
    "/login",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }),
    (req, res) => {
      const email = normalizeEmail(req.body?.email);
      const password = String(req.body?.password ?? "");
      if (!isValidEmail(email) || !password) {
        return res.status(400).json({ error: "يرجى إدخال البريد الإلكتروني وكلمة المرور" });
      }
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" });
      }
      if (!user.email_verified) {
        return res.status(403).json({
          error: "يرجى تأكيد بريدك الإلكتروني أولاً باستخدام الكود المؤقت.",
          requiresVerification: true,
          email: user.email,
        });
      }
      const session = createSession(db, user.id);
      return res.json({
        token: session.token,
        user: publicUser(user),
      });
    }
  );

  // Forgot password -> sends reset OTP
  router.post(
    "/forgot-password",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 8 }),
    async (req, res) => {
      const email = normalizeEmail(req.body?.email);
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "يرجى إدخال بريد إلكتروني صحيح" });
      }
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!user) {
        return res.json({
          cooldown: 60,
          message: "إذا كان هذا البريد مسجلاً لدينا، فقد أرسلنا إليه رمز إعادة تعيين كلمة المرور.",
        });
      }
      const otp = issueOtp(db, user.id, "reset_password");
      if (otp.cooldown) {
        return res.status(429).json({
          error: `انتظر ${otp.cooldown} ثانية قبل طلب رمز جديد.`,
          cooldown: otp.cooldown,
        });
      }
      const settings = getSettings(db);
      const emailRes = await sendOtpEmail(db, settings, {
        to: user.email,
        name: user.name,
        code: otp.code,
        purpose: "reset_password",
      });
      return res.json({
        emailMode: emailRes.mode,
        cooldown: 60,
        ...(allowOtpPreview() ? { devOtp: otp.code } : {}),
        message: "تم إرسال رمز إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.",
      });
    }
  );

  // Reset password using OTP
  router.post(
    "/reset-password",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 15 }),
    (req, res) => {
      const email = normalizeEmail(req.body?.email);
      const code = req.body?.code;
      const newPassword = String(req.body?.newPassword ?? "");
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "يرجى إدخال بريد إلكتروني صحيح" });
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل" });
      }
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!user) {
        return res.status(400).json({ error: "رمز التحقق أو البريد الإلكتروني غير صحيح" });
      }
      const check = consumeOtp(db, user.id, "reset_password", code);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      db.prepare(
        "UPDATE users SET password_hash = ?, email_verified = 1, must_change_password = 0 WHERE id = ?"
      ).run(hashPassword(newPassword), user.id);
      // Revoke existing sessions
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
      return res.json({ message: "تم تغيير كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن." });
    }
  );

  // Current user
  router.get("/me", auth, (req, res) => {
    res.json({ user: publicUser(req.user) });
  });

  // Update own profile
  router.patch("/profile", auth, (req, res) => {
    const name = String(req.body?.name ?? req.user.name).trim();
    const phone = normalizePhone(req.body?.phone ?? req.user.phone);
    const governorate = String(req.body?.governorate ?? req.user.governorate ?? "عمّان").trim() || "عمّان";
    const address = String(req.body?.address ?? req.user.address ?? "").trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: "يرجى إدخال الاسم الكامل" });
    }
    if (phone && !isValidJordanPhone(phone)) {
      return res.status(400).json({ error: "أدخل رقم هاتف أردني صحيح (مثال: 0791234567)" });
    }

    db.prepare("UPDATE users SET name = ?, phone = ?, governorate = ?, address = ? WHERE id = ?").run(
      name,
      phone,
      governorate,
      address,
      req.user.id
    );
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    res.json({ user: publicUser(updated), message: "تم تحديث بيانات حسابك بنجاح" });
  });

  // Change password (logged in)
  router.post("/change-password", auth, (req, res) => {
    const currentPassword = String(req.body?.currentPassword ?? "");
    const newPassword = String(req.body?.newPassword ?? "");
    if (!verifyPassword(currentPassword, req.user.password_hash)) {
      return res.status(400).json({ error: "كلمة المرور الحالية غير صحيحة" });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ error: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل" });
    }
    db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(
      hashPassword(newPassword),
      req.user.id
    );
    // Keep current session, revoke all other sessions
    const curHash = sha256(extractBearer(req));
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(req.user.id, curHash);
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    res.json({ user: publicUser(updated), message: "تم تغيير كلمة المرور بنجاح" });
  });

  // Logout
  router.post("/logout", (req, res) => {
    const token = extractBearer(req);
    if (token) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
    }
    res.json({ ok: true });
  });

  return router;
}
