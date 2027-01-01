const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'fsbbot-secret-key-change-in-production-' + crypto.randomBytes(32).toString('hex');

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      is_admin: user.is_admin
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

function getTokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Middleware: requiere autenticación
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  const cookieToken = req.cookies?.token;

  let token = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (cookieToken) {
    token = cookieToken;
  }

  if (!token) {
    return res.status(401).json({ error: 'No autenticado', code: 'NO_AUTH' });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Token inválido o expirado', code: 'INVALID_TOKEN' });
  }

  req.user = decoded;
  req.token = token;
  next();
}

// Middleware: requiere admin
function requireAdmin(req, res, next) {
  if (!req.user || !req.user.is_admin) {
    return res.status(403).json({ error: 'Se requiere permisos de administrador', code: 'FORBIDDEN' });
  }
  next();
}

// Middleware: opcional (no bloquea pero añade user si hay token)
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  const cookieToken = req.cookies?.token;
  let token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : cookieToken;

  if (token) {
    const decoded = verifyToken(token);
    if (decoded) {
      req.user = decoded;
      req.token = token;
    }
  }
  next();
}

module.exports = {
  JWT_SECRET,
  generateToken,
  verifyToken,
  getTokenHash,
  requireAuth,
  requireAdmin,
  optionalAuth
};
