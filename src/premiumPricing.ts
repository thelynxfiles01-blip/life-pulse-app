import { useEffect, useState } from 'react';

export type PremiumPriceQuote = {
  amount: number;
  currency: string;
  localized: boolean;
  available?: boolean;
};

export type PremiumPricing = {
  countryCode: string | null;
  monthly: PremiumPriceQuote;
  annual: PremiumPriceQuote;
  status: 'loading' | 'ready' | 'error';
};

const supportedCountries = new Set(['NG', 'IN', 'BD', 'PK', 'KE', 'GH', 'PH', 'ID', 'ZA', 'BR', 'EG']);

const defaultPricing: PremiumPricing = {
  countryCode: null,
  monthly: { amount: 799, currency: 'USD', localized: false },
  annual: { amount: 5999, currency: 'USD', localized: false },
  status: 'loading',
};

const countryLocales: Record<string, string> = {
  NG: 'en-NG', IN: 'en-IN', BD: 'en-BD', PK: 'en-PK', KE: 'en-KE', GH: 'en-GH',
  PH: 'en-PH', ID: 'en-ID', ZA: 'en-ZA', BR: 'pt-BR', EG: 'en-EG',
};

function isPriceQuote(value: unknown): value is PremiumPriceQuote {
  if (!value || typeof value !== 'object') return false;
  const quote = value as Record<string, unknown>;
  if (quote.available === false) return quote.amount === 0 && quote.currency === 'USD' && quote.localized === false;
  if (quote.available !== undefined && quote.available !== true) return false;
  return Number.isSafeInteger(quote.amount) && Number(quote.amount) > 0
    && typeof quote.currency === 'string' && /^[A-Z]{3}$/.test(quote.currency)
    && typeof quote.localized === 'boolean';
}

function parsePricing(value: unknown): PremiumPricing | null {
  if (!value || typeof value !== 'object') return null;
  const result = value as Record<string, unknown>;
  const countryCode = typeof result.countryCode === 'string' && supportedCountries.has(result.countryCode)
    ? result.countryCode : null;
  if (!isPriceQuote(result.monthly) || !isPriceQuote(result.annual)) return null;
  // Monthly and annual products are previewed independently. A product without
  // a local Dodo quote remains unavailable; never disguise USD as a regional price.
  return { countryCode, monthly: result.monthly, annual: result.annual, status: 'ready' };
}

// StrictMode can mount twice; share only an in-flight request, never a country
// across new visits. The edge determines the country from the current request.
let pendingPricing: Promise<PremiumPricing> | null = null;
function requestPricing(): Promise<PremiumPricing> {
  if (!pendingPricing) {
    pendingPricing = fetch('/api/pricing', {
      method: 'GET', headers: { Accept: 'application/json' },
      cache: 'no-store', credentials: 'same-origin',
    }).then(async response => {
      if (!response.ok) throw new Error('Regional pricing is temporarily unavailable.');
      const parsed = parsePricing(await response.json());
      if (!parsed) throw new Error('Regional pricing response was not valid.');
      return parsed;
    }).finally(() => { pendingPricing = null; });
  }
  return pendingPricing;
}

export function usePremiumPricing(enabled = true): PremiumPricing {
  // Never render the USD base price while a visitor's edge country is still unknown.
  // The endpoint returns an explicit USD quote for countries outside the localized coverage.
  const [pricing, setPricing] = useState<PremiumPricing>(defaultPricing);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setPricing(defaultPricing);
    requestPricing()
      .then(parsed => { if (active) setPricing(parsed); })
      .catch(() => {
        if (active) setPricing(current => ({ ...current, status: 'error' }));
      });
    return () => { active = false; };
  }, [enabled]);

  return pricing;
}

export function isPremiumPriceReady(pricing: PremiumPricing, plan: 'monthly' | 'annual'): boolean {
  if (pricing.status !== 'ready') return false;
  const quote = pricing[plan];
  // A supported country with no Dodo by-country override falls back to the real
  // product base price in USD. That is still a valid, purchasable quote.
  return quote.available !== false && (!pricing.countryCode || quote.localized || quote.currency === 'USD');
}

/** Dodo checkout preview amounts use hundredths, matching the Localized Pricing editor. */
export function formatPremiumPrice(quote: PremiumPriceQuote, countryCode: string | null): string {
  if (quote.available === false) return 'Price unavailable';
  const locale = quote.currency === 'USD' ? 'en-US' : countryCode ? countryLocales[countryCode] || 'en-US' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: quote.currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(quote.amount / 100);
  } catch {
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      .format(quote.amount / 100) + ' ' + quote.currency;
  }
}
