import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const root = 'dist';
const manifest = JSON.parse(fs.readFileSync(path.join(root,'.vite','manifest.json'),'utf8'));
const entryKey = Object.keys(manifest).find(key => manifest[key].isEntry && key.endsWith('index.html'));
assert.ok(entryKey, 'Vite must expose the entry graph');
const seen = new Set();
function visit(key) {
  if (seen.has(key)) return;
  seen.add(key);
  for (const dependency of manifest[key]?.imports || []) visit(dependency);
}
visit(entryKey);
const initial = [...seen].map(key => manifest[key].file).filter(file => file.endsWith('.js'));
const initialGzipBytes = initial.reduce((n,file) => n + gzipSync(fs.readFileSync(path.join(root,file))).length,0);
assert.ok(![...seen].some(key => /(^|\/)App\.tsx$|MetricsDashboard\.tsx$/.test(key)), 'Private app and metrics may not be eager public landing dependencies');
assert.ok(initialGzipBytes <= 150 * 1024, `Initial landing JS gzip: ${initialGzipBytes} bytes exceeds 150 KiB budget`);
console.log(`LANDING BUNDLE: ${initial.length} eager JS files, ${(initialGzipBytes/1024).toFixed(1)} KiB gzip; app and metrics are lazy.`);
