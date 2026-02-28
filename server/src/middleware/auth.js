import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import config from '../config/env.js';
import { logWarn, logError } from '../config/logger.js';

export const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ 
        error: 'No token provided',
        message: 'Authentication required. Please log in.',
      });
    }

    const decoded = jwt.verify(token, config.jwt.secret);
    const user = await User.findById(decoded.userId).select('-passwordHash');
    
    if (!user) {
      logWarn('Token valid but user not found', { userId: decoded.userId });
      return res.status(401).json({ 
        error: 'User not found',
        message: 'Your account may have been deleted. Please contact support.',
      });
    }

    // Add user to request
    req.user = user;
    req.userId = user._id; // Explicitly set userId for additional validation
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        error: 'Token expired',
        message: 'Your session has expired. Please log in again.',
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      logWarn('Invalid token attempt', { error: error.message });
      return res.status(401).json({ 
        error: 'Invalid token',
        message: 'Authentication failed. Please log in again.',
      });
    }
    
    logError('Authentication error', error);
    res.status(401).json({ 
      error: 'Authentication failed',
      message: 'An error occurred during authentication.',
    });
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (token) {
      const decoded = jwt.verify(token, config.jwt.secret);
      const user = await User.findById(decoded.userId).select('-passwordHash');
      if (user) {
        req.user = user;
        req.userId = user._id;
      }
    }
    next();
  } catch (error) {
    // Silently continue for optional auth
    next();
  }
};

export const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Admin access required' });
  }
};

