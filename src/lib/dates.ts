import type { DatePreset, ReportType } from '../shared/types.ts';

// Get current date string (YYYY-MM-DD) in Asia/Kolkata timezone
export function getTodayIST(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

export function getNowISTLabel(): string {
  const now = new Date();
  const datePart = formatDateDisplay(getTodayIST(), 'DD-MM-YYYY');
  const timePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);
  return `${datePart}, ${timePart} IST`;
}

export function addDaysISO(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function startOfMonthISO(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function endOfMonthISO(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m, 0));
  return dt.toISOString().slice(0, 10);
}

export function shiftMonthsISO(isoDate: string, deltaMonths: number): string {
  const [y, m] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return dt.toISOString().slice(0, 10);
}

export function resolveDatePreset(
  preset: DatePreset | string,
  customStart?: string,
  customEnd?: string
): { startDate: string; endDate: string; preset: string } {
  const today = getTodayIST();

  switch (preset) {
    case 'today':
      return { startDate: today, endDate: today, preset: 'today' };
    case 'last_7_days':
      return { startDate: addDaysISO(today, -6), endDate: today, preset: 'last_7_days' };
    case 'last_month': {
      const prevStart = shiftMonthsISO(today, -1);
      return {
        startDate: startOfMonthISO(prevStart),
        endDate: endOfMonthISO(prevStart),
        preset: 'last_month',
      };
    }
    case 'this_year':
      return { startDate: `${today.slice(0, 4)}-01-01`, endDate: today, preset: 'this_year' };
    case 'custom': {
      const start = isValidISODate(customStart) ? customStart! : startOfMonthISO(today);
      const end = isValidISODate(customEnd) ? customEnd! : today;
      return start <= end
        ? { startDate: start, endDate: end, preset: 'custom' }
        : { startDate: end, endDate: start, preset: 'custom' };
    }
    case 'this_month':
    default:
      return { startDate: startOfMonthISO(today), endDate: today, preset: 'this_month' };
  }
}

export function resolveReportRange(
  reportType: ReportType | string,
  customStart?: string,
  customEnd?: string
): { startDate: string; endDate: string; reportType: ReportType } {
  const today = getTodayIST();
  switch (reportType) {
    case 'daily':
      return { startDate: today, endDate: today, reportType: 'daily' };
    case 'weekly':
      return { startDate: addDaysISO(today, -6), endDate: today, reportType: 'weekly' };
    case 'yearly':
      return { startDate: `${today.slice(0, 4)}-01-01`, endDate: today, reportType: 'yearly' };
    case 'custom': {
      const start = isValidISODate(customStart) ? customStart! : startOfMonthISO(today);
      const end = isValidISODate(customEnd) ? customEnd! : today;
      return start <= end
        ? { startDate: start, endDate: end, reportType: 'custom' }
        : { startDate: end, endDate: start, reportType: 'custom' };
    }
    case 'monthly':
    default:
      return { startDate: startOfMonthISO(today), endDate: today, reportType: 'monthly' };
  }
}

export function getPreviousPeriod(startDate: string, endDate: string): { prevStart: string; prevEnd: string } {
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  const spanDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
  const prevEnd = addDaysISO(startDate, -1);
  const prevStart = addDaysISO(prevEnd, -(spanDays - 1));
  return { prevStart, prevEnd };
}

export function isValidISODate(val: string | undefined | null): boolean {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function formatDateDisplay(isoDate: string, format = 'DD-MM-YYYY'): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const clean = isoDate.slice(0, 10);
  const [y, m, d] = clean.split('-');
  if (!y || !m || !d) return isoDate;
  if (format === 'MM-DD-YYYY') return `${m}-${d}-${y}`;
  if (format === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
  return `${d}-${m}-${y}`;
}

export function formatMonthShort(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[(m || 1) - 1]} ${String(y).slice(2)}`;
}

// Convert numeric string/number to exact integer paise (cents) to avoid floating-point errors
export function toPaise(amount: string | number | null | undefined): number {
  if (amount === null || amount === undefined) return 0;
  const str = typeof amount === 'number' ? amount.toFixed(2) : String(amount).trim();
  const negative = str.startsWith('-');
  const clean = negative ? str.slice(1) : str;
  const [wholePart = '0', fracPart = ''] = clean.split('.');
  const whole = parseInt(wholePart || '0', 10) || 0;
  const frac = parseInt(fracPart.padEnd(2, '0').slice(0, 2), 10) || 0;
  const total = whole * 100 + frac;
  return negative ? -total : total;
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatCurrency(amount: number, currency = 'INR', forPdf = false): string {
  const isNeg = amount < 0;
  const abs = Math.abs(amount);
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);

  const symbols: Record<string, string> = {
    INR: forPdf ? 'INR ' : '₹',
    USD: forPdf ? 'USD ' : '$',
    EUR: forPdf ? 'EUR ' : '€',
    GBP: forPdf ? 'GBP ' : '£',
  };
  const prefix = symbols[currency] || `${currency} `;
  return `${isNeg ? '-' : ''}${prefix}${formatted}`;
}
