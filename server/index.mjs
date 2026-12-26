import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createServer as createViteServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const dataDir = path.join(root, "data");
const dbFile = path.join(dataDir, "store.json");
const isProd = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT || (isProd ? 4173 : 5173));
const API_PORT = 8787;

fs.mkdirSync(dataDir, { recursive: true });

function loadDb() {
  if (!fs.existsSync(dbFile)) return { users: {}, sessions: {}, saves: {}, outbox: [] };
  return JSON.parse(fs.readFileSync(dbFile, "utf8"));
}

function saveDb(db) {
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
}

function hashPass(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return { salt, hash };
}

function checkPass(password, salt, hash) {
  const next = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(next, "hex"), Buffer.from(hash, "hex"));
}

function token() {
  return crypto.randomBytes(24).toString("hex");
}

function code6() {
  return String(crypto.randomInt(100000, 999999));
}

function publicUser(user) {
  return { id: user.id, email: user.email, confirmed: user.confirmed };
}

function mail(db, to, subject, body) {
  db.outbox.unshift({ to, subject, body, at: Date.now() });
  db.outbox = db.outbox.slice(0, 40);
  console.log(`[mail] ${to} | ${subject} | ${body}`);
}

const api = express();
api.use(express.json({ limit: "2mb" }));

api.get("/api/health", (_req, res) => {
  res.json({ ok: true, google: Boolean(process.env.GOOGLE_CLIENT_ID) });
});

api.post("/api/register", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email.includes("@") || password.length < 6) return res.status(400).json({ error: "invalid" });
  const db = loadDb();
  if (db.users[email]) return res.status(409).json({ error: "taken" });
  const { salt, hash } = hashPass(password);
  const confirm = code6();
  db.users[email] = {
    id: token(),
    email,
    salt,
    hash,
    confirmed: false,
    confirm,
    recover: null,
    google: false,
  };
  mail(db, email, "NVA confirm", `Code: ${confirm}`);
  saveDb(db);
  res.json({ ok: true, localCode: confirm });
});

api.post("/api/confirm", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const code = String(req.body.code || "");
  const db = loadDb();
  const user = db.users[email];
  if (!user || user.confirm !== code) return res.status(400).json({ error: "invalid" });
  user.confirmed = true;
  user.confirm = null;
  saveDb(db);
  res.json({ ok: true });
});

api.post("/api/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const db = loadDb();
  const user = db.users[email];
  if (!user || user.google || !checkPass(password, user.salt, user.hash)) {
    return res.status(401).json({ error: "badLogin" });
  }
  if (!user.confirmed) return res.status(403).json({ error: "unconfirmed" });
  const session = token();
  db.sessions[session] = { email, at: Date.now() };
  saveDb(db);
  res.json({ token: session, user: publicUser(user) });
});

api.post("/api/recover", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const db = loadDb();
  const user = db.users[email];
  if (!user) return res.json({ ok: true });
  user.recover = code6();
  mail(db, email, "NVA recover", `Code: ${user.recover}`);
  saveDb(db);
  res.json({ ok: true, localCode: user.recover });
});

api.post("/api/reset", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const code = String(req.body.code || "");
  const password = String(req.body.password || "");
  const db = loadDb();
  const user = db.users[email];
  if (!user || user.recover !== code || password.length < 6) return res.status(400).json({ error: "invalid" });
  const next = hashPass(password);
  user.salt = next.salt;
  user.hash = next.hash;
  user.recover = null;
  user.confirmed = true;
  saveDb(db);
  res.json({ ok: true });
});

api.post("/api/google", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const googleId = String(req.body.googleId || "");
  if (!process.env.GOOGLE_CLIENT_ID && process.env.NODE_ENV === "production") {
    return res.status(501).json({ error: "googleOff" });
  }
  if (!email.includes("@") || !googleId) return res.status(400).json({ error: "invalid" });
  const db = loadDb();
  if (!db.users[email]) {
    db.users[email] = {
      id: token(),
      email,
      salt: "",
      hash: "",
      confirmed: true,
      confirm: null,
      recover: null,
      google: true,
      googleId,
    };
  }
  const user = db.users[email];
  const session = token();
  db.sessions[session] = { email, at: Date.now() };
  saveDb(db);
  res.json({ token: session, user: publicUser(user) });
});

function auth(req, res, next) {
  const header = String(req.headers.authorization || "");
  const session = header.replace("Bearer ", "");
  const db = loadDb();
  const row = db.sessions[session];
  if (!row) return res.status(401).json({ error: "auth" });
  req.db = db;
  req.email = row.email;
  req.session = session;
  next();
}

api.get("/api/me", auth, (req, res) => {
  res.json({ user: publicUser(req.db.users[req.email]) });
});

api.post("/api/logout", auth, (req, res) => {
  delete req.db.sessions[req.session];
  saveDb(req.db);
  res.json({ ok: true });
});

api.get("/api/saves", auth, (req, res) => {
  res.json({ slots: req.db.saves[req.email] || [null, null, null] });
});

api.put("/api/saves", auth, (req, res) => {
  const slots = Array.isArray(req.body.slots) ? req.body.slots.slice(0, 3) : [null, null, null];
  req.db.saves[req.email] = slots;
  saveDb(req.db);
  res.json({ ok: true });
});

async function start() {
  if (!isProd) {
    const app = express();
    app.use(api);
    const vite = await createViteServer({
      root,
      server: { middlewareMode: true, watch: { ignored: ["**/nssexample/**"] } },
      appType: "spa",
    });
    app.use(vite.middlewares);
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`NVA http://127.0.0.1:${PORT}`);
    });
    return;
  }

  const dist = path.join(root, "dist");
  api.use(express.static(dist));
  api.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
  api.listen(PORT, "0.0.0.0", () => console.log(`NVA http://127.0.0.1:${PORT}`));
}

start();
