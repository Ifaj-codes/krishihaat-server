import mongoose from 'mongoose';
import type { Db, MongoClient } from 'mongodb';
import { env } from './env.js';

interface CachedConnection {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __mongooseCache: CachedConnection | undefined;
}

const cached: CachedConnection = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.__mongooseCache = cached;

export async function connectDB(): Promise<{ mongoose: typeof mongoose; client: MongoClient; db: Db }> {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI environment variable is missing.');
  }

  if (!cached.conn) {
    if (!cached.promise) {
      cached.promise = mongoose.connect(env.mongodbUri, {
        bufferCommands: false,
        maxPoolSize: 10,
      });
    }
    cached.conn = await cached.promise;
  }

  const client = cached.conn.connection.getClient() as unknown as MongoClient;
  const db = client.db();
  return { mongoose: cached.conn, client, db };
}
