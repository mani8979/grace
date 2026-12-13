import { Types } from 'mongoose';
import { ActivityAction, ActivityCollection, ActivityLog } from '../models/ActivityLog.js';

interface LogParams {
  admin?: {
    id?: string | Types.ObjectId | null;
    email?: string;
    name?: string;
    role?: string;
  } | null;
  action: ActivityAction;
  collectionName: ActivityCollection;
  recordId?: string | Types.ObjectId | null;
  recordLabel?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'currentPassword',
  'newPassword',
  'token',
  'jwt',
  'secret',
]);

function sanitizeMetadata(input?: Record<string, unknown>): Record<string, unknown> {
  if (!input) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

export async function recordActivity({
  admin,
  action,
  collectionName,
  recordId = null,
  recordLabel = '',
  summary,
  metadata,
}: LogParams): Promise<void> {
  try {
    await ActivityLog.create({
      adminId: admin?.id ? new Types.ObjectId(String(admin.id)) : null,
      adminEmail: admin?.email || 'system@gracesrk.local',
      adminName: admin?.name || 'System',
      adminRole: admin?.role || 'System',
      action,
      collectionName,
      recordId: recordId ? String(recordId) : null,
      recordLabel,
      summary,
      metadata: sanitizeMetadata(metadata),
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to record entry:', err instanceof Error ? err.message : err);
  }
}
