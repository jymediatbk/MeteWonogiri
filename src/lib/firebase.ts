import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentSingleTabManager, memoryLocalCache } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

let firestoreCacheSettings;
try {
  // Use persistentSingleTabManager to avoid using localStorage for multi-tab sync,
  // which causes QuotaExceededError crashes when the browser's localStorage is full.
  firestoreCacheSettings = {
    localCache: persistentLocalCache({ tabManager: persistentSingleTabManager(undefined) })
  };
} catch (e) {
  console.warn("Failed to initialize persistent local cache, falling back to memory local cache", e);
  firestoreCacheSettings = {
    localCache: memoryLocalCache()
  };
}

// Initialize Firestore with configured local cache settings
export const db = initializeFirestore(
  app,
  firestoreCacheSettings,
  (firebaseConfig as any).firestoreDatabaseId
);

export const auth = getAuth();
export const storage = getStorage(app);
