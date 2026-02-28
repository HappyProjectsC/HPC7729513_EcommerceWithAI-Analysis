import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Product from '../src/models/Product.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

/**
 * Database Seeding Script
 * 
 * This script populates the database with realistic ecommerce data including:
 * - 15+ product categories
 * - Products with varying counts per category
 * - Some products with brands, some without
 * - Realistic product names, descriptions, and pricing
 */

// Connection configuration
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce_v2';

// Category definitions with product counts
const CATEGORIES = {
  'Electronics': { productCount: 25, hasBrands: true },
  'Clothing': { productCount: 30, hasBrands: true },
  'Home & Kitchen': { productCount: 20, hasBrands: false },
  'Sports & Outdoors': { productCount: 18, hasBrands: true },
  'Books': { productCount: 15, hasBrands: false },
  'Beauty & Personal Care': { productCount: 22, hasBrands: true },
  'Toys & Games': { productCount: 12, hasBrands: false },
  'Automotive': { productCount: 16, hasBrands: true },
  'Health & Fitness': { productCount: 14, hasBrands: true },
  'Pet Supplies': { productCount: 10, hasBrands: false },
  'Office Supplies': { productCount: 8, hasBrands: false },
  'Garden & Tools': { productCount: 13, hasBrands: false },
  'Food & Beverages': { productCount: 11, hasBrands: true },
  'Baby Products': { productCount: 9, hasBrands: true },
  'Jewelry & Accessories': { productCount: 17, hasBrands: true },
};

// Brand pools for categories that use brands
const BRANDS = {
  'Electronics': ['Samsung', 'Apple', 'Sony', 'LG', 'Panasonic', 'Canon', 'Nikon'],
  'Clothing': ['Nike', 'Adidas', 'Levi\'s', 'Zara', 'H&M', 'Calvin Klein', 'Tommy Hilfiger'],
  'Sports & Outdoors': ['Nike', 'Adidas', 'Under Armour', 'The North Face', 'Columbia', 'Patagonia'],
  'Beauty & Personal Care': ['L\'Oreal', 'Maybelline', 'Nivea', 'Olay', 'Garnier', 'Neutrogena'],
  'Automotive': ['3M', 'Bosch', 'Michelin', 'Castrol', 'Mobil 1', 'Armor All'],
  'Health & Fitness': ['Fitbit', 'Garmin', 'Nike', 'Adidas', 'Under Armour', 'Reebok'],
  'Food & Beverages': ['Coca-Cola', 'Pepsi', 'Nestle', 'Kellogg\'s', 'Hershey\'s', 'Cadbury'],
  'Baby Products': ['Pampers', 'Huggies', 'Fisher-Price', 'Graco', 'Chicco', 'Philips Avent'],
  'Jewelry & Accessories': ['Tiffany & Co', 'Pandora', 'Swarovski', 'Fossil', 'Michael Kors', 'Coach'],
};

/**
 * Helper function to get a random item from an array
 */
const getRandomItem = (array) => array[Math.floor(Math.random() * array.length)];

/**
 * Helper function to get a random number between min and max (inclusive)
 */
const getRandomPrice = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

/**
 * Generate realistic product data for a category
 */
const generateProductsForCategory = (categoryName, config) => {
  const products = [];
  const { productCount, hasBrands } = config;
  const brands = hasBrands ? BRANDS[categoryName] : null;

  // Product templates for each category (realistic names and descriptions)
  const productTemplates = getProductTemplates(categoryName);

  for (let i = 0; i < productCount; i++) {
    const template = productTemplates[i % productTemplates.length];
    const brand = hasBrands ? getRandomItem(brands) : null;

    // Generate unique product by varying the template
    const variation = Math.floor(i / productTemplates.length);
    const title = variation > 0
      ? `${template.title} ${variation > 1 ? `- Variant ${variation}` : ''}`.trim()
      : template.title;

    const price = template.priceRange
      ? getRandomPrice(template.priceRange.min, template.priceRange.max)
      : template.basePrice;

    const originalPrice = template.hasDiscount
      ? Math.round(price * (1 + getRandomPrice(10, 30) / 100))
      : null;

    // Generate image path (will be replaced with actual images or requirements)
    const imageSlug = title.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const imagePath = `/images/products/${categoryName.toLowerCase().replace(/\s+/g, '-')}/${imageSlug}.jpg`;

    products.push({
      title,
      description: template.description,
      price,
      originalPrice,
      brand,
      category: categoryName,
      images: [imagePath],
      tags: template.tags || [],
      features: template.features || [],
      stock: getRandomPrice(0, 100),
      active: true,
    });
  }

  return products;
};

/**
 * Get product templates for a category
 * Returns array of product templates with realistic names, descriptions, and pricing
 */
const getProductTemplates = (categoryName) => {
  const templates = {
    'Electronics': [
      { title: 'Wireless Bluetooth Headphones', description: 'Premium noise-cancelling wireless headphones with 30-hour battery life and crystal-clear sound quality.', priceRange: { min: 2999, max: 8999 }, hasDiscount: true, tags: ['wireless', 'audio', 'bluetooth'], features: ['Noise Cancellation', '30h Battery', 'Quick Charge', 'Premium Sound'] },
      { title: 'Smart LED TV 55 Inch', description: 'Ultra HD 4K Smart TV with HDR support, voice control, and built-in streaming apps for the ultimate viewing experience.', priceRange: { min: 35000, max: 85000 }, hasDiscount: true, tags: ['smart-tv', '4k', 'hdr'], features: ['4K UHD', 'HDR10', 'Smart OS', 'Voice Control'] },
      { title: 'Smartphone 128GB', description: 'Latest generation smartphone with advanced camera system, fast processor, and all-day battery life.', priceRange: { min: 15000, max: 65000 }, hasDiscount: true, tags: ['smartphone', 'mobile'], features: ['128GB Storage', 'Triple Camera', 'Fast Charging', '5G Ready'] },
      { title: 'Laptop 15.6 Inch', description: 'High-performance laptop perfect for work and entertainment with fast SSD storage and long battery life.', priceRange: { min: 40000, max: 120000 }, hasDiscount: true, tags: ['laptop', 'computing'], features: ['15.6" Display', 'SSD Storage', 'Long Battery', 'Fast Processor'] },
      { title: 'Wireless Mouse', description: 'Ergonomic wireless mouse with precision tracking, long battery life, and comfortable design for extended use.', priceRange: { min: 499, max: 2999 }, hasDiscount: false, tags: ['mouse', 'wireless', 'accessories'], features: ['Wireless', 'Ergonomic', 'Precision Tracking', 'Long Battery'] },
      { title: 'Mechanical Keyboard', description: 'RGB backlit mechanical keyboard with customizable keys and premium switches for gaming and typing.', priceRange: { min: 2999, max: 8999 }, hasDiscount: true, tags: ['keyboard', 'mechanical', 'rgb'], features: ['Mechanical Switches', 'RGB Backlight', 'Customizable', 'Durable'] },
      { title: 'Portable Power Bank 20000mAh', description: 'High-capacity power bank with fast charging support for smartphones, tablets, and other devices.', priceRange: { min: 999, max: 2999 }, hasDiscount: false, tags: ['power-bank', 'charging'], features: ['20000mAh', 'Fast Charge', 'Multiple Ports', 'Portable'] },
      { title: 'Smart Watch', description: 'Feature-rich smartwatch with fitness tracking, heart rate monitor, and smartphone notifications.', priceRange: { min: 4999, max: 25000 }, hasDiscount: true, tags: ['smartwatch', 'fitness'], features: ['Fitness Tracking', 'Heart Rate', 'Notifications', 'Water Resistant'] },
      { title: 'Wireless Earbuds', description: 'True wireless earbuds with active noise cancellation and premium sound quality for music and calls.', priceRange: { min: 1999, max: 8999 }, hasDiscount: true, tags: ['earbuds', 'wireless', 'audio'], features: ['True Wireless', 'Noise Cancellation', 'Long Battery', 'Premium Sound'] },
      { title: '4K Action Camera', description: 'Compact 4K action camera perfect for capturing adventures with waterproof housing and image stabilization.', priceRange: { min: 8999, max: 25000 }, hasDiscount: true, tags: ['camera', 'action', '4k'], features: ['4K Video', 'Waterproof', 'Image Stabilization', 'Compact'] },
    ],
    'Clothing': [
      { title: 'Classic Denim Jeans', description: 'Comfortable and stylish denim jeans with perfect fit, made from premium cotton blend for durability.', priceRange: { min: 1299, max: 3999 }, hasDiscount: true, tags: ['jeans', 'denim', 'casual'], features: ['Premium Denim', 'Perfect Fit', 'Comfortable', 'Durable'] },
      { title: 'Cotton T-Shirt', description: 'Soft and breathable cotton t-shirt available in multiple colors, perfect for everyday wear.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['tshirt', 'cotton', 'casual'], features: ['100% Cotton', 'Breathable', 'Multiple Colors', 'Comfortable'] },
      { title: 'Running Shoes', description: 'Lightweight running shoes with cushioned sole and breathable mesh upper for optimal performance.', priceRange: { min: 2999, max: 8999 }, hasDiscount: true, tags: ['shoes', 'running', 'sports'], features: ['Lightweight', 'Cushioned', 'Breathable', 'Durable'] },
      { title: 'Winter Jacket', description: 'Warm and waterproof winter jacket with insulated lining, perfect for cold weather protection.', priceRange: { min: 2999, max: 8999 }, hasDiscount: true, tags: ['jacket', 'winter', 'warm'], features: ['Waterproof', 'Insulated', 'Warm', 'Durable'] },
      { title: 'Formal Dress Shirt', description: 'Elegant formal dress shirt with crisp collar and premium fabric, perfect for business and formal occasions.', priceRange: { min: 999, max: 3999 }, hasDiscount: false, tags: ['shirt', 'formal', 'business'], features: ['Premium Fabric', 'Crisp Collar', 'Formal', 'Comfortable'] },
      { title: 'Athletic Shorts', description: 'Moisture-wicking athletic shorts with comfortable fit, perfect for workouts and sports activities.', priceRange: { min: 699, max: 2499 }, hasDiscount: false, tags: ['shorts', 'athletic', 'sports'], features: ['Moisture-Wicking', 'Comfortable', 'Flexible', 'Durable'] },
      { title: 'Hooded Sweatshirt', description: 'Cozy hooded sweatshirt with soft fabric and adjustable hood, perfect for casual wear.', priceRange: { min: 1299, max: 3999 }, hasDiscount: true, tags: ['sweatshirt', 'hoodie', 'casual'], features: ['Soft Fabric', 'Adjustable Hood', 'Cozy', 'Comfortable'] },
      { title: 'Leather Belt', description: 'Genuine leather belt with classic buckle design, available in multiple sizes and colors.', priceRange: { min: 599, max: 1999 }, hasDiscount: false, tags: ['belt', 'leather', 'accessories'], features: ['Genuine Leather', 'Classic Design', 'Multiple Sizes', 'Durable'] },
      { title: 'Summer Dress', description: 'Light and flowy summer dress with beautiful patterns, perfect for warm weather and casual outings.', priceRange: { min: 999, max: 3999 }, hasDiscount: true, tags: ['dress', 'summer', 'casual'], features: ['Light Fabric', 'Beautiful Patterns', 'Comfortable', 'Stylish'] },
      { title: 'Sports Socks Pack', description: 'Pack of comfortable sports socks with moisture-wicking technology and cushioned sole.', priceRange: { min: 299, max: 999 }, hasDiscount: false, tags: ['socks', 'sports', 'pack'], features: ['Moisture-Wicking', 'Cushioned', 'Comfortable', 'Pack of 3-6'] },
    ],
    'Home & Kitchen': [
      { title: 'Non-Stick Cookware Set', description: 'Complete cookware set with non-stick coating, includes pots, pans, and lids for versatile cooking.', priceRange: { min: 1999, max: 6999 }, hasDiscount: true, tags: ['cookware', 'kitchen', 'non-stick'], features: ['Non-Stick Coating', 'Complete Set', 'Durable', 'Easy Clean'] },
      { title: 'Coffee Maker', description: 'Programmable coffee maker with thermal carafe to keep coffee hot and fresh for hours.', priceRange: { min: 1999, max: 5999 }, hasDiscount: true, tags: ['coffee', 'appliance', 'kitchen'], features: ['Programmable', 'Thermal Carafe', 'Auto Shut-off', 'Easy Clean'] },
      { title: 'Bedding Set', description: 'Luxurious bedding set with soft cotton sheets, pillowcases, and duvet cover for comfortable sleep.', priceRange: { min: 1299, max: 4999 }, hasDiscount: true, tags: ['bedding', 'home', 'cotton'], features: ['100% Cotton', 'Soft', 'Complete Set', 'Machine Washable'] },
      { title: 'Dining Table Set', description: 'Modern dining table set with chairs, perfect for family meals and entertaining guests.', priceRange: { min: 8999, max: 29999 }, hasDiscount: true, tags: ['furniture', 'dining', 'table'], features: ['Modern Design', 'Complete Set', 'Durable', 'Easy Assembly'] },
      { title: 'Kitchen Knife Set', description: 'Professional-grade knife set with sharp blades and ergonomic handles for all your cooking needs.', priceRange: { min: 1999, max: 6999 }, hasDiscount: true, tags: ['knives', 'kitchen', 'cutlery'], features: ['Sharp Blades', 'Ergonomic Handles', 'Complete Set', 'Durable'] },
      { title: 'Vacuum Cleaner', description: 'Powerful vacuum cleaner with HEPA filter for effective cleaning and allergen removal.', priceRange: { min: 2999, max: 9999 }, hasDiscount: true, tags: ['vacuum', 'cleaning', 'home'], features: ['Powerful Suction', 'HEPA Filter', 'Lightweight', 'Easy Storage'] },
      { title: 'Air Fryer', description: 'Healthy cooking air fryer that uses hot air to cook food with less oil, perfect for crispy results.', priceRange: { min: 2999, max: 7999 }, hasDiscount: true, tags: ['air-fryer', 'kitchen', 'healthy'], features: ['Less Oil', 'Crispy Results', 'Easy to Use', 'Quick Cooking'] },
      { title: 'Storage Containers Set', description: 'Airtight storage containers set for keeping food fresh and organized in your kitchen.', priceRange: { min: 499, max: 1999 }, hasDiscount: false, tags: ['storage', 'containers', 'kitchen'], features: ['Airtight', 'Stackable', 'Dishwasher Safe', 'Multiple Sizes'] },
      { title: 'Curtains Set', description: 'Elegant curtains set with blackout lining to block light and add privacy to your home.', priceRange: { min: 999, max: 3999 }, hasDiscount: true, tags: ['curtains', 'home', 'decor'], features: ['Blackout Lining', 'Elegant Design', 'Privacy', 'Light Blocking'] },
      { title: 'Wall Clock', description: 'Modern wall clock with silent movement and elegant design, perfect for any room decoration.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['clock', 'decor', 'home'], features: ['Silent Movement', 'Modern Design', 'Easy to Read', 'Battery Operated'] },
    ],
    'Sports & Outdoors': [
      { title: 'Yoga Mat', description: 'Premium yoga mat with non-slip surface and comfortable cushioning for all yoga practices.', priceRange: { min: 499, max: 2999 }, hasDiscount: false, tags: ['yoga', 'fitness', 'mat'], features: ['Non-Slip', 'Comfortable', 'Portable', 'Durable'] },
      { title: 'Dumbbell Set', description: 'Adjustable dumbbell set for home workouts, perfect for strength training and muscle building.', priceRange: { min: 1999, max: 6999 }, hasDiscount: true, tags: ['dumbbells', 'fitness', 'weights'], features: ['Adjustable', 'Durable', 'Compact', 'Multiple Weights'] },
      { title: 'Camping Tent', description: 'Weather-resistant camping tent with easy setup, perfect for outdoor adventures and camping trips.', priceRange: { min: 2999, max: 9999 }, hasDiscount: true, tags: ['tent', 'camping', 'outdoor'], features: ['Weather Resistant', 'Easy Setup', 'Spacious', 'Portable'] },
      { title: 'Hiking Backpack', description: 'Durable hiking backpack with multiple compartments and comfortable straps for long hikes.', priceRange: { min: 1999, max: 5999 }, hasDiscount: true, tags: ['backpack', 'hiking', 'outdoor'], features: ['Multiple Compartments', 'Comfortable Straps', 'Durable', 'Water Resistant'] },
      { title: 'Bicycle', description: 'Lightweight bicycle with gears and comfortable seat, perfect for commuting and recreational cycling.', priceRange: { min: 8999, max: 29999 }, hasDiscount: true, tags: ['bicycle', 'cycling', 'transport'], features: ['Lightweight', 'Multiple Gears', 'Comfortable', 'Durable'] },
      { title: 'Tennis Racket', description: 'Professional tennis racket with balanced weight and comfortable grip for optimal performance.', priceRange: { min: 1999, max: 6999 }, hasDiscount: true, tags: ['tennis', 'sports', 'racket'], features: ['Balanced Weight', 'Comfortable Grip', 'Professional', 'Durable'] },
      { title: 'Football', description: 'Official size football with durable construction and excellent grip for all playing conditions.', priceRange: { min: 499, max: 1999 }, hasDiscount: false, tags: ['football', 'sports', 'ball'], features: ['Official Size', 'Durable', 'Excellent Grip', 'All Weather'] },
      { title: 'Fitness Tracker', description: 'Advanced fitness tracker with heart rate monitor, step counter, and sleep tracking features.', priceRange: { min: 1999, max: 5999 }, hasDiscount: true, tags: ['fitness-tracker', 'wearable', 'health'], features: ['Heart Rate Monitor', 'Step Counter', 'Sleep Tracking', 'Water Resistant'] },
      { title: 'Resistance Bands Set', description: 'Set of resistance bands with different resistance levels for full-body workouts at home.', priceRange: { min: 499, max: 1999 }, hasDiscount: false, tags: ['resistance-bands', 'fitness', 'workout'], features: ['Multiple Resistance Levels', 'Portable', 'Versatile', 'Durable'] },
    ],
    'Books': [
      { title: 'Fiction Novel', description: 'Engaging fiction novel with compelling storyline and well-developed characters for an immersive reading experience.', priceRange: { min: 299, max: 899 }, hasDiscount: false, tags: ['fiction', 'novel', 'literature'], features: ['Engaging Story', 'Well Written', 'Paperback', 'Popular Author'] },
      { title: 'Self-Help Book', description: 'Inspirational self-help book with practical advice and strategies for personal growth and development.', priceRange: { min: 399, max: 1299 }, hasDiscount: true, tags: ['self-help', 'motivation', 'personal-growth'], features: ['Practical Advice', 'Inspirational', 'Easy to Read', 'Actionable Steps'] },
      { title: 'Cookbook', description: 'Comprehensive cookbook with delicious recipes, cooking tips, and beautiful food photography.', priceRange: { min: 599, max: 1999 }, hasDiscount: true, tags: ['cookbook', 'recipes', 'cooking'], features: ['Delicious Recipes', 'Cooking Tips', 'Beautiful Photos', 'Easy to Follow'] },
      { title: 'Children\'s Storybook', description: 'Colorful children\'s storybook with engaging illustrations and fun stories for young readers.', priceRange: { min: 199, max: 699 }, hasDiscount: false, tags: ['children', 'storybook', 'illustrated'], features: ['Colorful Illustrations', 'Engaging Stories', 'Age Appropriate', 'Hardcover'] },
      { title: 'Biography', description: 'Fascinating biography detailing the life and achievements of a remarkable individual.', priceRange: { min: 499, max: 1499 }, hasDiscount: true, tags: ['biography', 'non-fiction', 'history'], features: ['Well Researched', 'Fascinating Story', 'Detailed', 'Inspirational'] },
      { title: 'Science Textbook', description: 'Comprehensive science textbook with clear explanations, diagrams, and practice exercises.', priceRange: { min: 699, max: 2499 }, hasDiscount: false, tags: ['textbook', 'science', 'education'], features: ['Clear Explanations', 'Diagrams', 'Practice Exercises', 'Comprehensive'] },
      { title: 'Mystery Thriller', description: 'Gripping mystery thriller with unexpected twists and turns that will keep you on the edge of your seat.', priceRange: { min: 399, max: 999 }, hasDiscount: true, tags: ['mystery', 'thriller', 'suspense'], features: ['Gripping Plot', 'Unexpected Twists', 'Suspenseful', 'Page Turner'] },
      { title: 'Poetry Collection', description: 'Beautiful collection of poems exploring themes of love, nature, and human experience.', priceRange: { min: 299, max: 799 }, hasDiscount: false, tags: ['poetry', 'literature', 'collection'], features: ['Beautiful Language', 'Thought Provoking', 'Emotional', 'Well Crafted'] },
    ],
    'Beauty & Personal Care': [
      { title: 'Moisturizing Face Cream', description: 'Hydrating face cream with natural ingredients to nourish and protect your skin daily.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['skincare', 'face-cream', 'moisturizer'], features: ['Natural Ingredients', 'Hydrating', 'Daily Use', 'Suitable for All Skin'] },
      { title: 'Shampoo & Conditioner Set', description: 'Hair care set with nourishing shampoo and conditioner for healthy, shiny hair.', priceRange: { min: 299, max: 1299 }, hasDiscount: true, tags: ['haircare', 'shampoo', 'conditioner'], features: ['Nourishing', 'Shiny Hair', 'Complete Set', 'Suitable for All Hair Types'] },
      { title: 'Lipstick Set', description: 'Premium lipstick set with multiple shades, long-lasting formula, and smooth application.', priceRange: { min: 599, max: 2499 }, hasDiscount: true, tags: ['makeup', 'lipstick', 'cosmetics'], features: ['Multiple Shades', 'Long Lasting', 'Smooth Application', 'Premium Quality'] },
      { title: 'Electric Toothbrush', description: 'Advanced electric toothbrush with multiple cleaning modes and timer for optimal oral hygiene.', priceRange: { min: 1299, max: 4999 }, hasDiscount: true, tags: ['oral-care', 'toothbrush', 'electric'], features: ['Multiple Modes', 'Timer', 'Rechargeable', 'Effective Cleaning'] },
      { title: 'Face Cleanser', description: 'Gentle face cleanser that removes dirt and makeup while keeping your skin soft and refreshed.', priceRange: { min: 299, max: 999 }, hasDiscount: false, tags: ['skincare', 'cleanser', 'face-wash'], features: ['Gentle', 'Removes Makeup', 'Refreshing', 'Suitable for Daily Use'] },
      { title: 'Perfume', description: 'Elegant perfume with captivating fragrance that lasts all day, perfect for special occasions.', priceRange: { min: 999, max: 4999 }, hasDiscount: true, tags: ['perfume', 'fragrance', 'luxury'], features: ['Long Lasting', 'Captivating Fragrance', 'Elegant', 'Premium Quality'] },
      { title: 'Hair Straightener', description: 'Professional hair straightener with ceramic plates and temperature control for smooth, straight hair.', priceRange: { min: 999, max: 3999 }, hasDiscount: true, tags: ['hair-styling', 'straightener', 'tools'], features: ['Ceramic Plates', 'Temperature Control', 'Fast Heating', 'Smooth Results'] },
      { title: 'Sunscreen Lotion', description: 'Broad spectrum sunscreen lotion with SPF protection to shield your skin from harmful UV rays.', priceRange: { min: 399, max: 1299 }, hasDiscount: false, tags: ['skincare', 'sunscreen', 'protection'], features: ['Broad Spectrum', 'SPF Protection', 'Water Resistant', 'Non-Greasy'] },
    ],
    'Toys & Games': [
      { title: 'Building Blocks Set', description: 'Colorful building blocks set that encourages creativity and develops fine motor skills in children.', priceRange: { min: 499, max: 1999 }, hasDiscount: false, tags: ['toys', 'building-blocks', 'educational'], features: ['Colorful', 'Creative Play', 'Educational', 'Safe Materials'] },
      { title: 'Board Game', description: 'Fun family board game with engaging gameplay that brings everyone together for hours of entertainment.', priceRange: { min: 599, max: 2499 }, hasDiscount: true, tags: ['games', 'board-game', 'family'], features: ['Family Fun', 'Engaging', 'Multiple Players', 'Quality Components'] },
      { title: 'Remote Control Car', description: 'Fast remote control car with responsive controls and durable construction for outdoor fun.', priceRange: { min: 999, max: 3999 }, hasDiscount: true, tags: ['toys', 'rc-car', 'remote-control'], features: ['Fast Speed', 'Responsive Controls', 'Durable', 'Rechargeable'] },
      { title: 'Puzzle Set', description: 'Challenging puzzle set with beautiful images and varying difficulty levels for all ages.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['puzzles', 'games', 'educational'], features: ['Challenging', 'Beautiful Images', 'Multiple Difficulty Levels', 'Quality Pieces'] },
      { title: 'Action Figure', description: 'Detailed action figure with multiple points of articulation and accessories for imaginative play.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['toys', 'action-figure', 'collectible'], features: ['Detailed', 'Articulated', 'Accessories Included', 'Durable'] },
      { title: 'Educational Toy', description: 'Interactive educational toy that makes learning fun with lights, sounds, and engaging activities.', priceRange: { min: 699, max: 2999 }, hasDiscount: true, tags: ['toys', 'educational', 'interactive'], features: ['Interactive', 'Educational', 'Lights & Sounds', 'Engaging'] },
    ],
    'Automotive': [
      { title: 'Car Phone Mount', description: 'Secure car phone mount with adjustable grip and 360-degree rotation for safe navigation.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['car-accessories', 'phone-mount', 'safety'], features: ['Secure Grip', 'Adjustable', '360° Rotation', 'Easy Installation'] },
      { title: 'Car Floor Mats', description: 'Durable car floor mats that protect your vehicle interior from dirt, mud, and wear.', priceRange: { min: 999, max: 3999 }, hasDiscount: true, tags: ['car-accessories', 'floor-mats', 'protection'], features: ['Durable', 'Protective', 'Easy to Clean', 'Perfect Fit'] },
      { title: 'Car Air Freshener', description: 'Long-lasting car air freshener with pleasant fragrance to keep your vehicle smelling fresh.', priceRange: { min: 99, max: 499 }, hasDiscount: false, tags: ['car-accessories', 'air-freshener'], features: ['Long Lasting', 'Pleasant Fragrance', 'Easy to Use', 'Multiple Scents'] },
      { title: 'Jump Starter', description: 'Portable car jump starter with built-in battery to start your vehicle without another car.', priceRange: { min: 2999, max: 8999 }, hasDiscount: true, tags: ['car-accessories', 'jump-starter', 'emergency'], features: ['Portable', 'Powerful', 'Rechargeable', 'Emergency Use'] },
      { title: 'Car Charger', description: 'Fast charging car charger with multiple USB ports for charging phones and other devices on the go.', priceRange: { min: 299, max: 999 }, hasDiscount: false, tags: ['car-accessories', 'charger', 'usb'], features: ['Fast Charging', 'Multiple Ports', 'Compatible', 'Durable'] },
      { title: 'Tire Pressure Gauge', description: 'Accurate digital tire pressure gauge to ensure optimal tire pressure for safety and fuel efficiency.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['car-accessories', 'tire-gauge', 'safety'], features: ['Digital Display', 'Accurate', 'Easy to Use', 'Portable'] },
    ],
    'Health & Fitness': [
      { title: 'Protein Powder', description: 'High-quality protein powder with essential amino acids for muscle recovery and growth.', priceRange: { min: 1299, max: 3999 }, hasDiscount: true, tags: ['nutrition', 'protein', 'fitness'], features: ['High Protein', 'Essential Amino Acids', 'Muscle Recovery', 'Easy to Mix'] },
      { title: 'Resistance Bands', description: 'Set of resistance bands with different resistance levels for versatile home workouts.', priceRange: { min: 499, max: 1999 }, hasDiscount: false, tags: ['fitness', 'resistance-bands', 'workout'], features: ['Multiple Resistance Levels', 'Portable', 'Versatile', 'Durable'] },
      { title: 'Foam Roller', description: 'Therapeutic foam roller for muscle recovery, flexibility, and relieving muscle tension.', priceRange: { min: 499, max: 1999 }, hasDiscount: false, tags: ['fitness', 'recovery', 'massage'], features: ['Muscle Recovery', 'Flexibility', 'Tension Relief', 'Durable'] },
      { title: 'Water Bottle', description: 'Insulated water bottle that keeps drinks cold or hot for hours, perfect for workouts and daily use.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['hydration', 'water-bottle', 'fitness'], features: ['Insulated', 'Keeps Temperature', 'Leak Proof', 'Durable'] },
      { title: 'Yoga Block', description: 'Supportive yoga block made from eco-friendly materials to enhance your yoga practice.', priceRange: { min: 299, max: 999 }, hasDiscount: false, tags: ['yoga', 'fitness', 'accessories'], features: ['Supportive', 'Eco-Friendly', 'Lightweight', 'Durable'] },
    ],
    'Pet Supplies': [
      { title: 'Dog Food', description: 'Nutritious dog food with high-quality ingredients to keep your pet healthy and energetic.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['pet-food', 'dog', 'nutrition'], features: ['Nutritious', 'High Quality', 'Complete Nutrition', 'Multiple Sizes'] },
      { title: 'Cat Litter', description: 'Clumping cat litter with odor control to keep your home fresh and your cat comfortable.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['cat', 'litter', 'pet-care'], features: ['Clumping', 'Odor Control', 'Absorbent', 'Easy to Clean'] },
      { title: 'Pet Leash', description: 'Durable pet leash with comfortable handle and strong construction for safe walks.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['pet-accessories', 'leash', 'dog'], features: ['Durable', 'Comfortable Handle', 'Strong', 'Multiple Sizes'] },
      { title: 'Pet Bed', description: 'Comfortable pet bed with soft cushioning and washable cover for your pet\'s comfort.', priceRange: { min: 999, max: 3999 }, hasDiscount: true, tags: ['pet-accessories', 'bed', 'comfort'], features: ['Soft Cushioning', 'Washable Cover', 'Comfortable', 'Multiple Sizes'] },
      { title: 'Pet Toys', description: 'Interactive pet toys that keep your pet entertained and promote physical activity.', priceRange: { min: 199, max: 999 }, hasDiscount: false, tags: ['pet-toys', 'entertainment'], features: ['Interactive', 'Entertaining', 'Durable', 'Safe Materials'] },
    ],
    'Office Supplies': [
      { title: 'Notebook Set', description: 'Set of quality notebooks with ruled pages, perfect for taking notes and journaling.', priceRange: { min: 199, max: 799 }, hasDiscount: false, tags: ['notebooks', 'stationery', 'writing'], features: ['Ruled Pages', 'Quality Paper', 'Multiple Sizes', 'Set of 3-5'] },
      { title: 'Pen Set', description: 'Premium pen set with smooth writing and comfortable grip for professional and personal use.', priceRange: { min: 299, max: 1299 }, hasDiscount: true, tags: ['pens', 'stationery', 'writing'], features: ['Smooth Writing', 'Comfortable Grip', 'Multiple Colors', 'Quality Ink'] },
      { title: 'Desk Organizer', description: 'Functional desk organizer with multiple compartments to keep your workspace tidy and organized.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['organizer', 'desk', 'storage'], features: ['Multiple Compartments', 'Functional', 'Durable', 'Organized'] },
      { title: 'Stapler', description: 'Heavy-duty stapler with smooth operation and jam-resistant design for office use.', priceRange: { min: 299, max: 999 }, hasDiscount: false, tags: ['stapler', 'office', 'tools'], features: ['Heavy Duty', 'Smooth Operation', 'Jam Resistant', 'Durable'] },
      { title: 'File Folder Set', description: 'Set of file folders with tabs and labels for organizing documents and paperwork.', priceRange: { min: 199, max: 799 }, hasDiscount: false, tags: ['folders', 'organization', 'files'], features: ['Tabbed', 'Labeled', 'Durable', 'Set of 10-20'] },
    ],
    'Garden & Tools': [
      { title: 'Garden Shovel', description: 'Sturdy garden shovel with ergonomic handle for digging, planting, and garden maintenance.', priceRange: { min: 499, max: 1999 }, hasDiscount: false, tags: ['garden-tools', 'shovel', 'digging'], features: ['Sturdy', 'Ergonomic Handle', 'Durable', 'Versatile'] },
      { title: 'Pruning Shears', description: 'Sharp pruning shears with comfortable grip for trimming plants and maintaining your garden.', priceRange: { min: 399, max: 1499 }, hasDiscount: false, tags: ['garden-tools', 'pruning', 'cutting'], features: ['Sharp Blades', 'Comfortable Grip', 'Precise Cutting', 'Durable'] },
      { title: 'Garden Hose', description: 'Flexible garden hose with kink-resistant design and adjustable nozzle for watering plants.', priceRange: { min: 699, max: 2499 }, hasDiscount: true, tags: ['garden-tools', 'hose', 'watering'], features: ['Kink Resistant', 'Flexible', 'Adjustable Nozzle', 'Durable'] },
      { title: 'Plant Pots Set', description: 'Set of decorative plant pots with drainage holes for indoor and outdoor plants.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['garden-accessories', 'pots', 'planters'], features: ['Decorative', 'Drainage Holes', 'Multiple Sizes', 'Set of 3-6'] },
      { title: 'Garden Gloves', description: 'Protective garden gloves with reinforced palms for comfortable and safe gardening work.', priceRange: { min: 199, max: 799 }, hasDiscount: false, tags: ['garden-accessories', 'gloves', 'protection'], features: ['Protective', 'Reinforced Palms', 'Comfortable', 'Durable'] },
    ],
    'Food & Beverages': [
      { title: 'Organic Coffee Beans', description: 'Premium organic coffee beans with rich flavor and aroma, perfect for coffee enthusiasts.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['coffee', 'organic', 'beverages'], features: ['Organic', 'Rich Flavor', 'Premium Quality', 'Fresh Roasted'] },
      { title: 'Gourmet Chocolate Box', description: 'Luxurious chocolate box with assorted flavors and premium ingredients for a delightful treat.', priceRange: { min: 599, max: 2499 }, hasDiscount: true, tags: ['chocolate', 'gourmet', 'snacks'], features: ['Assorted Flavors', 'Premium Ingredients', 'Luxurious', 'Gift Ready'] },
      { title: 'Honey Jar', description: 'Pure natural honey with rich taste and health benefits, sourced from trusted beekeepers.', priceRange: { min: 299, max: 1299 }, hasDiscount: false, tags: ['honey', 'natural', 'organic'], features: ['Pure Natural', 'Rich Taste', 'Health Benefits', 'Trusted Source'] },
      { title: 'Tea Collection', description: 'Premium tea collection with various flavors including green, black, and herbal teas.', priceRange: { min: 399, max: 1499 }, hasDiscount: true, tags: ['tea', 'beverages', 'collection'], features: ['Various Flavors', 'Premium Quality', 'Collection Set', 'Health Benefits'] },
    ],
    'Baby Products': [
      { title: 'Baby Diapers', description: 'Soft and absorbent baby diapers with leak protection to keep your baby dry and comfortable.', priceRange: { min: 499, max: 1999 }, hasDiscount: true, tags: ['diapers', 'baby-care', 'essentials'], features: ['Soft', 'Absorbent', 'Leak Protection', 'Comfortable'] },
      { title: 'Baby Stroller', description: 'Lightweight and foldable baby stroller with safety features and comfortable seating for your little one.', priceRange: { min: 3999, max: 12999 }, hasDiscount: true, tags: ['stroller', 'baby-gear', 'transport'], features: ['Lightweight', 'Foldable', 'Safety Features', 'Comfortable'] },
      { title: 'Baby Bottle Set', description: 'BPA-free baby bottle set with anti-colic design for comfortable feeding and easy cleaning.', priceRange: { min: 699, max: 2499 }, hasDiscount: true, tags: ['bottles', 'baby-feeding', 'bpa-free'], features: ['BPA-Free', 'Anti-Colic', 'Easy Cleaning', 'Complete Set'] },
      { title: 'Baby Clothes Set', description: 'Soft and comfortable baby clothes set made from gentle fabrics suitable for sensitive skin.', priceRange: { min: 599, max: 1999 }, hasDiscount: true, tags: ['baby-clothes', 'clothing', 'soft'], features: ['Soft Fabric', 'Comfortable', 'Gentle on Skin', 'Complete Set'] },
    ],
    'Jewelry & Accessories': [
      { title: 'Silver Necklace', description: 'Elegant silver necklace with beautiful design, perfect for special occasions and daily wear.', priceRange: { min: 1999, max: 8999 }, hasDiscount: true, tags: ['jewelry', 'necklace', 'silver'], features: ['Elegant Design', 'Silver', 'Versatile', 'Gift Ready'] },
      { title: 'Leather Watch', description: 'Classic leather watch with precise movement and timeless design for men and women.', priceRange: { min: 2999, max: 14999 }, hasDiscount: true, tags: ['watch', 'accessories', 'leather'], features: ['Precise Movement', 'Leather Strap', 'Timeless Design', 'Quality Craftsmanship'] },
      { title: 'Earrings Set', description: 'Beautiful earrings set with various designs, perfect for accessorizing and completing your look.', priceRange: { min: 499, max: 2999 }, hasDiscount: true, tags: ['jewelry', 'earrings', 'accessories'], features: ['Beautiful Designs', 'Multiple Styles', 'Quality Materials', 'Gift Ready'] },
      { title: 'Handbag', description: 'Stylish handbag with multiple compartments and quality construction for everyday use.', priceRange: { min: 1999, max: 8999 }, hasDiscount: true, tags: ['handbag', 'accessories', 'fashion'], features: ['Stylish', 'Multiple Compartments', 'Quality Construction', 'Versatile'] },
      { title: 'Sunglasses', description: 'UV protection sunglasses with stylish frames and polarized lenses for eye protection and fashion.', priceRange: { min: 999, max: 4999 }, hasDiscount: true, tags: ['sunglasses', 'accessories', 'eye-protection'], features: ['UV Protection', 'Polarized Lenses', 'Stylish Frames', 'Comfortable'] },
    ],
  };

  return templates[categoryName] || [];
};

/**
 * Main seeding function
 */
const seedDatabase = async () => {
  try {
    console.log('🌱 Starting database seeding...\n');

    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✓ Connected to MongoDB\n');

    // Clear existing products (optional - comment out if you want to keep existing data)
    const deletedCount = await Product.deleteMany({});
    console.log(`✓ Cleared ${deletedCount.deletedCount} existing products\n`);

    // Generate and insert products for each category
    const allProducts = [];
    const imageRequirements = [];

    console.log('📦 Generating products...\n');

    for (const [categoryName, config] of Object.entries(CATEGORIES)) {
      console.log(`  Generating ${config.productCount} products for "${categoryName}"...`);
      const products = generateProductsForCategory(categoryName, config);

      // Track image requirements
      products.forEach(product => {
        imageRequirements.push({
          productName: product.title,
          category: categoryName,
          imagePath: product.images[0],
        });
      });

      allProducts.push(...products);
    }

    console.log(`\n✓ Generated ${allProducts.length} products total\n`);

    // Insert products in batches for better performance
    console.log('💾 Inserting products into database...\n');
    const batchSize = 50;
    let insertedCount = 0;

    for (let i = 0; i < allProducts.length; i += batchSize) {
      const batch = allProducts.slice(i, i + batchSize);
      await Product.insertMany(batch);
      insertedCount += batch.length;
      console.log(`  Inserted ${insertedCount}/${allProducts.length} products...`);
    }

    console.log(`\n✓ Successfully inserted ${insertedCount} products\n`);

    // Generate image requirements file
    console.log('📝 Generating image requirements file...');
    const imageRequirementsText = imageRequirements
      .map(req => `Product: ${req.productName}\nCategory: ${req.category}\nFolder: ${req.imagePath.substring(0, req.imagePath.lastIndexOf('/'))}\n`)
      .join('\n');

    const requirementsPath = path.join(__dirname, 'image-requirements.txt');
    fs.writeFileSync(requirementsPath, imageRequirementsText);
    console.log(`✓ Image requirements file created: ${requirementsPath}\n`);

    console.log('✓ Database seeding completed successfully!\n');

    // Close connection
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

// Run the seed script
seedDatabase();

