/**
 * Environment Configuration & Validation
 * Ensures all required environment variables are set before server starts
 */

import dotenv from 'dotenv';

// Load .env file first, before any validation
dotenv.config();

const requiredEnvVars = [
  'JWT_SECRET',
  'MONGODB_URI',
  'NODE_ENV',
];

const optionalEnvVars = {
  PORT: '5000',
  JWT_EXPIRES_IN: '7d',
  RATE_LIMIT_WINDOW_MS: '900000', // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: '100',
  CACHE_TTL_SECONDS: '300', // 5 minutes
  ML_SERVICE_URL: 'http://localhost:8000',
  LOG_LEVEL: 'info',
  CORS_ORIGIN: '*',
  MAX_REQUEST_SIZE: '10mb',
};

/**
 * Validate required environment variables
 * @throws {Error} if any required variable is missing
 */
export function validateEnv() {
  const missing = requiredEnvVars.filter(varName => !process.env[varName]);
  
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      `Please set these in your .env file or environment before starting the server.`
    );
  }

  // Validate NODE_ENV
  const validEnvs = ['development', 'production', 'test'];
  if (!validEnvs.includes(process.env.NODE_ENV)) {
    throw new Error(
      `Invalid NODE_ENV: ${process.env.NODE_ENV}. Must be one of: ${validEnvs.join(', ')}`
    );
  }

  // Validate JWT_SECRET strength in production
  if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) {
    throw new Error(
      'JWT_SECRET must be at least 32 characters long in production'
    );
  }

  console.log('✓ Environment variables validated successfully');
}

/**
 * Get environment variable with fallback (only for optional variables)
 * @param {string} key - Environment variable name
 * @param {string} defaultValue - Default value if not set
 * @returns {string} The environment variable value or default
 */
export function getEnv(key, defaultValue = '') {
  const value = process.env[key];
  
  // If it's a required variable and missing, throw error
  if (requiredEnvVars.includes(key) && !value) {
    throw new Error(`Required environment variable ${key} is not set`);
  }
  
  return value || defaultValue;
}

/**
 * Load and validate all configuration
 * @returns {object} Configuration object
 */
export function loadConfig() {
  validateEnv();

  // Set defaults for optional variables
  Object.entries(optionalEnvVars).forEach(([key, defaultValue]) => {
    if (!process.env[key]) {
      process.env[key] = defaultValue;
    }
  });

  const config = {
    env: process.env.NODE_ENV,
    port: parseInt(process.env.PORT, 10),
    mongodb: {
      uri: process.env.MONGODB_URI,
      options: {
        maxPoolSize: 10,
        minPoolSize: 2,
        maxIdleTimeMS: 30000,
      },
    },
    jwt: {
      secret: process.env.JWT_SECRET,
      expiresIn: process.env.JWT_EXPIRES_IN,
    },
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10),
      max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10),
    },
    cache: {
      ttl: parseInt(process.env.CACHE_TTL_SECONDS, 10),
    },
    mlService: {
      url: process.env.ML_SERVICE_URL,
    },
    cors: {
      origin: process.env.CORS_ORIGIN,
      credentials: true,
    },
    logging: {
      level: process.env.LOG_LEVEL,
    },
    security: {
      maxRequestSize: process.env.MAX_REQUEST_SIZE,
    },
  };

  return config;
}

export default loadConfig();

