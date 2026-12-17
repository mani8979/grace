import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { connectDatabase } from '../config/db.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { AdminUser } from '../models/AdminUser.js';
import { Enquiry } from '../models/Enquiry.js';
import { Media } from '../models/Media.js';
import { Plot } from '../models/Plot.js';
import { Property } from '../models/Property.js';
import { RevokedToken } from '../models/RevokedToken.js';
import { SiteVisitRequest } from '../models/SiteVisitRequest.js';
import { Testimonial } from '../models/Testimonial.js';
import { WebsiteSettings } from '../models/WebsiteSettings.js';

const ALL_MODELS = [
  AdminUser,
  Property,
  Plot,
  Enquiry,
  SiteVisitRequest,
  Media,
  Testimonial,
  WebsiteSettings,
  RevokedToken,
  ActivityLog,
];

/**
 * Safe, non-destructive index synchronization utility.
 * Creates missing indexes declared on Mongoose schemas while preserving all
 * existing production indexes (never drops indexes automatically).
 */
export async function syncMissingIndexesSafely() {
  const conn = await connectDatabase();
  const db = conn.connection.db;
  if (!db) {
    throw new Error('MongoDB connection db handle is not initialized.');
  }
  const summary: Array<{
    collection: string;
    beforeCount: number;
    afterCount: number;
    added: number;
    redundantCandidates: string[];
  }> = [];

  for (const model of ALL_MODELS) {
    const colName = model.collection.collectionName;
    const col = db.collection(colName);
    const before = await col.indexes().catch(() => []);
    const beforeNames = new Set(before.map((ix) => String(ix.name)));

    // Only builds missing indexes; never drops existing indexes
    await model.createIndexes();

    const after = await col.indexes();
    const addedNames = after
      .map((ix) => String(ix.name))
      .filter((name) => !beforeNames.has(name));

    // Report single-field indexes that are now strict prefixes of multi-field compound indexes
    const compoundPrefixes = new Set<string>();
    for (const ix of after) {
      const keys = Object.keys(ix.key || {});
      if (keys.length > 1 && keys[0] !== '_fts') {
        compoundPrefixes.add(`${keys[0]}:${ix.key[keys[0]]}`);
      }
    }
    const redundantCandidates = after
      .filter((ix) => {
        const keys = Object.keys(ix.key || {});
        if (keys.length !== 1 || keys[0] === '_id' || ix.unique || ix.expireAfterSeconds !== undefined) {
          return false;
        }
        return compoundPrefixes.has(`${keys[0]}:${ix.key[keys[0]]}`);
      })
      .map((ix) => String(ix.name));

    summary.push({
      collection: colName,
      beforeCount: before.length,
      afterCount: after.length,
      added: addedNames.length,
      redundantCandidates,
    });
  }

  return summary;
}

const isDirect =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirect) {
  syncMissingIndexesSafely()
    .then(async (rows) => {
      console.log('Safe MongoDB Index Sync Report:');
      console.table(rows);
      await mongoose.disconnect();
    })
    .catch(async (err) => {
      console.error('[Index Sync Failed]', err);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
