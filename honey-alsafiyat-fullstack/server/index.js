import "dotenv/config";
import fs from "fs";
import path from "path";
import express from "express";
import { ROOT_DIR, initDatabase } from "./db.js";
import { isLiveEmailConfigured } from "./security.js";
import { createAuthRouter } from "./routes/auth.js";
import { createStoreRouter } from "./routes/store.js";
import { createOrdersRouter } from "./routes/orders.js";
import { createAdminRouter } from "./routes/admin.js";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

const { db, uploadsDir, dbPath } = initDatabase();
const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

// Basic security headers (compatible with iframe previews)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

app.use(express.json({ limit: "1mb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    emailLive: isLiveEmailConfigured(),
    env: process.env.NODE_ENV || "development",
  });
});

// API routes
app.use("/api/auth", createAuthRouter(db));
app.use("/api/store", createStoreRouter(db));
app.use("/api/orders", createOrdersRouter(db));
app.use("/api/admin", createAdminRouter(db, { uploadsDir }));

// Uploaded images
app.use(
  "/uploads",
  express.static(uploadsDir, {
    maxAge: "30d",
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);

// Built frontend (dist/)
const distDir = path.join(ROOT_DIR, "dist");
if (fs.existsSync(distDir)) {
  app.use(
    "/assets",
    express.static(path.join(distDir, "assets"), { maxAge: "365d", immutable: true })
  );
  app.use(
    "/images",
    express.static(path.join(distDir, "images"), { maxAge: "30d" })
  );
  app.use(express.static(distDir, { index: false }));

  app.use((req, res, next) => {
    if (req.method === "GET" && !req.path.startsWith("/api/") && !req.path.startsWith("/uploads/")) {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      return res.sendFile(path.join(distDir, "index.html"));
    }
    next();
  });
} else {
  app.get("/", (_req, res) => {
    res.send("API is running. Run `npm run build` to serve the frontend.");
  });
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error("[SERVER ERROR]", err);
  res.status(err?.status || 500).json({ error: "حدث خطأ غير متوقع في الخادم" });
});

app.listen(PORT, HOST, () => {
  console.log(`[SERVER] Listening on http://${HOST}:${PORT}`);
  console.log(`[SERVER] Database: ${dbPath}`);
  console.log(`[SERVER] Email mode: ${isLiveEmailConfigured() ? "LIVE (Resend)" : "PREVIEW (logs to Admin Email Outbox)"}`);
});
