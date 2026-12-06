import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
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

export type AuthProfile = { userId: string; email?: string; name?: string; verificationEmailSent?: boolean };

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
const persistenceReady = firebaseAuth
  ? setPersistence(firebaseAuth, browserLocalPersistence)
  : Promise.resolve();

export function firebaseAuthErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code || '')
    : '';
  if (code === 'auth/operation-not-allowed') return 'Email and password sign-in is disabled for this Firebase project. Enable the Email/Password provider in Firebase Console → Authentication → Sign-in method.';
  if (code === 'auth/unauthorized-domain') return 'This website is not authorized for Firebase sign-in. Add its hostname in Firebase Console → Authentication → Settings → Authorized domains.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Email or password is incorrect.';
  if (code === 'auth/email-already-in-use') return 'An account already uses this email. Sign in instead.';
  if (code === 'auth/weak-password') return 'Choose a stronger password with at least six characters.';
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'The sign-in window was blocked or closed. Allow pop-ups for this site and try again.';
  if (code === 'auth/network-request-failed') return 'Firebase could not connect. Check your internet connection and try again.';
  if (code === 'auth/too-many-requests') return 'Firebase temporarily limited sign-in attempts. Wait a little and try again.';
  if (error instanceof Error && error.message) return error.message.replace(/^Firebase:\s*/i, '').replace(/\s*\([^)]*\)\.?$/, '.');
  return 'Firebase authentication could not finish. Check your connection and account details, then try again.';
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

export async function getIdToken(expectedUserId?: string): Promise<string | null> {
  if (!firebaseAuth) return null;
  await persistenceReady;
  await firebaseAuth.authStateReady();
  const user = firebaseAuth.currentUser;
  return user && (!expectedUserId || user.uid === expectedUserId) ? user.getIdToken() : null;
}
