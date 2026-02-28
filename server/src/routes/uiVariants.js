import express from 'express';
import { authenticate } from '../middleware/auth.js';
import UIVariantService from '../services/uiVariantService.js';

const router = express.Router();

// Get UI variant for current user
router.get('/current', authenticate, async (req, res) => {
  try {
    const userContext = {
      userSegment: req.user.segment || 'guest',
      priceSensitivity: req.user.priceSensitivity || 'medium',
      deviceType: req.headers['user-agent']?.includes('Mobile') ? 'mobile' : 'desktop'
    };

    const variant = await UIVariantService.getVariantForUser(userContext);
    
    // Apply variant to user's products if any
    if (req.query.includeProducts === 'true' && req.user.viewedProducts) {
      const enhancedProducts = UIVariantService.applyVariantToProducts(
        req.user.viewedProducts,
        variant
      );
      variant.products = enhancedProducts;
    }

    res.json({
      success: true,
      data: variant
    });
  } catch (error) {
    console.error('Error getting UI variant:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get UI variant'
    });
  }
});

// Admin: Create sample variants (for testing)
router.post('/samples', authenticate, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const variants = await UIVariantService.createSampleVariants();
    
    res.json({
      success: true,
      count: variants.length,
      data: variants
    });
  } catch (error) {
    console.error('Error creating sample variants:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create sample variants'
    });
  }
});

export default router;
