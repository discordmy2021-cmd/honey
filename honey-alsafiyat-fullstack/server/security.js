import crypto from "crypto";

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string" || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derived = crypto.scryptSync(String(password), salt, keyBuf.length);
    return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

export function safeEqualHex(a, b) {
  try {
    const ba = Buffer.from(String(a), "hex");
    const bb = Buffer.from(String(b), "hex");
    return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(userId, purpose, code) {
  return sha256(`${userId}:${purpose}:${String(code).trim()}`);
}

export function normalizeEmail(raw) {
  return String(raw ?? "").trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function normalizePhone(raw) {
  const ascii = String(raw ?? "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const cleaned = ascii.replace(/[\s()-]/g, "");
  if (cleaned.startsWith("+962")) return "0" + cleaned.slice(4);
  if (cleaned.startsWith("00962")) return "0" + cleaned.slice(5);
  return cleaned;
}

export function isValidJordanPhone(phone) {
  return /^07[789]\d{7}$/.test(normalizePhone(phone));
}

export function normalizeDigits(raw) {
  return String(raw ?? "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).trim();
}

export function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function formatAmount(n) {
  const v = roundMoney(n);
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(2)));
}

export function formatPrice(n) {
  return `${formatAmount(n)} د.أ`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeImageUrl(url) {
  const s = String(url ?? "").trim();
  if (!s) return "";
  if (s.startsWith("/images/") || s.startsWith("/uploads/")) return s;
  if (s.startsWith("./images/")) return "/" + s.slice(2);
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return s;
  } catch {
    return "";
  }
  return "";
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || "",
    governorate: row.governorate || "عمّان",
    address: row.address || "",
    role: row.role,
    emailVerified: Boolean(row.email_verified),
    mustChangePassword: Boolean(row.must_change_password),
    createdAt: row.created_at,
  };
}

export function createSession(db, userId, days = 14) {
  const token = generateToken();
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
    tokenHash,
    userId,
    expiresAt
  );
  return { token, expiresAt };
}

export function extractBearer(req) {
  const h = req.headers.authorization;
  if (typeof h === "string" && h.startsWith("Bearer ")) {
    return h.slice(7).trim();
  }
  return "";
}

export function getAuthUser(db, req) {
  const token = extractBearer(req);
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.*, s.token_hash AS session_hash, s.expires_at AS session_expires
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(sha256(token));
  if (!row) return null;
  if (new Date(row.session_expires).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(row.session_hash);
    return null;
  }
  return row;
}

export function requireAuth(db) {
  return (req, res, next) => {
    const user = getAuthUser(db, req);
    if (!user) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول للمتابعة" });
    }
    req.user = user;
    next();
  };
}

export function requireVerified(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "يرجى تسجيل الدخول للمتابعة" });
  }
  if (!req.user.email_verified) {
    return res.status(403).json({
      error: "يرجى تأكيد بريدك الإلكتروني بالكود المؤقت قبل المتابعة",
      requiresVerification: true,
      email: req.user.email,
    });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "هذه الصفحة مخصصة للإدارة فقط" });
  }
  next();
}

export function rateLimit({ windowMs, max, message }) {
  const hits = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, list] of hits.entries()) {
      const kept = list.filter((ts) => now - ts < windowMs);
      if (kept.length === 0) hits.delete(k);
      else hits.set(k, kept);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  timer.unref?.();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const key = `${ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const list = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= max) {
      return res.status(429).json({
        error: message || "طلبات كثيرة جداً، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى",
      });
    }
    list.push(now);
    hits.set(key, list);
    next();
  };
}

export function csvCell(val) {
  let s = String(val ?? "").replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export function isLiveEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 5);
}

export function allowOtpPreview() {
  return !isLiveEmailConfigured() && process.env.NODE_ENV !== "production";
}
