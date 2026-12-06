# AI providers, shared feed and usage accounting

Provider calls run in the Cloudflare backend, not in the browser. The shared Life Pulse feed is generated once per UTC date, stored in D1, and served from that cache; it does not call an AI provider for every viewer. Decision Room remains a controlled, authenticated/quota-limited backend interaction and uses the reusable Life Pulse personality policy. If provider generation is unavailable, the feed may return local prompts explicitly marked `generated: false`; those prompts are not described as AI output.

## Groq primary

1. Create a GroqCloud account at https://console.groq.com/.
2. Create an API key. Keep it private.
3. In Cloudflare Pages project `life-pulse-app` → Settings → Variables and Secrets, add a **Production Secret** named `GROQ_API_KEY`. Keep it out of Preview unless deliberately configured there.
4. The configured `openai/gpt-oss-20b` model is listed as a Groq production model. Groq's current model page lists $0.17/1M input and $0.36/1M output tokens; the checked-in estimate matches those rates and applies a minimum floor. Confirm account-specific limits and pricing before relying on it.
5. Review current model prices and request/token ceilings in your provider account. The application uses conservative cost estimates and budgets; these are not provider-side spending caps. Do not add billing just for deployment.

Groq limits are model-specific; a 429 is possible. Retryable rate-limit, timeout, empty-response, and server failures may try the configured fallback. Invalid credentials and malformed requests are not silently rerouted.

## GonkaRouter fallback (optional)

1. Create an account at https://gonkarouter.io/.
2. Create an API key in its dashboard. The provider advertises a one-time trial credit for new users; verify credit is present before relying on it.
3. Add it in Cloudflare as a **Secret** named `GONKAROUTER_API_KEY`. Do not commit it to GitHub.
4. The configured model is `MiniMaxAI/MiniMax-M2.7`, listed in GonkaRouter's model catalog. The backend uses its OpenAI-compatible chat-completions route at `https://api.gonkarouter.io/v1/chat/completions` with Bearer authentication. GonkaRouter documents Bearer authentication and OpenAI-compatible model use; no paid live request was made for this verification.
5. The current GonkaRouter pricing page lists a dynamic $0.0049/1M token rate for MiniMax M2.7. `GONKAROUTER_PRICE_PER_MILLION=0.012` is a deliberately conservative source-side estimate, not a guaranteed current quote or a provider billing cap. Review the account price and raise the estimate if needed.

GonkaRouter is not assumed to be free. Do not add credit unless the expense is approved. The application budget accounts for individual provider attempts when a retryable Groq failure causes fallback, because a timed-out request may have been processed before the fallback call. It may pause AI conservatively and cannot guarantee invoice-exact billing.

## Routing, limits and failure behavior

- Groq is attempted first when `GROQ_API_KEY` is present.
- If Groq is not configured, GonkaRouter can serve as the only configured provider.
- If Groq returns an HTTP 408, 425, 429, 5xx, timeout or empty response, GonkaRouter is tried when its key is configured.
- Bad Groq credentials or a malformed request do not trigger backup, preventing silent backup-credit use from a configuration mistake.
- API responses identify the provider used for troubleshooting. Health checks reveal only whether keys are configured, never their values.
- If you require a strictly no-credit-use setup, do not configure `GONKAROUTER_API_KEY`; AI pauses when Groq is rate-limited instead. Core task tracking, scores and local pattern summaries continue.
- When both providers fail, the API reports an error instead of returning a success-shaped deterministic substitute. The shared feed has a separate, clearly labelled local-content fallback.
- Shared content is not personalized and has no access to user data. Decision Room uses authenticated account context, quotas, consent and the server-side provider path; provider credentials are never sent to the browser.
- The personality policy permits direct, playful challenge about recorded avoidant behavior while forbidding attacks on identity, health, worth, or circumstances. Users can select gentler or disabled roast intensity; the app must not fabricate recorded history.

## Required secret names

- `GROQ_API_KEY` (primary provider)
- `GONKAROUTER_API_KEY` (optional fallback)

Never put provider keys in `wrangler.toml`, a `VITE_` variable, `.env`, GitHub or frontend source. Configure them as encrypted Cloudflare runtime secrets. Verify presence without printing values.

## Official references

- Groq rate limits: https://console.groq.com/docs/rate-limits
- Groq models and current production-model pricing: https://console.groq.com/docs/models
- GonkaRouter integration guide: https://gonkarouter.io/docs
- GonkaRouter model catalog: https://gonkarouter.io/models
- GonkaRouter current pricing: https://gonkarouter.io/pricing

## Inspect provider usage estimates in D1

After migrations are applied, the monthly table records provider-attempt counts, reported or bounded estimated tokens, and application-side estimated costs. Failed provider attempts are included when the application can account for them. In Cloudflare D1 → SQL Console, run:

```sql
SELECT month, request_count, groq_request_count, gonka_request_count,
       input_tokens, output_tokens, estimated_cost_usd, reserved_cost_usd
FROM ai_monthly_usage
ORDER BY month DESC;
```

These are application-side estimates and attempt counts, not provider invoice data, exact tokens for every failed request, or a provider spending cap. Compare them to the Groq usage dashboard and GonkaRouter account usage.
