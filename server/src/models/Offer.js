import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['brand', 'priceSegment', 'category'],
    required: true,
  },
  targetBrand: {
    type: String,
    trim: true,
  },
  targetPriceSegment: {
    type: String,
    enum: ['budget', 'premium'],
  },
  targetCategory: {
    type: String,
    trim: true,
  },
  discount: {
    type: Number,
    required: true,
    min: 0,
    max: 100,
  },
  validFrom: {
    type: Date,
    required: true,
  },
  validTo: {
    type: Date,
    required: true,
  },
  active: {
    type: Boolean,
    default: true,
  },
  uiConfig: {
    bannerStyle: {
      type: String,
      enum: ['aggressive', 'subtle', 'inline'],
      default: 'subtle',
    },
    layoutPriority: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
    },
    components: [{
      type: String,
    }],
  },
  description: {
    type: String,
  },
  targetUserSegments: [{
    type: String,
    enum: ['guest', 'exploratory', 'active'],
  }],
  targetUIModes: [{
    type: String,
    enum: ['brand', 'offer', 'price', 'interaction', 'exploration', 'premium'],
  }],
  targetTimeWindows: [{
    startTime: String, // "09:00"
    endTime: String,   // "17:00"
    daysOfWeek: [Number] // [1,2,3,4,5] for weekdays (0=Sunday, 1=Monday, etc.)
  }],
  targetUserCohorts: [{
    type: String,
  }],
  requiresInteractionSignals: {
    minViews: { type: Number, default: 0 },
    minDwellTime: { type: Number, default: 0 }, // in milliseconds
    minCategoryEngagement: { type: Number, default: 0 }, // minimum category views
  },
  uiModeBindings: [{
    type: String,
    enum: ['brand', 'offer', 'price', 'interaction', 'exploration', 'premium'],
  }],
  displayPriority: {
    type: Number,
    min: 1,
    max: 10,
    default: 5,
  },
  bannerConfig: {
    position: {
      type: String,
      enum: ['top', 'inline', 'floating', 'bottom'],
      default: 'top',
    },
    style: {
      type: String,
      enum: ['aggressive', 'subtle', 'inline'],
      default: 'subtle',
    },
    frequency: {
      type: Number,
      min: 1,
      max: 10,
      default: 1,
    },
  },
  productBindings: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
  }],
  categoryBindings: [{
    type: String,
    trim: true,
  }],
  brandBindings: [{
    type: String,
    trim: true,
  }],
}, {
  timestamps: true,
});

offerSchema.index({ type: 1, active: 1 });
offerSchema.index({ validFrom: 1, validTo: 1 });
offerSchema.index({ targetBrand: 1 });
offerSchema.index({ targetPriceSegment: 1 });
offerSchema.index({ uiModeBindings: 1 });
offerSchema.index({ displayPriority: -1 });
offerSchema.index({ productBindings: 1 });
offerSchema.index({ categoryBindings: 1 });
offerSchema.index({ brandBindings: 1 });

offerSchema.methods.isValid = function() {
  const now = new Date();
  return this.active && now >= this.validFrom && now <= this.validTo;
};

export default mongoose.model('Offer', offerSchema);

