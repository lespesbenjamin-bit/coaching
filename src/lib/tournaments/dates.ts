/** Dates calendaires AAAA-MM-JJ manipulées à midi UTC (aucun décalage horaire possible). */
const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);
export const parisToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());
export const addDays = (s: string, n: number) => iso(new Date(d(s).getTime() + n * 86400000));
/** 1 = lundi … 7 = dimanche */
export const isoWeekday = (s: string) => ((d(s).getUTCDay() + 6) % 7) + 1;
export const startOfWeek = (s: string) => addDays(s, 1 - isoWeekday(s));
export const daysBetween = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / 86400000);
export const isIsoDate = (s: unknown): boolean => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(d(s as string)) === s;
export const monthKey = (s: string) => s.slice(0, 7);
export const addMonths = (key: string, n: number) => { const [y, m] = key.split('-').map(Number); const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
export const fmt = (s: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...o }).format(d(s));
export const longDate = (s: string) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDate = (s: string) => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
export const monthLabel = (key: string) => fmt(`${key}-01`, { month: 'long', year: 'numeric' });
