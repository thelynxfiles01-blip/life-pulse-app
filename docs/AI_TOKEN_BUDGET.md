# Life Pulse AI usage and cost guard

## Provider route

- **Primary:** Groq API, model `openai/gpt-oss-20b` by default. The application does not assume that a provider key is financially free just because a local setting says “free”. It estimates every request at conservative paid-rate floors before contacting a provider, so a provider-account plan change does not silently bypass the application budget.
- **Fallback:** GonkaRouter API, model `MiniMaxAI/MiniMax-M2.7` by default. It is tried only if Groq is absent or returns a retryable failure such as HTTP 408/425/429, a 5xx, timeout, or empty output. Authentication/configuration errors do not trigger fallback so a broken Groq key cannot silently consume Gonka credit.
- Secrets are server-side: `GROQ_API_KEY` and optional `GONKAROUTER_API_KEY`. The browser never receives either value.
- Groq's free quota is not unlimited. Rate limits vary by model and account. Monitor provider usage and expect AI to pause or route through fallback under rate limits.
- GonkaRouter currently advertises a one-time trial credit and dynamically adjusted token pricing. It is not an unlimited or permanently free fallback. If you do not want fallback credit consumed, leave `GONKAROUTER_API_KEY` unset; temporary Groq errors will pause AI instead.

## Usage and budget controls

- Request limits are per authenticated user and also for guests using a SHA-256 hash of the connecting IP address. Defaults: guest 2/day, free account 3/day, Premium 12/day.
- The D1 ledger records daily request counts, estimated input/output tokens, monthly provider request attempts, conservative estimated costs and in-flight reservations. Failed provider attempts release the user's daily allowance, but still consume the global monthly request allowance; because timeouts can happen after a provider has processed a request, failed attempts also retain a conservative cost estimate.
- Defaults: guests 2 requests / 2,500 tokens daily; signed-in Free users 3 requests / 5,000 tokens daily; Premium 12 requests / 15,000 tokens daily.
- `AI_MONTHLY_BUDGET_USD=1` is a conservative application-level estimated-cost guard for every AI request, not an invoice, provider-side spend cap, or promise of exact billing. `AI_MONTHLY_REQUEST_LIMIT=5000` adds a separate global request ceiling. Every AI action reserves and commits a conservative paid-rate estimate even if the provider is believed to be on a free tier. When both provider keys are configured, the reservation budgets for two possible provider attempts because a timed-out primary might have been processed before fallback. This intentionally overestimates many successful-primary calls and can pause AI before the invoice reaches the estimate.
- GonkaRouter advertises dynamically adjusted pricing. On 20 November 2026, the MiniMax M2.7 model page showed $0.0060/1M tokens; the app now defaults to `GONKAROUTER_PRICE_PER_MILLION=0.012`, a 2x planning buffer against that observed price. Broker pricing may differ from protocol-level rates and can change; verify your account dashboard before launch and raise the estimate if needed. The estimator also reserves at the Groq paid-rate floors rather than treating Groq free-tier calls as financially free. This remains an application-side estimate, not a guaranteed provider-side spend cap.
- Output tokens default to 250 for standard reads and 500 for Premium deep reads. Prompt inputs, body size, daily request/token counts, monthly attempt count, and estimated budget are bounded before provider generation. The token/cost reservation is intentionally conservative; it reduces risk but is not an exact financial ledger or a substitute for provider-side billing alerts. To avoid paid fallback usage, do not configure `GONKAROUTER_API_KEY` until you have reviewed and accepted the cost model; in that case AI pauses if Groq is unavailable or rate-limited.

## Reliability and accuracy

Life Score, Balance, task outcomes and pattern summaries remain deterministic. AI receives selected current context and sealed-history summaries to explain evidence; Life Pulse does not train or fine-tune a private model for each user. If both providers are unavailable or quotas are exhausted, the deterministic planner remains usable and AI recommendations fail safely.

## Scale reality

Do not promise unlimited AI or one-million-user service on free provider quotas. Measure daily active users, calls per user, input/output tokens, provider quotas, D1 writes, account recovery/email volumes, and retention before raising limits. The fallback API may be cheaper but its trial credit is finite.
