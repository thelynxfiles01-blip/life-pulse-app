-- Provider-level monthly counters so Groq primary use and GonkaRouter fallback are observable.
ALTER TABLE ai_monthly_usage ADD COLUMN groq_request_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_monthly_usage ADD COLUMN gonka_request_count INTEGER NOT NULL DEFAULT 0;
