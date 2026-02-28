import mongoose from 'mongoose';
import User from '../src/models/User.js';
import dotenv from 'dotenv';

dotenv.config();

async function checkUserModes() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    const users = await User.find({ role: { $ne: 'admin' } })
      .select('email name userSegment uiPreference behaviorData')
      .lean();

    console.log('═══════════════════════════════════════════');
    console.log('📊 USER MODES REPORT');
    console.log('═══════════════════════════════════════════\n');

    if (users.length === 0) {
      console.log('❌ No users found (excluding admins)');
      console.log('   Create users with: npm run create-admin\n');
      await mongoose.disconnect();
      return;
    }

    users.forEach((user, index) => {
      const mode = user.uiPreference?.mode || 'none';
      const segment = user.userSegment || 'guest';
      const views = user.behaviorData?.viewedProducts?.length || 0;
      const orders = user.behaviorData?.orders?.length || 0;
      const searches = user.behaviorData?.searchHistory?.length || 0;

      console.log(`${index + 1}. ${user.name} (${user.email})`);
      console.log(`   Current Mode: ${mode.toUpperCase()}`);
      console.log(`   Segment: ${segment}`);
      console.log(`   Activity: ${views} views, ${orders} orders, ${searches} searches`);
      console.log('');
    });

    console.log('═══════════════════════════════════════════\n');
    
    // Mode distribution
    const modeCount = {};
    users.forEach(u => {
      const mode = u.uiPreference?.mode || 'none';
      modeCount[mode] = (modeCount[mode] || 0) + 1;
    });

    console.log('Mode Distribution:');
    Object.entries(modeCount).forEach(([mode, count]) => {
      console.log(`  ${mode}: ${count} users`);
    });
    console.log('');

    // Diagnosis
    if (users.length > 1 && Object.keys(modeCount).length === 1) {
      const singleMode = Object.keys(modeCount)[0];
      console.log('⚠️  WARNING: All users are in the same mode!');
      console.log(`   All ${users.length} users are in: ${singleMode.toUpperCase()}`);
      console.log('   This suggests pre-seeded behavior data.');
      console.log('   Run: node scripts/resetUserBehavior.js\n');
    } else {
      console.log('✅ Users have varied modes - personalization is working!\n');
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkUserModes();


