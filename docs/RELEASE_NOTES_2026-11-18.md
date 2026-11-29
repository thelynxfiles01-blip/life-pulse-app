# Life Pulse release notes — 18 November 2026

## Updated Cloudflare candidate

- Share actions now include the planner URL in the image footer, native share URL metadata and invitation text.
- The landing recovery stores a completion timestamp. A returning visitor skips the completed walkthrough by default, can reopen the explanation or start a new reset, and is routed directly to the planner from repeat-use CTAs.
- Landing recovery completion is part of Firebase-authenticated account-memory sync, allowing it to move to another device after sign-in and sync. The no-account first experience remains local-first.
- Added/retained a free day-one Decision Room and bounded multi-turn conversation in the Cloudflare planner.
- Premium Deep Expert context accepts up to 30 recent sealed days when supplied.
- No customer-owned Google Cloud project is required: Firebase Auth remains sign-in and Cloudflare D1 stores synced state.

## Verification boundary

Source simulations and route tests are run separately. A dependency-backed Vite build, full TypeScript check, live Firebase/D1/Dodo/AI integration, native social-share target behaviour and real-browser visual E2E still need to pass before public production release.
