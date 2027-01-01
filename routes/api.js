const express = require('express');
const { Bot, Group, User, Command, CommandLog, Stats } = require('../db/models');
const { requireAuth, optionalAuth } = require('../auth/middleware');
const crypto = require('crypto');

const router = express.Router();

// ========== STATS (público) ==========

// GET /api/stats - Estadísticas reales de la plataforma
router.get('/stats', (req, res) => {
  const stats = Stats.getRealStats();
  res.json(stats);
});

// GET /api/stats/top-commands
router.get('/stats/top-commands', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 10, 50);
  const topCommands = CommandLog.getTopCommands(limit);
  res.json(topCommands);
});

// GET /api/stats/top-bots
router.get('/stats/top-bots', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 10, 50);
  const topBots = CommandLog.getTopBots(limit);
  res.json(topBots);
});

// ========== COMMANDS (público) ==========

// GET /api/commands - Lista todos los comandos
router.get('/commands', (req, res) => {
  const category = req.query.category;
  let commands;

  if (category && category !== 'all') {
    commands = Command.findByCategory(category);
  } else {
    commands = Command.findAll();
  }

  const count = Command.count();
  const byCategory = Command.countByCategory();

  res.json({
    commands,
    total: count,
    byCategory
  });
});

// GET /api/commands/categories
router.get('/commands/categories', (req, res) => {
  const categories = Command.countByCategory();
  res.json(categories);
});

// ========== BOTS ==========

// GET /api/bots - Lista bots públicos
router.get('/bots', (req, res) => {
  const bots = Bot.findPublic();
  res.json({
    bots: bots.map(b => ({
      id: b.id,
      name: b.name,
      phone: b.phone,
      owner_name: b.owner_name,
      status: b.status,
      commands_used: b.commands_used,
      created_at: b.created_at
    })),
    total: bots.length
  });
});

// GET /api/bots/mine - Mis bots (requiere auth)
router.get('/bots/mine', requireAuth, (req, res) => {
  const bots = Bot.findByUserId(req.user.id);
  res.json({
    bots: bots.map(b => ({
      id: b.id,
      name: b.name,
      phone: b.phone,
      status: b.status,
      is_public: b.is_public,
      is_premium: b.is_premium,
      currency: b.currency,
      prefix: b.prefix,
      greeting: b.greeting,
      commands_used: b.commands_used,
      created_at: b.created_at,
      last_active: b.last_active
    })),
    total: bots.length
  });
});

// POST /api/bots - Crear un nuevo bot
router.post('/bots', requireAuth, (req, res) => {
  try {
    const { phone, name } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'El número de teléfono es requerido' });
    }

    // Validar formato de teléfono
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    if (!/^\+?\d{8,15}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Número de teléfono inválido. Debe tener entre 8 y 15 dígitos.' });
    }

    // Verificar si ya existe un bot con ese número
    const existing = Bot.findByPhone(cleanPhone);
    if (existing) {
      // Si el bot existe pero pertenece al mismo usuario, devolver error amigable
      if (existing.user_id === req.user.id) {
        return res.status(409).json({ error: 'Ya tienes un bot vinculado a ese número' });
      }
      return res.status(409).json({ error: 'Ya existe un bot vinculado a ese número' });
    }

    const bot = Bot.create(req.user.id, cleanPhone, name || 'FSBBot');

    res.status(201).json({
      message: 'Bot creado exitosamente',
      bot: {
        id: bot.id,
        name: bot.name,
        phone: bot.phone,
        status: bot.status,
        created_at: bot.created_at
      }
    });
  } catch (err) {
    console.error('Create bot error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// PATCH /api/bots/:id - Actualizar bot
router.patch('/bots/:id', requireAuth, (req, res) => {
  try {
    const botId = parseInt(req.params.id);
    const bot = Bot.findById(botId);

    if (!bot) {
      return res.status(404).json({ error: 'Bot no encontrado' });
    }

    if (bot.user_id !== req.user.id && !req.user.is_admin) {
      return res.status(403).json({ error: 'No tienes permiso para modificar este bot' });
    }

    const allowedFields = ['name', 'currency', 'prefix', 'greeting', 'is_public', 'status'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    // Validaciones
    if (updates.prefix && updates.prefix.length > 5) {
      return res.status(400).json({ error: 'El prefijo no puede tener más de 5 caracteres' });
    }

    if (updates.greeting && updates.greeting.length > 500) {
      return res.status(400).json({ error: 'El saludo no puede tener más de 500 caracteres' });
    }

    if (updates.name && updates.name.length > 50) {
      return res.status(400).json({ error: 'El nombre no puede tener más de 50 caracteres' });
    }

    const updated = Bot.update(botId, updates);

    res.json({
      message: 'Bot actualizado',
      bot: {
        id: updated.id,
        name: updated.name,
        phone: updated.phone,
        status: updated.status,
        currency: updated.currency,
        prefix: updated.prefix,
        greeting: updated.greeting,
        is_public: updated.is_public,
        is_premium: updated.is_premium,
        commands_used: updated.commands_used,
        last_active: updated.last_active
      }
    });
  } catch (err) {
    console.error('Update bot error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// DELETE /api/bots/:id - Eliminar bot
router.delete('/bots/:id', requireAuth, (req, res) => {
  try {
    const botId = parseInt(req.params.id);
    const bot = Bot.findById(botId);

    if (!bot) {
      return res.status(404).json({ error: 'Bot no encontrado' });
    }

    if (bot.user_id !== req.user.id && !req.user.is_admin) {
      return res.status(403).json({ error: 'No tienes permiso para eliminar este bot' });
    }

    Bot.delete(botId);
    res.json({ message: 'Bot eliminado correctamente' });
  } catch (err) {
    console.error('Delete bot error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/bots/:id/log-command - Registrar uso de comando
router.post('/bots/:id/log-command', requireAuth, (req, res) => {
  try {
    const botId = parseInt(req.params.id);
    const { command_name, user_phone, group_id } = req.body;

    const bot = Bot.findById(botId);
    if (!bot) {
      return res.status(404).json({ error: 'Bot no encontrado' });
    }

    if (bot.user_id !== req.user.id && !req.user.is_admin) {
      return res.status(403).json({ error: 'No tienes permiso' });
    }

    const command = Command.findByName(command_name);
    if (!command) {
      return res.status(404).json({ error: 'Comando no encontrado' });
    }

    CommandLog.create(botId, command.id, user_phone || null, group_id || null);
    Bot.incrementCommandsUsed(botId);

    res.json({ message: 'Comando registrado' });
  } catch (err) {
    console.error('Log command error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ========== GROUPS ==========

// GET /api/groups - Lista todos los grupos
router.get('/groups', (req, res) => {
  const groups = Group.findAll();
  res.json({
    groups: groups.map(g => ({
      id: g.id,
      name: g.name,
      invite_code: g.invite_code,
      invite_link: g.invite_link,
      member_count: g.member_count,
      is_premium: g.is_premium,
      is_official: g.is_official,
      bot_name: g.bot_name || 'Sin bot',
      bot_phone: g.bot_phone || null,
      owner_name: g.owner_name || null,
      created_at: g.created_at
    })),
    total: groups.length,
    totalMembers: groups.reduce((sum, g) => sum + g.member_count, 0)
  });
});

// GET /api/groups/:code - Obtener grupo por código de invitación
router.get('/groups/:code', (req, res) => {
  const group = Group.findByInviteCode(req.params.code);
  if (!group) {
    return res.status(404).json({ error: 'Grupo no encontrado' });
  }

  res.json({
    id: group.id,
    name: group.name,
    invite_code: group.invite_code,
    invite_link: group.invite_link,
    member_count: group.member_count,
    is_premium: group.is_premium,
    is_official: group.is_official,
    created_at: group.created_at
  });
});

// POST /api/groups - Crear grupo (requiere auth)
router.post('/groups', requireAuth, (req, res) => {
  try {
    const { name, invite_link, bot_id, member_count, is_premium } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'El nombre del grupo es requerido' });
    }

    // Verificar que el bot pertenece al usuario
    if (bot_id) {
      const bot = Bot.findById(bot_id);
      if (!bot || bot.user_id !== req.user.id) {
        return res.status(403).json({ error: 'No tienes permiso para usar ese bot' });
      }
    }

    // Generar código de invitación único
    const invite_code = crypto.randomBytes(10).toString('base64url').substring(0, 20);

    const group = Group.create(
      bot_id || null,
      name,
      invite_code,
      invite_link || null,
      member_count || 0,
      is_premium ? 1 : 0,
      0
    );

    res.status(201).json({
      message: 'Grupo creado',
      group: {
        id: group.id,
        name: group.name,
        invite_code: group.invite_code,
        invite_link: group.invite_link,
        member_count: group.member_count,
        is_premium: group.is_premium,
        created_at: group.created_at
      }
    });
  } catch (err) {
    console.error('Create group error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// PATCH /api/groups/:id - Actualizar grupo
router.patch('/groups/:id', requireAuth, (req, res) => {
  try {
    const groupId = parseInt(req.params.id);
    const group = Group.findById(groupId);

    if (!group) {
      return res.status(404).json({ error: 'Grupo no encontrado' });
    }

    // Verificar permiso
    if (group.bot_id) {
      const bot = Bot.findById(group.bot_id);
      if (!bot || (bot.user_id !== req.user.id && !req.user.is_admin)) {
        return res.status(403).json({ error: 'No tienes permiso para modificar este grupo' });
      }
    }

    const allowedFields = ['name', 'invite_link', 'member_count', 'is_premium', 'is_official'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updated = Group.update(groupId, updates);

    res.json({
      message: 'Grupo actualizado',
      group: updated
    });
  } catch (err) {
    console.error('Update group error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// DELETE /api/groups/:id - Eliminar grupo
router.delete('/groups/:id', requireAuth, (req, res) => {
  try {
    const groupId = parseInt(req.params.id);
    const group = Group.findById(groupId);

    if (!group) {
      return res.status(404).json({ error: 'Grupo no encontrado' });
    }

    if (group.bot_id) {
      const bot = Bot.findById(group.bot_id);
      if (!bot || (bot.user_id !== req.user.id && !req.user.is_admin)) {
        return res.status(403).json({ error: 'No tienes permiso para eliminar este grupo' });
      }
    }

    Group.delete(groupId);
    res.json({ message: 'Grupo eliminado' });
  } catch (err) {
    console.error('Delete group error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
