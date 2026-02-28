/**
 * Database Index Management
 * Ensures optimal indexes are created for performance
 */

import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Offer from '../models/Offer.js';
import Cart from '../models/Cart.js';
import UIConfig from '../models/UIConfig.js';
import { logInfo, logError } from '../config/logger.js';

/**
 * Create all necessary indexes for optimal performance
 */
export async function createIndexes() {
  try {
    logInfo('Creating database indexes...');

    // User indexes
    await User.collection.createIndexes([
      // Authentication
      { key: { email: 1 }, unique: true, name: 'email_unique' },
      
      // Personalization queries
      { key: { userSegment: 1 }, name: 'userSegment' },
      { key: { 'uiPreference.mode': 1 }, name: 'uiMode' },
      
      // Behavioral data (for personalization engine)
      { key: { 'behaviorData.viewedProducts.productId': 1 }, name: 'viewedProducts' },
      { key: { 'behaviorData.viewedProducts.timestamp': -1 }, name: 'viewedProducts_time' },
      { key: { 'behaviorData.orders.orderDate': -1 }, name: 'orders_date' },
      { key: { 'behaviorData.searchHistory.timestamp': -1 }, name: 'searchHistory_time' },
      
      // Compound indexes for complex queries
      { 
        key: { userSegment: 1, 'behaviorData.priceSensitivity': 1 }, 
        name: 'segment_sensitivity' 
      },
    ]);
    logInfo('✓ User indexes created');

    // Product indexes
    await Product.collection.createIndexes([
      // Basic queries
      { key: { active: 1 }, name: 'active' },
      { key: { category: 1 }, name: 'category' },
      { key: { brand: 1 }, name: 'brand' },
      { key: { price: 1 }, name: 'price' },
      { key: { createdAt: -1 }, name: 'created_desc' },
      
      // Search
      { key: { title: 'text', description: 'text', tags: 'text' }, name: 'text_search' },
      
      // Offers
      { key: { offerId: 1 }, name: 'offerId' },
      
      // Compound indexes for filtering
      { key: { active: 1, category: 1 }, name: 'active_category' },
      { key: { active: 1, brand: 1 }, name: 'active_brand' },
      { key: { active: 1, price: 1 }, name: 'active_price' },
      { 
        key: { active: 1, category: 1, price: 1 }, 
        name: 'active_category_price' 
      },
    ]);
    logInfo('✓ Product indexes created');

    // Offer indexes
    await Offer.collection.createIndexes([
      // Basic queries
      { key: { active: 1 }, name: 'active' },
      { key: { type: 1 }, name: 'type' },
      { key: { displayPriority: -1 }, name: 'priority' },
      
      // Time-based queries
      { key: { validFrom: 1, validTo: 1 }, name: 'validity_period' },
      { key: { createdAt: -1 }, name: 'created_desc' },
      
      // Targeting
      { key: { targetBrand: 1 }, name: 'targetBrand' },
      { key: { targetCategory: 1 }, name: 'targetCategory' },
      { key: { targetPriceSegment: 1 }, name: 'targetPriceSegment' },
      { key: { targetUserSegments: 1 }, name: 'targetUserSegments' },
      { key: { uiModeBindings: 1 }, name: 'uiModeBindings' },
      
      // Bindings (for matching)
      { key: { productBindings: 1 }, name: 'productBindings' },
      { key: { categoryBindings: 1 }, name: 'categoryBindings' },
      { key: { brandBindings: 1 }, name: 'brandBindings' },
      
      // Compound indexes for common queries
      { 
        key: { active: 1, validFrom: 1, validTo: 1 }, 
        name: 'active_valid' 
      },
      { 
        key: { active: 1, type: 1, displayPriority: -1 }, 
        name: 'active_type_priority' 
      },
    ]);
    logInfo('✓ Offer indexes created');

    // Cart indexes
    await Cart.collection.createIndexes([
      { key: { userId: 1 }, unique: true, name: 'userId_unique' },
      { key: { updatedAt: -1 }, name: 'updated_desc' },
      { key: { 'items.productId': 1 }, name: 'items_productId' },
    ]);
    logInfo('✓ Cart indexes created');

    // UIConfig indexes
    await UIConfig.collection.createIndexes([
      { key: { isActive: 1 }, name: 'isActive' },
      { key: { weight: -1 }, name: 'weight_desc' },
      { key: { 'conditions.userSegments': 1 }, name: 'conditions_segments' },
      { key: { 'conditions.priceSensitivity': 1 }, name: 'conditions_price' },
      { 
        key: { isActive: 1, weight: -1 }, 
        name: 'active_weight' 
      },
    ]);
    logInfo('✓ UIConfig indexes created');

    logInfo('All database indexes created successfully');
  } catch (error) {
    logError('Error creating database indexes', error);
    throw error;
  }
}

/**
 * Get index statistics for monitoring
 */
export async function getIndexStats() {
  try {
    const stats = {
      User: await User.collection.getIndexes(),
      Product: await Product.collection.getIndexes(),
      Offer: await Offer.collection.getIndexes(),
      Cart: await Cart.collection.getIndexes(),
      UIConfig: await UIConfig.collection.getIndexes(),
    };
    
    return stats;
  } catch (error) {
    logError('Error getting index stats', error);
    throw error;
  }
}

/**
 * Check if indexes need to be rebuilt
 */
export async function checkIndexHealth() {
  try {
    const collections = ['users', 'products', 'offers', 'carts', 'uiconfigs'];
    const health = {};
    
    for (const collectionName of collections) {
      const stats = await mongoose.connection.db.collection(collectionName).stats();
      health[collectionName] = {
        indexCount: stats.nindexes,
        totalIndexSize: stats.totalIndexSize,
        avgObjSize: stats.avgObjSize,
      };
    }
    
    return health;
  } catch (error) {
    logError('Error checking index health', error);
    throw error;
  }
}

export default {
  createIndexes,
  getIndexStats,
  checkIndexHealth,
};

