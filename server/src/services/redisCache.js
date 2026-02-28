/**
 * Redis Cache Service (Optional Production Enhancement)
 * Provides distributed caching for multi-server deployments
 * Falls back to in-memory cache if Redis is not available
 */

import cacheService from './cacheService.js';
import { logInfo, logWarn, logError } from '../config/logger.js';

// Redis is optional - only import if available
let redis;
let redisClient;

try {
  // Attempt to import redis
  redis = await import('redis');
} catch (error) {
  logWarn('Redis module not installed. Using in-memory cache.');
}

class RedisCacheService {
  constructor() {
    this.client = null;
    this.connected = false;
    this.fallbackCache = cacheService; // Use in-memory cache as fallback
  }

  /**
   * Initialize Redis connection
   */
  async connect(redisUrl = process.env.REDIS_URL) {
    if (!redis) {
      logWarn('Redis not available, using in-memory cache');
      return;
    }

    try {
      this.client = redis.createClient({
        url: redisUrl,
        socket: {
          reconnectStrategy: (retries) => {
            if (retries > 10) {
              logError('Max Redis reconnection attempts reached');
              return new Error('Max reconnection attempts reached');
            }
            return Math.min(retries * 50, 500);
          },
        },
      });

      this.client.on('error', (err) => {
        logError('Redis Client Error', err);
        this.connected = false;
      });

      this.client.on('connect', () => {
        logInfo('Redis client connected');
        this.connected = true;
      });

      this.client.on('reconnecting', () => {
        logWarn('Redis client reconnecting');
      });

      await this.client.connect();
      logInfo('Redis cache service initialized');
    } catch (error) {
      logError('Failed to connect to Redis, using in-memory cache', error);
      this.connected = false;
    }
  }

  /**
   * Get value from cache
   */
  async get(key) {
    if (!this.connected || !this.client) {
      return this.fallbackCache.get(key);
    }

    try {
      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logError('Redis GET error, using fallback', error);
      return this.fallbackCache.get(key);
    }
  }

  /**
   * Set value in cache
   */
  async set(key, value, ttl = null) {
    // Always set in fallback cache for resilience
    this.fallbackCache.set(key, value, ttl);

    if (!this.connected || !this.client) {
      return;
    }

    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await this.client.setEx(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
    } catch (error) {
      logError('Redis SET error', error);
    }
  }

  /**
   * Delete key from cache
   */
  async delete(key) {
    this.fallbackCache.delete(key);

    if (!this.connected || !this.client) {
      return;
    }

    try {
      await this.client.del(key);
    } catch (error) {
      logError('Redis DELETE error', error);
    }
  }

  /**
   * Clear entire cache
   */
  async clear() {
    this.fallbackCache.clear();

    if (!this.connected || !this.client) {
      return;
    }

    try {
      await this.client.flushDb();
      logInfo('Redis cache cleared');
    } catch (error) {
      logError('Redis CLEAR error', error);
    }
  }

  /**
   * Get multiple keys
   */
  async mget(keys) {
    if (!this.connected || !this.client) {
      return keys.map(key => this.fallbackCache.get(key));
    }

    try {
      const values = await this.client.mGet(keys);
      return values.map(val => val ? JSON.parse(val) : null);
    } catch (error) {
      logError('Redis MGET error, using fallback', error);
      return keys.map(key => this.fallbackCache.get(key));
    }
  }

  /**
   * Set multiple keys
   */
  async mset(keyValuePairs, ttl = null) {
    // Set in fallback cache
    keyValuePairs.forEach(([key, value]) => {
      this.fallbackCache.set(key, value, ttl);
    });

    if (!this.connected || !this.client) {
      return;
    }

    try {
      const pipeline = this.client.multi();
      
      keyValuePairs.forEach(([key, value]) => {
        const serialized = JSON.stringify(value);
        if (ttl) {
          pipeline.setEx(key, ttl, serialized);
        } else {
          pipeline.set(key, serialized);
        }
      });
      
      await pipeline.exec();
    } catch (error) {
      logError('Redis MSET error', error);
    }
  }

  /**
   * Check if connected to Redis
   */
  isConnected() {
    return this.connected;
  }

  /**
   * Get cache statistics
   */
  async getStats() {
    const stats = {
      redisConnected: this.connected,
      fallbackStats: this.fallbackCache.getStats(),
    };

    if (this.connected && this.client) {
      try {
        const info = await this.client.info('stats');
        stats.redisInfo = info;
      } catch (error) {
        logError('Error getting Redis stats', error);
      }
    }

    return stats;
  }

  /**
   * Gracefully disconnect
   */
  async disconnect() {
    if (this.client && this.connected) {
      try {
        await this.client.quit();
        logInfo('Redis client disconnected');
      } catch (error) {
        logError('Error disconnecting Redis', error);
      }
    }
  }
}

// Create singleton instance
const redisCacheService = new RedisCacheService();

export default redisCacheService;


