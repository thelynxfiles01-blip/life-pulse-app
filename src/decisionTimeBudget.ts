// The local calculation intentionally handles only an explicit, unambiguous
// two-duration minute budget. It is not an LLM and never sends a request.
// A conditional total is safer than guessing task order, overlap or priorities.
export type DecisionTimeBudget = { available: number; first: number; second: number; required: number; shortfall: number };
export function readDecisionTimeBudget(question: string): DecisionTimeBudget | null {
  const text = question.trim().slice(0, 1000);
  if (/\b(?:or|either|about|around|approximately|at least|at most|up to|between|overlap|simultaneously|parallel|already|remaining|additional|hours?|seconds?)\b/i.test(text)) return null;
  const available = /\b(?:I (?:only )?have|I(?:'|’)ve got)\s+(\d{1,4})\s*(?:minutes?|mins?)\b/i.exec(text);
  if (!available || available.index === undefined) return null;
  const allDurations = [...text.matchAll(/\b\d{1,4}\s*(?:minutes?|mins?)\b/gi)];
  if (allDurations.length !== 3 || allDurations[0].index !== available.index + available[0].indexOf(available[1])) return null;
  const rest = text.slice(available.index + available[0].length);
  const estimates = [...rest.matchAll(/\b(?:needs?|takes?|requires?)\s+(\d{1,4})\s*(?:minutes?|mins?)\b/gi)];
  if (estimates.length !== 2 || estimates[0].index === undefined || estimates[1].index === undefined) return null;
  if (!/\band\b/i.test(rest.slice(estimates[0].index + estimates[0][0].length, estimates[1].index))) return null;
  const [capacity, first, second] = [Number(available[1]), Number(estimates[0][1]), Number(estimates[1][1])];
  if ([capacity, first, second].some(n => !Number.isInteger(n) || n < 1 || n > 1440)) return null;
  const required = first + second;
  return { available: capacity, first, second, required, shortfall: Math.max(0, required - capacity) };
}
export function describeDecisionTimeBudget(budget: DecisionTimeBudget): string {
  const difference = budget.available - budget.required;
  return `If both tasks need separate time: ${budget.first} + ${budget.second} = ${budget.required} minutes, with ${budget.available} available. ${difference < 0 ? `${budget.shortfall}-minute shortfall.` : difference === 0 ? 'No spare time.' : `${difference} minutes spare.`}`;
}
