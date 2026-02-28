import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  // User behavioral tracking data for personalization
  // All fields here are used to determine UI modes and user segments dynamically
  behaviorData: {
    orders: [{
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      orderDate: Date,
      quantity: Number,
      price: Number,
    }],
    wishlist: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
    }],
    // Search interaction history - stores ONLY search queries and timestamps
    // Used for Price Mode (price keywords) and Premium Mode (luxury keywords) detection
    searchHistory: [{
      query: String,
      timestamp: { type: Date, default: Date.now },
    }],
    viewedProducts: [{
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      timestamp: { type: Date, default: Date.now },
      viewDuration: Number, // Milliseconds spent viewing this product
    }],
    // Calculated price sensitivity based on search keywords and order values
    priceSensitivity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    // Brand interaction scores - incremented on views, purchases, and filters
    brandAffinity: {
      type: Map,
      of: Number,
      default: {},
    },
    // Category engagement metrics for Exploration Mode detection
    categoryEngagement: [{
      category: String,
      viewCount: { type: Number, default: 0 },
      totalTime: { type: Number, default: 0 }, // Total time in milliseconds
      lastViewed: { type: Date, default: Date.now },
      clickThroughRate: { type: Number, default: 0 }, // Percentage
    }],
    interactionMetrics: {
      clicksPerSession: { type: Number, default: 0 },
      pagesPerSession: { type: Number, default: 0 },
      avgPageTime: { type: Number, default: 0 }, // Average time per page in milliseconds
      lastSessionDate: { type: Date },
    },
    // Price filter usage for Price Mode detection
    priceFilterHistory: [{
      minPrice: { type: Number, default: 0 },
      maxPrice: { type: Number, default: Infinity },
      timestamp: { type: Date, default: Date.now },
    }],
    // Brand filter usage for Brand Mode detection
    brandFilterHistory: [{
      brand: String,
      timestamp: { type: Date, default: Date.now },
    }],
    // Click patterns for Interaction Mode detection
    clickPatterns: [{
      clickType: String,
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      timestamp: { type: Date, default: Date.now },
    }],
    // Cart actions for Interaction Mode detection
    cartActions: [{
      action: { type: String, enum: ['add', 'remove', 'update'] },
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      quantity: Number,
      timestamp: { type: Date, default: Date.now },
    }],
    sortChanges: [{
      sortType: String,
      timestamp: { type: Date, default: Date.now },
    }],
    interactionPatterns: {
      recentInteractionType: { type: String, default: null }, // 'view', 'repeated-view', 'search', 'refined-search', 'wishlist-add', 'wishlist-remove', 'cart-add', 'cart-remove', 'purchase', 'brand-click', 'category-nav', 'price-filter', 'sort-change', 'scroll-depth', 'dwell-time'
      interactionSequence: [{ type: String }], // Last 10 interaction types
      lastInteractionTimestamp: Date,
      interactionVelocity: { type: Number, default: 0 }, // Interactions per minute
    },
    scrollDepthHistory: [{
      depth: { type: Number, min: 0, max: 100 }, // Percentage (0-100)
      timestamp: { type: Date, default: Date.now },
    }],
  },
  uiPreference: {
    mode: {
      type: String,
      enum: ['brand', 'offer', 'price', 'interaction', 'exploration', 'premium'],
      default: 'offer',
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  // Top-level user classification derived from behavioral aggregation
  // Calculated dynamically by PersonalizationEngine.calculateUserSegment()
  // - 'guest': No engagement (non-logged-in or new users)
  // - 'exploratory': Engaged but not converted (5+ views or 2+ wishlist items)
  // - 'active': High engagement users (3+ orders or 1 order + 15+ views)
  userSegment: {
    type: String,
    enum: ['guest', 'exploratory', 'active'],
    default: 'guest',
  },
}, {
  timestamps: true,
});

// email index is automatically created by unique: true
userSchema.index({ 'behaviorData.viewedProducts.productId': 1 });
userSchema.index({ userSegment: 1 });

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.passwordHash);
};

export default mongoose.model('User', userSchema);


