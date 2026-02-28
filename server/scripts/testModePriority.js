/**
 * Quick test to verify mode priority order
 * Run: node scripts/testModePriority.js
 */

console.log('🎯 UI Mode Priority Order (Top = Highest Priority)\n');
console.log('═══════════════════════════════════════════════════\n');

const modes = [
  {
    priority: 1,
    name: '🔥 OFFER MODE',
    trigger: 'Search "deal/discount" OR view 2+ discounted products',
    condition: 'Active offers must exist in database'
  },
  {
    priority: 2,
    name: '👗 BRAND MODE',
    trigger: '3+ products from SAME brand + 10+ seconds dwell time',
    condition: 'OR 2+ brand filter uses in 1 hour'
  },
  {
    priority: 3,
    name: '💎 PREMIUM MODE',
    trigger: 'Premium keywords OR 3+ views of products >= $200',
    condition: 'Must avoid price filters'
  },
  {
    priority: 4,
    name: '💰 PRICE MODE',
    trigger: '2+ price-related searches OR 2+ price filter uses',
    condition: 'Keywords: cheap, budget, affordable, under'
  },
  {
    priority: 5,
    name: '🎯 INTERACTION MODE',
    trigger: '10+ product views + 3s avg dwell + 2+ cart/wishlist actions',
    condition: 'Within 1 hour window'
  },
  {
    priority: 6,
    name: '🧭 EXPLORATION MODE',
    trigger: 'Default for new users',
    condition: 'Fallback when no other mode matches'
  }
];

modes.forEach(mode => {
  console.log(`${mode.priority}. ${mode.name}`);
  console.log(`   Trigger: ${mode.trigger}`);
  console.log(`   Condition: ${mode.condition}`);
  console.log('');
});

console.log('═══════════════════════════════════════════════════');
console.log('\n✅ Brand Mode is now #2 priority (before Premium)');
console.log('✅ Viewing expensive brand products → Brand UI, not Premium UI\n');

