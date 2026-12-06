# Life Pulse AI usage and cost guard

## Provider route

- **Primary:** Groq API, model `openai/gpt-oss-20b` by default. The application does not assume that a provider key is financially free just because a local setting says “free”. It estimates every request at conservative paid-rate floors before contacting a provider, so a provider-account plan change does not silently bypass the application budget.
- **Fallback:** GonkaRouter API, model `MiniMaxAI/MiniMax-M2.7` by default. It is tried only if Groq is absent or returns a retryable failure such as HTTP 408/425/429, a 5xx, timeout, or empty output. Authentication/configuration errors do not trigger fallback so a broken Groq key cannot silently consume Gonka credit.
- Secrets are server-side: `GROQ_API_KEY` and optional `GONKAROUTER_API_KEY`. The browser never receives either value.
- Groq's free quota is not unlimited. Rate limits vary by model and account. Monitor provider usage and expect AI to pause or route through fallback under rate limits.
- GonkaRouter currently advertises a one-time trial credit and dynamically adjusted token pricing. It is not an unlimited or permanently free fallback. If you do not want fallback credit consumed, leave `GONKAROUTER_API_KEY` unset; temporary Groq errors will pause AI instead.

## Usage and budget controls

- Request limits are per authenticated user and also for guests using a SHA-256 hash of the connecting IP address. Defaults: guest 2/day, free account 3/day, Premium 12/day.
- The D1 ledger records daily request counts, estimated input/output tokens, monthly provider request attempts, provider-specific estimated costs and in-flight reservations. Each actual provider attempt is counted, including failed primary/fallback requests; failed attempts release the user's daily allowance but still consume the global monthly request allowance. Timeouts may happen after a provider processed a request, so failed attempts retain a bounded cost estimate.
- Defaults: guests 2 requests / 2,500 tokens daily; signed-in Free users 3 requests / 5,000 tokens daily; Premium 12 requests / 15,000 tokens daily.
- `AI_MONTHLY_BUDGET_USD=1` is an application-level estimated-cost guard, not an invoice or provider-side spend cap. `AI_MONTHLY_REQUEST_LIMIT=5000` adds a separate global attempt ceiling. Before generation, the code reserves for every configured provider that could be called, using provider-specific configured rates; after generation it commits estimates for the actual attempts. This can still pause AI conservatively and is not exact provider billing.
- Groq's current model page lists `openai/gpt-oss-20b` at $0.17/1M input and $0.36/1M output tokens; the configured estimate matches those values and never falls below that paid-rate floor. GonkaRouter's current pricing page lists a dynamic $0.0049/1M tokens for MiniMax M2.7; `GONKAROUTER_PRICE_PER_MILLION=0.012` is a conservative planning estimate. Both providers can change pricing, so confirm account rates regularly.
- Output tokens default to 250 for standard reads and 500 for Premium deep reads. Prompt inputs, body size, daily request/token counts, monthly attempt count, and estimated budget are bounded before provider generation. The token/cost reservation is intentionally conservative; it reduces risk but is not an exact financial ledger or a substitute for provider-side billing alerts. To avoid paid fallback usage, do not configure `GONKAROUTER_API_KEY` until you have reviewed and accepted the cost model; in that case AI pauses if Groq is unavailable or rate-limited.

## Reliability and accuracy

Life Score, Balance, task outcomes and pattern summaries remain deterministic. AI receives selected current context and sealed-history summaries to explain evidence; Life Pulse does not train or fine-tune a private model for each user. If both providers are unavailable or quotas are exhausted, the deterministic planner remains usable and AI recommendations fail safely.

## Scale reality

Do not promise unlimited AI or one-million-user service on free provider quotas. Measure daily active users, calls per user, input/output tokens, provider quotas, D1 writes, account recovery/email volumes, and retention before raising limits. The fallback API may be cheaper but its trial credit is finite.
