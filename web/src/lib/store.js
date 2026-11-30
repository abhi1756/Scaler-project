// Diary data lives only in this browser (localStorage).
import { addDays } from './dates.js';

const KEY = 'dihaadi-v1';

export function demoData(today) {
  const employers = [
    { id: 'sharma', name: 'Sharma ji', hi: 'शर्मा जी', site: 'Sector 9' },
    { id: 'gupta', name: 'Gupta Contractor', hi: 'गुप्ता कॉन्ट्रैक्टर', site: '' },
  ];
  // [days ago, employer, day type, rate, paid, advance]
  const rows = [
    [20, 'gupta', 'full', 600, 0, 0], [19, 'gupta', 'full', 600, 0, 500],
    [18, 'gupta', 'full', 600, 0, 0], [17, 'gupta', 'full', 600, 1000, 0],
    [15, 'sharma', 'overtime', 650, 0, 0], [12, 'sharma', 'full', 650, 0, 0],
    [9, 'sharma', 'full', 650, 2000, 0], [8, 'sharma', 'full', 650, 0, 0],
    [5, 'sharma', 'half', 650, 0, 0], [4, 'sharma', 'full', 650, 0, 550],
    [2, 'sharma', 'full', 650, 0, 0], [1, 'sharma', 'full', 650, 0, 200],
  ];
  const entries = rows.map(([ago, employerId, dayType, rate, paid, advance], i) => ({
    id: `demo-${i}`,
    employerId,
    date: addDays(today, -ago),
    dayType,
    rate,
    paid,
    advance,
    site: employerId === 'sharma' ? 'Sector 9' : '',
    transcript: '',
    createdAt: i,
  }));
  return { worker: 'Raju', employers, entries };
}

export function load(today) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.employers && saved?.entries) return saved;
  } catch {
    // Storage is blocked or corrupt: fall back to demo data.
  }
  return demoData(today);
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private windows may refuse storage; the app still works for this visit.
  }
}

export function addEntry(data, entry, employer) {
  const known = data.employers.some((e) => e.id === employer.id);
  return {
    ...data,
    employers: known ? data.employers : [...data.employers, employer],
    entries: [...data.entries, entry],
  };
}

export function lastSaved(data) {
  return [...data.entries].sort((a, b) => b.createdAt - a.createdAt)[0] || null;
}

export const removeEntry = (data, id) => ({ ...data, entries: data.entries.filter((e) => e.id !== id) });
