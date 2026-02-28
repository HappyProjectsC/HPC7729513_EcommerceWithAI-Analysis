import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from '../src/models/User.js';

dotenv.config();

const createUsers = async () => {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce_v2';
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected\n');

    // Hash the password once for reuse
    const passwordHash = await bcrypt.hash('Demo@123', 10);

    // Create or update admin user
    console.log('Creating/updating admin user...');
    const existingAdmin = await User.findOne({ email: 'admin@gmail.com' });
    if (existingAdmin) {
      console.log('Admin user already exists, updating...');
      existingAdmin.role = 'admin';
      existingAdmin.name = 'Admin User';
      existingAdmin.passwordHash = passwordHash;
      await existingAdmin.save();
      console.log('✓ Admin user updated successfully!');
    } else {
      const adminUser = new User({
        email: 'admin@gmail.com',
        passwordHash: passwordHash,
        name: 'Admin User',
        role: 'admin',
        behaviorData: {
          orders: [],
          wishlist: [],
          searchHistory: [],
          viewedProducts: [],
          priceSensitivity: 'medium',
          brandAffinity: new Map(),
        },
        uiPreference: {
          mode: 'offer',
          lastUpdated: new Date(),
        },
        userSegment: 'active',
      });
      await adminUser.save();
      console.log('✓ Admin user created successfully!');
    }
    console.log('  Email: admin@gmail.com');
    console.log('  Password: Demo@123');
    console.log('  Role: admin\n');

    // Create or update 10 regular users
    console.log('Creating/updating regular users...');
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (let i = 1; i <= 10; i++) {
      const email = `user${i}@gmail.com`;
      const existingUser = await User.findOne({ email });

      if (existingUser) {
        // Update existing user
        existingUser.name = `User ${i}`;
        existingUser.passwordHash = passwordHash;
        existingUser.role = 'user';
        await existingUser.save();
        updatedCount++;
        console.log(`✓ Updated user${i}@gmail.com`);
      } else {
        // Create new user
        const user = new User({
          email: email,
          passwordHash: passwordHash,
          name: `User ${i}`,
          role: 'user',
          behaviorData: {
            orders: [],
            wishlist: [],
            searchHistory: [],
            viewedProducts: [],
            priceSensitivity: 'medium',
            brandAffinity: new Map(),
          },
          uiPreference: {
            mode: 'offer',
            lastUpdated: new Date(),
          },
          userSegment: 'exploratory',
        });
        await user.save();
        createdCount++;
        console.log(`✓ Created user${i}@gmail.com`);
      }
    }

    console.log(`\nSummary:`);
    console.log(`  Admin user: 1`);
    console.log(`  Regular users created: ${createdCount}`);
    console.log(`  Regular users updated: ${updatedCount}`);
    console.log(`  Total regular users: ${createdCount + updatedCount}`);
    console.log(`\nAll users password: Demo@123`);

    // Close the connection
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('Error creating users:', error.message);
    await mongoose.connection.close();
    process.exit(1);
  }
};

createUsers();

