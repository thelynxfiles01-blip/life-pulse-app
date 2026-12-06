export function firebaseAuthErrorCode(error: unknown): string {
  return error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code || '')
    : '';
}

export function firebaseAuthErrorMessage(error: unknown): string {
  const code = firebaseAuthErrorCode(error);
  if (code === 'auth/invalid-api-key') return 'Firebase rejected the web API key. Verify the production VITE_FIREBASE_API_KEY belongs to the registered Life Pulse web app.';
  if (code === 'auth/app-not-authorized') return 'This Firebase web app is not authorized to use the authentication API. Verify its registered app configuration and API restrictions.';
  if (code === 'auth/operation-not-allowed') return 'Email and password sign-in is disabled for this Firebase project. Enable the Email/Password provider in Firebase Console → Authentication → Sign-in method.';
  if (code === 'auth/unauthorized-domain') return 'This website is not authorized for Firebase sign-in. Add its hostname in Firebase Console → Authentication → Settings → Authorized domains.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Email or password is incorrect.';
  if (code === 'auth/user-disabled') return 'This Firebase account is disabled. Contact the account administrator.';
  if (code === 'auth/email-already-in-use') return 'An account already uses this email. Sign in instead.';
  if (code === 'auth/weak-password') return 'Choose a stronger password with at least six characters.';
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/network-request-failed') return 'Firebase could not connect. Check your internet connection and try again.';
  if (code === 'auth/web-storage-unsupported' || code === 'auth/unsupported-persistence-type') return 'This browser does not support Firebase session storage. Enable browser storage or try a standard browser window; sign-in was not completed.';
  if (code === 'auth/too-many-requests') return 'Firebase temporarily limited sign-in attempts. Wait a little and try again.';
  if (code.startsWith('auth/')) return `Firebase could not complete this action (${code}). Check the project authentication settings and try again.`;
  return 'Firebase authentication could not finish. Check your connection and account details, then try again.';
}
