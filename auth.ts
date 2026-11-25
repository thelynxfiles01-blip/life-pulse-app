import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

export type AuthProfile = { userId: string; email?: string; name?: string };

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
  app = getApps()[0] || initializeApp(config);
  firebaseAuth = getAuth(app);
}

const profile = (user: User | null): AuthProfile | null =>
  user
    ? {
        userId: user.uid,
        email: user.email || undefined,
        name: user.displayName || undefined,
      }
    : null;

export const auth = {
  async getUser(): Promise<AuthProfile | null> {
    if (!firebaseAuth) return null;
    await firebaseAuth.authStateReady();
    return profile(firebaseAuth.currentUser);
  },
  async signOut(): Promise<void> {
    if (!firebaseAuth) return;
    await signOutUser(firebaseAuth);
  },
};

async function signOutUser(instance: Auth) {
  await signOut(instance);
}

export function subscribeAuth(callback: (user: AuthProfile | null) => void): () => void {
  if (!firebaseAuth) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(firebaseAuth, user => callback(profile(user)));
}

export async function createAccount(email: string, password: string): Promise<AuthProfile> {
  if (!firebaseAuth) throw new Error('Account sign-up is not configured yet. Add the Firebase web config to Cloudflare.');
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Account creation should remain successful even if the verification email provider is temporarily unavailable.
  }
  return profile(credential.user)!;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthProfile> {
  if (!firebaseAuth) throw new Error('Account sign-in is not configured yet. Add the Firebase web config to Cloudflare.');
  const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  return profile(credential.user)!;
}

export async function sendResetEmail(email: string): Promise<void> {
  if (!firebaseAuth) throw new Error('Password recovery is not configured yet. Add the Firebase web config to Cloudflare.');
  await sendPasswordResetEmail(firebaseAuth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!firebaseAuth?.currentUser) throw new Error('Sign in first to resend the verification email.');
  await sendEmailVerification(firebaseAuth.currentUser);
}

export async function getIdToken(): Promise<string | null> {
  if (!firebaseAuth) return null;
  const user = firebaseAuth.currentUser;
  return user ? user.getIdToken() : null;
}
