import Offer from '../models/Offer.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import cacheService from './cacheService.js';

export class OfferEngine {
  static isOfferValid(offer) {
    if (!offer) return false;
    const now = new Date();
    const validFrom = new Date(offer.validFrom);
    const validTo = new Date(offer.validTo);
    return offer.active && now >= validFrom && now <= validTo;
  }

  static async getActiveOffers(userId = null, uiMode = null) {
    // Check cache first
    const cacheKey = userId ? `active_offers_user_${userId}_${uiMode || 'all'}` : `active_offers_all_${uiMode || 'all'}`;
    const cached = cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const now = new Date();
    let query = {
      active: true,
      validFrom: { $lte: now },
      validTo: { $gte: now },
    };

    // Filter by UI mode if specified
    if (uiMode) {
      query.$or = [
        { uiModeBindings: { $in: [uiMode] } },
        { uiModeBindings: { $size: 0 } }, // Offers without mode bindings apply to all modes
      ];
    }

    const offers = await Offer.find(query).sort({ displayPriority: -1, 'uiConfig.layoutPriority': -1, createdAt: -1 });

    if (!userId) {
      // Convert to POJOs to be safe for caching if they aren't processed further
      return offers.map(o => o.toObject ? o.toObject() : o);
    }

    const user = await User.findById(userId);
    if (!user) {
      return offers.map(o => o.toObject ? o.toObject() : o);
    }

    const behaviorData = user.behaviorData || {};
    const brandAffinity = behaviorData.brandAffinity || new Map();
    const priceSensitivity = behaviorData.priceSensitivity || 'medium';
    const userSegment = user.userSegment || 'guest';
    // Use provided uiMode parameter or get from user preferences
    const currentUIMode = uiMode || user.uiPreference?.mode || 'offer';
    const viewedProducts = behaviorData.viewedProducts || [];
    const categoryEngagement = behaviorData.categoryEngagement || [];

    // Calculate interaction signals
    const viewCount = viewedProducts.length;
    const totalDwellTime = viewedProducts.reduce((sum, vp) => sum + (vp.viewDuration || 0), 0);
    const avgDwellTime = viewCount > 0 ? totalDwellTime / viewCount : 0;
    const totalCategoryViews = categoryEngagement.reduce((sum, ce) => sum + ce.viewCount, 0);

    const relevantOffers = offers.filter(offer => {
      // Check user segment targeting
      if (offer.targetUserSegments && offer.targetUserSegments.length > 0) {
        if (!offer.targetUserSegments.includes(userSegment)) {
          return false;
        }
      }

      // Check UI mode bindings (new field)
      if (offer.uiModeBindings && offer.uiModeBindings.length > 0) {
        if (!offer.uiModeBindings.includes(currentUIMode)) {
          return false;
        }
      }

      // Check legacy UI mode targeting (for backward compatibility)
      if (offer.targetUIModes && offer.targetUIModes.length > 0) {
        if (!offer.targetUIModes.includes(currentUIMode)) {
          return false;
        }
      }

      // Check product bindings
      if (offer.productBindings && offer.productBindings.length > 0) {
        // This will be checked when matching offers to products
        // For now, include offers with product bindings
      }

      // Check category bindings
      if (offer.categoryBindings && offer.categoryBindings.length > 0) {
        const userCategories = categoryEngagement.map(ce => ce.category);
        const hasMatchingCategory = offer.categoryBindings.some(cat =>
          userCategories.includes(cat)
        );
        if (!hasMatchingCategory && categoryEngagement.length > 0) {
          return false;
        }
      }

      // Check brand bindings
      if (offer.brandBindings && offer.brandBindings.length > 0) {
        const userBrands = Array.from(brandAffinity.keys());
        const hasMatchingBrand = offer.brandBindings.some(brand =>
          userBrands.includes(brand)
        );
        if (!hasMatchingBrand && brandAffinity.size > 0) {
          return false;
        }
      }

      // Check time window targeting
      if (offer.targetTimeWindows && offer.targetTimeWindows.length > 0) {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentTime = `${String(currentHour).padStart(2, '0')}:${String(currentMinute).padStart(2, '0')}`;
        const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, etc.

        const isInTimeWindow = offer.targetTimeWindows.some(window => {
          const inTimeRange = currentTime >= window.startTime && currentTime <= window.endTime;
          const inDayRange = !window.daysOfWeek || window.daysOfWeek.length === 0 || window.daysOfWeek.includes(currentDay);
          return inTimeRange && inDayRange;
        });

        if (!isInTimeWindow) {
          return false;
        }
      }

      // Check interaction signal requirements
      if (offer.requiresInteractionSignals) {
        const signals = offer.requiresInteractionSignals;
        if (signals.minViews > 0 && viewCount < signals.minViews) {
          return false;
        }
        if (signals.minDwellTime > 0 && avgDwellTime < signals.minDwellTime) {
          return false;
        }
        if (signals.minCategoryEngagement > 0 && totalCategoryViews < signals.minCategoryEngagement) {
          return false;
        }
      }

      // Original targeting logic
      if (offer.type === 'brand' && offer.targetBrand) {
        return brandAffinity.has(offer.targetBrand) || brandAffinity.size === 0;
      }
      if (offer.type === 'priceSegment' && offer.targetPriceSegment) {
        if (offer.targetPriceSegment === 'budget') {
          return priceSensitivity === 'high';
        }
        if (offer.targetPriceSegment === 'premium') {
          return priceSensitivity === 'low';
        }
      }
      return true;
    });

    // Prioritize offers based on displayPriority and user relevance
    const prioritizedOffers = relevantOffers.length > 0
      ? this.prioritizeOffers(relevantOffers, {
        userSegment,
        uiMode: currentUIMode,
        brandAffinity,
        categoryEngagement,
        viewCount,
        avgDwellTime,
        totalCategoryViews,
      })
      : offers.map(o => o.toObject ? o.toObject() : o);

    // Cache the result for 5 minutes
    cacheService.set(cacheKey, prioritizedOffers, 300);

    return prioritizedOffers;
  }

  static prioritizeOffers(offers, userContext) {
    const { userSegment, uiMode, brandAffinity, categoryEngagement, viewCount, avgDwellTime, totalCategoryViews } = userContext;

    return offers.map(offer => {
      const offerObj = offer.toObject ? offer.toObject() : offer;
      let priorityScore = offerObj.displayPriority || 5;

      // Boost priority for offers matching user's UI mode
      if (offerObj.uiModeBindings && offerObj.uiModeBindings.includes(uiMode)) {
        priorityScore += 2;
      }

      // Boost priority for offers matching user segment
      if (offerObj.targetUserSegments && offerObj.targetUserSegments.includes(userSegment)) {
        priorityScore += 1;
      }

      // Boost priority for offers matching user's brand affinity
      if (offerObj.brandBindings && offerObj.brandBindings.length > 0) {
        const matchingBrands = offerObj.brandBindings.filter(brand => brandAffinity.has(brand));
        if (matchingBrands.length > 0) {
          priorityScore += matchingBrands.length * 0.5;
        }
      }

      // Boost priority for offers matching user's categories
      if (offerObj.categoryBindings && offerObj.categoryBindings.length > 0) {
        const userCategories = categoryEngagement.map(ce => ce.category);
        const matchingCategories = offerObj.categoryBindings.filter(cat => userCategories.includes(cat));
        if (matchingCategories.length > 0) {
          priorityScore += matchingCategories.length * 0.5;
        }
      }

      // Boost priority for offers matching interaction signals
      if (offerObj.requiresInteractionSignals) {
        const signals = offerObj.requiresInteractionSignals;
        let matchesSignals = true;
        if (signals.minViews > 0 && viewCount < signals.minViews) matchesSignals = false;
        if (signals.minDwellTime > 0 && avgDwellTime < signals.minDwellTime) matchesSignals = false;
        if (signals.minCategoryEngagement > 0 && totalCategoryViews < signals.minCategoryEngagement) matchesSignals = false;

        if (matchesSignals) {
          priorityScore += 1.5; // High boost for matching interaction signals
        }
      }

      return { ...offerObj, _priorityScore: priorityScore };
    }).sort((a, b) => {
      // Sort by priority score (highest first), then by displayPriority, then by creation date
      if (b._priorityScore !== a._priorityScore) {
        return b._priorityScore - a._priorityScore;
      }
      if (b.displayPriority !== a.displayPriority) {
        return b.displayPriority - a.displayPriority;
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  static async getOffersForUIMode(uiMode, userId = null) {
    return await this.getActiveOffers(userId, uiMode);
  }

  static async matchOffersToUser(userId) {
    const user = await User.findById(userId);
    if (!user) {
      return [];
    }

    const uiMode = user.uiPreference?.mode || 'offer';
    return await this.getActiveOffers(userId, uiMode);
  }

  static async matchOffersToProducts(products, userId = null, uiMode = null) {
    const activeOffers = await this.getActiveOffers(userId, uiMode);
    const offerMap = new Map(activeOffers.map(o => [o._id.toString(), o]));

    return products.map(product => {
      const productObj = product.toObject ? product.toObject() : product;
      if (productObj.offerId) {
        const offer = offerMap.get(productObj.offerId.toString());
        if (offer && this.isOfferValid(offer)) {
          const discountAmount = (productObj.price * offer.discount) / 100;
          return {
            ...productObj,
            offer: {
              id: offer._id,
              name: offer.name,
              discount: offer.discount,
              discountedPrice: productObj.price - discountAmount,
              uiConfig: offer.uiConfig,
            },
          };
        }
      }

      // Check product bindings first
      const productBindingOffer = activeOffers.find(offer =>
        offer.productBindings && offer.productBindings.some(pid =>
          pid.toString() === productObj._id.toString()
        )
      );

      if (productBindingOffer && this.isOfferValid(productBindingOffer)) {
        const discountAmount = (productObj.price * productBindingOffer.discount) / 100;
        return {
          ...productObj,
          offer: {
            id: productBindingOffer._id,
            name: productBindingOffer.name,
            discount: productBindingOffer.discount,
            discountedPrice: productObj.price - discountAmount,
            uiConfig: productBindingOffer.uiConfig,
          },
        };
      }

      // Check category bindings
      const categoryBindingOffer = activeOffers.find(offer =>
        offer.categoryBindings && offer.categoryBindings.includes(productObj.category)
      );

      if (categoryBindingOffer && this.isOfferValid(categoryBindingOffer)) {
        const discountAmount = (productObj.price * categoryBindingOffer.discount) / 100;
        return {
          ...productObj,
          offer: {
            id: categoryBindingOffer._id,
            name: categoryBindingOffer.name,
            discount: categoryBindingOffer.discount,
            discountedPrice: productObj.price - discountAmount,
            uiConfig: categoryBindingOffer.uiConfig,
          },
        };
      }

      // Check brand bindings
      const brandBindingOffer = activeOffers.find(offer =>
        offer.brandBindings && offer.brandBindings.includes(productObj.brand)
      );

      if (brandBindingOffer && this.isOfferValid(brandBindingOffer)) {
        const discountAmount = (productObj.price * brandBindingOffer.discount) / 100;
        return {
          ...productObj,
          offer: {
            id: brandBindingOffer._id,
            name: brandBindingOffer.name,
            discount: brandBindingOffer.discount,
            discountedPrice: productObj.price - discountAmount,
            uiConfig: brandBindingOffer.uiConfig,
          },
        };
      }

      // Fallback to original matching logic
      const matchingOffer = activeOffers.find(offer => {
        if (offer.type === 'brand' && offer.targetBrand === productObj.brand) {
          return true;
        }
        if (offer.type === 'category' && offer.targetCategory === productObj.category) {
          return true;
        }
        if (offer.type === 'priceSegment') {
          if (offer.targetPriceSegment === 'budget' && productObj.price < 100) {
            return true;
          }
          if (offer.targetPriceSegment === 'premium' && productObj.price > 200) {
            return true;
          }
        }
        return false;
      });

      if (matchingOffer && this.isOfferValid(matchingOffer)) {
        const discountAmount = (productObj.price * matchingOffer.discount) / 100;
        return {
          ...productObj,
          offer: {
            id: matchingOffer._id,
            name: matchingOffer.name,
            discount: matchingOffer.discount,
            discountedPrice: productObj.price - discountAmount,
            uiConfig: matchingOffer.uiConfig,
          },
        };
      }

      return productObj;
    });
  }

  static async applyOfferToProduct(productId, offerId) {
    const product = await Product.findById(productId);
    if (!product) {
      throw new Error('Product not found');
    }

    const offer = await Offer.findById(offerId);
    if (!offer || !this.isOfferValid(offer)) {
      throw new Error('Invalid or expired offer');
    }

    product.offerId = offerId;
    await product.save();
    return product;
  }

  static async removeOfferFromProduct(productId) {
    const product = await Product.findById(productId);
    if (!product) {
      throw new Error('Product not found');
    }

    product.offerId = null;
    await product.save();
    return product;
  }

  static async getOfferStats(offerId) {
    const offer = await Offer.findById(offerId);
    if (!offer) {
      throw new Error('Offer not found');
    }

    const productsWithOffer = await Product.countDocuments({ offerId });
    const totalProducts = await Product.countDocuments({ active: true });

    return {
      offerId: offer._id,
      offerName: offer.name,
      productsWithOffer,
      totalProducts,
      coverage: totalProducts > 0 ? (productsWithOffer / totalProducts) * 100 : 0,
      isValid: this.isOfferValid(offer),
      validFrom: offer.validFrom,
      validTo: offer.validTo,
    };
  }

}

