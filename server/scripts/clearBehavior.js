import mongoose from 'mongoose';
import User from '../src/models/User.js';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce';

async function clearUserBehavior() {
  try {
    const userEmail = process.argv[2];

    if (!userEmail) {
      console.error('❌ Error: Please provide user email');
      console.log('\nUsage: node scripts/clearBehavior.js <email>');
      console.log('Example: node scripts/clearBehavior.js test@example.com\n');
      process.exit(1);
    }

    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    const user = await User.findOne({ email: userEmail });

    if (!user) {
      console.error(`❌ User not found: ${userEmail}\n`);
      process.exit(1);
    }

    console.log(`📊 Current behavior for ${user.name} (${user.email}):`);
    console.log(`   - Views: ${user.behaviorData?.viewedProducts?.length || 0}`);
    console.log(`   - Orders: ${user.behaviorData?.orders?.length || 0}`);
    console.log(`   - Searches: ${user.behaviorData?.searchHistory?.length || 0}`);
    console.log(`   - Current Mode: ${user.uiPreference?.mode || 'none'}\n`);

    // Clear all behavior data
    user.behaviorData = {
      orders: [],
      wishlist: [],
      searchHistory: [],
      viewedProducts: [],
      priceSensitivity: 'medium',
      brandAffinity: new Map(),
      categoryEngagement: [],
      interactionMetrics: {
        clicksPerSession: 0,
        pagesPerSession: 0,
        avgPageTime: 0,
      },
      priceFilterHistory: [],
      brandFilterHistory: [],
      clickPatterns: [],
      scrollDepthHistory: [],
      cartActions: [],
      sortChanges: [],
      interactionPatterns: {},
    };

    // Reset UI preference to default
    user.uiPreference = {
      mode: 'exploration',
      lastUpdated: new Date(),
    };

    await user.save();

    console.log('✅ Behavior data cleared successfully!');
    console.log('✅ UI mode reset to: exploration\n');
    console.log('🔄 User can now start fresh to trigger different modes\n');

  } catch (error) {
    console.error('❌ Error clearing behavior:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

clearUserBehavior();

