import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { logger } from '../../../utils/logger';

export interface CachedExportArchiveEntry {
  exportId: string;
  schoolId: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  createdAt: string;
  expiresAt: string;
}

interface ExportArchiveSchema extends DBSchema {
  exportArchives: {
    key: string;
    value: CachedExportArchiveEntry;
    indexes: { 'by-school': string; 'by-expires': string };
  };
}

let dbPromise: Promise<IDBPDatabase<ExportArchiveSchema>> | null = null;

function isIndexedDbSupported(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getExportCacheDb(): Promise<IDBPDatabase<ExportArchiveSchema>> | null {
  if (!isIndexedDbSupported()) return null;
  if (!dbPromise) {
    dbPromise = openDB<ExportArchiveSchema>('pakedu_export_archives_v1', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('exportArchives')) {
          const store = db.createObjectStore('exportArchives', { keyPath: 'exportId' });
          store.createIndex('by-school', 'schoolId');
          store.createIndex('by-expires', 'expiresAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function cacheExportArchiveBlob(entry: CachedExportArchiveEntry): Promise<void> {
  const promise = getExportCacheDb();
  if (!promise) return;
  try {
    const db = await promise;
    await db.put('exportArchives', entry);
  } catch (err) {
    logger.warn('[ExportCache] Failed to cache export archive:', err);
  }
}

export async function getCachedExportArchiveBlob(
  exportId: string
): Promise<CachedExportArchiveEntry | null> {
  const promise = getExportCacheDb();
  if (!promise || !exportId) return null;
  try {
    const db = await promise;
    const item = await db.get('exportArchives', exportId);
    if (!item) return null;
    if (Date.now() >= Date.parse(item.expiresAt)) {
      await db.delete('exportArchives', exportId);
      return null;
    }
    return item;
  } catch {
    return null;
  }
}
