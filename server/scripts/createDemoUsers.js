import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import dotenv from 'dotenv';

dotenv.config();

async function createDemoUsers() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    // Get some sample products
    const products = await Product.find().limit(20).lean();
    if (products.length === 0) {
      console.error('❌ No products found in database.');
      console.error('   Please run: npm run seed');
      await mongoose.disconnect();
      process.exit(1);
    }

    console.log(`Found ${products.length} products in database\n`);

    const highPricedProducts = products.filter(p => p.price >= 200).slice(0, 5);
    const brandProducts = {};
    products.forEach(p => {
      if (!brandProducts[p.brand]) brandProducts[p.brand] = [];
      brandProducts[p.brand].push(p);
    });
    const topBrand = Object.keys(brandProducts).find(b => brandProducts[b].length >= 3) || 'Apple';
    const topBrandProducts = brandProducts[topBrand] || products.slice(0, 4);

    console.log(`Using brand "${topBrand}" for brand demo user`);
    console.log(`Found ${highPricedProducts.length} high-priced products for premium demo\n`);

    const passwordHash = await bcrypt.hash('Demo@123', 10);
    
    const demoUsers = [
      {
        email: 'exploration@demo.com',
        name: 'Exploration User',
        behaviorData: {
          viewedProducts: products.slice(0, 5).map((p, i) => ({
            productId: p._id,
            timestamp: new Date(Date.now() - (5 - i) * 60000),
            viewDuration: 2000
          })),
          searchHistory: [{ query: 'laptop', timestamp: new Date() }]
        },
        userSegment: 'exploratory',
        uiPreference: { mode: 'exploration', lastUpdated: new Date() }
      },
      {
        email: 'brand@demo.com',
        name: 'Brand User',
        behaviorData: {
          viewedProducts: topBrandProducts.slice(0, 4).map((p, i) => ({
            productId: p._id,
            timestamp: new Date(Date.now() - (4 - i) * 60000),
            viewDuration: 3500
          })),
          searchHistory: [{ query: topBrand, timestamp: new Date() }],
          brandFilterHistory: [
            { brand: topBrand, timestamp: new Date() },
            { brand: topBrand, timestamp: new Date(Date.now() - 300000) }
          ]
        },
        userSegment: 'exploratory',
        uiPreference: { mode: 'brand', lastUpdated: new Date() }
      },
      {
        email: 'price@demo.com',
        name: 'Price User',
        behaviorData: {
          viewedProducts: products.slice(0, 3).map((p, i) => ({
            productId: p._id,
            timestamp: new Date(Date.now() - (3 - i) * 60000),
            viewDuration: 2000
          })),
          searchHistory: [
            { query: 'cheap laptop', timestamp: new Date() },
            { query: 'budget phone', timestamp: new Date(Date.now() - 300000) }
          ],
          priceFilterHistory: [
            { minPrice: 0, maxPrice: 100, timestamp: new Date() },
            { minPrice: 0, maxPrice: 200, timestamp: new Date(Date.now() - 300000) },
            { minPrice: 0, maxPrice: 150, timestamp: new Date(Date.now() - 600000) }
          ]
        },
        userSegment: 'exploratory',
        uiPreference: { mode: 'price', lastUpdated: new Date() }
      },
      {
        email: 'premium@demo.com',
        name: 'Premium User',
        behaviorData: {
          viewedProducts: (highPricedProducts.length >= 3 ? highPricedProducts : products).slice(0, 4).map((p, i) => ({
            productId: p._id,
            timestamp: new Date(Date.now() - (4 - i) * 60000),
            viewDuration: 4000
          })),
          searchHistory: [
            { query: 'premium laptop', timestamp: new Date() },
            { query: 'luxury watch', timestamp: new Date(Date.now() - 300000) }
          ]
        },
        userSegment: 'active',
        uiPreference: { mode: 'premium', lastUpdated: new Date() }
      },
      {
        email: 'interaction@demo.com',
        name: 'Interaction User',
        behaviorData: {
          viewedProducts: products.slice(0, 12).map((p, i) => ({
            productId: p._id,
            timestamp: new Date(Date.now() - (12 - i) * 60000),
            viewDuration: 3500
          })),
          cartActions: [
            { action: 'add', productId: products[0]._id, timestamp: new Date() },
            { action: 'add', productId: products[1]._id, timestamp: new Date(Date.now() - 300000) },
            { action: 'add', productId: products[2]._id, timestamp: new Date(Date.now() - 600000) }
          ],
          clickPatterns: [
            { clickType: 'wishlist-add', productId: products[3]._id, timestamp: new Date() },
            { clickType: 'wishlist-add', productId: products[4]._id, timestamp: new Date(Date.now() - 200000) }
          ]
        },
        userSegment: 'active',
        uiPreference: { mode: 'interaction', lastUpdated: new Date() }
      }
    ];

    console.log('Creating demo users...\n');
    console.log('═══════════════════════════════════════════\n');

    for (const userData of demoUsers) {
      // Delete if exists
      await User.findOneAndDelete({ email: userData.email });
      
      const user = new User({
        ...userData,
        passwordHash,
        role: 'user'
      });

      await user.save();
      console.log(`✅ Created: ${user.name}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Mode: ${user.uiPreference.mode.toUpperCase()}`);
      console.log(`   Views: ${user.behaviorData.viewedProducts.length}`);
      console.log(`   Password: Demo@123\n`);
    }

    console.log('═══════════════════════════════════════════');
    console.log('✅ All demo users created successfully!');
    console.log('═══════════════════════════════════════════\n');
    
    console.log('🎯 LOGIN CREDENTIALS (All passwords: Demo@123):\n');
    console.log('┌──────────────────────────────────────────────┐');
    console.log('│  EXPLORATION MODE (Default for new users)   │');
    console.log('│  exploration@demo.com / Demo@123             │');
    console.log('│  → Cyan theme, discovery layout             │');
    console.log('└──────────────────────────────────────────────┘\n');
    
    console.log('┌──────────────────────────────────────────────┐');
    console.log('│  BRAND MODE (Brand-loyal shoppers)          │');
    console.log('│  brand@demo.com / Demo@123                   │');
    console.log('│  → Purple theme, brand-focused layout       │');
    console.log('└──────────────────────────────────────────────┘\n');
    
    console.log('┌──────────────────────────────────────────────┐');
    console.log('│  PRICE MODE (Budget-conscious)               │');
    console.log('│  price@demo.com / Demo@123                   │');
    console.log('│  → Green theme, value-focused layout        │');
    console.log('└──────────────────────────────────────────────┘\n');
    
    console.log('┌──────────────────────────────────────────────┐');
    console.log('│  PREMIUM MODE (Luxury shoppers)              │');
    console.log('│  premium@demo.com / Demo@123                 │');
    console.log('│  → Dark elegant theme, exclusive layout     │');
    console.log('└──────────────────────────────────────────────┘\n');
    
    console.log('┌──────────────────────────────────────────────┐');
    console.log('│  INTERACTION MODE (Highly engaged)           │');
    console.log('│  interaction@demo.com / Demo@123             │');
    console.log('│  → Vibrant purple, dense quick-view layout  │');
    console.log('└──────────────────────────────────────────────┘\n');
    
    console.log('🚀 NEXT STEPS:');
    console.log('1. Start your application (if not running):');
    console.log('   cd server && npm run dev');
    console.log('   cd client && npm run dev');
    console.log('');
    console.log('2. Open: http://localhost:5173');
    console.log('');
    console.log('3. Login with different demo users to see different UIs!');
    console.log('');
    console.log('4. Check DEMO_GUIDE.md for full demo instructions\n');

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createDemoUsers();


