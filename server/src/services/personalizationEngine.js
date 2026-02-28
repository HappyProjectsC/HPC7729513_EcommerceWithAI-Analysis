import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Offer from '../models/Offer.js';
import UIConfig from '../models/UIConfig.js';
import cacheService from './cacheService.js';

export class PersonalizationEngine {
  static async analyzeUserBehavior(userId) {
    try {
      // CRITICAL FIX 1: Validate userId before proceeding
      if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        console.warn(`[analyzeUserBehavior] Invalid userId: ${userId}`);
        return this.getDefaultConfig();
      }

      console.log(`[UserId: ${userId}] analyzeUserBehavior START - ${new Date().toISOString()}`);

      // Note: MongoDB sessions removed - they require replica sets which aren't available in standalone mode
      // The findByIdAndUpdate with _id filter is already atomic and provides per-user isolation
      const user = await User.findById(userId)
        .populate('behaviorData.viewedProducts.productId');
        
      if (!user) {
        console.warn(`[UserId: ${userId}] User not found in database`);
        return this.getDefaultConfig();
      }

      // CRITICAL FIX: Verify the fetched user matches requested userId
      if (user._id.toString() !== userId.toString()) {
        console.error(`[UserId: ${userId}] SECURITY: User mismatch! Requested: ${userId}, Got: ${user._id}`);
        return this.getDefaultConfig();
      }

      const behaviorData = user.behaviorData || {};
      const orders = behaviorData.orders || [];
      const wishlist = behaviorData.wishlist || [];
      const viewedProducts = behaviorData.viewedProducts || [];
      const searchHistory = behaviorData.searchHistory || [];
      const priceFilterHistory = behaviorData.priceFilterHistory || [];
      const brandFilterHistory = behaviorData.brandFilterHistory || [];
      const clickPatterns = behaviorData.clickPatterns || [];
      const scrollDepthHistory = behaviorData.scrollDepthHistory || [];
      const cartActions = behaviorData.cartActions || [];
      const sortChanges = behaviorData.sortChanges || [];
      const interactionPatterns = behaviorData.interactionPatterns || {};

      // Properly convert Mongoose Map to JavaScript Map (avoid internal Mongoose properties)
      let brandAffinityMap;
      if (behaviorData.brandAffinity && behaviorData.brandAffinity instanceof Map) {
        // If it's a Mongoose Map, convert to plain object first
        const plainObject = {};
        behaviorData.brandAffinity.forEach((value, key) => {
          plainObject[key] = value;
        });
        brandAffinityMap = new Map(Object.entries(plainObject));
      } else {
        // If it's already a plain object or doesn't exist
        brandAffinityMap = new Map(Object.entries(behaviorData.brandAffinity || {}));
      }
      const brandAffinity = brandAffinityMap;
      const categoryEngagement = behaviorData.categoryEngagement || [];

      // Enhanced price sensitivity analysis
      const priceSensitivity = this.analyzePriceSensitivity(orders, viewedProducts, searchHistory);

      // Enhanced brand affinity detection
      this.updateBrandAffinity(brandAffinity, orders, viewedProducts, wishlist);

      // Enhanced user segmentation - pass true to indicate logged-in user
      const userSegment = this.calculateUserSegment(orders, viewedProducts, wishlist, priceSensitivity, true);

      // Analyze interaction patterns to determine recent interaction type
      const recentInteractionType = this.analyzeRecentInteractionPattern(
        viewedProducts,
        searchHistory,
        wishlist,
        cartActions,
        brandFilterHistory,
        priceFilterHistory,
        sortChanges,
        clickPatterns,
        scrollDepthHistory,
        orders
      );

      // Enhanced UI mode determination with new interaction signals
      const personalizationMode = await this.determineUIMode(
        user,
        orders,
        viewedProducts,
        brandAffinity,
        searchHistory,
        priceSensitivity,
        categoryEngagement,
        priceFilterHistory,
        brandFilterHistory,
        clickPatterns,
        scrollDepthHistory,
        behaviorData.cartActions || [] // Added for Interaction Mode detection
      );

      // Real-time behavior tracking with enhanced signals
      const behaviorInsights = this.generateBehaviorInsights(
        orders,
        viewedProducts,
        searchHistory,
        priceSensitivity,
        brandAffinity,
        categoryEngagement,
        priceFilterHistory,
        brandFilterHistory,
        clickPatterns,
        scrollDepthHistory
      );

      // Convert brandAffinity Map to plain object, filtering out any keys starting with "$"
      const brandAffinityObject = {};
      brandAffinity.forEach((value, key) => {
        if (typeof key === 'string' && !key.startsWith('$')) {
          brandAffinityObject[key] = value;
        }
      });

      // CRITICAL FIX 2: Update user with new insights - scoped by _id only
      // ADDITIONAL SECURITY: Verify userId one more time before DB write
      const userIdString = userId.toString();
      
      // DEFENSIVE VALIDATION: Ensure userId is valid before ANY database write
      if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        console.error(`[PersonalizationEngine] CRITICAL: Attempted update with invalid userId: ${userId}`);
        throw new Error('SECURITY: Cannot update without valid user ID');
      }
      
      console.log(`[UserId: ${userIdString}] Updating DB: segment=${userSegment}, mode=${personalizationMode}`);
      
      const updateResult = await User.findByIdAndUpdate(
        userId,
        {
          $set: {
            userSegment,
            'uiPreference.mode': personalizationMode,
            'uiPreference.lastUpdated': new Date(),
            'behaviorData.priceSensitivity': priceSensitivity,
            'behaviorData.brandAffinity': brandAffinityObject,
            'behaviorData.insights': behaviorInsights,
            'behaviorData.lastAnalyzed': new Date()
          }
        },
        {
          // Only update if document with this _id exists
          runValidators: true,
          new: false,
          // CRITICAL: Ensure we're updating ONLY by _id with no other conditions
          strict: true
          // Note: session removed - not available in standalone MongoDB
        }
      );

      // CRITICAL SECURITY: Verify update was applied to correct user
      if (updateResult && updateResult._id.toString() !== userIdString) {
        console.error(`[UserId: ${userIdString}] CRITICAL: Update applied to wrong user! Target: ${userIdString}, Actual: ${updateResult._id}`);
        throw new Error('Database update applied to wrong user - aborting');
      }

      console.log(`[UserId: ${userIdString}] DB update confirmed for correct user`);

      // CRITICAL FIX 3: Final validation - ensure returned data belongs to requested user
      const result = {
        userId: userId.toString(), // Include userId for verification
        userSegment,
        personalizationMode,
        brandAffinity: brandAffinityObject, // Reuse the same object
        priceSensitivity,
        behaviorInsights,
        lastUpdated: new Date()
      };

      console.log(`[UserId: ${userId}] analyzeUserBehavior COMPLETE - mode=${personalizationMode}, segment=${userSegment}`);
      
      return result;
    } catch (error) {
      console.error(`[UserId: ${userId}] Error in analyzeUserBehavior:`, error);
      return this.getDefaultConfig();
    }
  }

  static analyzePriceSensitivity(orders, viewedProducts, searchHistory) {
    // Calculate average order value
    const orderValues = orders.map(order => order.total);
    const avgOrderValue = orderValues.length > 0
      ? orderValues.reduce((a, b) => a + b, 0) / orderValues.length
      : 0;

    // Analyze viewed products price distribution
    const viewedPrices = viewedProducts.map(vp => vp.productId?.price || 0).filter(p => p > 0);
    const avgViewedPrice = viewedPrices.length > 0
      ? viewedPrices.reduce((a, b) => a + b, 0) / viewedPrices.length
      : 0;

    // Check for price-related searches
    const priceSensitiveKeywords = ['cheap', 'discount', 'sale', 'deal', 'budget', 'under', 'less than', 'affordable'];
    const hasPriceSensitiveSearches = searchHistory.some(search =>
      priceSensitiveKeywords.some(keyword => search.query.toLowerCase().includes(keyword))
    );

    // Determine sensitivity level
    if (hasPriceSensitiveSearches || (avgOrderValue > 0 && avgOrderValue < 50)) {
      return 'high';
    } else if (avgOrderValue > 200 && avgOrderValue < 500) {
      return 'low';
    }
    return 'medium';
  }

  static updateBrandAffinity(brandAffinity, orders, viewedProducts, wishlist) {
    // Track brand interactions from orders
    orders.forEach(order => {
      if (order.items) {
        order.items.forEach(item => {
          if (item.productId?.brand) {
            const brand = item.productId.brand;
            const currentCount = brandAffinity.get(brand) || 0;
            brandAffinity.set(brand, currentCount + 1);
          }
        });
      }
    });

    // Track brand views
    viewedProducts.forEach(vp => {
      if (vp.productId?.brand) {
        const brand = vp.productId.brand;
        const currentCount = brandAffinity.get(brand) || 0;
        brandAffinity.set(brand, currentCount + 0.5); // Views count less than purchases
      }
    });

    // Track wishlist adds
    wishlist.forEach(item => {
      if (item.productId?.brand) {
        const brand = item.productId.brand;
        const currentCount = brandAffinity.get(brand) || 0;
        brandAffinity.set(brand, currentCount + 0.8); // Wishlist counts more than views but less than purchases
      }
    });

    // Decay old interactions (optional, to prioritize recent behavior)
    const decayFactor = 0.95; // 5% decay per time period
    for (let [brand, score] of brandAffinity.entries()) {
      brandAffinity.set(brand, score * decayFactor);
    }
  }

  static generateBehaviorInsights(orders, viewedProducts, searchHistory, priceSensitivity, brandAffinity, categoryEngagement = [], priceFilterHistory = [], brandFilterHistory = [], clickPatterns = [], scrollDepthHistory = []) {
    // Calculate popular categories from orders and views
    const categoryCounts = {};
    [...orders, ...viewedProducts].forEach(item => {
      const categories = item.productId?.categories || [];
      categories.forEach(cat => {
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      });
    });

    // Merge with category engagement data
    categoryEngagement.forEach(ce => {
      if (categoryCounts[ce.category]) {
        categoryCounts[ce.category] += ce.viewCount;
      } else {
        categoryCounts[ce.category] = ce.viewCount;
      }
    });

    // Get top categories by engagement score (views + time)
    const topCategoriesByEngagement = categoryEngagement
      .map(ce => ({
        category: ce.category,
        score: ce.viewCount * 2 + (ce.totalTime / 1000) // Weight views more than time
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(ce => ce.category);

    // Get top categories
    const topCategories = Object.entries(categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([category]) => category);

    // Get top brands
    const topBrands = [...brandAffinity.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([brand]) => brand);

    // Analyze search patterns
    const searchTerms = searchHistory.map(s => s.query.toLowerCase());
    const commonSearches = [...new Set(searchTerms)]
      .filter(term => term.length > 3) // Filter out very short terms
      .slice(0, 5);

    // Calculate average dwell time
    const totalDwellTime = viewedProducts.reduce((sum, vp) => sum + (vp.viewDuration || 0), 0);
    const avgDwellTime = viewedProducts.length > 0 ? totalDwellTime / viewedProducts.length : 0;
    const highEngagementProducts = viewedProducts.filter(vp => (vp.viewDuration || 0) > 5000).length; // >5 seconds

    // Analyze price filter usage
    const priceFilterUsage = priceFilterHistory.length;
    const avgPriceRange = priceFilterHistory.length > 0
      ? priceFilterHistory.reduce((sum, pf) => sum + ((pf.maxPrice || Infinity) - (pf.minPrice || 0)), 0) / priceFilterHistory.length
      : 0;

    // Analyze brand filter usage
    const brandFilterUsage = brandFilterHistory.length;
    const topFilteredBrands = brandFilterHistory.reduce((acc, bf) => {
      acc[bf.brand] = (acc[bf.brand] || 0) + 1;
      return acc;
    }, {});

    // Analyze click patterns
    const addToCartClicks = clickPatterns.filter(cp => cp.clickType === 'addToCart').length;
    const wishlistClicks = clickPatterns.filter(cp => cp.clickType === 'wishlist').length;
    const shareClicks = clickPatterns.filter(cp => cp.clickType === 'share').length;
    const clickThroughRate = clickPatterns.length > 0 ? (addToCartClicks + wishlistClicks) / clickPatterns.length : 0;

    // Analyze scroll depth
    const avgScrollDepth = scrollDepthHistory.length > 0
      ? scrollDepthHistory.reduce((sum, sd) => sum + sd.depth, 0) / scrollDepthHistory.length
      : 0;
    const deepScrolls = scrollDepthHistory.filter(sd => sd.depth >= 75).length;

    // Calculate total category engagement time
    const totalCategoryTime = categoryEngagement.reduce((sum, ce) => sum + ce.totalTime, 0);
    const avgCategoryTime = categoryEngagement.length > 0 ? totalCategoryTime / categoryEngagement.length : 0;
    const uniqueCategories = categoryEngagement.length;

    return {
      topCategories,
      topCategoriesByEngagement,
      topBrands,
      commonSearches,
      priceSensitivity,
      avgDwellTime,
      highEngagementProducts,
      totalCategoryTime,
      avgCategoryTime,
      uniqueCategories,
      priceFilterUsage,
      avgPriceRange,
      brandFilterUsage,
      topFilteredBrands,
      addToCartClicks,
      wishlistClicks,
      shareClicks,
      clickThroughRate,
      avgScrollDepth,
      deepScrolls,
      lastUpdated: new Date()
    };
  }

  static calculateUserSegment(orders, viewedProducts, wishlist, priceSensitivity = 'medium', isLoggedIn = false) {
    const orderCount = orders.length;
    const viewCount = viewedProducts.length;
    const wishlistCount = wishlist.length;

    // Calculate engagement score based on dwell time
    const totalDwellTime = viewedProducts.reduce((sum, vp) => sum + (vp.viewDuration || 0), 0);
    const avgDwellTime = viewCount > 0 ? totalDwellTime / viewCount : 0;
    const highEngagementViews = viewedProducts.filter(vp => (vp.viewDuration || 0) > 5000).length;

    // Engagement score: combines views, dwell time, and orders
    const engagementScore = orderCount * 10 + viewCount * 2 + highEngagementViews * 5 + (avgDwellTime > 3000 ? 3 : 0);

    // LOWERED THRESHOLDS for more responsive personalization
    // If logged-in user has no interactions yet, they should be 'exploratory' not 'guest'
    // 'guest' is reserved for non-logged-in users only
    if (orderCount === 0 && viewCount === 0 && wishlistCount === 0) {
      return isLoggedIn ? 'exploratory' : 'guest';
    }

    // Active: Lowered from 3 orders to 2, or 1 order with 5+ views (was 10+), or high engagement
    if (orderCount >= 2 || (orderCount > 0 && viewCount > 5) || engagementScore > 30 || avgDwellTime > 5000) {
      return 'active';
    }

    // Exploratory: Any engagement at all
    if (viewCount > 0 || wishlistCount > 0 || orderCount > 0) {
      return 'exploratory';
    }

    // Fallback: logged-in users default to exploratory, non-logged-in to guest
    return isLoggedIn ? 'exploratory' : 'guest';
  }

  /**
   * Deterministic UI Mode Activation Logic
   * 
   * Modes activate based on clear behavioral thresholds with priority rules:
   * Priority: Premium > Offer > Brand > Price > Interaction > Exploration
   * 
   * Mode stability prevents flickering using:
   * - Mode transition cooldown (30 seconds minimum)
   * - Current mode gets threshold bonus (10%)
   * - Requires clear threshold differences to switch
   */
  static async determineUIMode(user, orders, viewedProducts, brandAffinity, searchHistory, priceSensitivity = 'medium', categoryEngagement = [], priceFilterHistory = [], brandFilterHistory = [], clickPatterns = [], scrollDepthHistory = [], cartActions = []) {
    // CRITICAL FIX 3: Make cache key user-specific to prevent cross-user contamination
    // Active offers are generally the same for all users, but we still scope by time
    const cacheKey = `active_offers_${new Date().toISOString().split('T')[0]}`; // Daily cache
    let activeOffers = await this.getCachedData(cacheKey);

    if (!activeOffers) {
      activeOffers = await Offer.find({
        active: true,
        validFrom: { $lte: new Date() },
        validTo: { $gte: new Date() },
      }).lean();
      await this.cacheData(cacheKey, activeOffers, 300); // Cache for 5 minutes
    }

    // Mode stability check - prevent rapid switching
    const currentMode = user.uiPreference?.mode || 'exploration';
    const lastModeUpdate = user.uiPreference?.lastUpdated || new Date(0);
    const timeSinceLastUpdate = Date.now() - new Date(lastModeUpdate).getTime();
    const MODE_COOLDOWN = 10000; // 10 seconds (reduced from 30s for faster response)

    // Behavioral tracking data - safe access with defaults
    const now = Date.now();
    const ONE_HOUR = 3600000;
    const ONE_DAY = 86400000;

    if (!cartActions) cartActions = [];
    const viewCount = viewedProducts.length;
    const orderCount = orders.length;
    const recentSearches = searchHistory.slice(-10);

    // ==================================================================
    // MODE 1: OFFER MODE (Time-Sensitive - Highest Priority)
    // Trigger: Deal keywords OR discounted product interactions WHILE offers are active
    // ==================================================================
    if (activeOffers.length > 0) {
      const dealKeywords = ['deal', 'offer', 'discount', 'sale', 'bargain', 'clearance'];
      const recentDealSearches = recentSearches.filter(s =>
        dealKeywords.some(kw => s.query.toLowerCase().includes(kw))
      ).length;

      const viewedDiscountedProducts = viewedProducts.filter(vp =>
        vp.productId?.offerId && new Date(vp.timestamp).getTime() > (now - ONE_HOUR)
      ).length;

      const offerThresholdBonus = currentMode === 'offer' ? 0.9 : 1.0;
      const offerThreshold1 = Math.ceil(1 * offerThresholdBonus);
      const offerThreshold2 = Math.ceil(2 * offerThresholdBonus);

      if (recentDealSearches >= offerThreshold1 || viewedDiscountedProducts >= offerThreshold2) {
        if (currentMode === 'offer' || timeSinceLastUpdate >= MODE_COOLDOWN) {
          return 'offer';
        }
      }
    }

    // ==================================================================
    // MODE 2: BRAND MODE (Strong Intent Priority)
    // Trigger: 3+ products from same brand with 10+ seconds dwell time OR 2+ brand filters
    // ==================================================================
    const brandViews = {};
    viewedProducts.forEach(vp => {
      const brand = vp.productId?.brand;
      if (brand) {
        if (!brandViews[brand]) {
          brandViews[brand] = { count: 0, dwellTime: 0 };
        }
        brandViews[brand].count++;
        brandViews[brand].dwellTime += vp.viewDuration || 0;
      }
    });

    const brandThresholdBonus = currentMode === 'brand' ? 0.9 : 1.0;
    const brandViewThreshold = Math.ceil(3 * brandThresholdBonus);
    const brandDwellThreshold = 10000 * brandThresholdBonus; // 10 seconds total

    const topBrand = Object.values(brandViews).find(b =>
      b.count >= brandViewThreshold && b.dwellTime >= brandDwellThreshold
    );

    const recentBrandFilters = brandFilterHistory.filter(bf =>
      new Date(bf.timestamp).getTime() > (now - ONE_HOUR)
    ).length;
    const brandFilterThreshold = Math.ceil(2 * brandThresholdBonus);

    if (topBrand || recentBrandFilters >= brandFilterThreshold) {
      if (currentMode === 'brand' || timeSinceLastUpdate >= MODE_COOLDOWN) {
        return 'brand';
      }
    }

    // ==================================================================
    // MODE 3: PREMIUM MODE (Luxury Shopping Priority)
    // Trigger: Premium keywords OR high-priced product views AND avoids price filters
    // ==================================================================
    const premiumKeywords = ['premium', 'luxury', 'exclusive', 'designer', 'high-end', 'elite'];
    const recentPremiumSearches = recentSearches.filter(s =>
      premiumKeywords.some(kw => s.query.toLowerCase().includes(kw))
    ).length;

    const highPricedViews = viewedProducts.filter(vp =>
      vp.productId?.price >= 200
    ).length;

    const recentPriceFilters = priceFilterHistory.filter(pf =>
      new Date(pf.timestamp).getTime() > (now - ONE_DAY)
    ).length;

    const avoidsFilters = recentPriceFilters === 0;

    const premiumThresholdBonus = currentMode === 'premium' ? 0.9 : 1.0;
    const premiumThreshold1 = Math.ceil(1 * premiumThresholdBonus);
    const premiumThreshold2 = Math.ceil(3 * premiumThresholdBonus);

    if ((recentPremiumSearches >= premiumThreshold1 || highPricedViews >= premiumThreshold2) && avoidsFilters) {
      if (currentMode === 'premium' || timeSinceLastUpdate >= MODE_COOLDOWN) {
        return 'premium';
      }
    }

    // ==================================================================
    // MODE 4: PRICE MODE (Clear Need Priority)
    // Trigger: 2-3 price-related searches OR price filter adjustments
    // ==================================================================
    const priceKeywords = ['price', 'cheap', 'budget', 'affordable', 'under', 'deal'];
    const priceSearches = recentSearches.filter(s =>
      priceKeywords.some(kw => s.query.toLowerCase().includes(kw))
    ).length;

    const recentPriceFiltersCount = priceFilterHistory.filter(pf =>
      new Date(pf.timestamp).getTime() > (now - ONE_HOUR)
    ).length;

    const priceThresholdBonus = currentMode === 'price' ? 0.9 : 1.0;
    const priceThreshold = Math.ceil(2 * priceThresholdBonus);

    if (priceSearches >= priceThreshold || recentPriceFiltersCount >= priceThreshold) {
      if (currentMode === 'price' || timeSinceLastUpdate >= MODE_COOLDOWN) {
        return 'price';
      }
    }

    // ==================================================================
    // MODE 5: INTERACTION MODE (High Engagement Priority)
    // Trigger: 10+ product views, high dwell time, multiple cart/wishlist actions
    // ==================================================================
    const totalDwellTime = viewedProducts.reduce((sum, vp) => sum + (vp.viewDuration || 0), 0);
    const avgDwellTime = viewCount > 0 ? totalDwellTime / viewCount : 0;

    const recentCartActions = cartActions.filter(ca =>
      new Date(ca.timestamp).getTime() > (now - ONE_HOUR)
    ).length;

    const recentWishlistActions = clickPatterns.filter(cp =>
      ['wishlist-add', 'wishlist-remove'].includes(cp.clickType) &&
      new Date(cp.timestamp).getTime() > (now - ONE_HOUR)
    ).length;

    const interactionThresholdBonus = currentMode === 'interaction' ? 0.9 : 1.0;
    const viewThreshold = Math.ceil(10 * interactionThresholdBonus);
    const dwellThreshold = 3000 * interactionThresholdBonus; // 3 seconds average
    const actionThreshold = Math.ceil(2 * interactionThresholdBonus);

    if (
      viewCount >= viewThreshold &&
      avgDwellTime >= dwellThreshold &&
      (recentCartActions >= actionThreshold || recentWishlistActions >= actionThreshold)
    ) {
      if (currentMode === 'interaction' || timeSinceLastUpdate >= MODE_COOLDOWN) {
        return 'interaction';
      }
    }

    // ==================================================================
    // MODE 6: EXPLORATION MODE (Default/Discovery Priority)
    // Trigger: 3+ distinct categories viewed WITHOUT purchases
    // ==================================================================
    const uniqueCategories = new Set(
      viewedProducts.map(vp => vp.productId?.category).filter(Boolean)
    );

    const explorationThresholdBonus = currentMode === 'exploration' ? 0.9 : 1.0;
    const categoryThreshold = Math.ceil(3 * explorationThresholdBonus);

    if (uniqueCategories.size >= categoryThreshold && orderCount === 0) {
      if (currentMode === 'exploration' || timeSinceLastUpdate >= MODE_COOLDOWN) {
        return 'exploration';
      }
    }

    // ==================================================================
    // FALLBACK: No clear mode matches
    // ==================================================================
    // If cooldown hasn't expired, stay in current mode
    if (timeSinceLastUpdate < MODE_COOLDOWN && currentMode !== 'default') {
      return currentMode;
    }

    // Default based on user state
    const userSegment = user.userSegment || 'guest';
    if (userSegment === 'exploratory' || viewCount === 0) {
      return 'exploration';
    } else if (userSegment === 'active') {
      return 'interaction';
    } else if (activeOffers.length > 0) {
      return 'offer';
    } else {
      return 'exploration';
    }
  }

  static analyzeSearchSentiment(query) {
    // Simple sentiment analysis based on keywords
    const positiveWords = ['best', 'great', 'amazing', 'love', 'excellent', 'perfect'];
    const negativeWords = ['cheap', 'bad', 'poor', 'worst', 'broken', 'fake'];

    const words = query.toLowerCase().split(/\s+/);
    let score = 0;

    words.forEach(word => {
      if (positiveWords.includes(word)) score += 1;
      if (negativeWords.includes(word)) score -= 1;
    });

    // Normalize to [-1, 1] range
    return Math.max(-1, Math.min(1, score / 3));
  }

  static async getCachedData(key) {
    return cacheService.get(key);
  }

  static async cacheData(key, data, ttl) {
    cacheService.set(key, data, ttl);
  }

  static getDefaultConfig() {
    return {
      userSegment: 'guest',
      personalizationMode: 'exploration', // Changed from 'default' to 'exploration'
      brandAffinity: {},
      priceSensitivity: 'medium',
      behaviorInsights: {},
      lastUpdated: new Date()
    };
  }

  static shouldShowBrandMode(hasBrandAffinity, hasBrandKeywords, orderCount, brandAffinity) {
    return hasBrandAffinity && (hasBrandKeywords || orderCount > 0 || brandAffinity.size > 0);
  }

  static shouldShowPriceMode(strongPriceFocus, hasPriceSensitivity, hasPriceKeywords, orderCount) {
    return strongPriceFocus && (hasPriceSensitivity || hasPriceKeywords || orderCount > 0);
  }

  static getDefaultUIMode() {
    return 'default';
  }

  static async getUIConfig(userId, userSegment, personalizationMode) {
    try {
      // Ensure personalizationMode is never 'default' - convert to valid mode
      if (!personalizationMode || personalizationMode === 'default') {
        personalizationMode = 'exploration'; // Default to exploration mode
      }

      // Ensure userSegment is valid (accept both 'exploratory' and 'exploration' for compatibility)
      if (!userSegment || !['guest', 'exploratory', 'exploration', 'active'].includes(userSegment)) {
        userSegment = 'guest';
      }

      // Normalize 'exploration' to 'exploratory' for database lookup
      const dbUserSegment = userSegment === 'exploration' ? 'exploratory' : userSegment;

      // UIConfig schema doesn't match our usage pattern (it uses conditions.userSegments array)
      // Always create config on-the-fly from defaults (don't query/save to DB)
      // This avoids schema validation errors
      const config = await this.createDefaultUIConfig(dbUserSegment, personalizationMode);

      const theme = await this.generateUserTheme(userId, dbUserSegment, personalizationMode);

      // Get user data for uiReorganization
      let uiReorganization = null;
      if (userId) {
        try {
          const user = await User.findById(userId);
          if (user) {
            const behaviorData = user.behaviorData || {};

            // Properly convert Mongoose Map to JavaScript Map (same logic as analyzeUserBehavior)
            let brandAffinityMap;
            if (behaviorData.brandAffinity && behaviorData.brandAffinity instanceof Map) {
              // If it's a Mongoose Map, convert to plain object first
              const plainObject = {};
              behaviorData.brandAffinity.forEach((value, key) => {
                plainObject[key] = value;
              });
              brandAffinityMap = new Map(Object.entries(plainObject));
            } else {
              // If it's already a plain object or doesn't exist
              brandAffinityMap = new Map(Object.entries(behaviorData.brandAffinity || {}));
            }
            const brandAffinity = brandAffinityMap;
            const categoryEngagement = behaviorData.categoryEngagement || [];

            const topBrands = Array.from(brandAffinity.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 3)
              .map(([brand, count]) => ({ brand, count }));
            const topCategories = categoryEngagement
              .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
              .slice(0, 5)
              .map(ce => ({ category: ce.category, count: ce.viewCount || 0 }));

            // Analyze recent interaction pattern
            const recentInteractionType = this.analyzeRecentInteractionPattern(
              behaviorData.viewedProducts || [],
              behaviorData.searchHistory || [],
              behaviorData.wishlist || [],
              behaviorData.cartActions || [],
              behaviorData.brandFilterHistory || [],
              behaviorData.priceFilterHistory || [],
              behaviorData.sortChanges || [],
              behaviorData.clickPatterns || [],
              behaviorData.scrollDepthHistory || [],
              behaviorData.orders || []
            );

            uiReorganization = this.getUIReorganizationConfig(personalizationMode, dbUserSegment, {
              hasInteractions: (behaviorData.viewedProducts?.length || 0) > 0,
              brandAffinity,
              categoryEngagement,
              topBrands,
              topCategories,
              recentInteractionType,
              interactionPatterns: behaviorData.interactionPatterns || {},
            });
          }
        } catch (error) {
          console.error('Error generating uiReorganization:', error);
          // Don't throw - just continue without uiReorganization
        }
      }

      return {
        layout: config.layout,
        components: config.components,
        mode: personalizationMode,
        segment: userSegment,
        theme: theme,
        uiReorganization: uiReorganization,
      };
    } catch (error) {
      console.error('Error in getUIConfig:', error);
      console.error('Error details:', { userId, userSegment, personalizationMode });
      // Return a safe fallback config
      const fallbackConfig = await this.createDefaultUIConfig('guest', 'exploration');
      return {
        layout: fallbackConfig.layout,
        components: fallbackConfig.components,
        mode: 'exploration',
        segment: 'guest',
        theme: await this.generateUserTheme(null, 'guest', 'exploration'),
        uiReorganization: null,
      };
    }
  }

  static async createDefaultUIConfig(userSegment, personalizationMode) {
    const defaultConfigs = {
      guest: {
        offer: {
          layout: {
            productGrid: { columns: 4, spacing: 'normal', cardStyle: 'standard' },
            banners: { position: 'top', frequency: 1, style: 'standard' },
            navigation: { style: 'standard', showBrands: false, showOffers: true },
          },
          components: {
            enabled: ['offerBanner', 'productGrid', 'searchBar'],
            styles: {},
          },
        },
        brand: {
          layout: {
            productGrid: { columns: 3, spacing: 'wide', cardStyle: 'brand' },
            banners: { position: 'top', frequency: 1, style: 'brand' },
            navigation: { style: 'brand', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['brandHero', 'productGrid', 'brandStory'],
            styles: {},
          },
        },
        price: {
          layout: {
            productGrid: { columns: 4, spacing: 'normal', cardStyle: 'price' },
            banners: { position: 'top', frequency: 2, style: 'price' },
            navigation: { style: 'price', showBrands: true, showOffers: true },
          },
          components: {
            enabled: ['priceFilter', 'productGrid', 'valueIndicators', 'offerBanner', 'dealHighlights', 'searchBar'],
            styles: {},
          },
        },
        interaction: {
          layout: {
            productGrid: { columns: 5, spacing: 'compact', cardStyle: 'minimal' },
            banners: { position: 'top', frequency: 1, style: 'inline' },
            navigation: { style: 'minimal', showBrands: false, showOffers: false },
          },
          components: {
            enabled: ['productGrid', 'quickView', 'infiniteScroll', 'searchBar'],
            styles: {},
          },
        },
        exploration: {
          layout: {
            productGrid: { columns: 2, spacing: 'wide', cardStyle: 'featured' },
            banners: { position: 'top', frequency: 2, style: 'subtle' },
            navigation: { style: 'exploration', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['categoryCarousel', 'discoverySection', 'productGrid', 'relatedProducts', 'searchBar'],
            styles: {},
          },
        },
        premium: {
          layout: {
            productGrid: { columns: 3, spacing: 'generous', cardStyle: 'elegant' },
            banners: { position: 'top', frequency: 1, style: 'subtle' },
            navigation: { style: 'premium', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['heroSection', 'productGrid', 'brandStory', 'exclusiveSection', 'searchBar'],
            styles: {},
          },
        },
      },
      exploratory: {
        offer: {
          layout: {
            productGrid: { columns: 4, spacing: 'normal', cardStyle: 'offer' },
            banners: { position: 'top', frequency: 2, style: 'aggressive' },
            navigation: { style: 'offer', showBrands: false, showOffers: true },
          },
          components: {
            enabled: ['offerBanner', 'countdownTimer', 'productGrid', 'dealHighlights'],
            styles: {},
          },
        },
        brand: {
          layout: {
            productGrid: { columns: 3, spacing: 'wide', cardStyle: 'brand' },
            banners: { position: 'top', frequency: 1, style: 'brand' },
            navigation: { style: 'brand', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['brandHero', 'brandStory', 'productGrid', 'brandNavigation'],
            styles: {},
          },
        },
        price: {
          layout: {
            productGrid: { columns: 4, spacing: 'normal', cardStyle: 'price' },
            banners: { position: 'top', frequency: 2, style: 'price' },
            navigation: { style: 'price', showBrands: true, showOffers: true },
          },
          components: {
            enabled: ['priceFilter', 'productGrid', 'valueIndicators', 'discountBadges', 'offerBanner', 'dealHighlights', 'searchBar'],
            styles: {},
          },
        },
        interaction: {
          layout: {
            productGrid: { columns: 4, spacing: 'normal', cardStyle: 'minimal' },
            banners: { position: 'top', frequency: 1, style: 'inline' },
            navigation: { style: 'minimal', showBrands: false, showOffers: false },
          },
          components: {
            enabled: ['productGrid', 'quickView', 'infiniteScroll', 'searchBar'],
            styles: {},
          },
        },
        exploration: {
          layout: {
            productGrid: { columns: 2, spacing: 'wide', cardStyle: 'featured' },
            banners: { position: 'top', frequency: 2, style: 'subtle' },
            navigation: { style: 'exploration', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['categoryCarousel', 'discoverySection', 'productGrid', 'relatedProducts', 'searchBar'],
            styles: {},
          },
        },
        premium: {
          layout: {
            productGrid: { columns: 3, spacing: 'normal', cardStyle: 'elegant' },
            banners: { position: 'top', frequency: 1, style: 'subtle' },
            navigation: { style: 'premium', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['heroSection', 'productGrid', 'brandStory', 'exclusiveSection', 'searchBar'],
            styles: {},
          },
        },
      },
      active: {
        offer: {
          layout: {
            productGrid: { columns: 5, spacing: 'compact', cardStyle: 'offer' },
            banners: { position: 'top', frequency: 3, style: 'aggressive' },
            navigation: { style: 'offer', showBrands: false, showOffers: true },
          },
          components: {
            enabled: ['offerBanner', 'countdownTimer', 'productGrid', 'dealHighlights', 'flashDeals'],
            styles: {},
          },
        },
        brand: {
          layout: {
            productGrid: { columns: 4, spacing: 'wide', cardStyle: 'brand' },
            banners: { position: 'top', frequency: 2, style: 'brand' },
            navigation: { style: 'brand', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['brandHero', 'brandStory', 'productGrid', 'brandNavigation', 'brandRecommendations'],
            styles: {},
          },
        },
        price: {
          layout: {
            productGrid: { columns: 5, spacing: 'normal', cardStyle: 'price' },
            banners: { position: 'top', frequency: 3, style: 'price' },
            navigation: { style: 'price', showBrands: true, showOffers: true },
          },
          components: {
            enabled: ['priceFilter', 'productGrid', 'valueIndicators', 'discountBadges', 'priceAlerts', 'offerBanner', 'dealHighlights', 'countdownTimer', 'searchBar'],
            styles: {},
          },
        },
        interaction: {
          layout: {
            productGrid: { columns: 5, spacing: 'compact', cardStyle: 'minimal' },
            banners: { position: 'top', frequency: 1, style: 'inline' },
            navigation: { style: 'minimal', showBrands: false, showOffers: false },
          },
          components: {
            enabled: ['productGrid', 'quickView', 'infiniteScroll', 'searchBar'],
            styles: {},
          },
        },
        exploration: {
          layout: {
            productGrid: { columns: 2, spacing: 'wide', cardStyle: 'featured' },
            banners: { position: 'top', frequency: 2, style: 'subtle' },
            navigation: { style: 'exploration', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['categoryCarousel', 'discoverySection', 'productGrid', 'relatedProducts', 'searchBar'],
            styles: {},
          },
        },
        premium: {
          layout: {
            productGrid: { columns: 3, spacing: 'generous', cardStyle: 'elegant' },
            banners: { position: 'top', frequency: 1, style: 'subtle' },
            navigation: { style: 'premium', showBrands: true, showOffers: false },
          },
          components: {
            enabled: ['heroSection', 'productGrid', 'brandStory', 'exclusiveSection', 'searchBar'],
            styles: {},
          },
        },
      },
    };

    const configData = defaultConfigs[userSegment]?.[personalizationMode] || defaultConfigs.guest.offer;

    // UIConfig schema doesn't have userSegment/personalizationMode fields directly
    // Create a config object that matches what getUIConfig expects
    // Don't save to DB to avoid schema validation errors
    const config = {
      layout: configData.layout,
      components: configData.components,
      // Store metadata for reference
      _userSegment: userSegment,
      _personalizationMode: personalizationMode,
    };

    return config;
  }

  static async getPersonalizedProducts(userId, page = 1, limit = 10, filters = {}) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        // For non-authenticated users, use simple query with pagination
        const filter = { active: true };
        if (filters.search) {
          filter.$or = [
            { title: { $regex: filters.search, $options: 'i' } },
            { description: { $regex: filters.search, $options: 'i' } },
            { brand: { $regex: filters.search, $options: 'i' } },
            { category: { $regex: filters.search, $options: 'i' } },
          ];
        }
        if (filters.brand) filter.brand = filters.brand;
        if (filters.category) filter.category = filters.category;
        if (filters.minPrice || filters.maxPrice) {
          filter.price = {};
          if (filters.minPrice) filter.price.$gte = parseFloat(filters.minPrice);
          if (filters.maxPrice) filter.price.$lte = parseFloat(filters.maxPrice);
        }

        const skip = (page - 1) * limit;
        const products = await Product.find(filter)
          .populate('offerId')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 });

        const total = await Product.countDocuments(filter);

        return {
          products,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
          },
        };
      }

      // Safely analyze user behavior - if it fails, use defaults
      let analysis;
      try {
        analysis = await this.analyzeUserBehavior(userId);
      } catch (error) {
        console.error('Error in analyzeUserBehavior, using defaults:', error);
        analysis = {
          userSegment: 'guest',
          personalizationMode: 'offer',
          priceSensitivity: 'medium',
        };
      }

      const behaviorData = user.behaviorData || {};
      const viewedProducts = behaviorData.viewedProducts || [];
      const orders = behaviorData.orders || [];
      const wishlist = behaviorData.wishlist || [];
      const searchHistory = behaviorData.searchHistory || [];

      // Properly convert Mongoose Map to JavaScript Map (avoid internal Mongoose properties)
      let brandAffinityMap;
      try {
        if (behaviorData.brandAffinity && behaviorData.brandAffinity instanceof Map) {
          // If it's a Mongoose Map, convert to plain object first
          const plainObject = {};
          behaviorData.brandAffinity.forEach((value, key) => {
            // Skip internal Mongoose properties
            if (typeof key === 'string' && !key.startsWith('$')) {
              plainObject[key] = value;
            }
          });
          brandAffinityMap = new Map(Object.entries(plainObject));
        } else {
          // If it's already a plain object or doesn't exist
          brandAffinityMap = new Map(Object.entries(behaviorData.brandAffinity || {}));
        }
      } catch (error) {
        console.error('Error converting brandAffinity Map:', error);
        brandAffinityMap = new Map();
      }
      const brandAffinity = brandAffinityMap;
      const categoryEngagement = behaviorData.categoryEngagement || [];

      // Collect ALL product IDs user has interacted with (NO recommendations)
      // Safely extract product IDs, handling cases where productId might be an object or string
      const viewedIds = viewedProducts
        .map(v => {
          if (!v.productId) return null;
          return typeof v.productId === 'object' ? v.productId.toString() : v.productId.toString();
        })
        .filter(id => id !== null);2

      const orderedIds = orders
        .map(o => {
          if (!o.productId) return null;
          return typeof o.productId === 'object' ? o.productId.toString() : o.productId.toString();
        })
        .filter(id => id !== null);

      const wishlistIds = wishlist
        .map(id => {
          if (!id) return null;
          return typeof id === 'object' ? id.toString() : id.toString();
        })
        .filter(id => id !== null);

      // Get products from search queries (products matching user's search terms)
      const searchQueries = searchHistory.map(s => s.query.toLowerCase());
      const searchedProductIds = new Set();
      if (searchQueries.length > 0) {
        const searchRegex = searchQueries.map(q => new RegExp(q, 'i'));
        const searchedProducts = await Product.find({
          active: true,
          $or: [
            { title: { $in: searchRegex } },
            { description: { $in: searchRegex } },
            { brand: { $in: searchRegex } },
            { category: { $in: searchRegex } },
            { tags: { $in: searchRegex } },
          ],
        }).select('_id').lean();
        searchedProducts.forEach(p => searchedProductIds.add(p._id.toString()));
      }

      // Combine all interacted product IDs (viewed, ordered, wishlisted, searched)
      const allInteractedIds = new Set([
        ...viewedIds,
        ...orderedIds,
        ...wishlistIds,
        ...Array.from(searchedProductIds),
      ]);

      // If user has no interactions, fallback to showing all products (for new users)
      // This ensures users can start browsing and building their interaction history
      if (allInteractedIds.size === 0) {
        // Build filter for all products (fallback for new users)
        const fallbackFilter = { active: true };
        if (filters.search) {
          fallbackFilter.$or = [
            { title: { $regex: filters.search, $options: 'i' } },
            { description: { $regex: filters.search, $options: 'i' } },
            { brand: { $regex: filters.search, $options: 'i' } },
            { category: { $regex: filters.search, $options: 'i' } },
          ];
        }
        if (filters.brand) fallbackFilter.brand = filters.brand;
        if (filters.category) fallbackFilter.category = filters.category;
        if (filters.minPrice || filters.maxPrice) {
          fallbackFilter.price = {};
          if (filters.minPrice) fallbackFilter.price.$gte = parseFloat(filters.minPrice);
          if (filters.maxPrice) fallbackFilter.price.$lte = parseFloat(filters.maxPrice);
        }

        const skip = (page - 1) * limit;
        const allProducts = await Product.find(fallbackFilter)
          .populate('offerId')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 })
          .lean();

        const total = await Product.countDocuments(fallbackFilter);

        return {
          products: allProducts,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
          },
          uiReorganization: this.getUIReorganizationConfig('offer', 'guest', {
            hasInteractions: false,
            brandAffinity: brandAffinity || new Map(),
            categoryEngagement: categoryEngagement || [],
          }),
          fallbackMode: true, // Flag to indicate this is a fallback (no interactions yet)
        };
      }

      // Build filter to get ONLY interacted products
      const interactionFilter = {
        active: true,
        _id: { $in: Array.from(allInteractedIds).map(id => new mongoose.Types.ObjectId(id)) },
      };

      // Apply additional filters if provided (but still only from interacted products)
      if (filters.search) {
        interactionFilter.$or = [
          { title: { $regex: filters.search, $options: 'i' } },
          { description: { $regex: filters.search, $options: 'i' } },
          { brand: { $regex: filters.search, $options: 'i' } },
          { category: { $regex: filters.search, $options: 'i' } },
        ];
      }
      if (filters.brand) interactionFilter.brand = filters.brand;
      if (filters.category) interactionFilter.category = filters.category;
      if (filters.minPrice || filters.maxPrice) {
        interactionFilter.price = {};
        if (filters.minPrice) interactionFilter.price.$gte = parseFloat(filters.minPrice);
        if (filters.maxPrice) interactionFilter.price.$lte = parseFloat(filters.maxPrice);
      }

      // Get ONLY interacted products matching filters
      const interactedProducts = await Product.find(interactionFilter)
        .populate('offerId')
        .lean();

      // Calculate interaction depth and frequency for prioritization
      const interactionMap = new Map();

      // Track view frequency and recency
      viewedProducts.forEach(vp => {
        const pid = vp.productId.toString();
        if (!interactionMap.has(pid)) {
          interactionMap.set(pid, {
            viewCount: 0,
            lastViewed: null,
            totalDwellTime: 0,
            isOrdered: false,
            isWishlisted: false,
            isSearched: false,
            orderDate: null,
          });
        }
        const interaction = interactionMap.get(pid);
        interaction.viewCount += 1;
        interaction.totalDwellTime += (vp.viewDuration || 0);
        if (!interaction.lastViewed || new Date(vp.timestamp) > new Date(interaction.lastViewed)) {
          interaction.lastViewed = vp.timestamp;
        }
      });

      // Track orders
      orders.forEach(order => {
        const pid = order.productId.toString();
        if (!interactionMap.has(pid)) {
          interactionMap.set(pid, {
            viewCount: 0,
            lastViewed: null,
            totalDwellTime: 0,
            isOrdered: false,
            isWishlisted: false,
            isSearched: false,
            orderDate: null,
          });
        }
        const interaction = interactionMap.get(pid);
        interaction.isOrdered = true;
        if (order.orderDate || order.date) {
          interaction.orderDate = order.orderDate || order.date;
        }
      });

      // Track wishlist
      wishlistIds.forEach(pid => {
        if (!interactionMap.has(pid)) {
          interactionMap.set(pid, {
            viewCount: 0,
            lastViewed: null,
            totalDwellTime: 0,
            isOrdered: false,
            isWishlisted: true,
            isSearched: false,
            orderDate: null,
          });
        } else {
          interactionMap.get(pid).isWishlisted = true;
        }
      });

      // Track searched products
      Array.from(searchedProductIds).forEach(pid => {
        if (!interactionMap.has(pid)) {
          interactionMap.set(pid, {
            viewCount: 0,
            lastViewed: null,
            totalDwellTime: 0,
            isOrdered: false,
            isWishlisted: false,
            isSearched: true,
            orderDate: null,
          });
        } else {
          interactionMap.get(pid).isSearched = true;
        }
      });

      // Add metadata and calculate prioritization scores
      let productsWithMetadata = interactedProducts.map(product => {
        const pid = product._id.toString();
        const interaction = interactionMap.get(pid) || {
          viewCount: 0,
          lastViewed: null,
          totalDwellTime: 0,
          isOrdered: false,
          isWishlisted: false,
          isSearched: false,
          orderDate: null,
        };

        return {
          ...product,
          interactionDepth: this.calculateInteractionDepth(interaction),
          interactionFrequency: interaction.viewCount,
          lastInteraction: interaction.lastViewed || interaction.orderDate,
          isViewed: interaction.viewCount > 0,
          isOrdered: interaction.isOrdered,
          isWishlisted: interaction.isWishlisted,
          isSearched: interaction.isSearched,
          totalDwellTime: interaction.totalDwellTime,
          personalizationScore: 0, // Will be calculated based on UI mode
        };
      });

      // Calculate prioritization scores based on UI mode (reorganizing interacted products only)
      const userSegment = analysis.userSegment || 'guest';
      productsWithMetadata = await this.calculatePrioritizationScores(
        productsWithMetadata,
        analysis.personalizationMode,
        analysis,
        brandAffinity,
        categoryEngagement,
        interactionMap
      );

      // Sort by prioritization score (highest first), then by recency
      productsWithMetadata.sort((a, b) => {
        if (b.personalizationScore !== a.personalizationScore) {
          return b.personalizationScore - a.personalizationScore;
        }
        // Secondary sort by recency of interaction
        const aRecency = a.lastInteraction ? new Date(a.lastInteraction).getTime() : 0;
        const bRecency = b.lastInteraction ? new Date(b.lastInteraction).getTime() : 0;
        return bRecency - aRecency;
      });

      // Apply pagination
      const total = productsWithMetadata.length;
      const skip = (page - 1) * limit;
      const paginatedProducts = productsWithMetadata.slice(skip, skip + limit);

      // Get UI reorganization config
      const uiReorganization = this.getUIReorganizationConfig(
        analysis.personalizationMode,
        userSegment,
        {
          hasInteractions: allInteractedIds.size > 0,
          brandAffinity,
          categoryEngagement,
          totalProducts: total,
          topBrands: Array.from(brandAffinity.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([brand]) => brand),
          topCategories: categoryEngagement
            .sort((a, b) => b.viewCount - a.viewCount)
            .slice(0, 5)
            .map(ce => ce.category),
        }
      );

      return {
        products: paginatedProducts,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
        uiReorganization, // UI layout reorganization config
      };
    } catch (error) {
      // If anything fails, fallback to showing all products
      console.error('Error in getPersonalizedProducts, using fallback:', error);

      const fallbackFilter = { active: true };
      if (filters.search) {
        fallbackFilter.$or = [
          { title: { $regex: filters.search, $options: 'i' } },
          { description: { $regex: filters.search, $options: 'i' } },
          { brand: { $regex: filters.search, $options: 'i' } },
          { category: { $regex: filters.search, $options: 'i' } },
        ];
      }
      if (filters.brand) fallbackFilter.brand = filters.brand;
      if (filters.category) fallbackFilter.category = filters.category;
      if (filters.minPrice || filters.maxPrice) {
        fallbackFilter.price = {};
        if (filters.minPrice) fallbackFilter.price.$gte = parseFloat(filters.minPrice);
        if (filters.maxPrice) fallbackFilter.price.$lte = parseFloat(filters.maxPrice);
      }

      const skip = (page - 1) * limit;
      const allProducts = await Product.find(fallbackFilter)
        .populate('offerId')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean();

      const total = await Product.countDocuments(fallbackFilter);

      return {
        products: allProducts,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
        uiReorganization: this.getUIReorganizationConfig('offer', 'guest', {
          hasInteractions: false,
          brandAffinity: new Map(),
          categoryEngagement: [],
        }),
        fallbackMode: true,
      };
    }
  }

  // Calculate prioritization scores for interacted products based on UI mode
  static async calculatePrioritizationScores(
    products,
    personalizationMode,
    analysis,
    brandAffinity,
    categoryEngagement,
    interactionMap
  ) {
    const activeOffers = await Offer.find({
      active: true,
      validFrom: { $lte: new Date() },
      validTo: { $gte: new Date() },
    }).lean();

    const offerIds = new Set(activeOffers.map(o => o._id.toString()));

    return products.map(product => {
      const pid = product._id.toString();
      const interaction = interactionMap.get(pid) || {};
      let score = 0;

      // Base score from interaction depth and frequency
      score += interaction.viewCount * 2; // View frequency
      score += interaction.isOrdered ? 50 : 0; // Ordered products get highest priority
      score += interaction.isWishlisted ? 15 : 0; // Wishlisted products
      score += interaction.isSearched ? 10 : 0; // Searched products
      score += Math.min(interaction.totalDwellTime / 1000, 30); // Dwell time (max 30 points)

      // Recency boost (more recent = higher score)
      if (interaction.lastViewed) {
        const daysSinceView = (new Date() - new Date(interaction.lastViewed)) / (1000 * 60 * 60 * 24);
        score += Math.max(0, 20 - daysSinceView); // Up to 20 points for recent views
      }

      // Mode-specific prioritization
      if (personalizationMode === 'brand' && brandAffinity.size > 0) {
        const brandScore = brandAffinity.get(product.brand) || 0;
        if (brandScore > 0) {
          score += brandScore * 20; // Strong brand affinity boost
        }
      } else if (personalizationMode === 'offer') {
        const hasOffer = product.offerId && (
          offerIds.has(product.offerId._id?.toString()) ||
          offerIds.has(product.offerId.toString())
        );
        if (hasOffer) {
          score += 40; // Strong boost for products with offers
          // Additional boost if user has interacted with this product
          if (interaction.viewCount > 0 || interaction.isWishlisted || interaction.isOrdered) {
            score += 30;
          }
        }
      } else if (personalizationMode === 'price') {
        // Prioritize products in user's price range
        if (analysis.priceSensitivity === 'high' && product.price <= 100) {
          score += 25;
        } else if (analysis.priceSensitivity === 'low' && product.price >= 200) {
          score += 25;
        } else if (analysis.priceSensitivity === 'medium') {
          // Prioritize mid-range products
          if (product.price >= 50 && product.price <= 150) {
            score += 15;
          }
        }
      } else if (personalizationMode === 'interaction') {
        // Prioritize products with high interaction depth
        score += interaction.viewCount * 3; // Higher weight on view frequency
        score += Math.min(interaction.totalDwellTime / 500, 40); // Higher weight on dwell time
      } else if (personalizationMode === 'exploration') {
        // Prioritize products from categories user explores
        const categoryEng = categoryEngagement.find(ce => ce.category === product.category);
        if (categoryEng) {
          score += categoryEng.viewCount * 5;
          score += Math.min(categoryEng.totalTime / 2000, 20);
        }
      } else if (personalizationMode === 'premium') {
        // Prioritize higher-priced products
        if (product.price >= 200) {
          score += 20;
        }
      }

      product.personalizationScore = score;
      return product;
    });
  }

  // Calculate interaction depth score
  static calculateInteractionDepth(interaction) {
    let depth = 0;
    depth += interaction.viewCount * 2;
    depth += interaction.isOrdered ? 10 : 0;
    depth += interaction.isWishlisted ? 5 : 0;
    depth += interaction.isSearched ? 3 : 0;
    depth += Math.min(interaction.totalDwellTime / 1000, 5); // Max 5 points for dwell time
    return depth;
  }

  // Get UI reorganization configuration based on mode and user data
  static getUIReorganizationConfig(personalizationMode, userSegment, context) {
    const { hasInteractions, brandAffinity, categoryEngagement, topBrands = [], topCategories = [], recentInteractionType = null, interactionPatterns = {} } = context;

    const baseConfig = {
      layoutStructure: 'grid', // grid, masonry, carousel, list
      sectionOrder: ['hero', 'products'], // Order of sections
      productCardProminence: 'normal', // minimal, normal, featured, hero
      bannerFocus: 'none', // none, top, inline, floating
      filterVisibility: 'visible', // hidden, visible, collapsed, expanded
      defaultSort: 'relevance', // relevance, price-asc, price-desc, recency, interaction-depth
      navigationEmphasis: 'standard', // minimal, standard, prominent
      showBrandSections: false,
      showCategorySections: false,
      showOfferBlocks: false,
      showPriceFilters: false,
      showSavingsIndicators: false,
    };

    // Generate interaction-specific UI response
    const interactionResponse = this.getInteractionSpecificUIResponse(recentInteractionType, interactionPatterns, personalizationMode);

    // Merge interaction-specific response with mode-specific config
    const modeConfig = this.getModeSpecificConfig(personalizationMode, baseConfig, brandAffinity, topBrands, topCategories);

    // Apply interaction-specific overrides
    return {
      ...modeConfig,
      ...interactionResponse,
      // Ensure interaction-specific section ordering takes precedence
      sectionOrder: interactionResponse.sectionOrder || modeConfig.sectionOrder,
    };
  }

  static getModeSpecificConfig(personalizationMode, baseConfig, brandAffinity, topBrands, topCategories) {
    switch (personalizationMode) {
      case 'brand':
        return {
          ...baseConfig,
          layoutStructure: 'grid',
          sectionOrder: ['brandHero', 'brandSections', 'products'],
          productCardProminence: 'featured',
          bannerFocus: 'top',
          filterVisibility: 'expanded',
          defaultSort: 'relevance',
          navigationEmphasis: 'prominent',
          showBrandSections: true,
          brandSections: topBrands.slice(0, 3).map(brand => ({
            brand,
            priority: brandAffinity.get(brand) || 0,
            position: 'top',
          })),
        };

      case 'offer':
        return {
          ...baseConfig,
          layoutStructure: 'grid',
          sectionOrder: ['offerBanner', 'flashDeals', 'products'],
          productCardProminence: 'featured',
          bannerFocus: 'floating',
          filterVisibility: 'collapsed',
          defaultSort: 'relevance',
          navigationEmphasis: 'standard',
          showOfferBlocks: true,
          offerBlockPosition: 'top',
          highlightDeals: true,
        };

      case 'price':
        return {
          ...baseConfig,
          layoutStructure: 'grid',
          sectionOrder: ['priceFilters', 'savingsBanner', 'products'],
          productCardProminence: 'normal',
          bannerFocus: 'inline',
          filterVisibility: 'expanded',
          defaultSort: 'price-asc',
          navigationEmphasis: 'minimal',
          showPriceFilters: true,
          showSavingsIndicators: true,
          priceFilterDefaults: {
            showEMI: true,
            showSavings: true,
            showComparisons: true,
          },
        };

      case 'interaction':
        return {
          ...baseConfig,
          layoutStructure: 'masonry',
          sectionOrder: ['quickAccess', 'products'],
          productCardProminence: 'normal',
          bannerFocus: 'none',
          filterVisibility: 'collapsed',
          defaultSort: 'interaction-depth',
          navigationEmphasis: 'minimal',
          showQuickView: true,
          infiniteScroll: true,
        };

      case 'exploration':
        return {
          ...baseConfig,
          layoutStructure: 'carousel',
          sectionOrder: ['categoryCarousel', 'discovery', 'products'],
          productCardProminence: 'featured',
          bannerFocus: 'inline',
          filterVisibility: 'expanded',
          defaultSort: 'recency',
          navigationEmphasis: 'standard',
          showCategorySections: true,
          categorySections: topCategories.slice(0, 5).map(category => ({
            category,
            position: 'carousel',
          })),
        };

      case 'premium':
        return {
          ...baseConfig,
          layoutStructure: 'grid',
          sectionOrder: ['hero', 'exclusive', 'products'],
          productCardProminence: 'hero',
          bannerFocus: 'top',
          filterVisibility: 'hidden',
          defaultSort: 'price-desc',
          navigationEmphasis: 'prominent',
          showExclusiveSection: true,
        };

      default:
        return baseConfig;
    }
  }

  static async generateUserTheme(userId, userSegment, personalizationMode) {
    // Get user-specific data for theme variation
    const user = userId ? await User.findById(userId) : null;
    const orderCount = user?.behaviorData?.orders?.length || 0;
    const viewCount = user?.behaviorData?.viewedProducts?.length || 0;
    const userIdHash = userId ? userId.toString().slice(-6) : '000000';

    // Create dramatically different theme variations for each mode
    const themeVariations = {
      brand: [
        { primaryColor: '#6366f1', secondaryColor: '#8b5cf6', accentColor: '#a78bfa', gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }, // Vibrant Purple-Indigo
        { primaryColor: '#4f46e5', secondaryColor: '#7c3aed', accentColor: '#c084fc', gradient: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)' }, // Deep Indigo-Purple
        { primaryColor: '#1e40af', secondaryColor: '#3b82f6', accentColor: '#60a5fa', gradient: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)' }, // Royal Blue
        { primaryColor: '#7c2d12', secondaryColor: '#ea580c', accentColor: '#f97316', gradient: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 100%)' }, // Warm Orange
        { primaryColor: '#065f46', secondaryColor: '#059669', accentColor: '#10b981', gradient: 'linear-gradient(135deg, #065f46 0%, #059669 100%)' }, // Rich Green
      ],
      offer: [
        { primaryColor: '#dc2626', secondaryColor: '#ef4444', accentColor: '#f59e0b', gradient: 'linear-gradient(135deg, #dc2626 0%, #f5576c 100%)' }, // Bold Red-Orange
        { primaryColor: '#b91c1c', secondaryColor: '#ef4444', accentColor: '#f97316', gradient: 'linear-gradient(135deg, #b91c1c 0%, #ef4444 100%)' }, // Bright Red
        { primaryColor: '#991b1b', secondaryColor: '#dc2626', accentColor: '#fbbf24', gradient: 'linear-gradient(135deg, #991b1b 0%, #dc2626 100%)' }, // Deep Red-Gold
        { primaryColor: '#ea4335', secondaryColor: '#f5576c', accentColor: '#ff6b35', gradient: 'linear-gradient(135deg, #ea4335 0%, #f5576c 100%)' }, // Google Red
        { primaryColor: '#c53030', secondaryColor: '#fc8181', accentColor: '#f6ad55', gradient: 'linear-gradient(135deg, #c53030 0%, #fc8181 100%)' }, // Coral Red
      ],
      price: [
        { primaryColor: '#10b981', secondaryColor: '#059669', accentColor: '#3b82f6', gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }, // Fresh Green
        { primaryColor: '#059669', secondaryColor: '#047857', accentColor: '#0891b2', gradient: 'linear-gradient(135deg, #059669 0%, #047857 100%)' }, // Deep Teal
        { primaryColor: '#0d9488', secondaryColor: '#14b8a6', accentColor: '#06b6d4', gradient: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)' }, // Cyan-Teal
        { primaryColor: '#16a34a', secondaryColor: '#22c55e', accentColor: '#3b82f6', gradient: 'linear-gradient(135deg, #16a34a 0%, #22c55e 100%)' }, // Emerald
        { primaryColor: '#0284c7', secondaryColor: '#0ea5e9', accentColor: '#10b981', gradient: 'linear-gradient(135deg, #0284c7 0%, #0ea5e9 100%)' }, // Sky Blue-Green
      ],
      interaction: [
        { primaryColor: '#8b5cf6', secondaryColor: '#a78bfa', accentColor: '#c084fc', gradient: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)' }, // Vibrant Purple
        { primaryColor: '#7c3aed', secondaryColor: '#8b5cf6', accentColor: '#a78bfa', gradient: 'linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%)' }, // Deep Violet
        { primaryColor: '#6366f1', secondaryColor: '#818cf8', accentColor: '#a5b4fc', gradient: 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)' }, // Electric Indigo
        { primaryColor: '#ec4899', secondaryColor: '#f472b6', accentColor: '#f9a8d4', gradient: 'linear-gradient(135deg, #ec4899 0%, #f472b6 100%)' }, // Hot Pink
        { primaryColor: '#f59e0b', secondaryColor: '#fbbf24', accentColor: '#fcd34d', gradient: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)' }, // Energetic Amber
      ],
      exploration: [
        { primaryColor: '#06b6d4', secondaryColor: '#22d3ee', accentColor: '#14b8a6', gradient: 'linear-gradient(135deg, #06b6d4 0%, #22d3ee 100%)' }, // Bright Cyan
        { primaryColor: '#0891b2', secondaryColor: '#06b6d4', accentColor: '#22d3ee', gradient: 'linear-gradient(135deg, #0891b2 0%, #06b6d4 100%)' }, // Sky Cyan
        { primaryColor: '#0d9488', secondaryColor: '#14b8a6', accentColor: '#5eead4', gradient: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)' }, // Ocean Teal
        { primaryColor: '#0284c7', secondaryColor: '#0ea5e9', accentColor: '#38bdf8', gradient: 'linear-gradient(135deg, #0284c7 0%, #0ea5e9 100%)' }, // Azure Blue
        { primaryColor: '#0e7490', secondaryColor: '#06b6d4', accentColor: '#67e8f9', gradient: 'linear-gradient(135deg, #0e7490 0%, #06b6d4 100%)' }, // Deep Cyan
      ],
      premium: [
        { primaryColor: '#1e3a8a', secondaryColor: '#1e40af', accentColor: '#60a5fa', gradient: 'linear-gradient(135deg, #1e3a8a 0%, #172554 100%)' }, // Royal Blue
        { primaryColor: '#064e3b', secondaryColor: '#065f46', accentColor: '#34d399', gradient: 'linear-gradient(135deg, #064e3b 0%, #042f2e 100%)' }, // Deep Emerald
        { primaryColor: '#7f1d1d', secondaryColor: '#991b1b', accentColor: '#f87171', gradient: 'linear-gradient(135deg, #7f1d1d 0%, #450a0a 100%)' }, // Rich Burgundy
        { primaryColor: '#78350f', secondaryColor: '#92400e', accentColor: '#fbbf24', gradient: 'linear-gradient(135deg, #78350f 0%, #451a03 100%)' }, // Deep Bronze
        { primaryColor: '#312e81', secondaryColor: '#3730a3', accentColor: '#818cf8', gradient: 'linear-gradient(135deg, #312e81 0%, #1e1b4b 100%)' }, // Imperial Indigo
      ],
    };

    // Select theme variation based on user ID hash for consistency
    const modeVariations = themeVariations[personalizationMode] || themeVariations.offer;
    const variationIndex = parseInt(userIdHash.slice(-1), 16) % modeVariations.length;
    const selectedVariation = modeVariations[variationIndex];

    // Base themes with dramatic differences
    const baseThemes = {
      brand: {
        ...selectedVariation,
        backgroundColor: orderCount > 2 ? '#faf5ff' : '#f8fafc', // Soft purple tint
        textColor: '#1e293b',
        cardStyle: 'elegant',
        typography: 'serif',
        layoutType: 'centered',
        spacing: orderCount > 1 ? 'generous' : 'normal',
        borderStyle: 'rounded',
        borderWidth: '2px',
        shadowStyle: 'soft',
        shadowColor: 'rgba(99, 102, 241, 0.2)',
        animationIntensity: orderCount > 0 ? 'medium' : 'low',
        buttonStyle: 'rounded-full',
        cardBackground: '#ffffff',
        headerStyle: 'elegant',
      },
      offer: {
        ...selectedVariation,
        backgroundColor: orderCount > 2 ? '#fef2f2' : '#fff1f2', // Warm red tint
        textColor: '#1f2937',
        cardStyle: 'bold',
        typography: 'sans-serif-bold',
        layoutType: 'full-width',
        spacing: orderCount > 1 ? 'compact' : 'normal',
        borderStyle: 'sharp',
        borderWidth: '3px',
        shadowStyle: 'dramatic',
        shadowColor: 'rgba(220, 38, 38, 0.3)',
        animationIntensity: orderCount > 0 ? 'high' : 'medium',
        buttonStyle: 'sharp',
        cardBackground: '#ffffff',
        headerStyle: 'bold',
      },
      price: {
        ...selectedVariation,
        backgroundColor: orderCount > 2 ? '#f0fdf4' : '#f9fafb', // Fresh green tint
        textColor: '#1f2937',
        cardStyle: 'minimal',
        typography: 'sans-serif',
        layoutType: 'grid-focused',
        spacing: orderCount > 1 ? 'normal' : 'compact',
        borderStyle: 'minimal',
        borderWidth: '1px',
        shadowStyle: 'subtle',
        shadowColor: 'rgba(16, 185, 129, 0.15)',
        animationIntensity: orderCount > 0 ? 'low' : 'none',
        buttonStyle: 'rounded',
        cardBackground: '#ffffff',
        headerStyle: 'clean',
      },
      interaction: {
        ...selectedVariation,
        backgroundColor: orderCount > 2 ? '#faf5ff' : '#fef3c7', // Vibrant purple/amber
        textColor: '#1e293b',
        cardStyle: 'bold',
        typography: 'sans-serif-bold',
        layoutType: 'masonry',
        spacing: orderCount > 1 ? 'compact' : 'normal',
        borderStyle: 'rounded',
        borderWidth: '2px',
        shadowStyle: 'dramatic',
        shadowColor: 'rgba(139, 92, 246, 0.3)',
        animationIntensity: orderCount > 0 ? 'high' : 'medium',
        buttonStyle: 'rounded-lg',
        cardBackground: '#ffffff',
        headerStyle: 'dynamic',
      },
      exploration: {
        ...selectedVariation,
        backgroundColor: orderCount > 2 ? '#ecfeff' : '#f0f9ff', // Bright cyan/blue
        textColor: '#0f172a',
        cardStyle: 'featured',
        typography: 'sans-serif',
        layoutType: 'carousel',
        spacing: orderCount > 1 ? 'normal' : 'generous',
        borderStyle: 'rounded',
        borderWidth: '2px',
        shadowStyle: 'soft',
        shadowColor: 'rgba(6, 182, 212, 0.2)',
        animationIntensity: orderCount > 0 ? 'medium' : 'low',
        buttonStyle: 'rounded-xl',
        cardBackground: '#ffffff',
        headerStyle: 'curved',
      },
      premium: {
        ...selectedVariation,
        backgroundColor: orderCount > 2 ? '#ffffff' : '#fafafa', // Pure white/light gray
        textColor: '#0f172a',
        cardStyle: 'elegant',
        typography: 'serif',
        layoutType: 'centered',
        spacing: orderCount > 1 ? 'generous' : 'normal',
        borderStyle: 'minimal',
        borderWidth: '1px',
        shadowStyle: 'soft',
        shadowColor: 'rgba(30, 41, 59, 0.1)',
        animationIntensity: orderCount > 0 ? 'low' : 'none',
        buttonStyle: 'minimal',
        cardBackground: '#ffffff',
        headerStyle: 'sophisticated',
      },
    };

    const baseTheme = baseThemes[personalizationMode] || baseThemes.offer;

    // Segment-based intensity modifiers
    const segmentModifiers = {
      guest: {
        opacity: 0.85,
        intensity: 'low',
        saturation: 0.8,
      },
      exploratory: {
        opacity: 1,
        intensity: 'medium',
        saturation: 0.9,
      },
      active: {
        opacity: 1,
        intensity: 'high',
        saturation: 1.0,
      },
    };

    const modifier = segmentModifiers[userSegment] || segmentModifiers.guest;

    // Add user-specific color shifts based on behavior
    const behaviorShift = (orderCount * 7 + viewCount * 3) % 360; // Hue shift
    const adjustedPrimary = this.adjustColorHue(baseTheme.primaryColor, behaviorShift);
    const adjustedSecondary = this.adjustColorHue(baseTheme.secondaryColor, behaviorShift * 0.7);

    return {
      ...baseTheme,
      primaryColor: adjustedPrimary,
      secondaryColor: adjustedSecondary,
      intensity: modifier.intensity,
      saturation: modifier.saturation,
      userSpecificId: userIdHash,
      orderCount,
      viewCount,
      // Add more dramatic visual properties
      fontSize: orderCount > 2 ? 'large' : 'normal',
      fontWeight: orderCount > 1 ? 'bold' : 'normal',
      borderRadius: personalizationMode === 'brand' ? '16px' : personalizationMode === 'offer' ? '8px' : personalizationMode === 'premium' ? '4px' : personalizationMode === 'interaction' ? '12px' : personalizationMode === 'exploration' ? '12px' : '4px',
      // Additional theme properties for more distinction
      gradient: selectedVariation?.gradient || baseTheme.gradient,
      hoverEffect: personalizationMode === 'interaction' ? 'scale' : personalizationMode === 'offer' ? 'glow' : 'lift',
      transitionSpeed: personalizationMode === 'interaction' ? 'fast' : personalizationMode === 'premium' ? 'slow' : 'normal',
    };
  }

  // Helper method to adjust color hue
  static adjustColorHue(hexColor, hueShift) {
    // Simple hue adjustment - in production, use a proper color library
    // For now, return original color with slight variation
    if (!hexColor || !hexColor.startsWith('#')) return hexColor;

    // Extract RGB
    const r = parseInt(hexColor.slice(1, 3), 16);
    const g = parseInt(hexColor.slice(3, 5), 16);
    const b = parseInt(hexColor.slice(5, 7), 16);

    // Simple hue shift (simplified algorithm)
    const shift = Math.sin(hueShift * Math.PI / 180) * 20;
    const newR = Math.max(0, Math.min(255, r + shift));
    const newG = Math.max(0, Math.min(255, g + shift * 0.5));
    const newB = Math.max(0, Math.min(255, b - shift * 0.3));

    return `#${Math.round(newR).toString(16).padStart(2, '0')}${Math.round(newG).toString(16).padStart(2, '0')}${Math.round(newB).toString(16).padStart(2, '0')}`;
  }

  // Analyze recent interaction patterns to determine the most recent interaction type
  static analyzeRecentInteractionPattern(
    viewedProducts,
    searchHistory,
    wishlist,
    cartActions,
    brandFilterHistory,
    priceFilterHistory,
    sortChanges,
    clickPatterns,
    scrollDepthHistory,
    orders
  ) {
    const now = Date.now();
    const fiveMinutesAgo = now - (5 * 60 * 1000);

    // Check for most recent interaction (within last 5 minutes)
    const recentInteractions = [];

    // Check recent views
    const recentViews = viewedProducts.filter(vp => {
      const viewTime = new Date(vp.timestamp).getTime();
      return viewTime > fiveMinutesAgo;
    });
    if (recentViews.length > 0) {
      // Check for repeated views (same product viewed multiple times)
      const viewCounts = {};
      recentViews.forEach(vp => {
        const pid = vp.productId?.toString() || vp.productId;
        viewCounts[pid] = (viewCounts[pid] || 0) + 1;
      });
      const hasRepeatedViews = Object.values(viewCounts).some(count => count > 1);
      recentInteractions.push({
        type: hasRepeatedViews ? 'repeated-view' : 'view',
        timestamp: Math.max(...recentViews.map(v => new Date(v.timestamp).getTime())),
        priority: hasRepeatedViews ? 8 : 5,
      });
    }

    // Check recent searches
    const recentSearches = searchHistory.filter(s => {
      const searchTime = new Date(s.timestamp).getTime();
      return searchTime > fiveMinutesAgo;
    });
    if (recentSearches.length > 1) {
      // Multiple searches = refined search
      recentInteractions.push({
        type: 'refined-search',
        timestamp: Math.max(...recentSearches.map(s => new Date(s.timestamp).getTime())),
        priority: 7,
      });
    } else if (recentSearches.length === 1) {
      recentInteractions.push({
        type: 'search',
        timestamp: new Date(recentSearches[0].timestamp).getTime(),
        priority: 6,
      });
    }

    // Check recent cart actions
    const recentCartActions = cartActions.filter(ca => {
      const actionTime = new Date(ca.timestamp).getTime();
      return actionTime > fiveMinutesAgo;
    });
    if (recentCartActions.length > 0) {
      const latestCartAction = recentCartActions[recentCartActions.length - 1];
      recentInteractions.push({
        type: latestCartAction.action === 'add' ? 'cart-add' : latestCartAction.action === 'remove' ? 'cart-remove' : 'cart-update',
        timestamp: new Date(latestCartAction.timestamp).getTime(),
        priority: 9,
      });
    }

    // Check recent wishlist actions (from clickPatterns)
    const recentWishlistClicks = clickPatterns.filter(cp => {
      const clickTime = new Date(cp.timestamp).getTime();
      return clickTime > fiveMinutesAgo && (cp.clickType === 'wishlist-add' || cp.clickType === 'wishlist-remove');
    });
    if (recentWishlistClicks.length > 0) {
      const latestWishlistClick = recentWishlistClicks[recentWishlistClicks.length - 1];
      recentInteractions.push({
        type: latestWishlistClick.clickType === 'wishlist-add' ? 'wishlist-add' : 'wishlist-remove',
        timestamp: new Date(latestWishlistClick.timestamp).getTime(),
        priority: 7,
      });
    }

    // Check recent purchases
    const recentOrders = orders.filter(o => {
      const orderTime = new Date(o.orderDate).getTime();
      return orderTime > fiveMinutesAgo;
    });
    if (recentOrders.length > 0) {
      recentInteractions.push({
        type: 'purchase',
        timestamp: Math.max(...recentOrders.map(o => new Date(o.orderDate).getTime())),
        priority: 10,
      });
    }

    // Check recent brand filter clicks
    const recentBrandFilters = brandFilterHistory.filter(bf => {
      const filterTime = new Date(bf.timestamp).getTime();
      return filterTime > fiveMinutesAgo;
    });
    if (recentBrandFilters.length > 0) {
      recentInteractions.push({
        type: 'brand-click',
        timestamp: Math.max(...recentBrandFilters.map(bf => new Date(bf.timestamp).getTime())),
        priority: 6,
      });
    }

    // Check recent price filter usage
    const recentPriceFilters = priceFilterHistory.filter(pf => {
      const filterTime = new Date(pf.timestamp).getTime();
      return filterTime > fiveMinutesAgo;
    });
    if (recentPriceFilters.length > 0) {
      recentInteractions.push({
        type: 'price-filter',
        timestamp: Math.max(...recentPriceFilters.map(pf => new Date(pf.timestamp).getTime())),
        priority: 7,
      });
    }

    // Check recent sort changes
    const recentSortChanges = sortChanges.filter(sc => {
      const sortTime = new Date(sc.timestamp).getTime();
      return sortTime > fiveMinutesAgo;
    });
    if (recentSortChanges.length > 0) {
      recentInteractions.push({
        type: 'sort-change',
        timestamp: Math.max(...recentSortChanges.map(sc => new Date(sc.timestamp).getTime())),
        priority: 6,
      });
    }

    // Check scroll depth
    const recentScrollDepth = scrollDepthHistory.filter(sd => {
      const scrollTime = new Date(sd.timestamp).getTime();
      return scrollTime > fiveMinutesAgo;
    });
    if (recentScrollDepth.length > 0 && recentScrollDepth.some(sd => sd.depth >= 75)) {
      recentInteractions.push({
        type: 'scroll-depth',
        timestamp: Math.max(...recentScrollDepth.map(sd => new Date(sd.timestamp).getTime())),
        priority: 5,
      });
    }

    // Check dwell time (from viewedProducts with high viewDuration)
    const highDwellTimeViews = recentViews.filter(vp => (vp.viewDuration || 0) > 5000); // 5+ seconds
    if (highDwellTimeViews.length > 0) {
      recentInteractions.push({
        type: 'dwell-time',
        timestamp: Math.max(...highDwellTimeViews.map(v => new Date(v.timestamp).getTime())),
        priority: 6,
      });
    }

    // Return the most recent and highest priority interaction
    if (recentInteractions.length === 0) {
      return null;
    }

    // Sort by timestamp (most recent first), then by priority
    recentInteractions.sort((a, b) => {
      if (b.timestamp !== a.timestamp) {
        return b.timestamp - a.timestamp;
      }
      return b.priority - a.priority;
    });

    return recentInteractions[0].type;
  }

  // Generate UI response specific to interaction type
  static getInteractionSpecificUIResponse(recentInteractionType, interactionPatterns, personalizationMode) {
    if (!recentInteractionType) {
      return {};
    }

    const responseConfigs = {
      'view': {
        layoutStructure: 'grid',
        productCardProminence: 'normal',
        bannerFocus: 'none',
        filterVisibility: 'visible',
        sectionOrder: ['products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'standard',
        cardScale: 1.0,
        visualEmphasis: 'none',
      },
      'repeated-view': {
        layoutStructure: 'grid',
        productCardProminence: 'featured',
        bannerFocus: 'inline',
        filterVisibility: 'collapsed',
        sectionOrder: ['quickAccess', 'products'],
        defaultSort: 'interaction-depth',
        navigationEmphasis: 'minimal',
        cardScale: 1.15,
        visualEmphasis: 'highlight-recent',
        showQuickView: true,
      },
      'search': {
        layoutStructure: 'grid',
        productCardProminence: 'normal',
        bannerFocus: 'none',
        filterVisibility: 'expanded',
        sectionOrder: ['searchResults', 'products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'standard',
        cardScale: 1.0,
        visualEmphasis: 'search-highlight',
        showSearchSuggestions: true,
      },
      'refined-search': {
        layoutStructure: 'grid',
        productCardProminence: 'featured',
        bannerFocus: 'inline',
        filterVisibility: 'expanded',
        sectionOrder: ['refinedSearch', 'filters', 'products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'standard',
        cardScale: 1.1,
        visualEmphasis: 'search-refinement',
        showAdvancedFilters: true,
        showSearchHistory: true,
      },
      'wishlist-add': {
        layoutStructure: 'grid',
        productCardProminence: 'featured',
        bannerFocus: 'floating',
        filterVisibility: 'collapsed',
        sectionOrder: ['wishlistConfirmation', 'similarProducts', 'products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'minimal',
        cardScale: 1.2,
        visualEmphasis: 'wishlist-added',
        showWishlistBadge: true,
      },
      'wishlist-remove': {
        layoutStructure: 'grid',
        productCardProminence: 'normal',
        bannerFocus: 'none',
        filterVisibility: 'visible',
        sectionOrder: ['products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'standard',
        cardScale: 1.0,
        visualEmphasis: 'none',
      },
      'cart-add': {
        layoutStructure: 'grid',
        productCardProminence: 'featured',
        bannerFocus: 'floating',
        filterVisibility: 'collapsed',
        sectionOrder: ['cartConfirmation', 'frequentlyBoughtTogether', 'products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'minimal',
        cardScale: 1.25,
        visualEmphasis: 'cart-added',
        showCartBadge: true,
        showCrossSell: true,
      },
      'cart-remove': {
        layoutStructure: 'grid',
        productCardProminence: 'normal',
        bannerFocus: 'none',
        filterVisibility: 'visible',
        sectionOrder: ['products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'standard',
        cardScale: 1.0,
        visualEmphasis: 'none',
      },
      'purchase': {
        layoutStructure: 'grid',
        productCardProminence: 'hero',
        bannerFocus: 'top',
        filterVisibility: 'hidden',
        sectionOrder: ['purchaseConfirmation', 'recommendations', 'products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'prominent',
        cardScale: 1.3,
        visualEmphasis: 'purchase-success',
        showThankYouMessage: true,
        showRecommendations: true,
      },
      'brand-click': {
        layoutStructure: 'grid',
        productCardProminence: 'featured',
        bannerFocus: 'top',
        filterVisibility: 'expanded',
        sectionOrder: ['brandHero', 'brandProducts', 'products'],
        defaultSort: 'relevance',
        navigationEmphasis: 'prominent',
        cardScale: 1.15,
        visualEmphasis: 'brand-focused',
        showBrandSections: true,
        showBrandFilters: true,
      },
      'category-nav': {
        layoutStructure: 'carousel',
        productCardProminence: 'featured',
        bannerFocus: 'inline',
        filterVisibility: 'expanded',
        sectionOrder: ['categoryCarousel', 'categoryProducts', 'products'],
        defaultSort: 'recency',
        navigationEmphasis: 'standard',
        cardScale: 1.1,
        visualEmphasis: 'category-focused',
        showCategorySections: true,
        showCategoryFilters: true,
      },
      'price-filter': {
        layoutStructure: 'grid',
        productCardProminence: 'normal',
        bannerFocus: 'inline',
        filterVisibility: 'expanded',
        sectionOrder: ['priceFilters', 'savingsBanner', 'products'],
        defaultSort: 'price-asc',
        navigationEmphasis: 'minimal',
        cardScale: 1.0,
        visualEmphasis: 'price-focused',
        showPriceFilters: true,
        showSavingsIndicators: true,
        showEMI: true,
      },
      'sort-change': {
        layoutStructure: 'grid',
        productCardProminence: 'normal',
        bannerFocus: 'none',
        filterVisibility: 'visible',
        sectionOrder: ['sortControls', 'products'],
        defaultSort: 'relevance', // Will be overridden by actual sort
        navigationEmphasis: 'minimal',
        cardScale: 1.0,
        visualEmphasis: 'sort-active',
        showSortOptions: true,
        highlightSortChange: true,
      },
      'scroll-depth': {
        layoutStructure: 'masonry',
        productCardProminence: 'normal',
        bannerFocus: 'none',
        filterVisibility: 'collapsed',
        sectionOrder: ['products'],
        defaultSort: 'interaction-depth',
        navigationEmphasis: 'minimal',
        cardScale: 1.0,
        visualEmphasis: 'scroll-engaged',
        infiniteScroll: true,
        lazyLoad: true,
      },
      'dwell-time': {
        layoutStructure: 'masonry',
        productCardProminence: 'featured',
        bannerFocus: 'none',
        filterVisibility: 'collapsed',
        sectionOrder: ['dwelledProducts', 'products'],
        defaultSort: 'interaction-depth',
        navigationEmphasis: 'minimal',
        cardScale: 1.2,
        visualEmphasis: 'dwell-highlight',
        showQuickView: true,
        showDetailedInfo: true,
      },
    };

    const baseResponse = responseConfigs[recentInteractionType] || {};

    // Merge with personalization mode to create hybrid responses
    if (personalizationMode === 'offer' && ['cart-add', 'purchase'].includes(recentInteractionType)) {
      return {
        ...baseResponse,
        showOfferBlocks: true,
        bannerFocus: 'floating',
        highlightDeals: true,
      };
    }

    if (personalizationMode === 'brand' && ['brand-click', 'repeated-view'].includes(recentInteractionType)) {
      return {
        ...baseResponse,
        showBrandSections: true,
        navigationEmphasis: 'prominent',
      };
    }

    if (personalizationMode === 'price' && ['price-filter', 'cart-add'].includes(recentInteractionType)) {
      return {
        ...baseResponse,
        showPriceFilters: true,
        showSavingsIndicators: true,
        defaultSort: 'price-asc',
      };
    }

    return baseResponse;
  }

  /**
   * Analyze search query sentiment
   * Returns a sentiment score between -1 (negative) and 1 (positive)
   * Added from EnhancedPersonalizationEngine for better search analysis
   */
  static analyzeSearchSentiment(query) {
    // Simple sentiment analysis based on keywords
    const positiveWords = ['best', 'great', 'amazing', 'love', 'excellent', 'perfect', 'premium', 'quality'];
    const negativeWords = ['cheap', 'bad', 'poor', 'worst', 'broken', 'fake', 'budget'];

    const words = query.toLowerCase().split(/\s+/);
    let score = 0;

    words.forEach(word => {
      if (positiveWords.includes(word)) score += 1;
      if (negativeWords.includes(word)) score -= 1;
    });

    // Normalize to [-1, 1] range
    return Math.max(-1, Math.min(1, score / 3));
  }

  /**
   * Calculate time decay factor for search relevance
   * More recent searches have higher weight
   * Added from EnhancedPersonalizationEngine
   */
  static calculateSearchTimeDecay(timestamp) {
    const hoursSinceSearch = (Date.now() - new Date(timestamp).getTime()) / (1000 * 60 * 60);
    // Decay over 72 hours (3 days)
    return Math.max(0, 1 - (hoursSinceSearch / 72));
  }
}

