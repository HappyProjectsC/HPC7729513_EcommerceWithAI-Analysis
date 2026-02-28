import mongoose from 'mongoose';
import Offer from '../src/models/Offer.js';
import Product from '../src/models/Product.js';
import dotenv from 'dotenv';

dotenv.config();

async function createTestOffers() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    // Delete existing test offers
    const deletedCount = await Offer.deleteMany({ name: /Test Offer/ });
    if (deletedCount.deletedCount > 0) {
      console.log(`🗑️  Deleted ${deletedCount.deletedCount} existing test offers\n`);
    }

    const products = await Product.find().limit(20).lean();
    if (products.length === 0) {
      console.error('❌ No products found in database.');
      console.error('   Please run: npm run seed');
      await mongoose.disconnect();
      process.exit(1);
    }

    console.log(`Found ${products.length} products in database\n`);

    // Get unique brands and categories
    const brands = [...new Set(products.map(p => p.brand))];
    const categories = [...new Set(products.map(p => p.category))];

    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const offers = [
      {
        name: 'Test Offer - Brand Deal',
        description: `Special discount on ${brands[0]} products`,
        type: 'brand',
        targetBrand: brands[0],
        active: true,
        validFrom: now,
        validTo: nextWeek,
        discount: 15
      },
      {
        name: 'Test Offer - Category Sale',
        description: `${categories[0]} category-wide sale`,
        type: 'category',
        targetCategory: categories[0],
        active: true,
        validFrom: now,
        validTo: nextWeek,
        discount: 20
      },
      {
        name: 'Test Offer - Premium Segment',
        description: 'Special discount on premium products',
        type: 'priceSegment',
        targetPriceSegment: 'premium',
        active: true,
        validFrom: now,
        validTo: nextWeek,
        discount: 25
      },
      {
        name: 'Test Offer - Budget Segment',
        description: 'Great deals on budget-friendly products',
        type: 'priceSegment',
        targetPriceSegment: 'budget',
        active: true,
        validFrom: now,
        validTo: nextWeek,
        discount: 30
      }
    ];

    console.log('Creating test offers...\n');
    console.log('═══════════════════════════════════════════\n');

    const createdOffers = [];
    for (const offerData of offers) {
      const offer = new Offer(offerData);
      await offer.save();
      createdOffers.push(offer);
      
      console.log(`✅ Created: ${offer.name}`);
      console.log(`   Type: ${offer.type}`);
      console.log(`   Discount: ${offer.discount}%`);
      console.log(`   Valid until: ${offer.validTo.toLocaleDateString()}`);
      
      if (offer.type === 'brand') {
        console.log(`   Brand: ${offer.targetBrand}`);
      } else if (offer.type === 'category') {
        console.log(`   Category: ${offer.targetCategory}`);
      } else if (offer.type === 'priceSegment') {
        console.log(`   Price Segment: ${offer.targetPriceSegment}`);
      }
      console.log('');
    }

    console.log('═══════════════════════════════════════════');
    console.log('═══════════════════════════════════════════\n');
    console.log('✅ Test offers created successfully!');
    console.log('═══════════════════════════════════════════\n');
    
    console.log('🎯 OFFER MODE is now triggerable!\n');
    console.log('To trigger OFFER MODE:');
    console.log('1. Login to your app');
    console.log('2. Search for "deal", "offer", or "discount"');
    console.log('3. OR view 2+ products with discount badges');
    console.log('4. Refresh the page');
    console.log('5. UI should switch to OFFER MODE (red/orange theme)\n');
    
    console.log('To create an OFFER demo user:');
    console.log('  node scripts/createOfferDemoUser.js\n');

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createTestOffers();


