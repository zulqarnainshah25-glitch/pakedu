export type FirestoreServiceErrorCode =
  | 'permission-denied'
  | 'offline'
  | 'unavailable'
  | 'unauthenticated'
  | 'not-found'
  | 'invalid-argument'
  | 'unknown';

export function isDeviceOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export class FirestoreSyncError extends Error {
  readonly code: FirestoreServiceErrorCode;
  readonly isOffline: boolean;
  readonly isPermissionDenied: boolean;
  readonly operation: string;
  readonly path?: string;
  readonly originalError?: unknown;

  constructor(
    message: string,
    code: FirestoreServiceErrorCode,
    operation: string,
    options?: { path?: string; originalError?: unknown }
  ) {
    super(message);
    this.name = 'FirestoreSyncError';
    this.code = code;
    this.operation = operation;
    this.path = options?.path;
    this.originalError = options?.originalError;
    this.isOffline =
      code === 'offline' ||
      code === 'unavailable' ||
      isDeviceOffline();
    this.isPermissionDenied = code === 'permission-denied';
  }
}

export function classifyFirestoreError(err: unknown, operation: string, path?: string): FirestoreSyncError {
  if (err instanceof FirestoreSyncError) {
    if (!err.path && path) {
      return new FirestoreSyncError(err.message, err.code, err.operation || operation, {
        path,
        originalError: err.originalError,
      });
    }
    return err;
  }
  const isBrowserOffline = isDeviceOffline();
  const rawCode = (err as any)?.code || '';
  const rawMessage = (err as any)?.message || String(err);

  let code: FirestoreServiceErrorCode = 'unknown';

  if (
    isBrowserOffline ||
    rawCode === 'unavailable' ||
    rawCode === 'offline' ||
    rawMessage.toLowerCase().includes('offline') ||
    rawMessage.toLowerCase().includes('failed to fetch') ||
    rawMessage.toLowerCase().includes('network')
  ) {
    code = 'offline';
  } else if (
    rawCode === 'permission-denied' ||
    rawMessage.toLowerCase().includes('permission-denied') ||
    rawMessage.toLowerCase().includes('insufficient permissions')
  ) {
    code = 'permission-denied';
  } else if (rawCode === 'unauthenticated' || rawMessage.toLowerCase().includes('unauthenticated')) {
    code = 'unauthenticated';
  } else if (rawCode === 'not-found' || rawMessage.toLowerCase().includes('not-found')) {
    code = 'not-found';
  } else if (rawCode === 'invalid-argument') {
    code = 'invalid-argument';
  }

  const reason =
    code === 'permission-denied'
      ? 'Permission denied by institutional security policy'
      : code === 'offline'
      ? 'Network connection offline (queued locally)'
      : rawMessage;

  return new FirestoreSyncError(reason, code, operation, { path, originalError: err });
}
