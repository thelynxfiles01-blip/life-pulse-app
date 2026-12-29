// Small conservative checks for decisions that do not require a language model.
export type EvidenceDay = { completed?: number; total?: number; date?: string };
type TimeItem = { label: string; duration: number; protected: boolean; flexible: boolean };
const minutes = /\b(\d{1,4})\s*(?:minutes?|mins?)\b/gi;
const unambiguous = (q: string) => !/\b(?:or|either|between|overlap|simultaneously|parallel|already|remaining|additional|hours?|seconds?)\b/i.test(q) && !/\b(?:about|around|approximately|at least|at most|up to)\s+\d/i.test(q);
const sensitive = /\b(?:emergency|medication|dosage|surgery|medical|legal|court|investment|loan|danger|injury|suicide|self.harm)\b/i;
function readTimeItems(question: string): { available: number; items: TimeItem[] } | null {
  const q = question.trim().slice(0, 1000);
  if (!unambiguous(q) || sensitive.test(q)) return null;
  const cap = /\b(?:I (?:only )?have|I(?:'|’)ve got)\s+(\d{1,4})\s*(?:minutes?|mins?)\b/i.exec(q);
  if (!cap || cap.index === undefined) return null;
  const available = Number(cap[1]);
  if (available < 1 || available > 1440) return null;
  const rest = q.slice(cap.index + cap[0].length);
  const clauses = rest.split(/[.!?;]+|\s+and\s+(?=(?:a|an|the|my|I)\b)/i);
  const items: TimeItem[] = [];
  for (const clause of clauses) {
    const m = /^\s*(.+?)\s+(?:needs?|takes?|requires?|for)\s+(\d{1,4})\s*(?:minutes?|mins?)\b(.*)$/i.exec(clause);
    if (!m) continue;
    const label = m[1].trim().replace(/^I (?:also )?promised to /i, '').trim();
    const duration = Number(m[2]);
    if (!label || label.length > 100 || duration < 1 || duration > 1440) return null;
    items.push({
      label, duration,
      protected: /\b(?:due (?:today|tonight|tomorrow)|deadline (?:today|tonight|tomorrow)|promised|non.negotiable|must complete)\b/i.test(clause),
      flexible: /\b(?:streak|optional|flexible|can wait|can defer|no deadline)\b/i.test(clause),
    });
  }
  if (items.length < 2 || items.length > 4 || [...q.matchAll(minutes)].length !== items.length + 1) return null;
  return { available, items };
}
function localTimeDecision(question: string): string | null {
  const budget = readTimeItems(question);
  if (!budget) return null;
  const { available, items } = budget;
  const fixed = items.filter(i => i.protected);
  const optional = items.filter(i => !i.protected);
  const total = items.reduce((n, i) => n + i.duration, 0);
  const fixedTime = fixed.reduce((n, i) => n + i.duration, 0);
  const spare = available - fixedTime;
  // Only resolve a conflict locally when expressed obligations fit and every
  // other action is explicitly flexible or streak-related. Otherwise let the
  // expert compare the trade-offs rather than inventing priorities.
  if (total <= available || !fixed.length || !optional.length || spare < 0 ||
      optional.some(i => !i.flexible || i.duration <= spare)) return null;
  const format = (i: TimeItem) => '“' + i.label + '” (' + i.duration + ' min)';
  const protect = fixed.map(format).join(' + ');
  const defer = optional.map(format).join(' and ');
  return [
    'MY READ',
    'Protect ' + protect + '. Defer ' + defer + ' rather than squeezing it in. That is a feasible recommendation if the stated durations are separate and accurate.',
    'TRADE-OFF',
    'All full tasks require ' + items.map(i => i.duration).join(' + ') + ' = ' + total + ' minutes. You have ' + available + ', a ' + (total - available) + '-minute shortfall. The protected obligations use ' + fixedTime + ', leaving ' + spare + ' minutes; the deferred action(s) cannot each fit in that remainder. Check whether a missed streak has any real consequence rather than assuming it does.',
    'NEXT MOVE:',
    'Reserve ' + fixedTime + ' minutes for ' + protect + '; leave ' + spare + ' minutes uncommitted. Reschedule ' + defer + '.',
    'CHECKPOINT',
    'At the end of your stated window, check whether the protected obligations are complete and the deferred action has a realistic next slot.',
    'WHAT WOULD CHANGE IT',
    'A different deadline, a consequential streak penalty, a shorter confirmed estimate, or a longer available window would justify recalculating. Do not count time twice.',
  ].join('\n\n');
}
function localHistoryDecision(question: string, days: EvidenceDay[]): string | null {
  if (days.length >= 3 || !/\b(?:recurring|pattern|usually|main problem|keeps happening)\b/i.test(question)
    || !/\b(?:record|history|sealed|evidence|based on|based only|first day|returning)\b/i.test(question)
    || sensitive.test(question)) return null;
  const valid = days.filter(d => typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date));
  const completed = valid.reduce((n, d) => n + (d.completed || 0), 0);
  const total = valid.reduce((n, d) => n + (d.total || 0), 0);
  const signal = valid.length ? 'Your dated archive has ' + valid.length + (valid.length === 1 ? ' sealed day, with ' : ' sealed days, with ') + completed + ' of ' + total + ' recorded moves completed.' : 'There are no dated sealed days available for this comparison.';
  const procrastination = /\bprocrastinat/i.test(question) && /\b(?:balanc|scope|plan)\w*/i.test(question);
  return [
    'MY READ', signal + ' This is a baseline, not evidence of a recurring cause. I cannot yet identify which explanation is correct.',
    'TRADE-OFF', procrastination
      ? 'Late starts despite a clear, feasible first step would support a start-friction hypothesis. Starting on time but repeatedly exceeding estimates or switching unfinished tasks would support a planning/scope hypothesis. Neither is established by one day.'
      : 'A single outcome can have several causes: task size, interruptions, timing, energy, or changing priorities. Do not label yourself from an isolated result.',
    'NEXT MOVE:', 'Tomorrow record one important task’s planned start, actual start, expected duration, actual duration, outcome, and the reason for any change. Keep the task small enough to make the comparison meaningful.',
    'CHECKPOINT', 'After at least three dated comparable days, compare the gaps between planned and actual starts, and estimated and actual effort. More observations may be needed; this is not a diagnosis.',
    'WHAT WOULD CHANGE IT', 'Repeatedly late starts versus repeated underestimation or interruption would change which experiment is worth trying first.',
  ].join('\n\n');
}
function localConversionDecision(question: string): string | null {
  if (!/\b(?:which|compare|learn from|test next)\b/i.test(question) || sensitive.test(question)) return null;
  const matches = [...question.matchAll(/(?:^|[.!?;,]\s*|\bwhile\s+|\band\s+)([A-Za-z][\w-]*(?:\s+[\w-]+){0,2})\s+(?:got|had|received)\s+([\d,]+)\s+views?\s+and\s+([\d,]+)\s+(?:website\s+)?sign[- ]?ups?\b/gi)];
  if (matches.length !== 2) return null;
  const results = matches.map(m => ({ label: m[1].replace(/^while\s+|^and\s+/i,''), views: Number(m[2].replace(/,/g,'')), signups: Number(m[3].replace(/,/g,'')) }));
  if (results.some(r => !Number.isSafeInteger(r.views) || !Number.isSafeInteger(r.signups) || r.views <= 0 || r.signups < 0 || r.signups > r.views)) return null;
  const rate = (r: typeof results[number]) => r.signups / r.views;
  const ranked = [...results].sort((a,b) => rate(b)-rate(a));
  if (rate(ranked[0]) === rate(ranked[1])) return null;
  const display = (r: typeof results[number]) => r.label + ': ' + r.signups + '/' + r.views + ' = ' + (rate(r)*100).toFixed(4).replace(/\.?0+$/,'') + '% signup rate';
  return [
    'MY READ', 'Learn from ' + ranked[0].label + ' first if your goal is signup efficiency. ' + results.map(display).join('; ') + '. These are observed rates, not proof that either creative caused the result.',
    'TRADE-OFF', ranked[0].label + ' has the higher observed signup rate, while the view totals measure reach, not sales or retention. With only two observations and small signup counts, audience, placement, timing, and chance may explain the difference.',
    'NEXT MOVE:', 'Make one follow-up using the higher-conversion video as the starting point. Change only one element (for example the call to action), and keep the offer and measurement window comparable where practical.',
    'CHECKPOINT', 'Record both views and signups over the same measurement window. Compare signup rates and absolute signups with the original versions; repeat if the counts are still small. Do not declare a winner from reach alone.',
    'WHAT WOULD CHANGE IT', 'A different audience or offer, or further comparable videos that reverse the observed rate difference, would change the recommendation.',
  ].join('\n\n');
}
export function builtInTimeEvidence(question: string): string | null {
  const budget = readTimeItems(question);
  if (!budget) return null;
  const total = budget.items.reduce((n, i) => n + i.duration, 0);
  const difference = budget.available - total;
  return 'If the stated tasks need separate time: ' + budget.items.map(i => i.duration).join(' + ') + ' = ' + total + ' minutes, with ' + budget.available + ' available. ' +
    (difference < 0 ? (-difference) + '-minute shortfall.' : difference === 0 ? 'No spare time.' : difference + ' minutes spare.');
}
export function builtInDeepDecision(question: string, days: EvidenceDay[], hasConversation: boolean): string | null {
  if (hasConversation) return null; // Avoid resolving a revised decision from stale numbers.
  return localHistoryDecision(question, days) || localTimeDecision(question) || localConversionDecision(question);
}
