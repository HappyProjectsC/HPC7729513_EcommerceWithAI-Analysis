import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Offer from '../src/models/Offer.js';
import dotenv from 'dotenv';

dotenv.config();

async function createOfferDemoUser() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    // Check if offers exist
    const offers = await Offer.find({ active: true }).lean();
    if (offers.length === 0) {
      console.error('❌ No active offers found in database.');
      console.error('   Please run: node scripts/createTestOffers.js');
      await mongoose.disconnect();
      process.exit(1);
    }

    console.log(`Found ${offers.length} active offers\n`);

    // Get products with offers
    const productsWithOffers = await Product.find({
      offerId: { $exists: true, $ne: null }
    }).limit(5).lean();

    if (productsWithOffers.length === 0) {
      console.error('❌ No products with offers found.');
      console.error('   Please run: node scripts/createTestOffers.js');
      await mongoose.disconnect();
      process.exit(1);
    }

    console.log(`Found ${productsWithOffers.length} products with offers\n`);

    const passwordHash = await bcrypt.hash('Demo@123', 10);

    // Delete if exists
    await User.findOneAndDelete({ email: 'offer@demo.com' });

    const offerUser = new User({
      email: 'offer@demo.com',
      name: 'Offer User',
      passwordHash,
      role: 'customer',
      behaviorData: {
        viewedProducts: productsWithOffers.slice(0, 3).map((p, i) => ({
          productId: p._id,
          timestamp: new Date(Date.now() - (3 - i) * 60000),
          viewDuration: 2500
        })),
        searchHistory: [
          { query: 'deal laptop', timestamp: new Date() },
          { query: 'discount phone', timestamp: new Date(Date.now() - 300000) }
        ]
      },
      userSegment: 'exploratory',
      uiPreference: { mode: 'offer', lastUpdated: new Date() }
    });

    await offerUser.save();

    console.log('═══════════════════════════════════════════');
    console.log('✅ Offer demo user created successfully!');
    console.log('═══════════════════════════════════════════\n');
    
    console.log('🎯 LOGIN CREDENTIALS:\n');
    console.log('┌──────────────────────────────────────────────┐');
    console.log('│  OFFER MODE (Deal hunter)                    │');
    console.log('│  offer@demo.com / Demo@123                   │');
    console.log('│  → Red/Orange theme, flash sale layout      │');
    console.log('└──────────────────────────────────────────────┘\n');
    
    console.log('User details:');
    console.log(`  Email: ${offerUser.email}`);
    console.log(`  Mode: ${offerUser.uiPreference.mode.toUpperCase()}`);
    console.log(`  Viewed products: ${offerUser.behaviorData.viewedProducts.length}`);
    console.log(`  Search history: ${offerUser.behaviorData.searchHistory.length} searches`);
    console.log(`  Password: Demo@123\n`);

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createOfferDemoUser();


