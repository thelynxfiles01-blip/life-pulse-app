import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const generator = path.join(root, 'scripts', 'generate-seo.mjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'life-pulse-seo-'));
const approved = { PUBLIC_OPERATOR_NAME: 'Example Test Operator', PUBLIC_SUPPORT_EMAIL: 'support@example.test', PUBLIC_REFUND_POLICY: 'Test-only approved policy.', LEGAL_PAGES_APPROVED: 'true', CF_PAGES_BRANCH: 'main' };
try {
  const out = path.join(temp, 'with-origin');
  fs.mkdirSync(out);
  fs.writeFileSync(path.join(out, 'index.html'), '<html><head><meta name="robots" content="index,follow" /><meta property="og:url" content="/" /></head></html>');
  const run = spawnSync(process.execPath, [generator], {
    cwd: root,
    env: { ...process.env, ...approved, BUILD_OUT_DIR: out, SITE_URL: 'https://life-pulse.example', NOINDEX: 'false' },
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
  for (const slug of ['about','privacy','terms','billing','contact']) {
    assert.ok(sitemap.includes(`<loc>https://life-pulse.example/${slug}/</loc>`));
    const page = fs.readFileSync(path.join(out,slug,'index.html'),'utf8');
    assert.ok(page.includes(`rel="canonical" href="https://life-pulse.example/${slug}/"`));
    assert.match(page,/name="robots" content="index,follow"/);
    assert.match(page,/support@example.test/);
    assert.doesNotMatch(page,/awaiting operator review/);
  }
  assert.doesNotMatch(sitemap,/\/api\/|\/app\/|\/metrics\//);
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

  const missingLegal = path.join(temp, 'missing-legal');
  const missingLegalRun = spawnSync(process.execPath, [generator], {
    cwd: root,
    env: { ...process.env, ...approved, BUILD_OUT_DIR: missingLegal, SITE_URL: 'https://life-pulse.example', NOINDEX: 'false', LEGAL_PAGES_APPROVED: 'false' },
    encoding: 'utf8',
  });
  assert.equal(missingLegalRun.status,0,missingLegalRun.stderr);
  assert.equal(fs.existsSync(path.join(missingLegal,'sitemap.xml')),false);
  assert.match(fs.readFileSync(path.join(missingLegal,'privacy','index.html'),'utf8'), /noindex,nofollow/);
  console.log('PASS unapproved legal pages cannot accidentally enable indexing.');
  const preview = path.join(temp, 'preview');
  fs.mkdirSync(preview);
  fs.writeFileSync(path.join(preview, 'index.html'), '<html><head><meta name="robots" content="index,follow" /></head></html>');
  const runPreview = spawnSync(process.execPath, [generator], {
    cwd: root,
    env: { ...process.env, ...approved, BUILD_OUT_DIR: preview, SITE_URL: 'https://life-pulse.example', NOINDEX: 'true' },
    encoding: 'utf8',
  });
  assert.equal(runPreview.status, 0, runPreview.stderr || runPreview.stdout);
  assert.match(fs.readFileSync(path.join(preview, 'robots.txt'), 'utf8'), /Disallow: \/\n/);
  assert.equal(fs.existsSync(path.join(preview, 'sitemap.xml')), false);
  const branchPreview = path.join(temp,'branch-preview');
  const branchRun = spawnSync(process.execPath, [generator], {
    cwd:root, env:{...process.env,...approved,BUILD_OUT_DIR:branchPreview,SITE_URL:'https://life-pulse.example',NOINDEX:'false',CF_PAGES_BRANCH:'preview-branch'},encoding:'utf8'
  });
  assert.equal(branchRun.status,0,branchRun.stderr);
  assert.equal(fs.existsSync(path.join(branchPreview,'sitemap.xml')),false);
  console.log('PASS Preview NOINDEX=true prevents accidental search indexing even if SITE_URL is set.');
  // The owner supplied public launch details; only the actual production branch
  // defaults to them. An explicit environment override remains authoritative.
  const productionDefaults = path.join(temp, 'production-defaults');
  const clean = { ...process.env };
  for (const key of ['SITE_URL','VITE_SITE_URL','NOINDEX','PUBLIC_OPERATOR_NAME','PUBLIC_SUPPORT_EMAIL','PUBLIC_REFUND_POLICY','LEGAL_PAGES_APPROVED']) delete clean[key];
  const launchRun = spawnSync(process.execPath, [generator], { cwd: root, env: { ...clean, CF_PAGES_BRANCH: 'main', BUILD_OUT_DIR: productionDefaults }, encoding: 'utf8' });
  assert.equal(launchRun.status, 0, launchRun.stderr);
  assert.match(fs.readFileSync(path.join(productionDefaults,'sitemap.xml'),'utf8'), /https:\/\/life-pulse-app\.pages\.dev/);
  const billing = fs.readFileSync(path.join(productionDefaults,'billing','index.html'),'utf8');
  assert.match(billing,/Wealth sam/);
  assert.match(billing,/hello\.lifepulse@gmail\.com/);
  assert.match(billing,/14 calendar days/);
  assert.match(billing,/mandatory consumer protections/);
  const launchPreview = path.join(temp,'launch-preview');
  const launchPreviewRun = spawnSync(process.execPath,[generator],{cwd:root,env:{...clean,CF_PAGES_BRANCH:'qa/launch-readiness',BUILD_OUT_DIR:launchPreview},encoding:'utf8'});
  assert.equal(launchPreviewRun.status,0,launchPreviewRun.stderr);
  assert.equal(fs.existsSync(path.join(launchPreview,'sitemap.xml')),false);
  console.log('PASS approved production defaults publish contact and refund terms; non-main builds stay noindex.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
