// server.js - Main entry point for Node.js backend
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

// Import routes
const authRoutes = require('./scripts/auth');
const userRoutes = require('./scripts/users');
const locationRoutes = require('./scripts/locations');
const locationFloors = require('./scripts/floors');
const clientAuthRoutes = require('./scripts/clientAuth');
const floors = require('./scripts/floors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: function(origin, callback) {
    if (!origin) return callback(null, true);
    if (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
      return callback(null, true);
    }
    if (origin.startsWith('http://floodctrl.local')) {
      return callback(null, true);
    }
    callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  handler: (req, res) => {
    console.warn(`Rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again later.',
      code: 'RATE_LIMIT_EXCEEDED'
    });
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED'
  },
  handler: (req, res) => {
    console.warn(`Auth rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please try again after 15 minutes.',
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      retryAfter: '15 minutes'
    });
  }
});

app.use('/api/', apiLimiter);

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'flood-ctrl-secret-key-change-in-production',
  name: 'connect.sid',
  resave: true,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    secure: false,
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  },
}));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Request logging
app.use((req, _res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path} - IP: ${req.ip}`);
  next();
});

// Serve static files
app.use('/res', express.static(path.join(__dirname, 'res')));
app.use('/admin', express.static(path.join(__dirname, 'Admin')));
app.use('/client', express.static(path.join(__dirname, 'Client')));

// Redirects
app.get('/admin', (req, res) => {
  res.redirect('/admin/adminSignin.html');
});

app.get('/', (req, res) => {
  res.redirect('/client/home.html');
});

app.get('/client', (req, res) => {
  res.redirect('/client/home.html');
});

// Routes
app.use('/api/admin/auth', authLimiter, authRoutes);
app.use('/api/client/auth', clientAuthRoutes);
app.use('/api/admin/users', userRoutes);
app.use('/api/admin/locations', locationRoutes);
app.use('/api/admin/floors', locationFloors);
app.use('/api/client/locations', locationRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Client floor image map
app.get('/api/client/floors/image-map', (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        imageMap: floors.imageMap,
        defaultImage: floors.defaultFloorImage
      }
    });
  } catch (error) {
    console.error('Floor image map error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get floor images'
    });
  }
});

// Client floors endpoint
app.get('/api/client/floors', async (req, res) => {
  try {
    const pool = require('./server/database');
    const [rows] = await pool.execute('CALL sp_GetAllFloors()');

    let floors = [];
    if (Array.isArray(rows) && rows.length > 0) {
      floors = Array.isArray(rows[0]) ? rows[0] : rows;
    }

    res.json({
      success: true,
      data: floors
    });
  } catch (error) {
    console.error('Client floors error:', error);
    res.status(500).json({
      success: false,
      error: 'Database error: ' + error.message
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📝 Admin API endpoints available at /api/admin/*`);
});

module.exports = app;