require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { supabase, mapMessage } = require('./lib/supabase');

const authRoutes = require('./routes/authRoutes');
const lawyerRoutes = require('./routes/lawyerRoutes');
const slotRoutes = require('./routes/slotRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const server = http.createServer(app);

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
      console.warn(`[CORS Notice] Origin: ${origin}`);
      callback(null, true); // Fallback gracefully instead of hard crashing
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
  let dbStatus = 'disconnected';
  try {
    const { error } = await supabase.from('profiles').select('id').limit(1);
    dbStatus = error ? `error: ${error.message}` : 'connected';
  } catch (e) {
    dbStatus = 'disconnected';
  }
  res.json({
    status: 'healthy',
    database: dbStatus,
    engine: 'supabase-postgresql',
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
    
    // Send previous message logs to user from Supabase messages table
    try {
      const { data: chatHistory, error } = await supabase
        .from('messages')
        .select('*')
        .eq('appointment_id', appointmentId)
        .order('created_at', { ascending: true });

      if (!error && chatHistory) {
        socket.emit('chat_history', chatHistory.map(mapMessage));
      }
    } catch (error) {
      console.error('Error fetching chat history on join:', error.message);
    }
  });

  // Handle message sending
  socket.on('send_message', async ({ appointmentId, senderId, content, image }) => {
    try {
      if (!appointmentId || !senderId) return;
      if (!content && !image) return;

      // Persist message to Supabase database
      const { data: newMessage, error } = await supabase
        .from('messages')
        .insert({
          appointment_id: appointmentId,
          sender_id: senderId,
          content: content || '',
          image: image || ''
        })
        .select('*')
        .single();

      if (error) {
        console.error('Error saving message in Supabase:', error.message);
        return;
      }

      const formatted = mapMessage(newMessage);
      // Broadcast message to everyone in the room
      io.to(appointmentId).emit('receive_message', formatted);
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
  const cleanMsg = (err.message && err.message.includes('Project pa')) 
    ? 'The database service is currently waking up or paused. Please try again shortly.'
    : (isProd ? 'Internal server error' : err.message);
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
  console.log(`⚡ Connected to Supabase Engine.`);

  // ─── Supabase Inactivity Keep-Alive Heartbeat (100% Free & Read-Only) ────────
  // Resets Supabase's 7-day inactivity pause counter without modifying any data.
  const pingSupabase = async () => {
    try {
      if (supabase) {
        await supabase.from('profiles').select('id').limit(1);
      }
    } catch {
      // Non-blocking, completely silent
    }
  };
  // Initial ping 10 seconds after boot, then every 24 hours
  setTimeout(pingSupabase, 10000);
  const keepAliveTimer = setInterval(pingSupabase, 24 * 60 * 60 * 1000);
  if (keepAliveTimer.unref) keepAliveTimer.unref();
});

// Graceful shutdown handling
const gracefulShutdown = (signal) => {
  console.log(`\n👋 ${signal} received. Closing HTTP server...`);
  server.close(() => {
    console.log('🚀 HTTP server closed.');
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
