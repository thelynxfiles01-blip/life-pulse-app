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
  const taskList = items.map(i => '“' + i.label + '” (' + i.duration + ' min)').join('; ');
  // Give a useful complete analysis when the exact time amounts already answer
  // feasibility. Never invent a deadline, ranking, or a shorter duration.
  if (total <= available) {
    return [
      'MY READ', 'The stated tasks fit your window if they need separate time: ' + taskList + '.',
      'TRADE-OFF', 'All full tasks require ' + items.map(i => i.duration).join(' + ') + ' = ' + total + ' minutes. You have ' + available + ', leaving ' + (available - total) + ' minutes unused. That does not guarantee that interruptions will fit.',
      'NEXT MOVE:', fixed.length ? 'Place the stated obligations first: ' + fixed.map(i => i.label).join('; ') + '. Then schedule the remaining stated tasks and preserve the unused time.' : 'Choose the task with the nearest actual deadline first, then block the remaining stated durations. If no deadline distinguishes them, choose a starting task rather than inventing a priority.',
      'CHECKPOINT', 'Check the elapsed time after the first task. Recalculate if its actual duration differs from the estimate.',
      'WHAT WOULD CHANGE IT', 'A new obligation, an interruption or a changed estimate can make the original schedule infeasible.',
    ].join('\n\n');
  }
  if (fixed.length && spare < 0) {
    return [
      'MY READ', 'Your stated protected obligations alone require ' + fixedTime + ' minutes, but you have ' + available + '. They cannot all be completed in full as stated.',
      'TRADE-OFF', 'All full tasks require ' + items.map(i => i.duration).join(' + ') + ' = ' + total + ' minutes. The protected obligations have a ' + (fixedTime - available) + '-minute shortfall even before any optional work. Deferring optional tasks is not enough.',
      'NEXT MOVE:', 'Identify which protected deadline or promise can actually be renegotiated: ' + fixed.map(i => i.label).join('; ') + '. Contact the affected person where appropriate. Do not assume permission to drop an obligation or count overlapping time twice.',
      'CHECKPOINT', 'Confirm a changed duration, deadline or longer time window before committing. Recalculate the full budget.',
      'WHAT WOULD CHANGE IT', 'A confirmed shorter estimate, an agreed reschedule, or additional available time would change which plan fits. Without one, there is no feasible full schedule.',
    ].join('\n\n');
  }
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
function readConversionObservations(question: string) {
  if (sensitive.test(question)) return null;
  const matches = [...question.matchAll(/(?:^|[.!?;,]\s*|\bwhile\s+|\band\s+)([A-Za-z][\w-]*(?:\s+[\w-]+){0,2})\s+(?:got|had|received)\s+([\d,]+)\s+views?\s+and\s+([\d,]+)\s+(?:website\s+)?sign[- ]?ups?\b/gi)];
  if (matches.length !== 2) return null;
  const results = matches.map(m => ({ label: m[1].replace(/^while\s+|^and\s+/i,''), views: Number(m[2].replace(/,/g,'')), signups: Number(m[3].replace(/,/g,'')) }));
  if (results.some(r => !Number.isSafeInteger(r.views) || !Number.isSafeInteger(r.signups) || r.views <= 0 || r.signups < 0 || r.signups > r.views)) return null;
  return results;
}
function localConversionDecision(question: string): string | null {
  if (!/\b(?:which|compare|learn from|test next)\b/i.test(question)) return null;
  const results = readConversionObservations(question);
  if (!results) return null;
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

type EvidenceTurn = { role: 'user' | 'assistant'; content: string };
function latestUserQuestion(turns: EvidenceTurn[], finder: (q: string) => boolean) {
  return [...turns].reverse().find(t => t.role === 'user' && finder(t.content))?.content;
}
function localTimeFollowUp(question: string, turns: EvidenceTurn[]): string | null {
  const previous = latestUserQuestion(turns, q => Boolean(readTimeItems(q)));
  if (!previous || !/\brecalculat/i.test(question) || sensitive.test(question) ||
      /\b(?:no longer|cancel|shorter|longer|takes?|needs?|requires?|instead|don't need|not required)\b/i.test(question)) return null;
  const capacity = /\bI (?:only )?have\s+(\d{1,4})\s*(?:minutes?|mins?)\s+now\b/i.exec(question);
  if (!capacity || [...question.matchAll(minutes)].length !== 1) return null;
  const updated = previous.replace(/(\b(?:I (?:only )?have|I(?:'|’)ve got)\s+)\d{1,4}(\s*(?:minutes?|mins?)\b)/i, (_, before, after) => before + capacity[1] + after);
  let advice = localTimeDecision(updated);
  if (!advice) return null;
  advice = advice.replace('MY READ\n\n', 'MY READ\n\nUsing your updated available time and the previously stated task durations, assuming they have not changed: ');
  if (/\b(?:without (?:losing anything|penalty)|no penalty)\b/i.test(question))
    advice = advice.replace('Check whether a missed streak has any real consequence rather than assuming it does.', 'You confirmed that pausing the streak has no penalty.');
  return advice;
}
function localChannelFollowUp(question: string, turns: EvidenceTurn[]): string | null {
  if (!/\b(?:test|compare|conclusion)\b/i.test(question) ||
      !/\b(?:cannot afford|can't afford|no budget|without spending|no more paid)\b/i.test(question) ||
      !/\bpaid\b/i.test(question) || !/\borganic\b/i.test(question) || sensitive.test(question)) return null;
  const prior = latestUserQuestion(turns, q => Boolean(readConversionObservations(q)));
  const observations = prior ? readConversionObservations(prior) : null;
  if (!observations) return null;
  // Only use earlier observations from original user messages. A follow-up
  // containing new numerical evidence is handled separately by the model.
  const numbers = [...question.matchAll(/\b[\d,]+(?:\.\d+)?\b/g)].map(m => Number(m[0].replace(/,/g,'')));
  if (numbers.some(n => !observations.some(o => o.views === n))) return null;
  const clauses = question.toLowerCase().split(/[,;.!?]|\bwhile\b/).filter(Boolean);
  const paid = observations.find(o => clauses.some(c => c.includes(o.label.toLowerCase()) && /\bpaid\b/.test(c) && !/\bnot paid\b/.test(c)));
  const organic = observations.find(o => clauses.some(c => c.includes(o.label.toLowerCase()) && /\borganic\b/.test(c) && !/\bnot organic\b/.test(c)));
  if (!paid || !organic || paid.label.toLowerCase() === organic.label.toLowerCase()) return null;
  const display = (r: typeof paid) => r.label + ': ' + r.signups + '/' + r.views + ' = ' + (r.signups/r.views*100).toFixed(4).replace(/\.?0+$/,'') + '%';
  return [
    'MY READ',
    'The new traffic-source information changes the interpretation. ' + display(paid) + ' (paid); ' + display(organic) + ' (organic). These rates are not a fair creative comparison because traffic sources differ.',
    'TRADE-OFF',
    'A paid repeat is off the table because you said you cannot afford another promotion. An organic follow-up cannot guarantee reach, but it removes the paid-promotion difference. Do not attribute the original rate gap to either the creative or the audience alone.',
    'NEXT MOVE:',
    'Reuse the creative of ' + paid.label + ' in an organic post, keeping the offer, call to action, platform and review window as comparable to ' + organic.label + ' as practical. Do not spend on promotion.',
    'CHECKPOINT',
    'Record actual views and signups for each comparable organic test. A changed rate updates the evidence; even one replicated result is not proof of causation, especially with few signups. Repeat before claiming a creative winner.',
    'WHAT WOULD CHANGE IT',
    'Multiple comparable organic results that consistently favor one creative would make the creative explanation more credible. Differences in audience, timing or offer may still matter.',
  ].join('\n\n');
}
function localWeeklyTimeComparison(question: string): string | null {
  if (sensitive.test(question) || !/\b(?:per week|each week|weekly)\b/i.test(question) ||
      !/\b(?:which|choose|compare|prefer)\b/i.test(question) || !/\bpredictab/i.test(question) ||
      !/\bboth\b[^.?!]{0,105}\b(?:meet|cover|same|satisfy)\b/i.test(question)) return null;
  const matches = [...question.matchAll(/\b(?:arrangement\s+|option\s+)?([A-Z])\s+(?:requires|takes|has)\s+(\d{1,3}(?:\.\d+)?)\s+hours?\s+(?:at work|of work|working)\s+and\s+(\d{1,3}(?:\.\d+)?)\s+hours?\s+(?:commuting|of commuting|commute)\b/gi)];
  if (matches.length !== 2) return null;
  const options = matches.map(m => ({ label: m[1].toUpperCase(), work:Number(m[2]), commute:Number(m[3]), total:Number(m[2])+Number(m[3]) }));
  if (options.some(o => o.total <= 0 || o.total > 168) || options[0].label === options[1].label || options[0].total === options[1].total) return null;
  const [faster, slower] = options.slice().sort((a,b) => a.total-b.total);
  const saving = Math.round((slower.total-faster.total)*100)/100;
  const display = (o: typeof faster) => o.label + ': ' + o.work + ' + ' + o.commute + ' = ' + o.total + ' hours/week';
  const learning = /\b(\d{1,3}(?:\.\d+)?)\s+hours?\s+per week\s+for\s+(?:a\s+)?(?:personal\s+)?learning\b/i.exec(question);
  return [
    'MY READ',
    'Tentatively choose ' + faster.label + ' on the stated work-and-commute burden, provided its schedule is predictable enough. ' + options.map(display).join('; ') + '. ' + faster.label + ' uses ' + saving + ' fewer hours per week. That is a difference in known commitments, not a claim about total free time.',
    'TRADE-OFF',
    'You stated that both arrangements meet your essential needs. The lower-hour option creates more potential space' + (learning ? ' relative to your ' + learning[1] + '-hour learning goal' : '') + ', but the actual evening schedule, overtime, rest and other responsibilities remain unknown. Do not assume either schedule is predictable without confirmation.',
    'NEXT MOVE:',
    'Ask whether arrangement ' + faster.label + ' has a reliably bounded weekly schedule' + (learning ? ' that leaves a predictable ' + learning[1] + '-hour learning block' : ' with predictable evenings') + '.',
    'CHECKPOINT',
    'Compare the confirmed work and commuting commitment with the schedule you need. Do not commit solely on the headline totals if unpredictable hours would erase the advantage.',
    'WHAT WOULD CHANGE IT',
    'Evidence that ' + faster.label + ' has unavoidable variable hours or interruptions that consume the ' + saving + '-hour weekly time advantage or prevent the protected learning time would make ' + slower.label + ' worth reconsidering.',
  ].join('\n\n');
}
// A narrow last-resort quality gate: verify explicit addition/subtraction and
// same-unit approximate equalities. It does not certify arbitrary prose.
export function passesExplicitArithmetic(answer: string): boolean {
  const num = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
  const unit = '(?:hours?|hrs?|h|minutes?|mins?|min|seconds?|secs?|%)';
  const term = num + '\\s*(?:' + unit + ')?';
  const equations = new RegExp('(?<![\\d,.])(' + term + '(?:\\s*[+−–-]\\s*' + term + '){1,6})\\s*=\\s*(' + num + ')\\s*(' + unit + ')?(?![\\d,.])','gi');
  const n = (s: string) => Number(s.replace(/,/g,''));
  const u = (s: string | undefined) => !s ? '' : /^h/i.test(s) ? 'hour' : /^m/i.test(s) ? 'minute' : /^s/i.test(s) ? 'second' : s;
  for (const m of answer.matchAll(equations)) {
    const terms = [...m[1].matchAll(new RegExp('([+−–-])?\\s*(' + num + ')\\s*(' + unit + ')?','gi'))];
    const units = [...terms.map(t=>u(t[3])),u(m[3])].filter(Boolean);
    if (new Set(units).size > 1) continue; // Unit conversions are outside this checker.
    const expected = terms.reduce((total,t) => total + (t[1] && t[1] !== '+' ? -n(t[2]) : n(t[2])),0);
    if (Math.abs(expected-n(m[2])) > 0.02) return false;
  }
  const approximations = new RegExp('(?<![\\d,.])(' + num + ')\\s*(' + unit + ')\\s*[≈≃]\\s*(' + num + ')\\s*(' + unit + ')(?![\\w])','gi');
  for (const m of answer.matchAll(approximations)) {
    if (u(m[2]) === u(m[4]) && Math.abs(n(m[1])-n(m[3])) > Math.max(0.5, Math.abs(n(m[1]))*0.1)) return false;
  }
  return true;
}
export function builtInTimeEvidence(question: string): string | null {
  const budget = readTimeItems(question);
  if (!budget) return null;
  const total = budget.items.reduce((n, i) => n + i.duration, 0);
  const difference = budget.available - total;
  return 'If the stated tasks need separate time: ' + budget.items.map(i => i.duration).join(' + ') + ' = ' + total + ' minutes, with ' + budget.available + ' available. ' +
    (difference < 0 ? (-difference) + '-minute shortfall.' : difference === 0 ? 'No spare time.' : difference + ' minutes spare.');
}
export function builtInDeepDecision(question: string, days: EvidenceDay[], conversation: EvidenceTurn[] | boolean): string | null {
  if (Array.isArray(conversation) && conversation.length) return localTimeFollowUp(question, conversation) || localChannelFollowUp(question, conversation);
  if (conversation === true) return null; // No actual user context: do not reuse stale numbers.
  return localHistoryDecision(question, days) || localTimeDecision(question) || localConversionDecision(question) || localWeeklyTimeComparison(question);
}
