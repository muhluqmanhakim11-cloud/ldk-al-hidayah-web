import "dotenv/config";
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} from "@whiskeysockets/baileys";
import QRCode from "qrcode";
import fs from "fs";
import http from "http";

const BACKEND_URL = (process.env.BACKEND_URL || "http://localhost:3000").replace(/\/$/, "");
const WORKER_SECRET = process.env.WORKER_SECRET || "";
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS || 10000);

if (!WORKER_SECRET) {
  console.error("ERROR: WORKER_SECRET belum diset di .env");
  process.exit(1);
}

let sock = null;
let currentStatus = "disconnected";
let currentQrDataUrl = null;
let cachedGroups = [];
let isPolling = false;
const groupMetadataCache = new Map();

async function postJson(path, body) {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${WORKER_SECRET}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${path}`);
  }
  return res.json();
}

async function refreshGroups() {
  if (!sock || currentStatus !== "connected") return;
  try {
    const groupsObj = await sock.groupFetchAllParticipating();
    const list = [];
    for (const g of Object.values(groupsObj)) {
      groupMetadataCache.set(g.id, g);
      list.push({
        id: g.id,
        subject: g.subject || g.id,
      });
    }
    cachedGroups = list;
  } catch (err) {
    console.error("Gagal mengambil daftar grup:", err.message);
  }
}

async function ackWithRetry(body, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await postJson("/api/worker/whatsapp/ack", body);
    } catch (err) {
      if (attempt === maxRetries) throw err;
      await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
}

async function heartbeatAndProcessJobs() {
  if (isPolling) return;
  isPolling = true;
  try {
    const data = await postJson("/api/worker/whatsapp/heartbeat", {
      status: currentStatus,
      qrCode: currentQrDataUrl,
      groups: cachedGroups,
    });

    if (currentStatus === "connected" && Array.isArray(data.jobs) && data.jobs.length > 0) {
      for (const job of data.jobs) {
        try {
          const payload = { text: job.message };
          const targetJid = job.targetGroupId;
          let warningNote = "";

          if (targetJid.endsWith("@g.us")) {
            if (!groupMetadataCache.has(targetJid)) {
              try {
                const meta = await sock.groupMetadata(targetJid);
                if (meta) groupMetadataCache.set(targetJid, meta);
              } catch (metaErr) {
                console.warn(`Gagal ambil metadata grup ${targetJid}:`, metaErr.message);
              }
            }
            if (Array.isArray(job.mentions) && job.mentions.length > 0) {
              payload.mentions = job.mentions;
            }
          }

          await sock.sendMessage(targetJid, payload);
          await ackWithRetry({
            outboxId: job.id,
            success: true,
            providerResponse: warningNote || "Terkirim oleh Baileys Worker",
          });
          console.log(`[OK] Pesan outbox #${job.id} terkirim ke ${targetJid}`);
        } catch (sendErr) {
          const errDetail = sendErr?.data
            ? `${sendErr.message} (${JSON.stringify(sendErr.data)})`
            : sendErr?.message || String(sendErr);
          try {
            await ackWithRetry({
              outboxId: job.id,
              success: false,
              error: errDetail,
            });
          } catch (ackErr) {
            console.error(`[ACK FAIL] Outbox #${job.id}:`, ackErr.message);
          }
          console.error(`[FAIL] Pesan outbox #${job.id} gagal:`, errDetail);
        }
        // Jitter jeda acak 2-5 detik antar pengiriman
        const jitterMs = 2000 + Math.floor(Math.random() * 3000);
        await new Promise((r) => setTimeout(r, jitterMs));
      }
    }
  } catch (err) {
    console.error("Heartbeat error:", err.message);
  } finally {
    isPolling = false;
  }
}

async function startWorker() {
  const { state, saveCreds } = await useMultiFileAuthState("./auth_info");
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    cachedGroupMetadata: async (jid) => groupMetadataCache.get(jid),
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("groups.update", async (updates) => {
    for (const u of updates) {
      if (!u.id) continue;
      try {
        const meta = await sock.groupMetadata(u.id);
        if (meta) groupMetadataCache.set(u.id, meta);
      } catch {
        // ignore
      }
    }
  });

  sock.ev.on("group-participants.update", async (event) => {
    if (!event?.id) return;
    try {
      const meta = await sock.groupMetadata(event.id);
      if (meta) groupMetadataCache.set(event.id, meta);
    } catch {
      // ignore
    }
  });

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      currentStatus = "qr_ready";
      currentQrDataUrl = await QRCode.toDataURL(qr);
      console.log("QR Code siap dipindai dari Dashboard SUPER_ADMIN atau terminal.");
      await heartbeatAndProcessJobs();
    }

    if (connection === "open") {
      currentStatus = "connected";
      currentQrDataUrl = null;
      console.log("WhatsApp Worker terhubung!");
      await refreshGroups();
      await heartbeatAndProcessJobs();
    }

    if (connection === "close") {
      currentStatus = "disconnected";
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.log("Koneksi terputus. Reconnect:", shouldReconnect);
      if (shouldReconnect) {
        setTimeout(startWorker, 5000);
      } else {
        console.log("Sesi logged out. Menghapus sesi lama & menyiapkan QR baru...");
        fs.rmSync("./auth_info", { recursive: true, force: true });
        setTimeout(startWorker, 3000);
      }
    }
  });
}

startWorker();
setInterval(heartbeatAndProcessJobs, POLL_INTERVAL_MS);

// Health check HTTP server untuk Render / Koyeb / PaaS
const PORT = Number(process.env.PORT || 8000);
http
  .createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, status: currentStatus }));
  })
  .listen(PORT, () => {
    console.log(`Health check server listening on port ${PORT}`);
  });
