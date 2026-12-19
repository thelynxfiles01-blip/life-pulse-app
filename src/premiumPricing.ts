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
};

const supportedCountries = new Set(['NG', 'IN', 'BD', 'PH', 'ID', 'ZA', 'BR', 'EG']);

const defaultPricing: PremiumPricing = {
  countryCode: null,
  monthly: { amount: 799, currency: 'USD', localized: false },
  annual: { amount: 5999, currency: 'USD', localized: false },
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
  return { countryCode, monthly: result.monthly, annual: result.annual };
}

export function usePremiumPricing(): PremiumPricing {
  const [pricing, setPricing] = useState<PremiumPricing>(defaultPricing);

  useEffect(() => {
    let active = true;
    fetch('/api/pricing', { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('Regional pricing is temporarily unavailable.');
        return response.json() as Promise<unknown>;
      })
      .then(data => {
        const parsed = parsePricing(data);
        if (active && parsed) setPricing(parsed);
      })
      .catch(() => {
        // Keep the valid USD base prices if geolocation or Dodo pricing lookup fails.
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
