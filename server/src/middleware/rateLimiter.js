/**
 * Rate Limiting Middleware
 * Protects API endpoints from abuse and DoS attacks
 */

import rateLimit from 'express-rate-limit';
import config from '../config/env.js';

/**
 * General API rate limiter
 * Applied to all API routes
 */
export const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs, // 15 minutes default
  max: config.rateLimit.max, // 100 requests per window default
  message: {
    error: 'Too many requests from this IP, please try again later.',
    retryAfter: 'Check the Retry-After header for when you can retry',
  },
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  // Store in memory (consider Redis for production with multiple servers)
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many requests',
      message: 'You have exceeded the rate limit. Please try again later.',
      retryAfter: res.getHeader('Retry-After'),
    });
  },
});

/**
 * Strict rate limiter for authentication endpoints
 * Prevents brute force attacks
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  skipSuccessfulRequests: true, // Don't count successful logins
  message: {
    error: 'Too many authentication attempts',
    message: 'Please try again after 15 minutes',
  },
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many login attempts',
      message: 'Your account has been temporarily locked. Please try again in 15 minutes.',
    });
  },
});

/**
 * Behavior tracking rate limiter
 * Allows more requests but prevents spam
 */
export const trackingLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 50, // 50 requests per minute
  skipFailedRequests: true,
  message: {
    error: 'Tracking rate limit exceeded',
    message: 'Too many tracking requests. Please slow down.',
  },
  handler: (req, res) => {
    // Return success to prevent UI errors, but don't process
    res.status(200).json({
      message: 'Tracking rate limit reached. Request ignored.',
      tracked: false,
    });
  },
});

/**
 * Admin endpoint rate limiter
 * More permissive for admin operations
 */
export const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 200 requests per window
  message: {
    error: 'Admin rate limit exceeded',
    message: 'Too many admin requests. Please wait before retrying.',
  },
});

/**
 * Create custom rate limiter
 * @param {number} windowMs - Time window in milliseconds
 * @param {number} max - Maximum requests per window
 * @param {string} message - Custom error message
 * @returns {Function} Express middleware
 */
export function createRateLimiter(windowMs, max, message) {
  return rateLimit({
    windowMs,
    max,
    message: {
      error: 'Rate limit exceeded',
      message: message || 'Too many requests. Please try again later.',
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
}

export default {
  apiLimiter,
  authLimiter,
  trackingLimiter,
  adminLimiter,
  createRateLimiter,
};


