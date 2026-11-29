import assert from 'node:assert/strict';
import { readQuickResetBrief, readQuickResetDraft, clearQuickResetHandoff } from '../.test-build/quickResetHandoff.js';

const entries = new Map([
  ['life-pulse-quick-reset-draft', 'Send the client proposal'],
  ['life-pulse-quick-reset-brief', JSON.stringify({
    intent: 'overloaded', remainingMinutes: 15, park: 'Smaller tasks can wait.',
    protect: 'Send the client proposal', nextMove: 'Write the first paragraph.'
  })]
]);
const fakeStorage = {
  getItem(key) { return entries.has(key) ? entries.get(key) : null; },
  setItem(key, value) { entries.set(key, String(value)); },
  removeItem(key) { entries.delete(key); },
  clear() { entries.clear(); },
  key(index) { return Array.from(entries.keys())[index] ?? null; },
  get length() { return entries.size; }
};
globalThis.window = { sessionStorage: fakeStorage };

// React StrictMode can invoke lazy useState initializers more than once.
const draftFirstRead = readQuickResetDraft();
const draftStrictModeRead = readQuickResetDraft();
assert.equal(draftFirstRead, 'Send the client proposal');
assert.equal(draftStrictModeRead, draftFirstRead);
assert.equal(fakeStorage.getItem('life-pulse-quick-reset-draft'), 'Send the client proposal');

const briefFirstRead = readQuickResetBrief();
const briefStrictModeRead = readQuickResetBrief();
assert.deepEqual(briefStrictModeRead, briefFirstRead);
assert.equal(briefStrictModeRead.protect, 'Send the client proposal');
assert.equal(fakeStorage.getItem('life-pulse-quick-reset-brief') !== null, true);

// Cleanup is a separate post-mount operation and is safe to repeat.
clearQuickResetHandoff();
clearQuickResetHandoff();
assert.equal(readQuickResetDraft(), '');
assert.equal(readQuickResetBrief(), null);

// Invalid or oversized storage must fail safely.
entries.set('life-pulse-quick-reset-brief', JSON.stringify({ intent: 'bad', remainingMinutes: 15, park: '', protect: '', nextMove: '' }));
assert.equal(readQuickResetBrief(), null);
entries.set('life-pulse-quick-reset-brief', '{bad-json');
assert.equal(readQuickResetBrief(), null);

delete globalThis.window;
console.log('Quick Reset handoff tests passed, including repeated StrictMode initializer reads.');
