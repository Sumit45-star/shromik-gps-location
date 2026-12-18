
const http = require('http')
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const mongoose = require('mongoose');
const connectDB = require('./config/db');

// Routes
const authRoutes = require('./routes/authRoutes');
const agentRoutes = require('./routes/agentRoutes');
const workerRoutes = require('./routes/workerRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');
const catalogRoutes = require('./routes/catalogRoutes')
const chatRoutes = require('./routes/chatRoutes')
const { attachChatSocket } = require('./realtime/chatSocket');
const { securityHeaders, noSqlGuard } = require('./middleware/security');

const app = express();
app.disable('x-powered-by');
// Behind one proxy hop in production (e.g. Render) so req.ip is the real
// client address for rate limiting instead of the proxy's.
app.set('trust proxy', 1);

// Middleware
const allowedOrigins = (
  process.env.CLIENT_ORIGINS || 'http://localhost:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Origin is not allowed by CORS'));
    },
  })
);

app.use(securityHeaders);
app.use(express.json({ limit: '1mb' }));

// Request Body Validation
// Requests with no body at all (e.g. logout) are valid and treated as {}.
// Only a body that is present but is not a JSON object is rejected.
app.use((req, res, next) => {
  if (req.body === undefined) req.body = {};
  if (
    ['POST', 'PUT', 'PATCH'].includes(req.method) &&
    (
      req.body === null ||
      typeof req.body !== 'object' ||
      Array.isArray(req.body)
    )
  ) {
    return res.status(400).json({
      success: false,
      message: 'Request body must be a JSON object',
    });
  }

  next();
});

app.use(noSqlGuard);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/messages', chatRoutes)
app.use('/api', catalogRoutes);

// Root Route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Shromik API is running',
  });
});

// Health Check
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;

  return res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    status: dbConnected ? 'ok' : 'database_disconnected',
    database: dbConnected ? 'connected' : 'disconnected',
    message: dbConnected
      ? 'Shromik API is healthy'
      : 'Database connection is unavailable',
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'API route not found',
  });
});

// Global Error Handler
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const message =
    typeof error.message === 'string'
      ? error.message
      : 'Request could not be completed';

  const status =
    error.status ||
    error.statusCode ||
    (message.includes('CORS') ? 403 : 500);

  console.error('Request error:', error);

  return res.status(status).json({
    success: false,
    message:
      status >= 500
        ? 'Request could not be completed'
        : message,
  });
});

// Server Configuration
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    const server = http.createServer(app)
    attachChatSocket(server, allowedOrigins)
    server.listen(PORT, () => {
      console.log(`Shromik server running on port ${PORT}`);
      console.log('MongoDB connection established');
    });

    server.on('error', (error) => {
      console.error('Server error:', error.message);
      process.exit(1);
    });

  } catch (error) {
    console.error('Server startup failed:');
    console.error(error);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = app
module.exports.attachChatSocket = attachChatSocket
module.exports.allowedOrigins = allowedOrigins;
