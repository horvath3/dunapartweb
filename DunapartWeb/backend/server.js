const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 4000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const defaultDb = {
  notifications: [],
  programSupportCounts: {},
  programSupportDevices: {},
  content: null,
  updatedAt: new Date().toISOString(),
};

function ensureDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(defaultDb, null, 2), "utf8");
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDb(db) {
  db.updatedAt = new Date().toISOString();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

function send(res, status, data) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,x-admin-password,authorization",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function isAdmin(req, body = {}) {
  if (!ADMIN_PASSWORD) return false;
  const headerPassword = req.headers["x-admin-password"];
  const auth = req.headers.authorization || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return body.adminPassword === ADMIN_PASSWORD || headerPassword === ADMIN_PASSWORD || bearer === ADMIN_PASSWORD;
}

function publicState(db) {
  return {
    ok: true,
    source: "central-backend",
    updatedAt: db.updatedAt,
    notifications: db.notifications,
    programSupportCounts: db.programSupportCounts,
    content: db.content,
  };
}

async function handle(req, res) {
  if (req.method === "OPTIONS") {
    send(res, 200, { ok: true });
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const db = readDb();

  if (req.method === "GET" && url.pathname === "/health") {
    send(res, 200, {
      ok: true,
      service: "dunapart-sync-backend",
      adminConfigured: Boolean(ADMIN_PASSWORD),
    });
    return;
  }

  if (req.method === "GET" && (url.pathname === "/api/state" || url.pathname === "/state")) {
    send(res, 200, publicState(db));
    return;
  }

  if (req.method === "GET" && (url.pathname === "/api/notifications" || url.pathname === "/notifications")) {
    send(res, 200, { ok: true, notifications: db.notifications, updatedAt: db.updatedAt });
    return;
  }

  if (req.method === "POST" && (url.pathname === "/api/notifications" || url.pathname === "/send-notification")) {
    const body = await readBody(req);
    if (!ADMIN_PASSWORD) {
      send(res, 500, { ok: false, error: "ADMIN_PASSWORD nincs beallitva a backend kornyezetben." });
      return;
    }
    if (!isAdmin(req, body)) {
      send(res, 401, { ok: false, error: "Nincs admin jogosultsag." });
      return;
    }

    const notification = {
      id: `notice-${Date.now()}`,
      title: String(body.title || "Dunapart értesítés").trim(),
      body: String(body.body || body.message || "Új üzenet érkezett.").trim(),
      type: body.type || "important",
      sentAt: new Date().toLocaleString("hu-HU"),
      createdAt: new Date().toISOString(),
    };

    db.notifications.unshift(notification);
    db.notifications = db.notifications.slice(0, 100);
    writeDb(db);
    send(res, 200, { ok: true, notification, count: db.notifications.length });
    return;
  }

  if (req.method === "POST" && (url.pathname === "/api/content" || url.pathname === "/content")) {
    const body = await readBody(req);
    if (!ADMIN_PASSWORD) {
      send(res, 500, { ok: false, error: "ADMIN_PASSWORD nincs beallitva a backend kornyezetben." });
      return;
    }
    if (!isAdmin(req, body)) {
      send(res, 401, { ok: false, error: "Nincs admin jogosultsag." });
      return;
    }
    db.content = body.content || null;
    writeDb(db);
    send(res, 200, { ok: true, updatedAt: db.updatedAt });
    return;
  }

  if (req.method === "POST" && (url.pathname === "/api/support" || url.pathname === "/support")) {
    const body = await readBody(req);
    const programId = String(body.programId || "");
    const deviceId = String(body.deviceId || "");

    if (!programId || !deviceId) {
      send(res, 400, { ok: false, error: "Hianyzik a programId vagy deviceId." });
      return;
    }

    db.programSupportDevices[programId] ||= [];
    db.programSupportCounts[programId] ||= 0;

    if (!db.programSupportDevices[programId].includes(deviceId)) {
      db.programSupportDevices[programId].push(deviceId);
      db.programSupportCounts[programId] += 1;
      writeDb(db);
    }

    send(res, 200, {
      ok: true,
      programId,
      supported: true,
      count: db.programSupportCounts[programId],
      programSupportCounts: db.programSupportCounts,
    });
    return;
  }

  send(res, 404, { ok: false, error: "Endpoint nem talalhato." });
}

http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error(error);
    send(res, 500, { ok: false, error: error.message });
  });
}).listen(PORT, "0.0.0.0", () => {
  ensureDb();
  console.log(`Dunapart sync backend fut: http://localhost:${PORT}`);
  console.log(ADMIN_PASSWORD ? "Admin jelszo beallitva." : "FIGYELEM: ADMIN_PASSWORD nincs beallitva.");
});
