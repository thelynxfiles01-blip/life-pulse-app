# Public launch checklist
The existing Pages preview stays out of indexing. The real public origin and approved policy details are required before indexing is enabled. These templates are plain-language drafts for owner/legal review, not a determination of regulatory compliance.

Cloudflare Pages **Production** build variables:
- SITE_URL: exact HTTPS custom-domain origin (no path).
- PUBLIC_OPERATOR_NAME: verified legal/business operator.
- PUBLIC_SUPPORT_EMAIL: working public support/privacy email.
- PUBLIC_REFUND_POLICY: owner-approved refund statement, consistent with Dodo and applicable law.
- LEGAL_PAGES_APPROVED=true only after verifying controller identity, account deletion/access workflow, applicable privacy rights, provider/data retention, transfer terms, and billing/refund policy.
- NOINDEX=false only when the site is ready to be indexed.

After redeployment: inspect home, /about/, /privacy/, /terms/, /billing/, /contact/, /robots.txt, /sitemap.xml, and confirm noindex response headers on /app and /metrics. Add the custom domain to Google Search Console, verify DNS, submit sitemap.xml, and request indexing for the homepage. Google determines crawling and indexing; a valid sitemap does not guarantee immediate inclusion. Configure Google sign-in separately (Firebase OAuth provider and authorized domain), and independently test sign-in, sync, and checkout. No live payment is needed merely to verify displayed regional quotes; verify actual checkout totals and provider configuration before advertising.
