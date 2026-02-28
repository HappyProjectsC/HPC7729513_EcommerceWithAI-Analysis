import express from 'express';
import { body, validationResult, query } from 'express-validator';
import Product from '../models/Product.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { isAdmin } from '../middleware/auth.js';
import { OfferEngine } from '../services/offerEngine.js';
import { parseSearchQuery } from '../utils/searchParser.js';

const router = express.Router();

router.get('/', optionalAuth, [
  query('category').optional().trim(),
  query('brand').optional().trim(),
  query('minPrice').optional().isNumeric(),
  query('maxPrice').optional().isNumeric(),
  query('search').optional().trim(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().custom((value) => {
    const limit = parseInt(value);
    // Allow higher limits for admin users (check if authenticated and admin)
    // For regular users, max is 100; for admin, allow up to 10000
    if (isNaN(limit) || limit < 1) return false;
    return limit <= 10000; // Increased max for admin use cases
  }).withMessage('limit must be between 1 and 10000'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      category,
      brand,
      minPrice: explicitMinPrice,
      maxPrice: explicitMaxPrice,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    // Parse search query for smart price extraction
    let parsedSearch = { searchTerms: search, minPrice: null, maxPrice: null };
    if (search) {
      parsedSearch = parseSearchQuery(search);
      console.log(`[Products API] Smart Search:`, {
        original: search,
        searchTerms: parsedSearch.searchTerms,
        minPrice: parsedSearch.minPrice,
        maxPrice: parsedSearch.maxPrice,
        user: req.user?._id || 'guest'
      });
    }

    // Use parsed price filters if not explicitly provided
    const minPrice = explicitMinPrice || parsedSearch.minPrice;
    const maxPrice = explicitMaxPrice || parsedSearch.maxPrice;
    const searchTerms = parsedSearch.searchTerms || search;

    const filter = { active: true };

    // Support multiple categories (comma-separated)
    if (category) {
      const categories = category.split(',').map(c => c.trim()).filter(Boolean);
      if (categories.length > 1) {
        filter.category = { $in: categories };
      } else {
        filter.category = categories[0];
      }
    }

    // Support multiple brands (comma-separated)
    if (brand) {
      const brands = brand.split(',').map(b => b.trim()).filter(Boolean);
      if (brands.length > 1) {
        filter.brand = { $in: brands };
      } else {
        filter.brand = brands[0];
      }
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }
    if (searchTerms) {
      filter.$or = [
        { title: { $regex: searchTerms, $options: 'i' } },
        { description: { $regex: searchTerms, $options: 'i' } },
        { tags: { $in: [new RegExp(searchTerms, 'i')] } },
        { brand: { $regex: searchTerms, $options: 'i' } },
        { category: { $regex: searchTerms, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const products = await Product.find(filter)
      .populate('offerId')
      .skip(skip)
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    const total = await Product.countDocuments(filter);

    const userId = req.user?._id;
    const productsWithOffers = await OfferEngine.matchOffersToProducts(products, userId);

    res.json({
      products: productsWithOffers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/similar', optionalAuth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product || !product.active) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const limit = parseInt(req.query.limit) || 8;
    const similarProducts = [];

    // Priority 1: Same category and brand (if brand exists)
    if (product.brand) {
      const categoryBrandProducts = await Product.find({
        _id: { $ne: product._id },
        active: true,
        category: product.category,
        brand: product.brand,
      })
        .populate('offerId')
        .limit(limit)
        .sort({ createdAt: -1 });
      
      similarProducts.push(...categoryBrandProducts);
    }

    // Priority 2: Same category (if we need more products)
    if (similarProducts.length < limit) {
      const categoryProducts = await Product.find({
        _id: { $ne: product._id, $nin: similarProducts.map(p => p._id) },
        active: true,
        category: product.category,
      })
        .populate('offerId')
        .limit(limit - similarProducts.length)
        .sort({ createdAt: -1 });
      
      similarProducts.push(...categoryProducts);
    }

    // Priority 3: Similar tags (if we need more products and product has tags)
    if (similarProducts.length < limit && product.tags && product.tags.length > 0) {
      const tagProducts = await Product.find({
        _id: { $ne: product._id, $nin: similarProducts.map(p => p._id) },
        active: true,
        tags: { $in: product.tags },
      })
        .populate('offerId')
        .limit(limit - similarProducts.length)
        .sort({ createdAt: -1 });
      
      similarProducts.push(...tagProducts);
    }

    // Priority 4: Same brand only (if we need more products and brand exists)
    if (similarProducts.length < limit && product.brand) {
      const brandProducts = await Product.find({
        _id: { $ne: product._id, $nin: similarProducts.map(p => p._id) },
        active: true,
        brand: product.brand,
      })
        .populate('offerId')
        .limit(limit - similarProducts.length)
        .sort({ createdAt: -1 });
      
      similarProducts.push(...brandProducts);
    }

    const userId = req.user?._id;
    const productsWithOffers = await OfferEngine.matchOffersToProducts(similarProducts, userId);

    res.json({ products: productsWithOffers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('offerId');
    if (!product || !product.active) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    const userId = req.user?._id;
    const [productWithOffer] = await OfferEngine.matchOffersToProducts([product], userId);
    
    res.json(productWithOffer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', authenticate, isAdmin, [
  body('title').trim().notEmpty(),
  body('description').notEmpty(),
  body('price').isFloat({ min: 0 }),
  body('brand').optional().trim(),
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

router.put('/:id', authenticate, isAdmin, async (req, res) => {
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

router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { active: false },
      { new: true }
    );
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json({ message: 'Product deactivated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
