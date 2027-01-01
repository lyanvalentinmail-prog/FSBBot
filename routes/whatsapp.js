// WhatsApp Connection API Routes
const express = require('express');
const { requireAuth } = require('../auth/middleware');
const { Bot } = require('../db/models');
const connector = require('../whatsapp/connector');

const router = express.Router();

// QR Code state storage (in-memory per session)
const qrStates = new Map();

// POST /api/whatsapp/connect - Start connection (QR or pairing code)
router.post('/connect', requireAuth, async (req, res) => {
  try {
    const { bot_id, method = 'qr', phone_number } = req.body;

    // Verify bot belongs to user
    const bot = Bot.findById(bot_id);
    if (!bot) {
      return res.status(404).json({ error: 'Bot no encontrado' });
    }
    if (bot.user_id !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permiso para este bot' });
    }

    // Check if already connected
    const existingConn = connector.getConnection(`bot-${bot_id}`);
    if (existingConn && existingConn.status === 'connected') {
      return res.json({
        status: 'connected',
        phone: existingConn.phone,
        sessionId: `bot-${bot_id}`
      });
    }

    // Disconnect existing if any
    if (existingConn) {
      await connector.disconnectSession(`bot-${bot_id}`);
    }

    const sessionId = `bot-${bot_id}`;

    // Clear any previous QR state
    qrStates.delete(sessionId);

    if (method === 'pairing') {
      // Pairing code method
      if (!phone_number) {
        return res.status(400).json({ error: 'Se requiere phone_number para pairing code' });
      }

      // Clean phone number
      const cleanPhone = phone_number.replace(/[\s\-\(\)+]/g, '');
      if (cleanPhone.length < 8) {
        return res.status(400).json({ error: 'Número de teléfono inválido' });
      }

      let pairingCode = null;

      await connector.createConnection(sessionId, {
        usePairingCode: true,
        phoneNumber: cleanPhone,
        onPairingCode: (code) => {
          pairingCode = code;
          qrStates.set(sessionId, { type: 'pairing', code, timestamp: Date.now() });
        },
        onConnected: (user) => {
          Bot.update(bot_id, { status: 'active' });
          qrStates.delete(sessionId);
          console.log(`[${sessionId}] Connected: ${user?.id}`);
        },
        onDisconnected: (reason) => {
          console.log(`[${sessionId}] Disconnected: ${reason}`);
        }
      });

      // Wait a moment for pairing code to be generated
      await new Promise(resolve => setTimeout(resolve, 4000));

      const state = qrStates.get(sessionId);

      res.json({
        status: state?.type === 'pairing' ? 'pairing_code_ready' : 'connecting',
        sessionId,
        pairingCode: state?.code || null,
        message: state?.code
          ? `Introduce este código en WhatsApp: Dispositivos vinculados > Vincular con número de teléfono`
          : 'Generando código de vinculación...'
      });

    } else {
      // QR code method (default)
      let qrDataUrl = null;

      await connector.createConnection(sessionId, {
        onQR: (qrUrl) => {
          qrDataUrl = qrUrl;
          qrStates.set(sessionId, { type: 'qr', qr: qrUrl, timestamp: Date.now() });
        },
        onConnected: (user) => {
          Bot.update(bot_id, { status: 'active' });
          qrStates.delete(sessionId);
          console.log(`[${sessionId}] Connected: ${user?.id}`);
        },
        onDisconnected: (reason) => {
          console.log(`[${sessionId}] Disconnected: ${reason}`);
        }
      });

      // Wait for QR to be generated
      let attempts = 0;
      while (!qrDataUrl && attempts < 20) {
        await new Promise(resolve => setTimeout(resolve, 500));
        const state = qrStates.get(sessionId);
        if (state?.type === 'qr') {
          qrDataUrl = state.qr;
          break;
        }
        attempts++;
      }

      res.json({
        status: qrDataUrl ? 'qr_ready' : 'generating',
        sessionId,
        qr: qrDataUrl,
        message: qrDataUrl
          ? 'Escanea este código QR en WhatsApp: Dispositivos vinculados > Vincular un dispositivo'
          : 'Generando código QR...'
      });
    }
  } catch (err) {
    console.error('Connect error:', err);
    res.status(500).json({ error: 'Error al iniciar conexión: ' + err.message });
  }
});

// GET /api/whatsapp/status/:botId - Get connection status
router.get('/status/:botId', requireAuth, (req, res) => {
  const botId = parseInt(req.params.botId);
  const bot = Bot.findById(botId);

  if (!bot) {
    return res.status(404).json({ error: 'Bot no encontrado' });
  }
  if (bot.user_id !== req.user.id) {
    return res.status(403).json({ error: 'No tienes permiso' });
  }

  const conn = connector.getConnection(`bot-${botId}`);
  const qrState = qrStates.get(`bot-${botId}`);

  if (!conn) {
    return res.json({
      status: 'disconnected',
      sessionId: `bot-${botId}`
    });
  }

  const response = {
    status: conn.status,
    sessionId: conn.sessionId,
    phone: conn.phone,
    connectedAt: conn.connectedAt,
    createdAt: conn.createdAt
  };

  // Include QR or pairing code if available
  if (qrState?.type === 'qr' && conn.status === 'waiting_qr') {
    response.qr = qrState.qr;
  }
  if (qrState?.type === 'pairing' && conn.status === 'waiting_pairing') {
    response.pairingCode = qrState.code;
  }

  res.json(response);
});

// GET /api/whatsapp/qr/:botId - Get current QR code
router.get('/qr/:botId', requireAuth, (req, res) => {
  const botId = parseInt(req.params.botId);
  const state = qrStates.get(`bot-${botId}`);

  if (state?.type === 'qr') {
    res.json({ qr: state.qr, timestamp: state.timestamp });
  } else {
    res.json({ qr: null, message: 'No hay QR disponible' });
  }
});

// POST /api/whatsapp/disconnect/:botId - Disconnect
router.post('/disconnect/:botId', requireAuth, async (req, res) => {
  try {
    const botId = parseInt(req.params.botId);
    const bot = Bot.findById(botId);

    if (!bot) {
      return res.status(404).json({ error: 'Bot no encontrado' });
    }
    if (bot.user_id !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permiso' });
    }

    await connector.disconnectSession(`bot-${botId}`);
    Bot.update(botId, { status: 'inactive' });
    qrStates.delete(`bot-${botId}`);

    res.json({ message: 'Bot desconectado' });
  } catch (err) {
    console.error('Disconnect error:', err);
    res.status(500).json({ error: 'Error al desconectar' });
  }
});

// GET /api/whatsapp/sessions - List all active sessions (admin)
router.get('/sessions', requireAuth, (req, res) => {
  const sessions = connector.getAllConnections();
  const diskSessions = connector.listSessionFolders();

  res.json({
    active: sessions,
    disk: diskSessions
  });
});

module.exports = router;
