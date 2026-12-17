import mongoose from 'mongoose';
import { env } from './env.js';

interface MongooseGlobalCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  listenersBound: boolean;
}

declare global {
  // eslint-disable-next-line no-var
  var __graceMongooseCache: MongooseGlobalCache | undefined;
}

const cached: MongooseGlobalCache = globalThis.__graceMongooseCache || {
  conn: null,
  promise: null,
  listenersBound: false,
};
globalThis.__graceMongooseCache = cached;

function resolveDbNameFromUri(uri: string): string {
  try {
    const clean = uri.replace(/^mongodb(\+srv)?:\/\//, 'http://');
    const parsed = new URL(clean);
    const dbFromPath = parsed.pathname.replace(/^\/+/, '').split('/')[0]?.trim();
    return dbFromPath || 'grace_srk_db';
  } catch {
    return 'grace_srk_db';
  }
}

export async function connectDatabase(): Promise<typeof mongoose> {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  if (!cached.listenersBound) {
    cached.listenersBound = true;
    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err.message);
    });
    mongoose.connection.on('disconnected', () => {
      cached.conn = null;
      cached.promise = null;
      console.warn('[MongoDB] Disconnected from database server.');
    });
  }

  const readyState = mongoose.connection.readyState;
  if (readyState === 1) {
    cached.conn = mongoose;
    return cached.conn;
  }

  // Clear stale cached promise if Mongoose disconnected while the serverless
  // runtime paused between invocations.
  if (readyState === 0 || readyState === 3) {
    cached.conn = null;
    cached.promise = null;
  }

  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    const dbName = resolveDbNameFromUri(env.mongoUri);
    cached.promise = mongoose
      .connect(env.mongoUri, {
        dbName,
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10,
        minPoolSize: 0,
        maxIdleTimeMS: 30000,
        autoIndex: !env.isProd,
      })
      .then((m) => {
        cached.conn = m;
        console.log(`[MongoDB] Connected cleanly to database "${m.connection.name}"`);
        return m;
      })
      .catch((err) => {
        cached.promise = null;
        cached.conn = null;
        throw err;
      });
  }

  const conn = await cached.promise;
  if (conn.connection.readyState !== 1) {
    cached.conn = null;
    cached.promise = null;
    throw new Error('MongoDB connection did not reach ready state.');
  }
  return conn;
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
