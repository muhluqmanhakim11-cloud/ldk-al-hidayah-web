require("dotenv").config();
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require("@whiskeysockets/baileys");
const QRCode = require("qrcode");
const fs = require("fs");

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
    cachedGroups = Object.values(groupsObj).map((g) => ({
      id: g.id,
      subject: g.subject || g.id,
    }));
  } catch (err) {
    console.error("Gagal mengambil daftar grup:", err.message);
  }
}

async function heartbeatAndProcessJobs() {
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
          let targetJid = job.targetGroupId;
          let warningNote = "";

          if (!targetJid.endsWith("@g.us")) {
            const phone = targetJid.split("@")[0];
            const [waCheck] = await sock.onWhatsApp(phone);
            if (!waCheck || !waCheck.exists) {
              throw new Error(`Nomor ${phone} tidak terdaftar di WhatsApp`);
            }
            targetJid = waCheck.jid;
            await sock.presenceSubscribe(targetJid).catch(() => {});
            await sock.assertSessions([targetJid], true).catch(() => {});
          } else if (Array.isArray(job.mentions) && job.mentions.length > 0) {
            try {
              const meta = await sock.groupMetadata(targetJid);
              const hasMember = job.mentions.some((m) =>
                meta.participants.some((p) => p.id === m || p.phoneNumber === m)
              );
              payload.mentions = job.mentions;
              if (!hasMember) {
                warningNote = "Terkirim (catatan: peserta grup memakai LID)";
              }
            } catch {
              payload.mentions = job.mentions;
            }
          }

          await sock.sendMessage(targetJid, payload);
          await postJson("/api/worker/whatsapp/ack", {
            outboxId: job.id,
            success: true,
            providerResponse: warningNote || "Terkirim oleh Baileys Worker",
          });
          console.log(`[OK] Pesan outbox #${job.id} terkirim ke ${job.targetGroupId}`);
        } catch (sendErr) {
          await postJson("/api/worker/whatsapp/ack", {
            outboxId: job.id,
            success: false,
            error: sendErr.message,
          });
          console.error(`[FAIL] Pesan outbox #${job.id} gagal:`, sendErr.message);
        }
        // Jitter jeda acak 2-5 detik antar pengiriman
        const jitterMs = 2000 + Math.floor(Math.random() * 3000);
        await new Promise((r) => setTimeout(r, jitterMs));
      }
    }
  } catch (err) {
    console.error("Heartbeat error:", err.message);
  }
}

async function startWorker() {
  const { state, saveCreds } = await useMultiFileAuthState("./auth_info");
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
  });

  sock.ev.on("creds.update", saveCreds);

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
