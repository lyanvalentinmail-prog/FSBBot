const express = require('express');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const path = require('path');

// Initialize in-memory database
require('./db/memory');

const authRoutes = require('./routes/auth');
const apiRoutes = require('./routes/api');
const { optionalAuth } = require('./auth/middleware');

// Check if we're in a serverless environment (Vercel)
const isServerless = process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME;

// Only load WhatsApp routes in non-serverless environments
let whatsappRoutes = null;
if (!isServerless) {
  try {
    whatsappRoutes = require('./routes/whatsapp');
    console.log('✓ WhatsApp routes loaded (full functionality)');
  } catch (err) {
    console.log('⚠ WhatsApp routes not available:', err.message);
  }
} else {
  console.log('ℹ Serverless environment detected - WhatsApp routes disabled');
}

const app = express();
const PORT = process.env.PORT || 3000;

// Gzip compression for fast loading
app.use(compression());

// Body parsing
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Cookie parsing
app.use(cookieParser());

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

// Request logging (simple)
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  }
  next();
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);

// Mount WhatsApp routes only if available
if (whatsappRoutes) {
  app.use('/api/whatsapp', whatsappRoutes);
} else if (isServerless) {
  // Provide detailed fallback for serverless environments
  app.all('/api/whatsapp/*', (req, res) => {
    res.status(503).json({
      error: 'WhatsApp functionality is not available in serverless environments',
      message: 'WhatsApp requires persistent WebSocket connections which are not supported in Vercel serverless functions.',
      alternatives: [
        'Deploy to Render: https://render.com (recommended)',
        'Deploy to Railway: https://railway.app',
        'Run locally: npm start'
      ],
      documentation: 'See README.md for deployment options'
    });
  });
}

// Serve static files with caching
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1y',
  etag: true,
  lastModified: false,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    }
  }
}));

// SPA fallback: serve index.html for unmatched routes (but not API)
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

// Only start listening in non-serverless environments OR if running locally
if (!isServerless || process.env.LOCAL_TEST === '1') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FSBBot server running on port ${PORT}`);
    console.log(`API available at http://localhost:${PORT}/api/`);
  });
}

// Export app for Vercel serverless
module.exports = app;
