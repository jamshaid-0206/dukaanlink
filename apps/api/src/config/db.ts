import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDatabase = async (): Promise<boolean> => {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[db] Connected to MongoDB at ${mongoose.connection.host}`);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown database error';
    console.error(`[db] MongoDB connection failed: ${message}`);
    return false;
  }
};

export const isDatabaseConnected = (): boolean => mongoose.connection.readyState === 1;
