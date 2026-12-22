import '../config/loadEnv.js';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { seedDemoData } from './seedData.js';

async function seed() {
  await connectDB({ allowMemoryFallback: false });
  const result = await seedDemoData({ resetExisting: true });
  console.log('Seed completed successfully!');
  console.log(`Demo Login -> email: ${result.email} | password: ${result.password}`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
