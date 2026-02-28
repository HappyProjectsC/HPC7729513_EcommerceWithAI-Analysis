import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { PersonalizationEngine } from '../services/personalizationEngine.js';
import User from '../models/User.js';

const router = express.Router();

// Get personalized UI configuration for authenticated users
router.get('/ui-config', authenticate, async (req, res) => {
  try {
    const analysis = await PersonalizationEngine.analyzeUserBehavior(req.user._id);
    res.json({
      success: true,
      data: analysis
    });
  } catch (error) {
    console.error('Error in UI config endpoint:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate personalized UI configuration',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get guest UI configuration
router.get('/ui-config/guest', async (req, res) => {
  try {
    const guestConfig = PersonalizationEngine.getDefaultConfig();
    res.json({
      success: true,
      data: guestConfig
    });
  } catch (error) {
    console.error('Error in guest UI config endpoint:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate guest UI configuration'
    });
  }
});

// Track user behavior
router.post('/track', [
  authenticate,
  body('action').isIn(['view', 'search', 'add_to_cart', 'purchase', 'add_to_wishlist', 'remove_from_wishlist']),
  body('productId').optional().isMongoId(),
  body('query').optional().isString(),
  body('data').optional().isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { action, productId, query, data } = req.body;
    const userId = req.user._id;

    // Update user's behavior data based on the action
    const update = {};
    const now = new Date();

    switch (action) {
      case 'view':
        update.$push = {
          'behaviorData.viewedProducts': {
            productId,
            timestamp: now,
            ...data
          }
        };
        break;

      case 'search':
        update.$push = {
          'behaviorData.searchHistory': {
            query,
            timestamp: now,
            ...data
          }
        };
        break;

      case 'add_to_cart':
        update.$push = {
          'behaviorData.cartInteractions': {
            productId,
            action: 'add',
            timestamp: now,
            ...data
          }
        };
        break;

      case 'purchase':
        update.$push = {
          'behaviorData.orders': {
            ...data,
            timestamp: now
          }
        };
        break;

      case 'add_to_wishlist':
        update.$addToSet = {
          'behaviorData.wishlist': {
            productId,
            addedAt: now,
            ...data
          }
        };
        break;

      case 'remove_from_wishlist':
        update.$pull = {
          'behaviorData.wishlist': { productId }
        };
        break;
    }

    // CRITICAL FIX: Update user document with strict ID verification
    // Only update if the userId matches the authenticated user
    const updateResult = await User.findOneAndUpdate(
      { _id: userId },
      update,
      { new: false, runValidators: true }
    );

    if (!updateResult) {
      return res.status(404).json({
        success: false,
        error: 'User not found or unauthorized'
      });
    }

    // Verify the update was for the correct user
    if (updateResult._id.toString() !== req.user._id.toString()) {
      console.error('[SECURITY] User ID mismatch in behavior tracking:', {
        authenticated: req.user._id.toString(),
        target: updateResult._id.toString()
      });
      return res.status(403).json({
        success: false,
        error: 'Unauthorized: Cannot modify another user\'s data'
      });
    }

    // Return updated personalization data
    const updatedData = await PersonalizationEngine.analyzeUserBehavior(userId);

    res.json({
      success: true,
      data: updatedData
    });

  } catch (error) {
    console.error('Error tracking user behavior:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to track user behavior',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get personalized recommendations
router.get('/recommendations', authenticate, async (req, res) => {
  try {
    const userId = req.user._id;
    const { limit = 10, type = 'products' } = req.query;

    // Get user's personalization data
    const userData = await PersonalizationEngine.analyzeUserBehavior(userId);

    // In a real implementation, you would use a recommendation service here
    // This is a simplified example
    const recommendations = {
      products: [],
      categories: userData.behaviorInsights.topCategories || [],
      brands: userData.behaviorInsights.topBrands || []
    };

    // Add personalized message based on user segment and preferences
    let message = 'Recommended for you';
    if (userData.userSegment === 'active') {
      message = 'Popular with frequent shoppers';
    } else if (userData.priceSensitivity === 'high') {
      message = 'Great deals for you';
    } else if (userData.personalizationMode === 'brand') {
      message = `From your favorite brands`;
    }

    res.json({
      success: true,
      data: {
        ...recommendations,
        message,
        personalization: {
          mode: userData.personalizationMode,
          segment: userData.userSegment,
          priceSensitivity: userData.priceSensitivity
        }
      }
    });

  } catch (error) {
    console.error('Error getting recommendations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate recommendations'
    });
  }
});

export default router;
