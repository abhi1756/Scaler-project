// Wage arithmetic. Every total in the app comes from here.
import { addDays, weekday } from './dates.js';

export const MULTIPLIER = { full: 1, half: 0.5, overtime: 1.5, payment: 0 };

export const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const earned = (e) => Math.round((e.rate || 0) * (MULTIPLIER[e.dayType] ?? 0));
export const received = (e) => (e.paid || 0) + (e.advance || 0);
export const entryDue = (e) => earned(e) - received(e);

export function totals(entries) {
  const worked = entries.filter((e) => e.dayType !== 'payment');
  const sum = (fn) => entries.reduce((acc, e) => acc + fn(e), 0);
  // Half days count as 0.5; an overtime day is still one day.
  const byDate = new Map();
  for (const e of worked) {
    const key = `${e.date}|${e.employerId}`;
    byDate.set(key, Math.max(byDate.get(key) || 0, e.dayType === 'half' ? 0.5 : 1));
  }
  return {
    days: [...byDate.values()].reduce((a, b) => a + b, 0),
    earned: sum(earned),
    received: sum(received),
    due: sum(entryDue),
  };
}

export function inPeriod(date, period, today) {
  if (period === 'month') return date.slice(0, 7) === today.slice(0, 7) && date <= today;
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  if (period === 'week') return date >= monday && date <= today;
  if (period === 'lastweek') return date >= addDays(monday, -7) && date < monday;
  return true;
}

export const entriesFor = (data, employerId) =>
  data.entries
    .filter((e) => !employerId || e.employerId === employerId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

export function lastRate(data, employerId) {
  const found = entriesFor(data, employerId).reverse().find((e) => e.rate > 0);
  return found ? found.rate : null;
}

export function usualRate(data, employerId) {
  const rates = entriesFor(data, employerId).map((e) => e.rate).filter((r) => r > 0).sort((a, b) => a - b);
  return rates.length ? rates[Math.floor(rates.length / 2)] : null;
}

// A daily wage that is probably a mishearing, with the likelier alternative.
export function suspiciousRate(rate, usual) {
  if (!(rate < 100 || rate > 3000 || (usual && rate > usual * 2))) return null;
  if (rate < 100) return rate * 10;
  if (usual && rate >= usual * 5) return Math.round(rate / 10);
  return usual || Math.round(rate / 10);
}
