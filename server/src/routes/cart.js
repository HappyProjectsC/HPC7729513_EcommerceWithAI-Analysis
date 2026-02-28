import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { OfferEngine } from '../services/offerEngine.js';

const router = express.Router();

// Get user's cart
router.get('/', authenticate, async (req, res) => {
  try {
    let cart = await Cart.findOne({ userId: req.user._id }).populate('items.productId');
    
    if (!cart) {
      cart = new Cart({ userId: req.user._id, items: [] });
      await cart.save();
    }

    // Apply offers to products
    const products = cart.items.map(item => item.productId).filter(Boolean);
    const productsWithOffers = await OfferEngine.matchOffersToProducts(products, req.user._id);
    
    const productMap = new Map();
    productsWithOffers.forEach(product => {
      productMap.set(product._id.toString(), product);
    });

    const itemsWithOffers = cart.items.map(item => {
      const product = productMap.get(item.productId._id.toString());
      const discountedPrice = product?.offer?.discountedPrice || item.price;
      return {
        ...item.toObject(),
        productId: product || item.productId,
        price: discountedPrice,
        total: discountedPrice * item.quantity,
      };
    });

    const total = itemsWithOffers.reduce((sum, item) => sum + item.total, 0);

    res.json({
      items: itemsWithOffers,
      total,
      itemCount: itemsWithOffers.reduce((sum, item) => sum + item.quantity, 0),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add item to cart
router.post('/add', authenticate, [
  body('productId').isMongoId(),
  body('quantity').optional().isInt({ min: 1 }).default(1),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId, quantity = 1 } = req.body;

    const product = await Product.findById(productId);
    if (!product || !product.active) {
      return res.status(404).json({ error: 'Product not found' });
    }

    let cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      cart = new Cart({ userId: req.user._id, items: [] });
    }

    // Check if item already exists in cart
    const existingItem = cart.items.find(
      item => item.productId.toString() === productId
    );

    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      const [productWithOffer] = await OfferEngine.matchOffersToProducts([product], req.user._id);
      const price = productWithOffer?.offer?.discountedPrice || product.price;
      cart.items.push({
        productId,
        quantity,
        price,
      });
    }

    cart.updatedAt = new Date();
    await cart.save();

    await cart.populate('items.productId');
    res.json({ message: 'Item added to cart', cart });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update item quantity
router.put('/update', authenticate, [
  body('productId').isMongoId(),
  body('quantity').isInt({ min: 1 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId, quantity } = req.body;

    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({ error: 'Cart not found' });
    }

    const item = cart.items.find(
      item => item.productId.toString() === productId
    );

    if (!item) {
      return res.status(404).json({ error: 'Item not found in cart' });
    }

    item.quantity = quantity;
    cart.updatedAt = new Date();
    await cart.save();

    await cart.populate('items.productId');
    res.json({ message: 'Cart updated', cart });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove item from cart
router.delete('/remove/:productId', authenticate, async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({ error: 'Cart not found' });
    }

    cart.items = cart.items.filter(
      item => item.productId.toString() !== req.params.productId
    );
    cart.updatedAt = new Date();
    await cart.save();

    res.json({ message: 'Item removed from cart', cart });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Clear cart
router.delete('/clear', authenticate, async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({ error: 'Cart not found' });
    }

    cart.items = [];
    cart.updatedAt = new Date();
    await cart.save();

    res.json({ message: 'Cart cleared', cart });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;



