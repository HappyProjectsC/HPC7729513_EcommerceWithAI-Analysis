import express from 'express';
import { body, validationResult, query } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { PersonalizationEngine } from '../services/personalizationEngine.js';
import User from '../models/User.js';
import { OfferEngine } from '../services/offerEngine.js';
import { parseSearchQuery } from '../utils/searchParser.js';

const router = express.Router();

router.get('/ui-config', authenticate, async (req, res) => {
  try {
    // CRITICAL FIX: Removed server-side caching to prevent cross-user contamination
    // Direct DB queries are fast enough (<50ms) and guarantee per-user isolation
    console.log(`[UserId: ${req.user._id}] GET /ui-config - ${new Date().toISOString()}`);

    const analysis = await PersonalizationEngine.analyzeUserBehavior(req.user._id);

    // Ensure we have valid values
    const userSegment = analysis?.userSegment || 'guest';
    const personalizationMode = analysis?.personalizationMode || 'exploration';

    // Ensure personalizationMode is never 'default'
    const validMode = personalizationMode === 'default' ? 'exploration' : personalizationMode;

    const uiConfig = await PersonalizationEngine.getUIConfig(
      req.user._id,
      userSegment,
      validMode
    );

    const result = {
      ...uiConfig,
      userId: req.user._id.toString(), // Include user ID for frontend validation
      analysis: {
        ...analysis,
        userSegment,
        personalizationMode: validMode,
      },
    };

    res.json(result);
  } catch (error) {
    console.error(`[UserId: ${req.user._id}] Error in /ui-config:`, error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: error.message, stack: process.env.NODE_ENV === 'development' ? error.stack : undefined });
  }
});

router.get('/ui-config/guest', async (req, res) => {
  try {
    const uiConfig = await PersonalizationEngine.getUIConfig(null, 'guest', 'offer');
    res.json(uiConfig);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Rate limiting for tracking endpoint (max 50 requests per second per user)
// Increased to handle multiple products rendering simultaneously
const trackingRateLimit = new Map();
const TRACKING_RATE_LIMIT = 50; // requests per second (increased from 10)
const TRACKING_WINDOW = 1000; // 1 second

const checkTrackingRateLimit = (req, res, next) => {
  const userId = req.user?._id?.toString();
  if (!userId) return next();

  const now = Date.now();
  const userLimits = trackingRateLimit.get(userId) || { count: 0, resetTime: now + TRACKING_WINDOW };

  if (now > userLimits.resetTime) {
    userLimits.count = 0;
    userLimits.resetTime = now + TRACKING_WINDOW;
  }

  if (userLimits.count >= TRACKING_RATE_LIMIT) {
    // Return 200 instead of 429 to prevent console spam - tracking is not critical
    return res.status(200).json({ message: 'Tracking rate limit reached. Request ignored.' });
  }

  userLimits.count++;
  trackingRateLimit.set(userId, userLimits);
  next();
};

router.post('/track', authenticate, checkTrackingRateLimit, [
  body('action').isIn(['view', 'search', 'addToWishlist', 'removeFromWishlist', 'order', 'categoryEngagement', 'priceFilter', 'brandFilter', 'clickPattern', 'scrollDepth', 'cart-add', 'cart-remove', 'cart-update', 'sort-change']),
  body('productId').optional().isMongoId(),
  body('query').optional().isString(),
  body('brand').optional().isString(),
  body('price').optional().isNumeric(),
  body('viewDuration').optional().isInt({ min: 0 }),
  body('category').optional().isString(),
  body('timeSpent').optional().isInt({ min: 0 }),
  body('minPrice').optional().isNumeric(),
  body('maxPrice').optional().isNumeric(),
  body('clickType').optional().isString(),
  body('depth').optional().isInt({ min: 0, max: 100 }),
  body('quantity').optional().isInt({ min: 1 }),
  body('sortType').optional().isString(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { action, productId, query, brand, price, viewDuration, category, timeSpent, minPrice, maxPrice, clickType, depth } = req.body;
    const userId = req.user._id;

    console.log(`[UserId: ${userId}] POST /track - action=${action}, timestamp=${new Date().toISOString()}`);

    // Helper function to update user with retry logic for version conflicts
    const updateUserWithRetry = async (updateFn, maxRetries = 10) => {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          // CRITICAL FIX: Always get fresh user and verify it matches authenticated user
          const user = await User.findById(userId);
          if (!user) {
            return res.status(404).json({ error: 'User not found' });
          }

          // CRITICAL FIX: Verify this user ID matches the authenticated user
          if (user._id.toString() !== req.user._id.toString()) {
            console.error(`[UserId: ${userId}] SECURITY: User ID mismatch in update:`, {
              authenticatedUser: req.user._id.toString(),
              targetUser: user._id.toString()
            });
            return res.status(403).json({ error: 'Unauthorized: Cannot modify another user\'s data' });
          }

          // Ensure behaviorData exists
          if (!user.behaviorData) {
            user.behaviorData = {
              orders: [],
              wishlist: [],
              viewedProducts: [],
              searchHistory: [],
              categoryEngagement: [],
              priceFilterHistory: [],
              brandFilterHistory: [],
              clickPatterns: [],
              scrollDepthHistory: [],
              cartActions: [],
              sortChanges: [],
              interactionPatterns: {
                recentInteractionType: null,
                interactionSequence: [],
                lastInteractionTimestamp: null,
                interactionVelocity: 0,
              },
              brandAffinity: new Map(),
              priceSensitivity: 'medium',
            };
          }

          // Ensure new fields exist
          if (!user.behaviorData.cartActions) user.behaviorData.cartActions = [];
          if (!user.behaviorData.sortChanges) user.behaviorData.sortChanges = [];
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          if (!Array.isArray(user.behaviorData.interactionPatterns.interactionSequence)) {
            user.behaviorData.interactionPatterns.interactionSequence = [];
          }
          if (!user.behaviorData.brandAffinity || !(user.behaviorData.brandAffinity instanceof Map)) {
            user.behaviorData.brandAffinity = new Map(Object.entries(user.behaviorData.brandAffinity || {}));
          }

          // Apply the update function
          updateFn(user);

          // Save the user document
          await user.save();

          return; // Success
        } catch (error) {
          if (error.name === 'VersionError' && attempt < maxRetries - 1) {
            // Wait a bit before retrying (exponential backoff with jitter)
            const delay = Math.pow(2, attempt) * 50 + Math.random() * 100;
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          throw error;
        }
      }
    };

    // Wrap all action handlers in retry logic to handle version conflicts
    try {
      await updateUserWithRetry((user) => {
        if (action === 'view' && productId) {
          const existingView = user.behaviorData.viewedProducts.find(
            v => v.productId.toString() === productId
          );
          if (existingView) {
            existingView.timestamp = new Date();
            existingView.viewCount = (existingView.viewCount || 1) + 1; // Track repeated views
            // Update or accumulate dwell time
            if (viewDuration !== undefined && viewDuration > 0) {
              existingView.viewDuration = (existingView.viewDuration || 0) + viewDuration;
            }
          } else {
            user.behaviorData.viewedProducts.push({
              productId,
              timestamp: new Date(),
              viewDuration: viewDuration || 0,
              viewCount: 1,
            });
          }

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          const isRepeatedView = existingView && existingView.viewCount > 1;
          user.behaviorData.interactionPatterns.recentInteractionType = isRepeatedView ? 'repeated-view' : 'view';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push(isRepeatedView ? 'repeated-view' : 'view');
          // Keep only last 10 interactions
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        } else if (action === 'search' && query) {
          user.behaviorData.searchHistory.push({
            query,
            timestamp: new Date(),
          });
          if (user.behaviorData.searchHistory.length > 50) {
            user.behaviorData.searchHistory = user.behaviorData.searchHistory.slice(-50);
          }

          // Update interaction patterns - check if this is a refined search
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          const recentSearches = user.behaviorData.searchHistory.filter(s => {
            const searchTime = new Date(s.timestamp).getTime();
            return searchTime > (Date.now() - 5 * 60 * 1000); // Last 5 minutes
          });
          const isRefinedSearch = recentSearches.length > 1;
          user.behaviorData.interactionPatterns.recentInteractionType = isRefinedSearch ? 'refined-search' : 'search';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push(isRefinedSearch ? 'refined-search' : 'search');
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        } else if (action === 'addToWishlist' && productId) {
          if (!user.behaviorData.wishlist.includes(productId)) {
            user.behaviorData.wishlist.push(productId);
          }

          // Track wishlist add in clickPatterns
          if (!user.behaviorData.clickPatterns) {
            user.behaviorData.clickPatterns = [];
          }
          user.behaviorData.clickPatterns.push({
            clickType: 'wishlist-add',
            productId,
            timestamp: new Date(),
          });

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          user.behaviorData.interactionPatterns.recentInteractionType = 'wishlist-add';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push('wishlist-add');
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        } else if (action === 'removeFromWishlist' && productId) {
          user.behaviorData.wishlist = user.behaviorData.wishlist.filter(
            id => id.toString() !== productId
          );

          // Track wishlist remove in clickPatterns
          if (!user.behaviorData.clickPatterns) {
            user.behaviorData.clickPatterns = [];
          }
          user.behaviorData.clickPatterns.push({
            clickType: 'wishlist-remove',
            productId,
            timestamp: new Date(),
          });

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          user.behaviorData.interactionPatterns.recentInteractionType = 'wishlist-remove';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push('wishlist-remove');
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        } else if (action === 'order' && productId && price) {
          user.behaviorData.orders.push({
            productId,
            orderDate: new Date(),
            price,
            quantity: req.body.quantity || 1,
          });

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          user.behaviorData.interactionPatterns.recentInteractionType = 'purchase';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push('purchase');
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }

          if (brand) {
            const currentAffinity = user.behaviorData.brandAffinity.get(brand) || 0;
            user.behaviorData.brandAffinity.set(brand, currentAffinity + 1);
          }

          // Only update price sensitivity if there's a pattern, not from a single order
          // This prevents premature UI simplification
          const orderCount = user.behaviorData.orders.length;
          if (orderCount >= 2) {
            const recentOrders = user.behaviorData.orders.slice(-3);
            const avgPrice = recentOrders.reduce((sum, o) => sum + (o.price || 0), 0) / recentOrders.length;

            if (avgPrice < 50) {
              user.behaviorData.priceSensitivity = 'high';
            } else if (avgPrice > 200) {
              user.behaviorData.priceSensitivity = 'low';
            } else {
              user.behaviorData.priceSensitivity = 'medium';
            }
          } else {
            // For first order, don't set price sensitivity yet - keep default rich UI
            user.behaviorData.priceSensitivity = 'medium';
          }
        } else if (action === 'categoryEngagement' && category) {
          // Track category engagement
          if (!user.behaviorData.categoryEngagement) {
            user.behaviorData.categoryEngagement = [];
          }

          const existingCategory = user.behaviorData.categoryEngagement.find(
            ce => ce.category === category
          );

          if (existingCategory) {
            existingCategory.viewCount += 1;
            existingCategory.totalTime += (timeSpent || 0);
            existingCategory.lastViewed = new Date();
          } else {
            user.behaviorData.categoryEngagement.push({
              category,
              viewCount: 1,
              totalTime: timeSpent || 0,
              lastViewed: new Date(),
              clickThroughRate: 0,
            });
          }

          // Keep only top 20 categories by engagement
          if (user.behaviorData.categoryEngagement.length > 20) {
            user.behaviorData.categoryEngagement.sort((a, b) => {
              const scoreA = a.viewCount * 2 + (a.totalTime / 1000);
              const scoreB = b.viewCount * 2 + (b.totalTime / 1000);
              return scoreB - scoreA;
            });
            user.behaviorData.categoryEngagement = user.behaviorData.categoryEngagement.slice(0, 20);
          }
        } else if (action === 'priceFilter' && (minPrice !== undefined || maxPrice !== undefined)) {
          // Track price filter interactions
          if (!user.behaviorData.priceFilterHistory) {
            user.behaviorData.priceFilterHistory = [];
          }
          user.behaviorData.priceFilterHistory.push({
            minPrice: minPrice || 0,
            maxPrice: maxPrice || Infinity,
            timestamp: new Date(),
          });
          // Keep only last 50 price filter interactions
          if (user.behaviorData.priceFilterHistory.length > 50) {
            user.behaviorData.priceFilterHistory = user.behaviorData.priceFilterHistory.slice(-50);
          }

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          user.behaviorData.interactionPatterns.recentInteractionType = 'price-filter';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push('price-filter');
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        } else if (action === 'brandFilter' && brand) {
          // Track brand filter usage
          if (!user.behaviorData.brandFilterHistory) {
            user.behaviorData.brandFilterHistory = [];
          }
          user.behaviorData.brandFilterHistory.push({
            brand,
            timestamp: new Date(),
          });
          // Keep only last 50 brand filter interactions
          if (user.behaviorData.brandFilterHistory.length > 50) {
            user.behaviorData.brandFilterHistory = user.behaviorData.brandFilterHistory.slice(-50);
          }
          // Update brand affinity based on filter usage
          const currentAffinity = user.behaviorData.brandAffinity.get(brand) || 0;
          user.behaviorData.brandAffinity.set(brand, currentAffinity + 0.3); // Filter usage counts less than purchases

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          user.behaviorData.interactionPatterns.recentInteractionType = 'brand-click';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push('brand-click');
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        } else if (action === 'clickPattern' && clickType) {
          // Track click patterns (add to cart, wishlist, share, etc.)
          if (!user.behaviorData.clickPatterns) {
            user.behaviorData.clickPatterns = [];
          }
          user.behaviorData.clickPatterns.push({
            clickType,
            productId: productId || null,
            timestamp: new Date(),
          });
          // Keep only last 100 click patterns
          if (user.behaviorData.clickPatterns.length > 100) {
            user.behaviorData.clickPatterns = user.behaviorData.clickPatterns.slice(-100);
          }
        } else if (action === 'scrollDepth' && depth !== undefined) {
          // Track scroll depth on product pages
          if (!user.behaviorData.scrollDepthHistory) {
            user.behaviorData.scrollDepthHistory = [];
          }
          // Only track significant scroll depths (25%, 50%, 75%, 100%)
          if ([25, 50, 75, 100].includes(depth)) {
            const existingDepth = user.behaviorData.scrollDepthHistory.find(
              sd => sd.depth === depth &&
                new Date() - new Date(sd.timestamp) < 60000 // Within last minute
            );
            if (!existingDepth) {
              user.behaviorData.scrollDepthHistory.push({
                depth,
                timestamp: new Date(),
              });
              // Keep only last 50 scroll depth records
              if (user.behaviorData.scrollDepthHistory.length > 50) {
                user.behaviorData.scrollDepthHistory = user.behaviorData.scrollDepthHistory.slice(-50);
              }
            }
          }

          // Update interaction patterns for deep scroll
          if (depth >= 75) {
            if (!user.behaviorData.interactionPatterns) {
              user.behaviorData.interactionPatterns = {
                recentInteractionType: null,
                interactionSequence: [],
                lastInteractionTimestamp: null,
                interactionVelocity: 0,
              };
            }
            user.behaviorData.interactionPatterns.recentInteractionType = 'scroll-depth';
            user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
            user.behaviorData.interactionPatterns.interactionSequence.push('scroll-depth');
            if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
              user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
            }
          }
        }

        // Handle cart actions (add, remove, update) - must be else if to avoid conflicts
        else if (action === 'cart-add' || action === 'cart-remove' || action === 'cart-update') {
          if (!user.behaviorData.cartActions) {
            user.behaviorData.cartActions = [];
          }
          user.behaviorData.cartActions.push({
            action: action.replace('cart-', ''),
            productId: productId || null,
            quantity: req.body.quantity || 1,
            timestamp: new Date(),
          });
          // Keep only last 100 cart actions
          if (user.behaviorData.cartActions.length > 100) {
            user.behaviorData.cartActions = user.behaviorData.cartActions.slice(-100);
          }

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          // Ensure interactionSequence is an array before pushing
          if (!Array.isArray(user.behaviorData.interactionPatterns.interactionSequence)) {
            user.behaviorData.interactionPatterns.interactionSequence = [];
          }
          user.behaviorData.interactionPatterns.recentInteractionType = action;
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push(action);
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        }

        // Handle sort changes - must be else if to avoid conflicts
        else if (action === 'sort-change' && req.body.sortType) {
          if (!user.behaviorData.sortChanges) {
            user.behaviorData.sortChanges = [];
          }
          user.behaviorData.sortChanges.push({
            sortType: req.body.sortType,
            timestamp: new Date(),
          });
          // Keep only last 50 sort changes
          if (user.behaviorData.sortChanges.length > 50) {
            user.behaviorData.sortChanges = user.behaviorData.sortChanges.slice(-50);
          }

          // Update interaction patterns
          if (!user.behaviorData.interactionPatterns) {
            user.behaviorData.interactionPatterns = {
              recentInteractionType: null,
              interactionSequence: [],
              lastInteractionTimestamp: null,
              interactionVelocity: 0,
            };
          }
          // Ensure interactionSequence is an array
          if (!Array.isArray(user.behaviorData.interactionPatterns.interactionSequence)) {
            user.behaviorData.interactionPatterns.interactionSequence = [];
          }
          user.behaviorData.interactionPatterns.recentInteractionType = 'sort-change';
          user.behaviorData.interactionPatterns.lastInteractionTimestamp = new Date();
          user.behaviorData.interactionPatterns.interactionSequence.push('sort-change');
          if (user.behaviorData.interactionPatterns.interactionSequence.length > 10) {
            user.behaviorData.interactionPatterns.interactionSequence = user.behaviorData.interactionPatterns.interactionSequence.slice(-10);
          }
        }

      });
    } catch (updateError) {
      // Log version errors but don't fail the request
      if (updateError.name === 'VersionError') {
        console.warn('Version conflict during user update (non-critical):', updateError.message);
      } else {
        console.error('Error updating user behavior data:', updateError);
        console.error('Update error details:', {
          action: req.body?.action,
          userId: req.user?._id,
          errorMessage: updateError.message,
          errorName: updateError.name,
        });
      }
      // Continue even if update fails - don't break the UI
    }

    // Don't fail the tracking if analysis fails - just log it
    try {
      // CRITICAL: Clear UI config cache to force mode recalculation
      // This ensures UI responds immediately to behavioral changes
      const cacheKey = `ui_config_${req.user._id}`;
      await PersonalizationEngine.cacheData(cacheKey, null, 0); // Clear cache

      console.log(`[UserId: ${req.user._id}] Running post-track analysis...`);
      const analysis = await PersonalizationEngine.analyzeUserBehavior(req.user._id);
      const userSegment = analysis?.userSegment || 'guest';
      const personalizationMode = analysis?.personalizationMode === 'default' ? 'exploration' : (analysis?.personalizationMode || 'exploration');

      const uiConfig = await PersonalizationEngine.getUIConfig(
        req.user._id,
        userSegment,
        personalizationMode
      );

      console.log(`[UserId: ${req.user._id}] Post-track analysis: mode=${personalizationMode}, segment=${userSegment}`);

      res.json({
        message: 'Behavior tracked',
        uiConfig: {
          ...uiConfig,
          userId: req.user._id.toString(), // Include userId for frontend validation
          analysis,
        },
      });
    } catch (analysisError) {
      console.error(`[UserId: ${req.user._id}] Error analyzing behavior after track:`, analysisError);
      // Still return success for tracking, but without analysis
      res.json({
        message: 'Behavior tracked',
        warning: 'Analysis failed, but behavior was saved',
      });
    }
  } catch (error) {
    console.error(`[UserId: ${req.user?._id}] Error in /track:`, error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', {
      action: req.body?.action,
      productId: req.body?.productId,
      userId: req.user?._id,
      errorMessage: error.message,
      errorName: error.name,
      errorCode: error.code,
      timestamp: new Date().toISOString()
    });

    // Return 200 instead of 500 to prevent console spam - tracking failures shouldn't break the UI
    // But log the error for debugging
    res.status(200).json({
      message: 'Tracking failed but request processed',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal error',
    });
  }
});

router.get('/recommendations', authenticate, [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('search').optional().trim(),
  query('brand').optional().trim(),
  query('category').optional().trim(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const searchQuery = req.query.search;
    const brandFilter = req.query.brand;
    const categoryFilter = req.query.category;

    // Parse search query for smart price extraction
    let parsedSearch = { searchTerms: searchQuery, minPrice: null, maxPrice: null };
    if (searchQuery) {
      parsedSearch = parseSearchQuery(searchQuery);
      console.log(`[Personalization API] Smart Search:`, {
        original: searchQuery,
        searchTerms: parsedSearch.searchTerms,
        minPrice: parsedSearch.minPrice,
        maxPrice: parsedSearch.maxPrice,
        user: req.user._id,
        page
      });
    }

    // Build filters with parsed price ranges
    const filters = {
      search: parsedSearch.searchTerms || searchQuery,
      brand: brandFilter,
      category: categoryFilter,
    };

    // Add price filters if extracted from search
    if (parsedSearch.minPrice !== null) {
      filters.minPrice = parsedSearch.minPrice;
    }
    if (parsedSearch.maxPrice !== null) {
      filters.maxPrice = parsedSearch.maxPrice;
    }

    const result = await PersonalizationEngine.getPersonalizedProducts(
      req.user._id,
      page,
      limit,
      filters
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's wishlist
router.get('/wishlist', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('behaviorData.wishlist');
    const products = user.behaviorData.wishlist || [];

    // Apply offers to products
    const productsWithOffers = await OfferEngine.matchOffersToProducts(products, req.user._id);

    res.json({ products: productsWithOffers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's orders
router.get('/orders', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('behaviorData.orders.productId');
    const orders = user.behaviorData.orders || [];

    // Sort by order date (newest first)
    const sortedOrders = orders.sort((a, b) => new Date(b.orderDate) - new Date(a.orderDate));

    res.json({ orders: sortedOrders });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's behavior data
router.get('/behavior-data', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('behaviorData.viewedProducts.productId', 'category brand')
      .populate('behaviorData.orders.productId', 'category brand');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const behaviorData = user.behaviorData || {};
    const orders = behaviorData.orders || [];
    const wishlist = behaviorData.wishlist || [];
    const viewedProducts = behaviorData.viewedProducts || [];
    const searchHistory = behaviorData.searchHistory || [];
    const brandAffinity = behaviorData.brandAffinity || new Map();

    // Calculate top brands
    const brandAffinityArray = Array.from(brandAffinity.entries())
      .map(([brand, count]) => ({ brand, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    const topBrands = brandAffinityArray.map(({ brand }) => ({ brand }));

    // Calculate top categories from viewed products
    const categoryCounts = new Map();
    for (const view of viewedProducts) {
      if (view.productId && typeof view.productId === 'object' && view.productId.category) {
        const category = view.productId.category;
        categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
      }
    }
    const topCategories = Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Get recent searches
    const recentSearches = searchHistory
      .slice(-5)
      .map(s => s.query)
      .reverse();

    res.json({
      orderCount: orders.length,
      viewedCount: viewedProducts.length,
      wishlistCount: wishlist.length,
      priceSensitivity: behaviorData.priceSensitivity || 'medium',
      topBrands,
      topCategories,
      recentSearches,
      brandAffinity: Object.fromEntries(brandAffinity),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

