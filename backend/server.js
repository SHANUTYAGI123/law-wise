require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const Message = require('./models/Message');

const authRoutes = require('./routes/authRoutes');
const lawyerRoutes = require('./routes/lawyerRoutes');
const slotRoutes = require('./routes/slotRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const server = http.createServer(app);

// Connect to MongoDB
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lawwise';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('⚡ Connected to MongoDB Engine.'))
  .catch((err) => console.error('MongoDB connection error:', err.message));

// Configure Dynamic CORS for Production & Local Development
const configuredOrigin = (process.env.FRONTEND_URL || '').replace(/\/$/, '');
const isOriginAllowed = (origin) => {
  if (!origin) return true; // Server-to-server, curl, cron jobs, health checkers
  const clean = origin.replace(/\/$/, '');
  if (configuredOrigin && clean === configuredOrigin) return true;
  if (clean.endsWith('.vercel.app') || clean.endsWith('.onrender.com') || clean.endsWith('.netlify.app')) return true;
  if (clean.includes('localhost') || clean.includes('127.0.0.1')) return true;
  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      console.warn(`[CORS Blocked] Origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
};

app.use(cors(corsOptions));

// Security headers (XSS, clickjacking, MIME sniffing protection)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Body parser with size limits for base64 uploads
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Serve static uploaded files (fallback when local storage is used)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── Rate Limiters ───────────────────────────────────────────────────────────
const isDev = process.env.NODE_ENV !== 'production';
const isLocalhost = (req) => {
  const ip = req.ip || req.connection?.remoteAddress || '';
  return isDev || ip.includes('127.0.0.1') || ip.includes('::1') || ip === 'localhost';
};

// Global limiter: 100 requests per 15 minutes in prod (relaxed in dev)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 10000 : 100,
  skip: isLocalhost,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again in a few moments.', error: 'Too many requests. Please try again in a few moments.', code: 'RATE_LIMITED' }
});

// Strict limiter: 10 requests per 15 minutes for auth routes in prod (relaxed in dev)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 5000 : 10,
  skip: isLocalhost,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. For security reasons, please wait 15 minutes before trying again.', error: 'Too many login attempts. For security reasons, please wait 15 minutes before trying again.', code: 'RATE_LIMITED' }
});

// Moderate limiter: 30 requests per 15 minutes for sensitive actions in prod (relaxed in dev)
const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 5000 : 30,
  skip: isLocalhost,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests on this action. Please slow down and try again shortly.', error: 'Too many requests on this action. Please slow down and try again shortly.', code: 'RATE_LIMITED' }
});

// Apply global limiter to all /api routes
app.use('/api', globalLimiter);

// ─── API Route mounting ───────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/lawyers', lawyerRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/appointments', sensitiveLimiter, appointmentRoutes);
app.use('/api/payments', sensitiveLimiter, paymentRoutes);
app.use('/api/reports', reportRoutes);

// Test Email Diagnostic Route (GET /api/test-email?to=...) — strictly rate-limited
const emailTestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: { error: 'Email test limit reached. Try again after 1 hour.' }
});
// Test Email Diagnostic Route (GET /api/test-email?to=...)
const emailService = require('./services/emailService');
app.get('/api/test-email', emailTestLimiter, async (req, res) => {
  const targetEmail = req.query.to || req.query.email;
  if (!targetEmail) {
    return res.status(400).json({ 
      error: 'Query parameter "to" or "email" is required.',
      example: '/api/test-email?to=your_email@gmail.com',
      activeProvider: emailService.getActiveProvider()
    });
  }
  const result = await emailService.sendTestEmail(targetEmail);
  res.json({
    status: result.success ? 'success' : 'failed',
    recipient: targetEmail,
    details: result
  });
});

// Health Check (accessible at both /health and /api/health)
const healthHandler = async (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  res.json({
    status: 'healthy',
    database: isDbConnected ? 'connected' : 'disconnected',
    engine: 'mongodb',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

// Configure Socket.io for Consultation Rooms
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      callback(null, true); // Allow Socket.io connection from allowed frontend origins
    },
    methods: ['GET', 'POST'],
    credentials: true
  }
});

io.on('connection', (socket) => {
  console.log(`🔌 Client connected to Socket.io: ${socket.id}`);

  // Join a specific consultation room
  socket.on('join_room', async ({ appointmentId, userId }) => {
    socket.join(appointmentId);
    console.log(`👤 User [${userId}] joined room: [${appointmentId}]`);
    
    // Send previous message logs to user from MongoDB messages collection
    try {
      const chatHistory = await Message.find({ appointmentId }).sort({ createdAt: 1 });
      socket.emit('chat_history', chatHistory);
    } catch (error) {
      console.error('Error fetching chat history on join:', error.message);
    }
  });

  // Handle message sending
  socket.on('send_message', async ({ appointmentId, senderId, content, image }) => {
    try {
      if (!appointmentId || !senderId) return;
      if (!content && !image) return;

      // Persist message to MongoDB database
      const newMessage = await Message.create({
        appointmentId,
        senderId,
        content: content || '',
        image: image || ''
      });

      // Broadcast message to everyone in the room
      io.to(appointmentId).emit('receive_message', newMessage);
      console.log(`💬 Msg from ${senderId} in room ${appointmentId}`);
    } catch (error) {
      console.error('Error saving or broadcasting message:', error.message);
    }
  });

  // Relay WebRTC signaling between consultation room peers
  socket.on('webrtc_signal', ({ appointmentId, signal }) => {
    socket.to(appointmentId).emit('webrtc_signal', signal);
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

// Global error handler — returns curated messages and hides internal stack traces
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  const isProd = process.env.NODE_ENV === 'production';
  const cleanMsg = isProd ? 'Internal server error' : err.message;
  res.status(err.status || 500).json({
    message: cleanMsg,
    error: cleanMsg,
    ...(isProd ? {} : { stack: err.stack })
  });
});

// Start Server
const PORT = process.env.PORT || 5050;
server.listen(PORT, () => {
  console.log(`🚀 LawWise server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  console.log(`⚡ Connected to MongoDB Engine.`);
});

// Graceful shutdown handling
const gracefulShutdown = (signal) => {
  console.log(`\n👋 ${signal} received. Closing HTTP server and database connection...`);
  server.close(async () => {
    console.log('🚀 HTTP server closed.');
    try {
      await mongoose.connection.close();
      console.log('🍃 MongoDB connection closed.');
    } catch (e) {
      // ignore
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error('⚠️ Forcefully shutting down after timeout.');
    process.exit(1);
  }, 3000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.once('SIGUSR2', () => {
  console.log('\n👋 nodemon restart signal (SIGUSR2) received. Closing connections...');
  server.close(() => {
    process.kill(process.pid, 'SIGUSR2');
  });
});
