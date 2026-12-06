import assert from 'node:assert/strict';
import { firebaseAuthErrorCode, firebaseAuthErrorMessage } from '../.test-build/authErrors.js';

const cases = [
  ['auth/unauthorized-domain', /add its hostname/i],
  ['auth/operation-not-allowed', /Enable the Email\/Password provider/],
  ['auth/invalid-api-key', /web API key/],
  ['auth/app-not-authorized', /web app is not authorized/],
  ['auth/invalid-credential', /Email or password is incorrect/],
  ['auth/network-request-failed', /internet connection/],
  ['auth/web-storage-unsupported', /browser does not support/],
  ['auth/too-many-requests', /limited sign-in attempts/],
  ['auth/user-disabled', /account is disabled/],
  ['auth/email-already-in-use', /account already uses this email/],
  ['auth/weak-password', /stronger password/],
];

for (const [code, expected] of cases) {
  const error = { code, message: 'private message with a fake password must not be shown' };
  assert.equal(firebaseAuthErrorCode(error), code);
  assert.match(firebaseAuthErrorMessage(error), expected);
  assert.doesNotMatch(firebaseAuthErrorMessage(error), /private message|fake password/);
}

console.log('PASS  Firebase error classification is actionable and excludes private error messages');
