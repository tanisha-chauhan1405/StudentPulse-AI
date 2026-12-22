import mongoose from 'mongoose';

let memoryServer = null;

function isLocalUri(uri = '') {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(uri);
}

export async function connectDB({ allowMemoryFallback = true } = {}) {
  const uri = process.env.MONGODB_URI?.trim();
  const forceMemory = process.env.USE_MEMORY_DB === 'true';
  mongoose.set('strictQuery', true);

  if (uri && !forceMemory) {
    try {
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: isLocalUri(uri) ? 3000 : 10000,
      });
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return { mode: 'external', conn };
    } catch (err) {
      const canFallback =
        allowMemoryFallback &&
        process.env.NODE_ENV !== 'production' &&
        isLocalUri(uri);

      if (!canFallback) {
        throw err;
      }

      console.warn(
        `Local MongoDB not reachable at ${uri}. Starting in-memory MongoDB fallback for dev...`
      );
    }
  } else if (!allowMemoryFallback) {
    throw new Error('MONGODB_URI is not set in server/.env.');
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  const memoryUri = memoryServer.getUri('studentpulse_ai');
  const conn = await mongoose.connect(memoryUri);
  console.log(`In-memory MongoDB started (dev mode): ${conn.connection.host}/${conn.connection.name}`);
  return { mode: 'memory', conn };
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
