/**
 * Production-Ready Server Entry Point
 * E-commerce Backend with AI Personalization
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

// Load environment variables first
dotenv.config();

// Import configuration and utilities
import config from './config/env.js';
import logger, { requestLogger, logInfo, logError } from './config/logger.js';
import { apiLimiter, authLimiter, trackingLimiter, adminLimiter } from './middleware/rateLimiter.js';

// Import routes
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import offerRoutes from './routes/offers.js';
import adminRoutes from './routes/admin.js';
import personalizationRoutes from './routes/personalization.js';
import enhancedPersonalizationRoutes from './routes/enhancedPersonalization.js';
import cartRoutes from './routes/cart.js';
import uiVariantRoutes from './routes/uiVariants.js';

const app = express();
const PORT = config.port;

// ============================================================================
// SECURITY MIDDLEWARE
// ============================================================================

// Helmet - Security headers
app.use(helmet({
  contentSecurityPolicy: config.env === 'production',
  crossOriginEmbedderPolicy: config.env === 'production',
}));

// CORS with proper configuration
app.use(cors({
  origin: config.cors.origin,
  credentials: config.cors.credentials,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ============================================================================
// BODY PARSING & COMPRESSION
// ============================================================================

app.use(express.json({ limit: config.security.maxRequestSize }));
app.use(express.urlencoded({ extended: true, limit: config.security.maxRequestSize }));
app.use(compression()); // Gzip compression

// ============================================================================
// LOGGING
// ============================================================================

if (config.env !== 'test') {
  app.use(requestLogger);
}

// ============================================================================
// RATE LIMITING
// ============================================================================

// Apply general rate limiting to all API routes
app.use('/api', apiLimiter);

// ============================================================================
// HEALTH CHECK & MONITORING
// ============================================================================

// Health check endpoint (no rate limiting)
app.get('/health', (req, res) => {
  const healthcheck = {
    uptime: process.uptime(),
    message: 'OK',
    timestamp: Date.now(),
    environment: config.env,
  };
  
  try {
    // Check database connection
    const dbState = mongoose.connection.readyState;
    healthcheck.database = dbState === 1 ? 'connected' : 'disconnected';
    
    res.status(dbState === 1 ? 200 : 503).json(healthcheck);
  } catch (error) {
    healthcheck.message = error.message;
    res.status(503).json(healthcheck);
  }
});

// Readiness probe
app.get('/ready', async (req, res) => {
  try {
    // Check if database is ready
    await mongoose.connection.db.admin().ping();
    res.status(200).json({ status: 'ready' });
  } catch (error) {
    logError('Readiness check failed', error);
    res.status(503).json({ status: 'not ready', error: error.message });
  }
});

// ============================================================================
// API ROUTES
// ============================================================================

// Authentication routes (with strict rate limiting)
app.use('/api/auth', authLimiter, authRoutes);

// Product routes
app.use('/api/products', productRoutes);

// Offer routes
app.use('/api/offers', offerRoutes);

// Admin routes (with admin rate limiting)
app.use('/api/admin', adminLimiter, adminRoutes);

// Personalization routes (with tracking rate limiting)
app.use('/api/personalization', personalizationRoutes);
app.use('/api/enhanced-personalization', enhancedPersonalizationRoutes);

// Cart routes
app.use('/api/cart', cartRoutes);

// UI Variants routes
app.use('/api/ui-variants', uiVariantRoutes);

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'E-commerce API',
    version: '1.0.0',
    description: 'E-commerce backend with AI personalization',
    endpoints: {
      health: '/health',
      ready: '/ready',
      auth: '/api/auth',
      products: '/api/products',
      offers: '/api/offers',
      cart: '/api/cart',
      personalization: '/api/personalization',
      admin: '/api/admin',
    },
  });
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`,
    timestamp: new Date().toISOString(),
  });
});

// Global error handler
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal Server Error';
  
  logError('Unhandled error', err, {
    method: req.method,
    url: req.originalUrl,
    body: req.body,
    params: req.params,
    query: req.query,
  });
  
  // Don't expose internal errors in production
  const response = {
    error: statusCode >= 500 && config.env === 'production' 
      ? 'Internal Server Error' 
      : message,
    timestamp: new Date().toISOString(),
  };
  
  // Include stack trace in development
  if (config.env === 'development') {
    response.stack = err.stack;
  }
  
  res.status(statusCode).json(response);
});

// ============================================================================
// DATABASE CONNECTION
// ============================================================================

async function connectDatabase() {
  try {
    await mongoose.connect(config.mongodb.uri, config.mongodb.options);
    logInfo('MongoDB connected successfully', {
      host: mongoose.connection.host,
      name: mongoose.connection.name,
    });
  } catch (error) {
    logError('MongoDB connection error', error);
    process.exit(1);
  }
}

// ============================================================================
// SERVER STARTUP
// ============================================================================

let server;

async function startServer() {
  try {
    // Connect to database
    await connectDatabase();
    
    // Start server
    server = app.listen(PORT, () => {
      logInfo(`Server started successfully`, {
        port: PORT,
        environment: config.env,
        nodeVersion: process.version,
      });
    });
    
    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        logError(`Port ${PORT} is already in use`);
      } else {
        logError('Server error', error);
      }
      process.exit(1);
    });
    
  } catch (error) {
    logError('Failed to start server', error);
    process.exit(1);
  }
}

// ============================================================================
// GRACEFUL SHUTDOWN
// ============================================================================

async function gracefulShutdown(signal) {
  logInfo(`${signal} received, starting graceful shutdown...`);
  
  // Stop accepting new connections
  if (server) {
    server.close(async () => {
      logInfo('HTTP server closed');
      
      try {
        // Close database connection
        await mongoose.connection.close();
        logInfo('MongoDB connection closed');
        
        logInfo('Graceful shutdown completed');
        process.exit(0);
      } catch (error) {
        logError('Error during shutdown', error);
        process.exit(1);
      }
    });
    
    // Force shutdown after 30 seconds
    setTimeout(() => {
      logError('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
  } else {
    process.exit(0);
  }
}

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logError('Uncaught Exception', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logError('Unhandled Rejection', new Error(reason), { promise });
  gracefulShutdown('UNHANDLED_REJECTION');
});

// ============================================================================
// START APPLICATION
// ============================================================================

startServer();

export default app;


