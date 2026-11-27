import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import type { FirebaseConfigData } from '../types';

const FIREBASE_CONFIG_STORAGE_KEY = 'acorde_firebase_config_v1';

const DEFAULT_FIREBASE_CONFIG: FirebaseConfigData = {
  apiKey: 'AIzaSyA5W6GA88Pzpy4MYH8jqhOSr0AoED4X_Rw',
  authDomain: 'acorde-aulas.firebaseapp.com',
  projectId: 'acorde-aulas',
  storageBucket: 'acorde-aulas.firebasestorage.app',
  messagingSenderId: '542121080246',
  appId: '1:542121080246:web:b0f694e1055b737acfbd17',
};

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function readEnvFirebaseConfig(): FirebaseConfigData | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId,
  };
}

export function getStoredFirebaseConfig(): FirebaseConfigData | null {
  const envConfig = readEnvFirebaseConfig();
  if (envConfig) return envConfig;

  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FirebaseConfigData>;
      if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
        return {
          apiKey: String(parsed.apiKey).trim(),
          authDomain: String(parsed.authDomain).trim(),
          projectId: String(parsed.projectId).trim(),
          storageBucket: parsed.storageBucket ? String(parsed.storageBucket).trim() : '',
          messagingSenderId: parsed.messagingSenderId ? String(parsed.messagingSenderId).trim() : '',
          appId: String(parsed.appId).trim(),
        };
      }
    }
  } catch {
    // Ignora erro de localStorage e usa configuração padrão
  }

  return DEFAULT_FIREBASE_CONFIG;
}

export function isEnvFirebaseConfig(): boolean {
  return readEnvFirebaseConfig() !== null;
}

export function isFirebaseConfigured(): boolean {
  return getStoredFirebaseConfig() !== null;
}

export function saveFirebaseConfig(config: FirebaseConfigData): boolean {
  const normalized: FirebaseConfigData = {
    apiKey: config.apiKey.trim(),
    authDomain: config.authDomain.trim(),
    projectId: config.projectId.trim(),
    storageBucket: config.storageBucket?.trim() || '',
    messagingSenderId: config.messagingSenderId?.trim() || '',
    appId: config.appId.trim(),
  };

  localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
  const needsReload = cachedApp !== null;
  if (!needsReload) {
    getFirebaseInstances();
  }
  return needsReload;
}

export function clearFirebaseConfig(): void {
  localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
}

export function parseFirebaseConfigInput(input: string): FirebaseConfigData | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const parsed = JSON.parse(trimmed) as Partial<FirebaseConfigData>;
    if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
      return {
        apiKey: String(parsed.apiKey).trim(),
        authDomain: String(parsed.authDomain).trim(),
        projectId: String(parsed.projectId).trim(),
        storageBucket: parsed.storageBucket ? String(parsed.storageBucket).trim() : '',
        messagingSenderId: parsed.messagingSenderId ? String(parsed.messagingSenderId).trim() : '',
        appId: String(parsed.appId).trim(),
      };
    }
  } catch {
    // Fallback para trecho JS copiado diretamente do Firebase Console
  }

  const extractField = (field: string): string => {
    const regex = new RegExp(`["']?${field}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = trimmed.match(regex);
    return match ? match[1].trim() : '';
  };

  const apiKey = extractField('apiKey');
  const authDomain = extractField('authDomain');
  const projectId = extractField('projectId');
  const appId = extractField('appId');

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId,
  };
}

export function getFirebaseInstances(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
} | null {
  if (cachedApp && cachedAuth && cachedDb) {
    return { app: cachedApp, auth: cachedAuth, db: cachedDb };
  }

  const config = getStoredFirebaseConfig();
  if (!config) return null;

  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);

  let db: Firestore;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  cachedApp = app;
  cachedAuth = auth;
  cachedDb = db;

  return { app, auth, db };
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  const instances = getFirebaseInstances();
  if (!instances) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(instances.auth, callback);
}

export async function signInWithGoogle(): Promise<User | null> {
  const instances = getFirebaseInstances();
  if (!instances) {
    throw new Error('Firebase não configurado.');
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(instances.auth, provider);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(instances.auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  const instances = getFirebaseInstances();
  if (!instances) return;
  await signOut(instances.auth);
}
