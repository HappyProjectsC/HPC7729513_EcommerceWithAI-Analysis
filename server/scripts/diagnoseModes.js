import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Offer from '../src/models/Offer.js';
import dotenv from 'dotenv';

dotenv.config();

async function diagnoseModes() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    const users = await User.find({ role: { $ne: 'admin' } })
      .select('email name userSegment uiPreference behaviorData')
      .populate('behaviorData.viewedProducts.productId')
      .lean();

    if (users.length === 0) {
      console.log('❌ No users found (excluding admins)\n');
      await mongoose.disconnect();
      return;
    }

    const activeOffers = await Offer.find({
      active: true,
      validFrom: { $lte: new Date() },
      validTo: { $gte: new Date() },
    }).lean();

    console.log('═══════════════════════════════════════════');
    console.log('🔍 PERSONALIZATION MODE DIAGNOSIS');
    console.log('═══════════════════════════════════════════\n');
    console.log(`Total users: ${users.length}`);
    console.log(`Active offers: ${activeOffers.length}\n`);

    users.forEach((user, index) => {
      console.log(`\n${'='.repeat(60)}`);
      console.log(`USER ${index + 1}: ${user.name} (${user.email})`);
      console.log('='.repeat(60));
      
      const currentMode = user.uiPreference?.mode || 'none';
      const segment = user.userSegment || 'guest';
      
      console.log(`\n📊 Current State:`);
      console.log(`   Mode: ${currentMode.toUpperCase()}`);
      console.log(`   Segment: ${segment}`);
      
      const behaviorData = user.behaviorData || {};
      const viewedProducts = behaviorData.viewedProducts || [];
      const searchHistory = behaviorData.searchHistory || [];
      const priceFilterHistory = behaviorData.priceFilterHistory || [];
      const brandFilterHistory = behaviorData.brandFilterHistory || [];
      const cartActions = behaviorData.cartActions || [];
      const orders = behaviorData.orders || [];
      
      console.log(`\n📈 Behavior Data:`);
      console.log(`   Viewed products: ${viewedProducts.length}`);
      console.log(`   Search history: ${searchHistory.length}`);
      console.log(`   Price filters: ${priceFilterHistory.length}`);
      console.log(`   Brand filters: ${brandFilterHistory.length}`);
      console.log(`   Cart actions: ${cartActions.length}`);
      console.log(`   Orders: ${orders.length}`);
      
      // Analyze why this mode was selected
      console.log(`\n🎯 Mode Triggers Analysis:\n`);
      
      // Check PREMIUM triggers
      const premiumKeywords = ['premium', 'luxury', 'exclusive', 'designer', 'high-end', 'elite'];
      const recentSearches = searchHistory.slice(-10);
      const premiumSearches = recentSearches.filter(s =>
        premiumKeywords.some(kw => s.query?.toLowerCase().includes(kw))
      );
      const highPricedViews = viewedProducts.filter(vp =>
        vp.productId?.price >= 200
      );
      
      const premiumScore = premiumSearches.length + (highPricedViews.length >= 3 ? 5 : 0);
      console.log(`   PREMIUM MODE: ${premiumScore > 0 ? '✅' : '❌'}`);
      if (premiumScore > 0) {
        console.log(`     - Premium searches: ${premiumSearches.length}`);
        premiumSearches.forEach(s => console.log(`       * "${s.query}"`));
        console.log(`     - High-priced views (≥$200): ${highPricedViews.length}`);
        if (highPricedViews.length > 0) {
          highPricedViews.slice(0, 3).forEach(v => {
            console.log(`       * ${v.productId?.title || 'Unknown'} - $${v.productId?.price}`);
          });
        }
      }
      
      // Check OFFER triggers
      const dealKeywords = ['deal', 'offer', 'discount', 'sale', 'bargain', 'clearance'];
      const dealSearches = recentSearches.filter(s =>
        dealKeywords.some(kw => s.query?.toLowerCase().includes(kw))
      );
      const viewedDiscountedProducts = viewedProducts.filter(vp =>
        vp.productId?.offerId
      );
      
      const offerScore = (activeOffers.length > 0 ? 1 : 0) * (dealSearches.length + viewedDiscountedProducts.length);
      console.log(`   OFFER MODE: ${offerScore > 0 ? '✅' : '❌'}`);
      if (offerScore > 0 || activeOffers.length > 0) {
        console.log(`     - Active offers in DB: ${activeOffers.length}`);
        console.log(`     - Deal searches: ${dealSearches.length}`);
        console.log(`     - Viewed discounted products: ${viewedDiscountedProducts.length}`);
      } else if (activeOffers.length === 0) {
        console.log(`     - ⚠️ No active offers in database`);
      }
      
      // Check BRAND triggers
      const brandViews = {};
      viewedProducts.forEach(vp => {
        const brand = vp.productId?.brand;
        if (brand) {
          if (!brandViews[brand]) {
            brandViews[brand] = { count: 0, dwellTime: 0 };
          }
          brandViews[brand].count++;
          brandViews[brand].dwellTime += vp.viewDuration || 0;
        }
      });
      const topBrand = Object.entries(brandViews).find(([, b]) =>
        b.count >= 3 && b.dwellTime >= 10000
      );
      
      const brandScore = topBrand ? 5 : (brandFilterHistory.length >= 2 ? 3 : 0);
      console.log(`   BRAND MODE: ${brandScore > 0 ? '✅' : '❌'}`);
      if (brandScore > 0) {
        if (topBrand) {
          console.log(`     - Top brand: ${topBrand[0]} (${topBrand[1].count} views, ${(topBrand[1].dwellTime/1000).toFixed(1)}s dwell)`);
        }
        console.log(`     - Brand filters used: ${brandFilterHistory.length}`);
      }
      
      // Check PRICE triggers
      const priceKeywords = ['price', 'cheap', 'budget', 'affordable', 'under'];
      const priceSearches = recentSearches.filter(s =>
        priceKeywords.some(kw => s.query?.toLowerCase().includes(kw))
      );
      
      const priceScore = priceSearches.length + (priceFilterHistory.length >= 2 ? 3 : 0);
      console.log(`   PRICE MODE: ${priceScore > 0 ? '✅' : '❌'}`);
      if (priceScore > 0) {
        console.log(`     - Price searches: ${priceSearches.length}`);
        console.log(`     - Price filters used: ${priceFilterHistory.length}`);
      }
      
      // Check INTERACTION triggers
      const totalDwellTime = viewedProducts.reduce((sum, vp) => sum + (vp.viewDuration || 0), 0);
      const avgDwellTime = viewedProducts.length > 0 ? totalDwellTime / viewedProducts.length : 0;
      
      const interactionScore = (viewedProducts.length >= 10 ? 5 : 0) + (avgDwellTime >= 3000 ? 3 : 0) + (cartActions.length >= 2 ? 3 : 0);
      console.log(`   INTERACTION MODE: ${interactionScore > 0 ? '✅' : '❌'}`);
      if (viewedProducts.length > 0 || cartActions.length > 0) {
        console.log(`     - Product views: ${viewedProducts.length}/10 required`);
        console.log(`     - Avg dwell time: ${(avgDwellTime/1000).toFixed(1)}s (need 3s+)`);
        console.log(`     - Cart actions: ${cartActions.length}/2 required`);
      }
      
      // Check EXPLORATION triggers
      const uniqueCategories = new Set(
        viewedProducts.map(vp => vp.productId?.category).filter(Boolean)
      );
      
      const explorationScore = uniqueCategories.size >= 3 && orders.length === 0 ? 5 : 0;
      console.log(`   EXPLORATION MODE: ${explorationScore > 0 || viewedProducts.length === 0 ? '✅' : '❌'}`);
      console.log(`     - Unique categories: ${uniqueCategories.size}/3 required`);
      console.log(`     - Orders: ${orders.length} (should be 0 for exploration)`);
      if (viewedProducts.length === 0) {
        console.log(`     - ⚠️ NEW USER (default mode)`);
      }
      
      // Predicted mode
      const scores = {
        premium: premiumScore,
        offer: offerScore,
        brand: brandScore,
        price: priceScore,
        interaction: interactionScore,
        exploration: explorationScore || (viewedProducts.length === 0 ? 10 : 0)
      };
      
      const predictedMode = Object.entries(scores).reduce((max, [mode, score]) =>
        score > max.score ? { mode, score } : max,
        { mode: 'exploration', score: 0 }
      );
      
      console.log(`\n🎲 Predicted Mode: ${predictedMode.mode.toUpperCase()}`);
      console.log(`   Score: ${predictedMode.score}`);
      
      if (predictedMode.mode !== currentMode && currentMode !== 'none') {
        console.log(`\n⚠️  MISMATCH DETECTED!`);
        console.log(`   Database says: ${currentMode.toUpperCase()}`);
        console.log(`   Should be: ${predictedMode.mode.toUpperCase()}`);
        console.log(`   Reason: Mode may be cached or cooldown active`);
      }
    });

    console.log(`\n${'═'.repeat(60)}`);
    console.log('SUMMARY');
    console.log('═'.repeat(60));
    
    const modeCount = {};
    users.forEach(u => {
      const mode = u.uiPreference?.mode || 'none';
      modeCount[mode] = (modeCount[mode] || 0) + 1;
    });
    
    console.log('\nMode Distribution:');
    Object.entries(modeCount).forEach(([mode, count]) => {
      const percentage = ((count / users.length) * 100).toFixed(1);
      console.log(`  ${mode}: ${count} users (${percentage}%)`);
    });
    
    // Diagnosis
    if (users.length > 1 && Object.keys(modeCount).length === 1) {
      const singleMode = Object.keys(modeCount)[0];
      console.log(`\n⚠️  WARNING: All users are in the same mode!`);
      console.log(`\n   Possible causes:`);
      console.log(`   1. Users were created by seed script with similar behavior`);
      console.log(`   2. Database has pre-populated behavior data`);
      console.log(`   3. All users match criteria for "${singleMode}" mode`);
      console.log(`\n   Solutions:`);
      console.log(`   • Reset users: npm run demo:reset`);
      console.log(`   • Create demo users: npm run demo:users`);
      console.log(`   • Clear browser cache and re-login`);
    } else {
      console.log(`\n✅ Users have varied modes - system is working correctly!`);
    }
    
    console.log('\n');
    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

diagnoseModes();


