import fs from 'node:fs';
import path from 'node:path';
import { publicPages, renderPublicPage } from './public-pages.mjs';

const outputDir = path.resolve(process.env.BUILD_OUT_DIR || 'dist');
const inputOrigin = process.env.SITE_URL || process.env.VITE_SITE_URL || '';
const explicitIndex = /^(0|false|no)$/i.test(process.env.NOINDEX || '');
const operator = (process.env.PUBLIC_OPERATOR_NAME || '').trim();
const supportEmail = (process.env.PUBLIC_SUPPORT_EMAIL || '').trim();
const refundPolicy = (process.env.PUBLIC_REFUND_POLICY || '').trim();
const legalReady = Boolean(operator && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(supportEmail) && refundPolicy && process.env.LEGAL_PAGES_APPROVED === 'true');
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
