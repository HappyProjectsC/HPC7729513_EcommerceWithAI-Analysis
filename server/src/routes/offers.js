import express from 'express';
import { body, validationResult } from 'express-validator';
import Offer from '../models/Offer.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { isAdmin } from '../middleware/auth.js';
import { OfferEngine } from '../services/offerEngine.js';

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const offers = await OfferEngine.getActiveOffers(req.user._id);
    res.json({ offers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/guest', async (req, res) => {
  try {
    const offers = await OfferEngine.getActiveOffers();
    res.json({ offers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/match', optionalAuth, async (req, res) => {
  try {
    const { products } = req.body;
    const userId = req.user?._id || null;
    const productsWithOffers = await OfferEngine.matchOffersToProducts(products, userId);
    res.json({ products: productsWithOffers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', authenticate, isAdmin, [
  body('name').trim().notEmpty(),
  body('type').isIn(['brand', 'priceSegment', 'category']),
  body('discount').isFloat({ min: 0, max: 100 }),
  body('validFrom').isISO8601(),
  body('validTo').isISO8601(),
  body('uiConfig.bannerStyle').optional().isIn(['aggressive', 'subtle', 'inline']),
  body('uiConfig.layoutPriority').optional().isIn(['high', 'medium', 'low']),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const offer = new Offer(req.body);
    await offer.save();
    res.status(201).json(offer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const offer = await Offer.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!offer) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    res.json(offer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/stats', authenticate, isAdmin, async (req, res) => {
  try {
    const stats = await OfferEngine.getOfferStats(req.params.id);
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:offerId/apply/:productId', authenticate, isAdmin, async (req, res) => {
  try {
    const product = await OfferEngine.applyOfferToProduct(
      req.params.productId,
      req.params.offerId
    );
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:offerId/remove/:productId', authenticate, isAdmin, async (req, res) => {
  try {
    const product = await OfferEngine.removeOfferFromProduct(req.params.productId);
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
