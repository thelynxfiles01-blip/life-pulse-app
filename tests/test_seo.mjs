import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const generator = path.join(root, 'scripts', 'generate-seo.mjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'life-pulse-seo-'));
try {
  const out = path.join(temp, 'with-origin');
  fs.mkdirSync(out);
  fs.writeFileSync(path.join(out, 'index.html'), '<html><head><meta name="robots" content="index,follow" /><meta property="og:url" content="/" /></head></html>');
  const run = spawnSync(process.execPath, [generator], {
    cwd: root,
    env: { ...process.env, BUILD_OUT_DIR: out, SITE_URL: 'https://life-pulse.example', NOINDEX: 'false' },
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  const robots = fs.readFileSync(path.join(out, 'robots.txt'), 'utf8');
  const sitemap = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, /Sitemap: https:\/\/life-pulse\.example\/sitemap\.xml/);
  assert.match(sitemap, /<loc>https:\/\/life-pulse\.example\//);
  assert.match(html, /name="robots" content="index,follow"/);
  assert.match(html, /rel="canonical" href="https:\/\/life-pulse\.example\//);
  assert.match(html, /property="og:url" content="https:\/\/life-pulse\.example\//);
  console.log('PASS SEO generation creates robots.txt, XML sitemap, absolute canonical and Open Graph URL for configured production origin.');

  const noOrigin = path.join(temp, 'without-origin');
  fs.mkdirSync(noOrigin);
  fs.writeFileSync(path.join(noOrigin, 'index.html'), '<html><head><meta name="robots" content="index,follow" /><link rel="canonical" href="/" /></head></html>');
  const runNoOrigin = spawnSync(process.execPath, [generator], {
    cwd: root,
    env: { ...process.env, BUILD_OUT_DIR: noOrigin, SITE_URL: '', VITE_SITE_URL: '', NOINDEX: '' },
    encoding: 'utf8',
  });
  assert.equal(runNoOrigin.status, 0, runNoOrigin.stderr || runNoOrigin.stdout);
  assert.equal(fs.existsSync(path.join(noOrigin, 'sitemap.xml')), false);
  assert.match(fs.readFileSync(path.join(noOrigin, 'robots.txt'), 'utf8'), /Disallow: \/\n/);
  assert.match(fs.readFileSync(path.join(noOrigin, 'index.html'), 'utf8'), /name="robots" content="noindex,nofollow"/);
  assert.match(runNoOrigin.stderr, /SITE_URL is set/);
  console.log('PASS SEO defaults to noindex and omits sitemap until the canonical public origin is configured.');

  const preview = path.join(temp, 'preview');
  fs.mkdirSync(preview);
  fs.writeFileSync(path.join(preview, 'index.html'), '<html><head><meta name="robots" content="index,follow" /></head></html>');
  const runPreview = spawnSync(process.execPath, [generator], {
    cwd: root,
    env: { ...process.env, BUILD_OUT_DIR: preview, SITE_URL: 'https://life-pulse.example', NOINDEX: 'true' },
    encoding: 'utf8',
  });
  assert.equal(runPreview.status, 0, runPreview.stderr || runPreview.stdout);
  assert.match(fs.readFileSync(path.join(preview, 'robots.txt'), 'utf8'), /Disallow: \/\n/);
  assert.equal(fs.existsSync(path.join(preview, 'sitemap.xml')), false);
  console.log('PASS Preview NOINDEX=true prevents accidental search indexing even if SITE_URL is set.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
