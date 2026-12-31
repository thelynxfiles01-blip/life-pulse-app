import fs from 'node:fs';
import path from 'node:path';
import { publicPages, renderPublicPage } from './public-pages.mjs';

const outputDir = path.resolve(process.env.BUILD_OUT_DIR || 'dist');
// Public launch details supplied and approved by the operator on December 30, 2026.
// Main-branch production defaults only; a custom domain or explicit environment
// setting can override them. Preview and developer builds stay fail-closed.
const launchProduction = process.env.CF_PAGES_BRANCH === 'main';
const inputOrigin = process.env.SITE_URL ?? process.env.VITE_SITE_URL ?? (launchProduction ? 'https://life-pulse-app.pages.dev' : '');
const explicitIndex = /^(0|false|no)$/i.test(process.env.NOINDEX ?? (launchProduction ? 'false' : 'true'));
const operator = (process.env.PUBLIC_OPERATOR_NAME ?? (launchProduction ? 'Wealth sam' : '')).trim();
const supportEmail = (process.env.PUBLIC_SUPPORT_EMAIL ?? (launchProduction ? 'hello.lifepulse@gmail.com' : '')).trim();
const refundPolicy = (process.env.PUBLIC_REFUND_POLICY ?? (launchProduction ? "For your first paid monthly or annual Premium subscription, you may request a full refund within 14 calendar days of the initial purchase, without needing to explain why. Email hello.lifepulse@gmail.com with your account email and Dodo receipt or order reference; we will coordinate the refund with Dodo Payments, the merchant of record. Approved refunds are returned to the original payment method and paid access will end; bank processing times vary. Cancelling before renewal prevents future subscription charges but does not automatically refund an already completed renewal. Contact support promptly for accidental renewal, duplicate or unauthorized charges, or paid access that was not delivered; we will review these separately. We may decline discretionary requests involving documented fraud or repeated refund abuse. Nothing in this policy limits mandatory consumer protections, cancellation, withdrawal or refund rights under applicable law. Never send passwords or card details." : '')).trim();
const legalApproved = process.env.LEGAL_PAGES_APPROVED ?? (launchProduction ? 'true' : 'false');
const legalReady = Boolean(operator && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(supportEmail) && refundPolicy && legalApproved === 'true');
const isPreview = Boolean(process.env.CF_PAGES_BRANCH && process.env.CF_PAGES_BRANCH !== 'main');
let origin = '';

if (inputOrigin.trim()) {
  let parsed;
  try {
    parsed = new URL(inputOrigin.trim());
  } catch {
    throw new Error('SITE_URL must be a full URL, such as https://your-domain.com');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('SITE_URL must use https:// (http:// is allowed only for local testing).');
  }
  if (parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.username || parsed.password) {
    throw new Error('SITE_URL must be an origin only, without a path, query, credentials, or fragment.');
  }
  if (parsed.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(parsed.hostname)) {
    throw new Error('Use https:// for a public SITE_URL.');
  }
  origin = parsed.origin;
}

// Fail closed for indexing until the owner explicitly configures a public origin.
const noindex = !explicitIndex || !origin || !legalReady || isPreview;
fs.mkdirSync(outputDir, { recursive: true });
const robotsLines = [
  'User-agent: *',
  noindex ? 'Disallow: /' : 'Allow: /',
  ...(noindex ? [] : ['Disallow: /api/']),
];
if (origin && !noindex) robotsLines.push(`Sitemap: ${origin}/sitemap.xml`);
fs.writeFileSync(path.join(outputDir, 'robots.txt'), `${robotsLines.join('\n')}\n`, 'utf8');

const sitemapPath = path.join(outputDir, 'sitemap.xml');
if (origin && !noindex) {
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ['/', ...publicPages.map(page => `/${page.slug}/`)].map(url => `  <url><loc>${origin}${url}</loc></url>\n`).join('') +
    `</urlset>\n`;
  fs.writeFileSync(sitemapPath, sitemap, 'utf8');
} else if (fs.existsSync(sitemapPath)) {
  fs.rmSync(sitemapPath);
}

const indexPath = path.join(outputDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  const robotsContent = noindex ? 'noindex,nofollow' : 'index,follow';
  if (/<meta\s+name="robots"\s+content="[^"]*"\s*\/?\s*>/i.test(html)) {
    html = html.replace(/(<meta\s+name="robots"\s+content=")[^"]*("\s*\/?\s*>)/i, `$1${robotsContent}$2`);
  }
  if (origin) {
    const canonicalPattern = /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?\s*>/i;
    const canonical = `<link rel="canonical" href="${origin}/" />`;
    html = canonicalPattern.test(html)
      ? html.replace(canonicalPattern, canonical)
      : html.replace(/<\/head>/i, `  ${canonical}\n  </head>`);
    html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*("\s*\/?\s*>)/i, `$1${origin}/$2`);
  }
  fs.writeFileSync(indexPath, html, 'utf8');
}

for (const page of publicPages) {
  const directory = path.join(outputDir, page.slug);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), renderPublicPage(page, { origin, noindex, operator, supportEmail, refundPolicy, legalReady }), 'utf8');
}

if (noindex) {
  console.warn('[SEO] Search indexing is disabled until SITE_URL is set, NOINDEX is false, and operator/contact/refund information is approved. Configure production only when the public site is ready.');
} else {
  console.log(`[SEO] Generated robots.txt, sitemap.xml and absolute canonical metadata for ${origin}`);
}
