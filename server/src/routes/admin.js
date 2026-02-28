import express from 'express';
import mongoose from 'mongoose';
import { body, validationResult } from 'express-validator';
import Product from '../models/Product.js';
import Offer from '../models/Offer.js';
import { authenticate } from '../middleware/auth.js';
import { isAdmin } from '../middleware/auth.js';
import { MLServiceClient } from '../services/mlServiceClient.js';
import { OfferEngine } from '../services/offerEngine.js';

const router = express.Router();

router.use(authenticate);
router.use(isAdmin);

router.get('/products', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // For admin, allow fetching all products without limit if limit is very high
    const query = Product.find().populate('offerId');
    
    if (limit < 10000) {
      query.skip(skip).limit(limit);
    }
    // If limit is 10000 or higher, fetch all products (for admin dropdowns, etc.)
    
    const products = await query.sort({ createdAt: -1 });
    const total = await Product.countDocuments();

    res.json({
      products,
      pagination: {
        page,
        limit: limit < 10000 ? limit : total,
        total,
        pages: limit < 10000 ? Math.ceil(total / limit) : 1,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/products', [
  body('title').trim().notEmpty(),
  body('description').notEmpty(),
  body('price').isFloat({ min: 0 }),
  body('brand').trim().notEmpty(),
  body('category').trim().notEmpty(),
  body('images').isArray({ min: 1 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/ai/generate-content', [
  body('productIntro').trim().notEmpty(),
  body('category').optional().trim(),
  body('brand').optional().trim(),
  body('price').optional().isFloat({ min: 0 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productIntro, category = '', brand = '', price = 0 } = req.body;

    const content = await MLServiceClient.generateProductContent(
      productIntro,
      category,
      brand,
      price
    );

    res.json(content);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/offers', async (req, res) => {
  try {
    const offers = await Offer.find().sort({ createdAt: -1 });
    res.json({ offers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/offers', [
  body('name').trim().notEmpty(),
  body('type').isIn(['brand', 'priceSegment', 'category']),
  body('discount').isFloat({ min: 0, max: 100 }),
  body('validFrom').custom((value) => {
    if (!value) return false;
    const date = new Date(value);
    return !isNaN(date.getTime());
  }).withMessage('validFrom must be a valid date'),
  body('validTo').custom((value) => {
    if (!value) return false;
    const date = new Date(value);
    return !isNaN(date.getTime());
  }).withMessage('validTo must be a valid date'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Convert datetime-local strings to Date objects
    const offerData = { ...req.body };
    
    if (offerData.validFrom) {
      offerData.validFrom = new Date(offerData.validFrom);
    }
    if (offerData.validTo) {
      offerData.validTo = new Date(offerData.validTo);
    }

    // Convert productBindings strings to ObjectIds
    if (offerData.productBindings && Array.isArray(offerData.productBindings)) {
      offerData.productBindings = offerData.productBindings
        .filter(id => id && id !== '') // Remove empty values
        .map(id => {
          // If it's already an ObjectId, return as is, otherwise convert
          if (mongoose.Types.ObjectId.isValid(id)) {
            return typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id;
          }
          return id;
        });
    }

    // Clean up empty strings for optional fields
    if (offerData.targetBrand === '') delete offerData.targetBrand;
    if (offerData.targetCategory === '') delete offerData.targetCategory;
    if (offerData.targetPriceSegment === '') delete offerData.targetPriceSegment;

    // Ensure arrays are properly initialized
    if (!offerData.targetUserSegments) offerData.targetUserSegments = [];
    if (!offerData.targetUIModes) offerData.targetUIModes = [];
    if (!offerData.uiModeBindings) offerData.uiModeBindings = [];
    if (!offerData.categoryBindings) offerData.categoryBindings = [];
    if (!offerData.brandBindings) offerData.brandBindings = [];
    if (!offerData.targetTimeWindows) offerData.targetTimeWindows = [];
    if (!offerData.targetUserCohorts) offerData.targetUserCohorts = [];

    const offer = new Offer(offerData);
    await offer.save();
    res.status(201).json(offer);
  } catch (error) {
    console.error('Error creating offer:', error);
    res.status(500).json({ error: error.message });
  }
});

router.put('/offers/:id', async (req, res) => {
  try {
    // Convert datetime-local strings to Date objects
    const updateData = { ...req.body };
    
    if (updateData.validFrom) {
      updateData.validFrom = new Date(updateData.validFrom);
    }
    if (updateData.validTo) {
      updateData.validTo = new Date(updateData.validTo);
    }

    // Convert productBindings strings to ObjectIds
    if (updateData.productBindings && Array.isArray(updateData.productBindings)) {
      updateData.productBindings = updateData.productBindings
        .filter(id => id && id !== '') // Remove empty values
        .map(id => {
          if (mongoose.Types.ObjectId.isValid(id)) {
            return typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id;
          }
          return id;
        });
    }

    // Clean up empty strings for optional fields
    if (updateData.targetBrand === '') delete updateData.targetBrand;
    if (updateData.targetCategory === '') delete updateData.targetCategory;
    if (updateData.targetPriceSegment === '') delete updateData.targetPriceSegment;

    // Ensure arrays are properly initialized
    if (updateData.targetUserSegments === undefined) updateData.targetUserSegments = [];
    if (updateData.targetUIModes === undefined) updateData.targetUIModes = [];
    if (updateData.uiModeBindings === undefined) updateData.uiModeBindings = [];
    if (updateData.categoryBindings === undefined) updateData.categoryBindings = [];
    if (updateData.brandBindings === undefined) updateData.brandBindings = [];
    if (updateData.targetTimeWindows === undefined) updateData.targetTimeWindows = [];
    if (updateData.targetUserCohorts === undefined) updateData.targetUserCohorts = [];

    const offer = await Offer.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );
    if (!offer) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    res.json(offer);
  } catch (error) {
    console.error('Error updating offer:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const productCount = await Product.countDocuments();
    const activeProductCount = await Product.countDocuments({ active: true });
    const offerCount = await Offer.countDocuments();
    const activeOfferCount = await Offer.countDocuments({ active: true });

    res.json({
      products: {
        total: productCount,
        active: activeProductCount,
      },
      offers: {
        total: offerCount,
        active: activeOfferCount,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

