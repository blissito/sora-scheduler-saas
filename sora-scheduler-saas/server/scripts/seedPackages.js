import 'dotenv/config';
import mongoose from 'mongoose';
import CreditPackage from '../models/CreditPackage.js';

const MONGODB_URI = process.env.MONGODB_URI;

const packages = [
  {
    name: 'Starter',
    credits: 10,
    price: 10.00,
    stripePriceId: 'price_starter_replace_me', // Replace with actual Stripe Price ID
    badge: null,
    active: true,
    order: 1
  },
  {
    name: 'Basic',
    credits: 50,
    price: 45.00,
    stripePriceId: 'price_basic_replace_me', // Replace with actual Stripe Price ID
    badge: 'Popular',
    active: true,
    order: 2
  },
  {
    name: 'Pro',
    credits: 100,
    price: 80.00,
    stripePriceId: 'price_pro_replace_me', // Replace with actual Stripe Price ID
    badge: null,
    active: true,
    order: 3
  },
  {
    name: 'Business',
    credits: 250,
    price: 187.50,
    stripePriceId: 'price_business_replace_me', // Replace with actual Stripe Price ID
    badge: 'Best Value',
    active: true,
    order: 4
  }
];

async function seedPackages() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing packages
    await CreditPackage.deleteMany({});
    console.log('🗑️  Cleared existing packages');

    // Insert new packages
    const result = await CreditPackage.insertMany(packages);
    console.log(`✅ Seeded ${result.length} credit packages:\n`);

    result.forEach(pkg => {
      console.log(`   📦 ${pkg.name}: ${pkg.credits} credits for $${pkg.price}`);
    });

    console.log('\n⚠️  IMPORTANT: Update stripePriceId values in MongoDB with your actual Stripe Price IDs');
    console.log('   Run this command in MongoDB:');
    console.log('   db.creditpackages.updateOne({name:"Starter"}, {$set: {stripePriceId: "price_xxx"}})\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding packages:', error);
    process.exit(1);
  }
}

seedPackages();
