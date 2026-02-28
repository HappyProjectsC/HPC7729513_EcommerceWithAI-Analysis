/**
 * Global Error Handler Middleware
 * Provides consistent error responses and logging
 */

import { validationResult } from 'express-validator';
import { logError } from '../config/logger.js';
import config from '../config/env.js';

/**
 * Custom API Error class
 */
export class APIError extends Error {
  constructor(message, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Async error wrapper - catches async errors and passes to error handler
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Handle specific error types
 */
function handleMongooseError(error) {
  if (error.name === 'CastError') {
    return new APIError(`Invalid ${error.path}: ${error.value}`, 400);
  }
  
  if (error.name === 'ValidationError') {
    const errors = Object.values(error.errors).map(el => el.message);
    return new APIError(`Validation failed: ${errors.join(', ')}`, 400);
  }
  
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue)[0];
    return new APIError(`Duplicate value for field: ${field}`, 409);
  }
  
  return error;
}

function handleJWTError() {
  return new APIError('Invalid token. Please log in again', 401);
}

function handleJWTExpiredError() {
  return new APIError('Your token has expired. Please log in again', 401);
}

/**
 * Development error response (includes stack trace)
 */
function sendErrorDev(error, req, res) {
  res.status(error.statusCode).json({
    status: error.status,
    error: error,
    message: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Production error response (sanitized)
 */
function sendErrorProd(error, req, res) {
  // Operational, trusted error: send message to client
  if (error.isOperational) {
    res.status(error.statusCode).json({
      status: error.status,
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  } 
  // Programming or unknown error: don't leak error details
  else {
    logError('NON-OPERATIONAL ERROR', error, {
      path: req.path,
      method: req.method,
      body: req.body,
    });
    
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong. Please try again later.',
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Global error handling middleware
 */
export const globalErrorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // Log error
  logError('Request Error', err, {
    path: req.path,
    method: req.method,
    ip: req.ip,
    userId: req.user?.id,
  });

  // Handle specific error types
  let error = { ...err };
  error.message = err.message;
  error.name = err.name;

  // Mongoose errors
  if (error.name === 'CastError' || 
      error.name === 'ValidationError' || 
      error.code === 11000) {
    error = handleMongooseError(error);
  }
  
  // JWT errors
  if (error.name === 'JsonWebTokenError') error = handleJWTError();
  if (error.name === 'TokenExpiredError') error = handleJWTExpiredError();

  // Send response based on environment
  if (config.env === 'development') {
    sendErrorDev(error, req, res);
  } else {
    sendErrorProd(error, req, res);
  }
};

/**
 * 404 Not Found handler
 */
export const notFoundHandler = (req, res, next) => {
  const error = new APIError(
    `Cannot ${req.method} ${req.originalUrl}`,
    404
  );
  next(error);
};

/**
 * Request validation error handler
 */
export const validationErrorHandler = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => ({
      field: err.param,
      message: err.msg,
      value: err.value,
    }));
    
    return res.status(400).json({
      status: 'fail',
      message: 'Validation failed',
      errors: errorMessages,
      timestamp: new Date().toISOString(),
    });
  }
  
  next();
};

export default {
  APIError,
  asyncHandler,
  globalErrorHandler,
  notFoundHandler,
  validationErrorHandler,
};

