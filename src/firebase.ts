import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence, indexedDBLocalPersistence } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDocFromServer,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseAppletConfig from '../firebase-applet-config.json';
import { logger } from './utils/logger';
import { isCapacitorNativeApp } from './utils/platform';

// Support Vite environment variables for full 12-factor runtime security
const firebaseApiKey =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_API_KEY) || '';

if (!firebaseApiKey) {
  logger.warn(
    '[Firebase] Missing VITE_FIREBASE_API_KEY environment variable. Firebase authentication and Firestore require VITE_FIREBASE_API_KEY.'
  );
}

const resolvedFirebaseConfig = {
  apiKey: firebaseApiKey,
  authDomain:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN) ||
    firebaseAppletConfig.authDomain ||
    'pakedu-portal.firebaseapp.com',
  projectId:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_PROJECT_ID) ||
    firebaseAppletConfig.projectId ||
    'pakedu-portal',
  storageBucket:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET) ||
    firebaseAppletConfig.storageBucket ||
    'pakedu-portal.firebasestorage.app',
  messagingSenderId:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
    firebaseAppletConfig.messagingSenderId ||
    '467803511415',
  appId:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_APP_ID) ||
    firebaseAppletConfig.appId ||
    '1:467803511415:web:a8e818f1e4147851bec472',
  measurementId:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID) ||
    firebaseAppletConfig.measurementId ||
    'G-K56R8BCY6H',
  firestoreDatabaseId:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_FIRESTORE_DATABASE_ID) ||
    firebaseAppletConfig.firestoreDatabaseId ||
    '(default)',
};

const app = initializeApp(resolvedFirebaseConfig);

// Initialize Firestore with IndexedDB persistent offline cache for write-queueing and resilience
function initFirestoreWithOfflinePersistence() {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        ignoreUndefinedProperties: true,
      },
      resolvedFirebaseConfig.firestoreDatabaseId
    );
  } catch (err) {
    logger.warn('[Firestore] Notice: Persistent cache not supported in current environment; falling back to memory/default cache:', err);
    return getFirestore(app, resolvedFirebaseConfig.firestoreDatabaseId);
  }
}

function initAuthSafely(): ReturnType<typeof getAuth> {
  if (!firebaseApiKey) {
    return { currentUser: null } as unknown as ReturnType<typeof getAuth>;
  }
  try {
    const authInstance = getAuth(app);
    
    // Set auth persistence for reliable session across reloads in Capacitor WebView
    // Use indexedDBLocalPersistence for Capacitor (native WebView) and browserLocalPersistence for web
    const persistence = isCapacitorNativeApp() 
      ? indexedDBLocalPersistence 
      : browserLocalPersistence;
    
    // Apply persistence asynchronously (non-blocking)
    void setPersistence(authInstance, persistence).catch((err) => {
      logger.warn('[Firebase] Failed to set auth persistence:', err);
    });
    
    return authInstance;
  } catch (err) {
    logger.warn('[Firebase] Unable to initialize Firebase Auth:', err);
    return { currentUser: null } as unknown as ReturnType<typeof getAuth>;
  }
}

export const db = initFirestoreWithOfflinePersistence();
export const auth = initAuthSafely();
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (firebaseApiKey && typeof window !== 'undefined') {
  void testConnection();
}
