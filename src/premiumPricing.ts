import { useEffect, useState } from 'react';

export type PremiumPriceQuote = {
  amount: number;
  currency: string;
  localized: boolean;
};

export type PremiumPricing = {
  countryCode: string | null;
  monthly: PremiumPriceQuote;
  annual: PremiumPriceQuote;
  status: 'loading' | 'ready' | 'error';
};

const supportedCountries = new Set(['NG', 'IN', 'BD', 'PH', 'ID', 'ZA', 'BR', 'EG']);

const defaultPricing: PremiumPricing = {
  countryCode: null,
  monthly: { amount: 799, currency: 'USD', localized: false },
  annual: { amount: 5999, currency: 'USD', localized: false },
  status: 'loading',
};

const countryLocales: Record<string, string> = {
  NG: 'en-NG', IN: 'en-IN', BD: 'en-BD', PH: 'en-PH',
  ID: 'en-ID', ZA: 'en-ZA', BR: 'pt-BR', EG: 'en-EG',
};

function isPriceQuote(value: unknown): value is PremiumPriceQuote {
  if (!value || typeof value !== 'object') return false;
  const quote = value as Record<string, unknown>;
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
  // A covered country must have both product-specific localized rules. Never
  // silently show the USD fallback to a visitor inside the supported region.
  if (countryCode && (!result.monthly.localized || !result.annual.localized)) return null;
  return { countryCode, monthly: result.monthly, annual: result.annual, status: 'ready' };
}

export function usePremiumPricing(): PremiumPricing {
  // Never render the USD base price while a visitor's edge country is still unknown.
  // The endpoint returns an explicit USD quote for countries outside the localized coverage.
  const [pricing, setPricing] = useState<PremiumPricing>(defaultPricing);

  useEffect(() => {
    let active = true;
    fetch('/api/pricing', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    })
      .then(response => {
        if (!response.ok) throw new Error('Regional pricing is temporarily unavailable.');
        return response.json() as Promise<unknown>;
      })
      .then(data => {
        const parsed = parsePricing(data);
        if (!parsed) throw new Error('Regional pricing response was not valid.');
        if (active) setPricing(parsed);
      })
      .catch(() => {
        // Fail closed: do not show USD to a visitor whose country could not be resolved.
        if (active) setPricing(current => ({ ...current, status: 'error' }));
      });
    return () => { active = false; };
  }, []);

  return pricing;
}

/** Dodo returns localized amounts in the currency's smallest unit. */
export function formatPremiumPrice(quote: PremiumPriceQuote, countryCode: string | null): string {
  const locale = countryCode ? countryLocales[countryCode] || 'en-US' : 'en-US';
  try {
    const currencyFormat = new Intl.NumberFormat(locale, { style: 'currency', currency: quote.currency });
    const digits = currencyFormat.resolvedOptions().maximumFractionDigits ?? 2;
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: quote.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(quote.amount / (10 ** digits));
  } catch {
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      .format(quote.amount / 100) + ' ' + quote.currency;
  }
}
