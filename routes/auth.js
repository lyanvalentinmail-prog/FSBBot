const express = require('express');
const bcrypt = require('bcryptjs');
const { User, Bot, Session } = require('../db/models');
const { generateToken, getTokenHash, requireAuth } = require('../auth/middleware');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, phone } = req.body;

    // Validaciones
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Faltan campos requeridos: username, email, password' });
    }

    if (username.length < 3 || username.length > 30) {
      return res.status(400).json({ error: 'El username debe tener entre 3 y 30 caracteres' });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return res.status(400).json({ error: 'El username solo puede contener letras, números y guiones bajos' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Email inválido' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    // Verificar si ya existe
    if (User.findByUsername(username)) {
      return res.status(409).json({ error: 'El nombre de usuario ya está en uso' });
    }

    if (User.findByEmail(email)) {
      return res.status(409).json({ error: 'El email ya está registrado' });
    }

    // Crear usuario
    const password_hash = await bcrypt.hash(password, 12);
    const user = User.create(username, email, password_hash, phone || null);

    // Generar token
    const token = generateToken(user);
    const tokenHash = getTokenHash(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    Session.create(user.id, tokenHash, expiresAt);

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.status(201).json({
      message: 'Registro exitoso',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        phone: user.phone,
        created_at: user.created_at,
        is_admin: user.is_admin
      }
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { login, password } = req.body;

    if (!login || !password) {
      return res.status(400).json({ error: 'Faltan credenciales' });
    }

    // Buscar por email o username
    let user = User.findByEmail(login);
    if (!user) {
      user = User.findByUsername(login);
    }

    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // Verificar contraseña
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // Generar token
    const token = generateToken(user);
    const tokenHash = getTokenHash(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    Session.create(user.id, tokenHash, expiresAt);

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    // Obtener bots del usuario
    const userBots = Bot.findByUserId(user.id);

    res.json({
      message: 'Login exitoso',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        phone: user.phone,
        created_at: user.created_at,
        is_admin: user.is_admin
      },
      bots: userBots.map(b => ({
        id: b.id,
        name: b.name,
        phone: b.phone,
        status: b.status,
        is_public: b.is_public,
        is_premium: b.is_premium,
        commands_used: b.commands_used,
        created_at: b.created_at
      }))
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/logout
router.post('/logout', requireAuth, (req, res) => {
  Session.deleteByUserId(req.user.id);
  res.clearCookie('token');
  res.json({ message: 'Sesión cerrada' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  const userBots = Bot.findByUserId(user.id);

  res.json({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone,
      created_at: user.created_at,
      is_admin: user.is_admin
    },
    bots: userBots.map(b => ({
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
    }))
  });
});

// PATCH /api/auth/me
router.patch('/me', requireAuth, async (req, res) => {
  try {
    const { phone, username } = req.body;
    const updates = {};

    if (phone !== undefined) updates.phone = phone;
    if (username !== undefined) {
      if (username.length < 3 || username.length > 30) {
        return res.status(400).json({ error: 'El username debe tener entre 3 y 30 caracteres' });
      }
      const existing = User.findByUsername(username);
      if (existing && existing.id !== req.user.id) {
        return res.status(409).json({ error: 'El nombre de usuario ya está en uso' });
      }
      updates.username = username;
    }

    const user = User.update(req.user.id, updates);

    res.json({
      message: 'Perfil actualizado',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        phone: user.phone,
        created_at: user.created_at,
        is_admin: user.is_admin
      }
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Faltan contraseñas' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    const user = User.findById(req.user.id);
    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta' });
    }

    const password_hash = await bcrypt.hash(newPassword, 12);
    User.update(req.user.id, { password_hash });

    // Invalidar todas las sesiones
    Session.deleteByUserId(req.user.id);

    res.json({ message: 'Contraseña cambiada correctamente' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
