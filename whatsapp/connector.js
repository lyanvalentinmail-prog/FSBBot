// WhatsApp Bot Connector using Baileys
// Handles QR code generation and pairing code for bot linking

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  isJidBroadcast,
  isJidStatusBroadcast
} = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const pino = require('pino');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Sessions directory (different for Vercel vs local)
const SESSIONS_DIR = path.join(__dirname, '..', 'sessions');
if (!fs.existsSync(SESSIONS_DIR)) {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

// Logger
const logger = pino({ level: 'silent' });

// Active connections store
const connections = new Map();

// Generate a unique session ID
function generateSessionId() {
  return 'fsb-' + crypto.randomBytes(8).toString('hex');
}

// Get auth folder for a session
function getSessionFolder(sessionId) {
  const folder = path.join(SESSIONS_DIR, sessionId);
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }
  return folder;
}

// Create a WhatsApp connection
async function createConnection(sessionId, options = {}) {
  const {
    onQR = () => {},
    onPairingCode = () => {},
    onConnected = () => {},
    onDisconnected = () => {},
    usePairingCode = false,
    phoneNumber = null
  } = options;

  const sessionFolder = getSessionFolder(sessionId);
  const { state, saveCreds } = await useMultiFileAuthState(sessionFolder);

  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: makeCacheableSignalKeyStore(state.auth, logger),
    printQRInTerminal: false,
    logger,
    browser: ['FSBBot', 'Chrome', '1.0.0'],
    generateHighQualityLinkPreview: false,
    syncFullHistory: false,
    markOnlineOnConnect: true
  });

  // Store connection info
  connections.set(sessionId, {
    sock,
    sessionId,
    status: 'connecting',
    qr: null,
    pairingCode: null,
    phone: null,
    connectedAt: null,
    createdAt: new Date().toISOString()
  });

  // Handle connection updates
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    const conn = connections.get(sessionId);

    if (qr) {
      // Generate QR code as data URL
      try {
        const qrDataUrl = await QRCode.toDataURL(qr, {
          width: 280,
          margin: 1,
          color: { dark: '#000000', light: '#ffffff' }
        });
        if (conn) {
          conn.qr = qrDataUrl;
          conn.status = 'waiting_qr';
        }
        onQR(qrDataUrl, sessionId);
      } catch (err) {
        console.error('QR generation error:', err.message);
      }
    }

    if (connection === 'open') {
      if (conn) {
        conn.status = 'connected';
        conn.phone = sock.user?.id?.split(':')[0] || null;
        conn.connectedAt = new Date().toISOString();
        conn.qr = null;
        conn.pairingCode = null;
      }
      onConnected(sock.user, sessionId);
    }

    if (connection === 'close') {
      const reason = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = reason !== DisconnectReason.loggedOut;

      if (conn) {
        conn.status = shouldReconnect ? 'reconnecting' : 'disconnected';
      }

      onDisconnected(reason, sessionId);

      if (shouldReconnect) {
        console.log(`[${sessionId}] Reconnecting...`);
        setTimeout(() => createConnection(sessionId, options), 3000);
      } else {
        // Clean up session files if logged out
        connections.delete(sessionId);
        const folder = getSessionFolder(sessionId);
        try {
          fs.rmSync(folder, { recursive: true, force: true });
        } catch (e) {}
      }
    }
  });

  // Handle credentials update
  sock.ev.on('creds.update', saveCreds);

  // If using pairing code, request it after a brief delay
  if (usePairingCode && phoneNumber) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(phoneNumber);
        if (conn) {
          conn.pairingCode = code;
          conn.status = 'waiting_pairing';
        }
        onPairingCode(code, sessionId);
      } catch (err) {
        console.error(`[${sessionId}] Pairing code error:`, err.message);
      }
    }, 2000);
  }

  // Handle messages (basic echo for now)
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    if (isJidBroadcast(msg.key.remoteJid) || isJidStatusBroadcast(msg.key.remoteJid)) return;

    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';

    // Handle .menu command
    if (text === '.menu' || text === '.help') {
      const menuText = buildMenuText();
      await sock.sendMessage(msg.key.remoteJid, { text: menuText }, { quoted: msg });
    }

    // Handle .ping
    if (text === '.ping') {
      await sock.sendMessage(msg.key.remoteJid, { text: '🏓 ¡Pong! FSBBot está funcionando.' }, { quoted: msg });
    }
  });

  return sock;
}

// Build menu text
function buildMenuText() {
  return `╭━━〔 ✦ FSBBot ✦ 〕━━╮
┃ ◈ WhatsApp Bot
┃ ◈ Prefix: .
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎮 JUEGOS 〕━━╮
┃ ◇ .ttt @rival — 3 en raya
┃ ◇ .c4 @rival — Conecta 4
┃ ◇ .ahorcado — Ahorcado
┃ ◇ .uno — Uno
┃ ◇ .mafia — Mafia
┃ ◇ .wordle — Wordle
┃ ◇ .naval @rival — Batalla naval
┃ ◇ .trivia — Trivia
╰━━━━━━━━━━━━━━━━━━╯

╭━━〔 💰 ECONOMÍA 〕━━╮
┃ ◇ .trabajar — Trabajar
┃ ◇ .crimen — Crimen
┃ ◇ .robar @user — Robar
┃ ◇ .banco — Banco
┃ ◇ .apostar — Apostar
┃ ◇ .diario — Premio diario
┃ ◇ .ruleta — Ruleta
╰━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎨 STICKERS 〕━━╮
┃ ◇ .s — Sticker (foto/video)
┃ ◇ .sa — Sticker con audio
┃ ◇ .sapro — Sticker optimizado
┃ ◇ .pack — Crear pack
┃ ◇ .wm — Watermark
╰━━━━━━━━━━━━━━━━━━━╯

╭━━〔 ⬇️ DESCARGAS 〕━━╮
┃ ◇ .tt <link> — TikTok
┃ ◇ .ig <link> — Instagram
┃ ◇ .yt <link> — YouTube
┃ ◇ .fb <link> — Facebook
┃ ◇ .tw <link> — Twitter/X
┃ ◇ .spotify <link> — Spotify
╰━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🛡️ MODERACIÓN 〕━━╮
┃ ◇ .configurar — Config grupo
┃ ◇ .activar antispam — Anti spam
┃ ◇ .activar antienlaces — Anti links
┃ ◇ .advertir @user — Advertir
┃ ◇ .expulsar @user — Expulsar
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 😂 MEMES 〕━━╮
┃ ◇ .gaycard @user
┃ ◇ .simp @user
┃ ◇ .sebusca @user
┃ ◇ .scouter @user
┃ ◇ .pokecarta @user
┃ ◇ .ship @user @user
╰━━━━━━━━━━━━━━━━━╯

✦ FSBBot · 296 comandos
✦ .help <comando> para más info`;
}

// Get connection status
function getConnection(sessionId) {
  return connections.get(sessionId) || null;
}

// Get all connections
function getAllConnections() {
  return Array.from(connections.values()).map(c => ({
    sessionId: c.sessionId,
    status: c.status,
    phone: c.phone,
    connectedAt: c.connectedAt,
    createdAt: c.createdAt
  }));
}

// Disconnect and cleanup
async function disconnectSession(sessionId) {
  const conn = connections.get(sessionId);
  if (conn && conn.sock) {
    try {
      conn.sock.end(undefined);
    } catch (e) {}
  }
  connections.delete(sessionId);

  // Clean session files
  const folder = getSessionFolder(sessionId);
  try {
    fs.rmSync(folder, { recursive: true, force: true });
  } catch (e) {}

  return true;
}

// List sessions on disk
function listSessionFolders() {
  if (!fs.existsSync(SESSIONS_DIR)) return [];
  return fs.readdirSync(SESSIONS_DIR).filter(f => {
    const stat = fs.statSync(path.join(SESSIONS_DIR, f));
    return stat.isDirectory();
  });
}

module.exports = {
  generateSessionId,
  createConnection,
  getConnection,
  getAllConnections,
  disconnectSession,
  listSessionFolders,
  getSessionFolder,
  SESSIONS_DIR
};
