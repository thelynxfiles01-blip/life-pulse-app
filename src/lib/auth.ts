import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { firebaseAuthErrorCode } from './authErrors';
export { firebaseAuthErrorCode, firebaseAuthErrorMessage } from './authErrors';

export type AuthProfile = {
  userId: string;
  email?: string;
  name?: string;
  emailVerified: boolean;
  verificationEmailSent?: boolean;
};

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
};

export const isFirebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);

let app: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
if (isFirebaseConfigured) {
  app = getApps().find(candidate => candidate.name === '[DEFAULT]') || initializeApp(config);
  firebaseAuth = getAuth(app);
}
let persistenceMode: 'local' | 'session' = 'local';
const persistenceReady: Promise<void> = firebaseAuth
  ? (async () => {
      try {
        await setPersistence(firebaseAuth!, browserLocalPersistence);
      } catch (error) {
        if (firebaseAuthErrorCode(error) !== 'auth/web-storage-unsupported') throw error;
        await setPersistence(firebaseAuth!, browserSessionPersistence);
        persistenceMode = 'session';
      }
    })()
  : Promise.resolve();

export function getAuthPersistenceMode(): 'local' | 'session' {
  return persistenceMode;
}

const profile = (user: User | null): AuthProfile | null =>
  user
    ? {
        userId: user.uid,
        email: user.email || undefined,
        name: user.displayName || undefined,
        emailVerified: user.emailVerified,
      }
    : null;

export const auth = {
  async getUser(): Promise<AuthProfile | null> {
    if (!firebaseAuth) return null;
    await persistenceReady;
    await firebaseAuth.authStateReady();
    return profile(firebaseAuth.currentUser);
  },
  async signOut(): Promise<void> {
    if (!firebaseAuth) return;
    await persistenceReady;
    await signOutUser(firebaseAuth);
  },
};

async function signOutUser(instance: Auth) {
  await signOut(instance);
}

export function subscribeAuth(
  callback: (user: AuthProfile | null) => void,
  onError?: (error: unknown) => void,
): () => void {
  if (!firebaseAuth) {
    callback(null);
    return () => undefined;
  }
  let unsubscribe: (() => void) | undefined;
  let active = true;
  void persistenceReady.then(() => {
    if (active && firebaseAuth) {
      unsubscribe = onAuthStateChanged(firebaseAuth, user => callback(profile(user)), error => onError?.(error));
    }
  }).catch(error => onError?.(error));
  return () => {
    active = false;
    unsubscribe?.();
  };
}

export async function createAccount(email: string, password: string): Promise<AuthProfile> {
  if (!firebaseAuth) throw new Error('Account sign-up is not configured yet. Add the Firebase web config to Cloudflare.');
  await persistenceReady;
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  let verificationEmailSent = true;
  try {
    await sendEmailVerification(credential.user);
  } catch {
    verificationEmailSent = false;
  }
  return { ...profile(credential.user)!, verificationEmailSent };
}

export async function signInWithEmail(email: string, password: string): Promise<AuthProfile> {
  if (!firebaseAuth) throw new Error('Account sign-in is not configured yet. Add the Firebase web config to Cloudflare.');
  await persistenceReady;
  const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  return profile(credential.user)!;
}

export async function sendResetEmail(email: string): Promise<void> {
  if (!firebaseAuth) throw new Error('Password recovery is not configured yet. Add the Firebase web config to Cloudflare.');
  await persistenceReady;
  await sendPasswordResetEmail(firebaseAuth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!firebaseAuth?.currentUser) throw new Error('Sign in first to resend the verification email.');
  await persistenceReady;
  await sendEmailVerification(firebaseAuth.currentUser);
}

export async function getIdToken(expectedUserId?: string, forceRefresh = false): Promise<string | null> {
  if (!firebaseAuth) return null;
  await persistenceReady;
  await firebaseAuth.authStateReady();
  const user = firebaseAuth.currentUser;
  return user && (!expectedUserId || user.uid === expectedUserId) ? user.getIdToken(forceRefresh) : null;
}

export async function refreshIdTokenFor(previousToken: string): Promise<string | null> {
  const payload = previousToken.split('.')[1];
  if (!payload) return null;
  let subject: unknown;
  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(padded), value => value.charCodeAt(0)));
    subject = (JSON.parse(decoded) as { sub?: unknown }).sub;
  } catch {
    return null;
  }
  return typeof subject === 'string' ? getIdToken(subject, true) : null;
}
