import React, { lazy } from 'react';
import { attemptSafeChunkReload, isChunkLoadError } from './chunkRecovery';

export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await factory();
    } catch (firstErr) {
      if (isChunkLoadError(firstErr)) {
        // Retry once after brief delay before falling back to a single clean reload
        await new Promise((r) => window.setTimeout(r, 250));
        try {
          return await factory();
        } catch (secondErr) {
          attemptSafeChunkReload();
          throw secondErr;
        }
      }
      throw firstErr;
    }
  });
}
