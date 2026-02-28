import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  originalPrice: {
    type: Number,
    min: 0,
  },
  images: [{
    type: String,
    required: true,
  }],
  brand: {
    type: String,
    required: false,
    trim: true,
    default: null,
  },
  category: {
    type: String,
    required: true,
    trim: true,
  },
  tags: [{
    type: String,
    trim: true,
  }],
  features: [{
    type: String,
  }],
  attributes: {
    type: Map,
    of: mongoose.Schema.Types.Mixed,
    default: {},
  },
  aiGenerated: {
    title: String,
    description: String,
    features: [String],
    tags: [String],
    marketingCopy: String,
  },
  offerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Offer',
    default: null,
  },
  stock: {
    type: Number,
    default: 0,
    min: 0,
  },
  active: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

productSchema.index({ brand: 1 });
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ tags: 1 });
productSchema.index({ active: 1 });
productSchema.index({ offerId: 1 });

export default mongoose.model('Product', productSchema);

