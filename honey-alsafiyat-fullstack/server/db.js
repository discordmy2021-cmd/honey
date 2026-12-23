import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import { SEED_CATEGORIES, SEED_PRODUCTS, DEFAULT_SETTINGS } from "./seed-products.js";
import { hashPassword, normalizeEmail } from "./security.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, "..");

export function resolveDataPaths() {
  const dataDir = process.env.DATA_DIR?.trim() || path.join(ROOT_DIR, "data");
  const uploadsDir = process.env.UPLOADS_DIR?.trim() || path.join(ROOT_DIR, "uploads");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  return { dataDir, uploadsDir, dbPath: path.join(dataDir, "store.db") };
}

export function initDatabase() {
  const { dbPath, uploadsDir, dataDir } = resolveDataPaths();
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      governorate TEXT NOT NULL DEFAULT 'عمّان',
      address TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
      email_verified INTEGER NOT NULL DEFAULT 0,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS otp_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK(purpose IN ('verify_email', 'reset_password')),
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_otp_user_purpose ON otp_codes(user_id, purpose);

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'hexagon',
      color TEXT NOT NULL DEFAULT 'text-amber-600',
      bg TEXT NOT NULL DEFAULT 'from-amber-400 to-orange-500',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL REFERENCES categories(id),
      image TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      benefits_json TEXT NOT NULL DEFAULT '[]',
      sizes_json TEXT,
      price REAL NOT NULL,
      old_price REAL,
      unit TEXT,
      rating REAL NOT NULL DEFAULT 4.8,
      reviews INTEGER NOT NULL DEFAULT 0,
      badge TEXT,
      badge_color TEXT,
      featured INTEGER NOT NULL DEFAULT 0,
      best_seller INTEGER NOT NULL DEFAULT 0,
      in_stock INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      phone TEXT NOT NULL,
      governorate TEXT NOT NULL,
      address TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL CHECK(payment_method IN ('cod', 'cliq')),
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid', 'paid')),
      cliq_reference TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL,
      shipping REAL NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'preparing', 'shipping', 'delivered', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      name TEXT NOT NULL,
      image TEXT NOT NULL,
      size_label TEXT,
      unit_price REAL NOT NULL,
      qty INTEGER NOT NULL,
      line_total REAL NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      email_sent INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT NOT NULL DEFAULT 'النظام',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_order_hist_order ON order_status_history(order_id);

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      topic TEXT NOT NULL DEFAULT 'استفسار عام',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread' CHECK(status IN ('unread', 'read', 'replied')),
      admin_reply TEXT NOT NULL DEFAULT '',
      replied_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      to_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      html TEXT NOT NULL,
      text_body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('sent', 'preview', 'failed')),
      provider_id TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Seed categories once
  const catCount = db.prepare("SELECT COUNT(*) AS c FROM categories").get().c;
  if (catCount === 0) {
    const insCat = db.prepare(
      `INSERT INTO categories (id, name, short, description, icon, color, bg, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    SEED_CATEGORIES.forEach((c, idx) => {
      insCat.run(c.id, c.name, c.short, c.desc, c.icon, c.color, c.bg, idx);
    });
  }

  // Seed products once
  const prodCount = db.prepare("SELECT COUNT(*) AS c FROM products").get().c;
  if (prodCount === 0) {
    const insProd = db.prepare(
      `INSERT INTO products (
        id, name, category, image, description, benefits_json, sizes_json,
        price, old_price, unit, rating, reviews, badge, badge_color,
        featured, best_seller, in_stock, active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`
    );
    SEED_PRODUCTS.forEach((p, idx) => {
      insProd.run(
        p.id,
        p.name,
        p.category,
        p.image,
        p.desc,
        JSON.stringify(p.benefits || []),
        p.sizes ? JSON.stringify(p.sizes) : null,
        p.price,
        p.oldPrice ?? null,
        p.unit ?? null,
        p.rating ?? 4.8,
        p.reviews ?? 0,
        p.badge ?? null,
        p.badgeColor ?? null,
        p.featured ? 1 : 0,
        p.bestSeller ? 1 : 0,
        idx
      );
    });
  }

  // Seed default settings (insert missing only)
  const insSet = db.prepare("INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)");
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    insSet.run(k, String(v));
  }

  // Seed initial admin user if none exists
  const adminExists = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (!adminExists) {
    const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL || DEFAULT_SETTINGS.admin_notify_email);
    const adminName = (process.env.ADMIN_NAME || "إدارة صفو الصافيات").trim();
    const envPass = (process.env.ADMIN_PASSWORD || "").trim();
    const isAuto = !envPass || envPass === "CHANGE_ME_TO_A_STRONG_PASSWORD";
    if (!isAuto && envPass.length < 8) {
      console.warn("[ADMIN WARNING] ADMIN_PASSWORD is shorter than 8 characters (if it contains '#', wrap it in quotes in .env).");
    }
    const password = isAuto ? `Safw!${crypto.randomBytes(6).toString("base64url")}` : envPass;
    const passHash = hashPassword(password);
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
    if (existing) {
      db.prepare(
        "UPDATE users SET role = 'admin', email_verified = 1, password_hash = ?, must_change_password = ? WHERE id = ?"
      ).run(passHash, isAuto ? 1 : 0, existing.id);
    } else {
      db.prepare(
        `INSERT INTO users (name, email, password_hash, phone, role, email_verified, must_change_password)
         VALUES (?, ?, ?, '0798881965', 'admin', 1, ?)`
      ).run(adminName, adminEmail, passHash, isAuto ? 1 : 0);
    }
    if (isAuto) {
      console.log("====================================================");
      console.log("[ADMIN] Created initial admin account automatically:");
      console.log(`[ADMIN] Email:    ${adminEmail}`);
      console.log(`[ADMIN] Password: ${password}`);
      console.log("[ADMIN] Please change this password immediately!");
      console.log("====================================================");
    } else {
      console.log(`[ADMIN] Initialized admin account from environment: ${adminEmail}`);
    }
  }

  // Purge expired sessions on startup
  db.prepare("DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')").run();

  return { db, dbPath, uploadsDir, dataDir };
}

export function getSettings(db) {
  const rows = db.prepare("SELECT key, value FROM store_settings").all();
  const map = { ...DEFAULT_SETTINGS };
  for (const r of rows) map[r.key] = r.value;
  return {
    storeName: map.store_name,
    whatsapp: map.whatsapp,
    phoneDisplay: map.phone_display,
    cliqNumber: map.cliq_number,
    contactEmail: map.contact_email,
    adminNotifyEmail: map.admin_notify_email,
    shippingFee: Math.max(0, Number(map.shipping_fee) || 0),
    announcement: map.announcement,
    showWhatsappFloat: map.show_whatsapp_float !== "false",
  };
}

export function publicSettings(db) {
  const s = getSettings(db);
  return {
    storeName: s.storeName,
    whatsapp: s.whatsapp,
    phoneDisplay: s.phoneDisplay,
    cliqNumber: s.cliqNumber,
    contactEmail: s.contactEmail,
    shippingFee: s.shippingFee,
    announcement: s.announcement,
    showWhatsappFloat: s.showWhatsappFloat,
  };
}

export function mapProductRow(r) {
  let benefits = [];
  let sizes = undefined;
  try { benefits = JSON.parse(r.benefits_json || "[]"); } catch { benefits = []; }
  try { sizes = r.sizes_json ? JSON.parse(r.sizes_json) : undefined; } catch { sizes = undefined; }
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    image: r.image,
    desc: r.description,
    benefits,
    sizes: Array.isArray(sizes) && sizes.length > 0 ? sizes : undefined,
    price: r.price,
    oldPrice: r.old_price ?? undefined,
    unit: r.unit ?? undefined,
    rating: r.rating,
    reviews: r.reviews,
    badge: r.badge ?? undefined,
    badgeColor: r.badge_color ?? undefined,
    featured: Boolean(r.featured),
    bestSeller: Boolean(r.best_seller),
    inStock: Boolean(r.in_stock),
    active: Boolean(r.active),
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapOrderRow(db, r) {
  const items = db
    .prepare(
      `SELECT id, product_id AS productId, name, image, size_label AS sizeLabel,
              unit_price AS unitPrice, qty, line_total AS lineTotal
       FROM order_items WHERE order_id = ? ORDER BY id ASC`
    )
    .all(r.id);
  const history = db
    .prepare(
      `SELECT id, status, note, email_sent AS emailSent, updated_by AS updatedBy, created_at AS createdAt
       FROM order_status_history WHERE order_id = ? ORDER BY id DESC`
    )
    .all(r.id)
    .map((h) => ({ ...h, emailSent: Boolean(h.emailSent) }));
  return {
    id: r.id,
    userId: r.user_id,
    name: r.customer_name,
    email: r.customer_email,
    phone: r.phone,
    governorate: r.governorate,
    address: r.address,
    notes: r.notes || "",
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status,
    cliqReference: r.cliq_reference || "",
    subtotal: r.subtotal,
    shipping: r.shipping,
    total: r.total,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    items,
    history,
  };
}
