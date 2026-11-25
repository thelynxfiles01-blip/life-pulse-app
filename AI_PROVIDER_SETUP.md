# AI provider setup (cost-conscious launch)

## 1. Groq primary

1. Create a GroqCloud account at https://console.groq.com/.
2. Create an API key. Keep it private.
3. In Cloudflare Pages → your `life-pulse` project → Settings → Variables and Secrets, add a **Secret** named `GROQ_API_KEY`.
4. The default model is `openai/gpt-oss-20b`. Check that it is available for your account and review your model-specific free limits in Groq's console.
5. Review the model price and request/token ceilings visible in your own Groq console before enabling AI. The app always reserves a conservative paid-rate estimate even if your provider account currently has free-tier access; this avoids relying on a local flag as a billing guarantee. Do not upgrade or add billing just for deployment.

Groq's official rate limits are model-specific; a 429 is normal when an account/model limit is reached. This code treats 429/timeout/5xx as retryable and may call the backup if configured.

## 2. GonkaRouter fallback (optional, budgeted)

1. Create an account at https://gonkarouter.io/.
2. Create an API key in its dashboard. The provider advertises a one-time trial credit for new users; verify credit is present before relying on it.
3. Add it in Cloudflare as a **Secret** named `GONKAROUTER_API_KEY`. Do not commit it to GitHub.
4. The default model is `MiniMaxAI/MiniMax-M2.7`. Its OpenAI-compatible endpoint used by the backend is `https://api.gonkarouter.io/v1/chat/completions`.
5. `GONKAROUTER_PRICE_PER_MILLION=0.012` is a deliberately cautious planning estimate, set at 2x the $0.006/1M price observed for MiniMax M2.7 on 20 November 2026. GonkaRouter pricing is dynamic and broker retail pricing may differ from protocol-level rates. Verify the exact account price in the dashboard before enabling the fallback; increase this estimate if the dashboard is higher. This remains an application-side estimate, not a provider billing cap.

GonkaRouter is not permanently free. Once any promotional credit is exhausted, calls can fail until you add credit. The application budget reserves for up to two provider attempts when both keys are configured, because a timed-out primary may have been processed before fallback. This can pause AI early, and it cannot guarantee exact provider billing. Because GonkaRouter uses credit/top-up, do not add funds unless you deliberately accept that expense.

## 3. How routing works

- Groq is attempted first when `GROQ_API_KEY` is present.
- If Groq is not configured, GonkaRouter can serve as the only configured provider.
- If Groq returns an HTTP 408, 425, 429, 5xx, timeout or empty response, GonkaRouter is tried when its key is configured.
- Bad Groq credentials or a malformed request do not trigger backup, preventing silent backup-credit use from a configuration mistake.
- The API response contains `provider: "Groq"` or `provider: "GonkaRouter"` for troubleshooting. The health check reveals only whether keys are configured, never their values.
- If you require a strictly no-credit-use setup, do not configure `GONKAROUTER_API_KEY`; AI pauses when Groq is rate-limited instead. Core task tracking, scores and local pattern summaries continue.

## 4. Minimal required Cloudflare secrets

- `GROQ_API_KEY` (primary)
- `GONKAROUTER_API_KEY` (optional backup)

No AI provider key should be in `wrangler.toml`, a `VITE_` variable, `.env`, GitHub or frontend source. Redeploy after changing settings if Cloudflare indicates the new configuration has not taken effect.

## Official references

- Groq rate limits: https://console.groq.com/docs/rate-limits
- Groq models: https://console.groq.com/docs/models
- GonkaRouter quickstart: https://gonkarouter.io/docs
- GonkaRouter pricing: https://gonkarouter.io/pricing

## Inspect provider usage in D1

After migrations have been applied, the monthly table records estimated total usage and counts by AI provider. In Cloudflare D1 → SQL Console, run:

```sql
SELECT month, request_count, groq_request_count, gonka_request_count,
       input_tokens, output_tokens, estimated_cost_usd, reserved_cost_usd
FROM ai_monthly_usage
ORDER BY month DESC;
```

These are application-side estimates and counts, not provider invoice data. Compare them to the Groq usage dashboard and GonkaRouter balance/usage page.
