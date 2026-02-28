/**
 * Database Index Creation Script
 * Run this script to create all necessary indexes for optimal performance
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createIndexes } from '../src/utils/dbIndexes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce';

async function main() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✓ Connected to MongoDB\n');

    console.log('📊 Creating database indexes...');
    await createIndexes();
    console.log('\n✅ All indexes created successfully!');

    // Display created indexes
    console.log('\n📋 Index Summary:');
    const db = mongoose.connection.db;
    
    const collections = await db.listCollections().toArray();
    for (const collection of collections) {
      const indexes = await db.collection(collection.name).indexes();
      console.log(`\n  ${collection.name}: ${indexes.length} indexes`);
      indexes.forEach(index => {
        console.log(`    - ${index.name}`);
      });
    }

    await mongoose.connection.close();
    console.log('\n✓ Database connection closed');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating indexes:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
}

main();


