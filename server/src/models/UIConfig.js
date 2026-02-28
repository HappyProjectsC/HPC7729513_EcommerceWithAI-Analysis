import mongoose from 'mongoose';

const uiVariantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: String,
  isActive: { type: Boolean, default: true },
  weight: { type: Number, default: 1 },
  conditions: {
    userSegments: [{ type: String }],
    priceSensitivity: [{ type: String }],
    deviceTypes: [{ type: String }],
    timeOfDay: {
      start: String, // e.g., '09:00'
      end: String    // e.g., '17:00'
    }
  },
  layout: {
    type: {
      type: String,
      enum: ['grid', 'list', 'masonry', 'carousel', 'featured'],
      default: 'grid'
    },
    grid: {
      columns: { type: Number, min: 1, max: 6, default: 4 },
      gap: { type: String, default: '1rem' },
      cardVariant: { 
        type: String, 
        enum: ['standard', 'minimal', 'detailed', 'featured'],
        default: 'standard'
      }
    },
    featuredProduct: {
      position: { type: String, enum: ['top', 'left', 'right', 'alternate'], default: 'top' },
      maxItems: { type: Number, default: 3 }
    }
  },
  styling: {
    theme: {
      primaryColor: { type: String, default: '#2563eb' },
      secondaryColor: { type: String, default: '#4f46e5' },
      backgroundColor: { type: String, default: '#ffffff' },
      textColor: { type: String, default: '#1f2937' },
      borderRadius: { type: String, default: '0.5rem' },
      boxShadow: { type: String, default: '0 1px 3px 0 rgb(0 0 0 / 0.1)' }
    },
    typography: {
      fontFamily: { 
        type: String, 
        default: 'system-ui, -apple-system, sans-serif' 
      },
      baseSize: { type: String, default: '16px' },
      scale: { type: Number, default: 1.25 },
      priceSize: { type: String, default: '1.25rem' },
      priceWeight: { type: String, default: 'bold' },
      showOriginalPrice: { type: Boolean, default: true },
      discountBadge: {
        show: { type: Boolean, default: true },
        position: { type: String, enum: ['top-right', 'top-left', 'bottom-right', 'bottom-left'], default: 'top-right' },
        style: { type: String, enum: ['percentage', 'amount', 'both', 'label'], default: 'percentage' }
      }
    },
    animations: {
      hoverEffect: { type: String, enum: ['none', 'lift', 'scale', 'fade'], default: 'lift' },
      pageTransitions: { type: Boolean, default: true },
      loadingAnimation: { type: String, enum: ['spinner', 'skeleton', 'pulse', 'none'], default: 'skeleton' }
    }
  },
  content: {
    showRatings: { type: Boolean, default: true },
    showStockStatus: { type: Boolean, default: true },
    showAddToCart: { type: Boolean, default: true },
    showWishlist: { type: Boolean, default: true },
    showQuickView: { type: Boolean, default: false },
    showProductLabels: { type: Boolean, default: true },
    truncateDescription: { type: Boolean, default: true },
    maxDescriptionLength: { type: Number, default: 100 },
    showPricePerUnit: { type: Boolean, default: false },
    showDiscountPercentage: { type: Boolean, default: true },
    showOriginalPrice: { type: Boolean, default: true },
    highlightSavings: { type: Boolean, default: true },
    savingsText: { 
      type: String, 
      default: 'Save {amount}%',
      description: 'Use {amount} as placeholder for discount percentage or amount'
    }
  },
  pricing: {
    showDiscounts: { type: Boolean, default: true },
    discountThreshold: { type: Number, default: 10 },
    fakeDiscounts: {
      enabled: { type: Boolean, default: false },
      minPercentage: { type: Number, default: 10 },
      maxPercentage: { type: Number, default: 30 },
      applyTo: { 
        type: String, 
        enum: ['all', 'selected_categories', 'selected_products', 'random'],
        default: 'random'
      },
      selectedCategories: [{ type: String }],
      selectedProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
      randomPercentage: { type: Number, min: 1, max: 100, default: 20 }
    },
    showPricePerUnit: { type: Boolean, default: false },
    showYouSave: { type: Boolean, default: true }
  },
  specialOffers: {
    enabled: { type: Boolean, default: true },
    style: { 
      type: String, 
      enum: ['banner', 'badge', 'ribbon', 'inline', 'popup'],
      default: 'badge'
    },
    position: {
      type: String,
      enum: ['top', 'bottom', 'left', 'right', 'corner'],
      default: 'top'
    },
    content: {
      type: String,
      default: 'Special Offer!',
      description: 'Custom text or template for the offer'
    },
    showCountdown: { type: Boolean, default: false },
    countdownDuration: { type: Number, default: 86400 } // in seconds
  },
  upsell: {
    enabled: { type: Boolean, default: true },
    position: { 
      type: String, 
      enum: ['after_product', 'cart_page', 'checkout', 'floating'],
      default: 'after_product'
    },
    maxItems: { type: Number, default: 3 },
    style: { 
      type: String, 
      enum: ['grid', 'carousel', 'list'],
      default: 'carousel'
    }
  },
  recommendations: {
    enabled: { type: Boolean, default: true },
    algorithm: {
      type: String,
      enum: ['collaborative', 'content_based', 'hybrid', 'popularity', 'recent'],
      default: 'hybrid'
    },
    maxItems: { type: Number, default: 6 },
    title: { type: String, default: 'You might also like' },
    showSection: { type: Boolean, default: true },
    position: {
      type: String,
      enum: ['after_content', 'sidebar', 'bottom', 'popup'],
      default: 'after_content'
    }
  },
  abTesting: {
    isControl: { type: Boolean, default: false },
    testGroup: { type: String },
    startDate: { type: Date },
    endDate: { type: Date },
    successMetrics: [{
      name: String,
      target: Number,
      current: { type: Number, default: 0 }
    }]
  },
  metadata: {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastModified: { type: Date, default: Date.now },
    version: { type: Number, default: 1 },
    notes: String
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster querying
uiVariantSchema.index({ 'conditions.userSegments': 1 });
uiVariantSchema.index({ 'conditions.priceSensitivity': 1 });
uiVariantSchema.index({ isActive: 1 });
uiVariantSchema.index({ weight: -1 });

// Virtual for active variants
uiVariantSchema.virtual('isActiveNow').get(function() {
  if (!this.isActive) return false;
  
  const now = new Date();
  const currentTime = now.getHours() * 100 + now.getMinutes();
  
  if (this.conditions.timeOfDay?.start && this.conditions.timeOfDay?.end) {
    const [startH, startM] = this.conditions.timeOfDay.start.split(':').map(Number);
    const [endH, endM] = this.conditions.timeOfDay.end.split(':').map(Number);
    const startTime = startH * 100 + startM;
    const endTime = endH * 100 + endM;
    
    if (startTime <= endTime) {
      if (currentTime < startTime || currentTime > endTime) return false;
    } else {
      if (currentTime < startTime && currentTime > endTime) return false;
    }
  }
  
  return true;
});

// Pre-save hook to update lastModified
uiVariantSchema.pre('save', function(next) {
  this.metadata.lastModified = new Date();
  if (this.isNew) {
    this.metadata.version = 1;
  } else {
    this.metadata.version += 1;
  }
  next();
});

// Static method to find matching variants for a user
uiVariantSchema.statics.findMatchingVariants = async function(userContext = {}) {
  const { userSegment = 'guest', priceSensitivity = 'medium', deviceType = 'desktop' } = userContext;
  
  return this.find({
    isActive: true,
    $or: [
      { 'conditions.userSegments': { $in: [userSegment] } },
      { 'conditions.userSegments': { $size: 0 } },
      { 'conditions.userSegments': { $exists: false } }
    ],
    $or: [
      { 'conditions.priceSensitivity': { $in: [priceSensitivity] } },
      { 'conditions.priceSensitivity': { $size: 0 } },
      { 'conditions.priceSensitivity': { $exists: false } }
    ],
    $or: [
      { 'conditions.deviceTypes': { $in: [deviceType] } },
      { 'conditions.deviceTypes': { $size: 0 } },
      { 'conditions.deviceTypes': { $exists: false } }
    ]
  }).sort({ weight: -1 });
};

// Method to apply variant to product data
uiVariantSchema.methods.applyToProduct = function(product) {
  const result = { ...product.toObject ? product.toObject() : product };
  
  // Apply fake discounts if enabled
  if (this.pricing.fakeDiscounts?.enabled) {
    const shouldApplyFakeDiscount = this.shouldApplyFakeDiscount(product);
    if (shouldApplyFakeDiscount) {
      const discountPercentage = this.calculateFakeDiscount(product);
      const originalPrice = product.price;
      const discountAmount = (originalPrice * discountPercentage) / 100;
      const discountedPrice = originalPrice - discountAmount;
      
      result.originalPrice = originalPrice;
      result.price = discountedPrice;
      result.discountPercentage = Math.round(discountPercentage);
      result.discountAmount = parseFloat(discountAmount.toFixed(2));
      result.hasDiscount = true;
    }
  }
  
  // Add variant-specific classes or data attributes
  result.uiVariant = this._id;
  result.uiClasses = this.generateUIClasses();
  
  return result;
};

// Helper method to determine if fake discount should be applied
uiVariantSchema.methods.shouldApplyFakeDiscount = function(product) {
  const { fakeDiscounts } = this.pricing;
  if (!fakeDiscounts.enabled) return false;
  
  switch (fakeDiscounts.applyTo) {
    case 'all':
      return true;
    case 'selected_categories':
      return product.categories.some(cat => fakeDiscounts.selectedCategories.includes(cat));
    case 'selected_products':
      return fakeDiscounts.selectedProducts.some(id => id.equals(product._id));
    case 'random':
      return Math.random() * 100 <= fakeDiscounts.randomPercentage;
    default:
      return false;
  }
};

// Helper method to calculate fake discount percentage
uiVariantSchema.methods.calculateFakeDiscount = function() {
  const { minPercentage, maxPercentage } = this.pricing.fakeDiscounts;
  return Math.floor(Math.random() * (maxPercentage - minPercentage + 1)) + minPercentage;
};

// Helper method to generate CSS classes for the variant
uiVariantSchema.methods.generateUIClasses = function() {
  const classes = [
    `ui-variant-${this._id}`,
    `layout-${this.layout.type}`,
    `theme-${this.styling.theme.primaryColor.replace('#', '')}`,
    `card-${this.layout.grid.cardVariant}`
  ];
  
  if (this.pricing.fakeDiscounts?.enabled) {
    classes.push('has-fake-discounts');
  }
  
  return classes.join(' ');
};

const UIConfig = mongoose.model('UIConfig', uiVariantSchema);

export default UIConfig;


