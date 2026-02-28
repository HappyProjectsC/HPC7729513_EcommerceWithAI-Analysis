import mongoose from 'mongoose';
import User from '../src/models/User.js';
import dotenv from 'dotenv';

dotenv.config();

async function resetUserBehavior() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    console.log('⚠️  This will reset ALL user behavior data (excluding admins)');
    console.log('   - All modes will be set to: exploration');
    console.log('   - All behavior history will be cleared');
    console.log('   - User segments will be reset to: exploratory\n');

    // Reset all non-admin users
    const result = await User.updateMany(
      { role: { $ne: 'admin' } },
      {
        $set: {
          userSegment: 'exploratory',
          'uiPreference.mode': 'exploration',
          'uiPreference.lastUpdated': new Date(),
          'behaviorData.viewedProducts': [],
          'behaviorData.searchHistory': [],
          'behaviorData.orders': [],
          'behaviorData.wishlist': [],
          'behaviorData.cartActions': [],
          'behaviorData.priceFilterHistory': [],
          'behaviorData.brandFilterHistory': [],
          'behaviorData.clickPatterns': [],
          'behaviorData.scrollDepthHistory': [],
          'behaviorData.sortChanges': [],
          'behaviorData.brandAffinity': {},
          'behaviorData.categoryEngagement': [],
        }
      }
    );

    console.log('✅ Reset Complete!');
    console.log(`   ${result.modifiedCount} users reset to clean state`);
    console.log('   All users now in: EXPLORATION mode');
    console.log('   All behavior data cleared\n');
    console.log('Next steps:');
    console.log('1. Logout and login again in the browser');
    console.log('2. Clear browser cache (Ctrl+Shift+R)');
    console.log('3. Start interacting to trigger different modes\n');

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

resetUserBehavior();


