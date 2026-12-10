export const JAKARTA_TIMEZONE = 'Asia/Jakarta';

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const INDONESIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/**
 * Returns today's date string in YYYY-MM-DD format strictly using Asia/Jakarta timezone.
 */
export function getTodayJakarta(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Returns the current year and 1-based month (1..12) in Asia/Jakarta timezone.
 */
export function getCurrentJakartaYearMonth(now: Date = new Date()): {
  year: number;
  month: number;
} {
  const today = getTodayJakarta(now);
  const [y, m] = today.split('-').map(Number);
  return { year: y, month: m };
}

/**
 * Validates YYYY-MM-DD calendar date format.
 */
export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Formats YYYY-MM-DD into "Kamis, 10 Desember 2026".
 */
export function formatIndonesianDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dayName = INDONESIAN_DAYS[dt.getUTCDay()];
  const monthName = INDONESIAN_MONTHS[m - 1];
  return `${dayName}, ${d} ${monthName} ${y}`;
}

/**
 * Formats YYYY-MM-DD into "10 Desember 2026" (without weekday name, ideal for formal signatures).
 */
export function formatIndonesianLongDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const monthName = INDONESIAN_MONTHS[m - 1];
  return `${d} ${monthName} ${y}`;
}

/**
 * Formats YYYY-MM-DD into "10 Des 2026".
 */
export function formatIndonesianShortDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${INDONESIAN_SHORT_MONTHS[m - 1]} ${y}`;
}

/**
 * Formats YYYY-MM-DD into "10/12" for compact chart labels.
 */
export function formatCompactDayMonth(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [, m, d] = dateStr.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/**
 * Formats (year, month 1..12) into "Desember 2026".
 */
export function formatIndonesianMonthYear(year: number, month: number): string {
  const monthName = INDONESIAN_MONTHS[month - 1] ?? '';
  return `${monthName} ${year}`;
}

/**
 * Returns the YYYY-MM prefix for a given year and 1-based month.
 */
export function getMonthPrefix(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Returns an ordered array of N YYYY-MM-DD dates ending on `endDate` (default today in Asia/Jakarta).
 */
export function getLastNDaysJakarta(
  count: number,
  endDate: string = getTodayJakarta()
): string[] {
  if (!isValidDateString(endDate) || count <= 0) return [];
  const [y, m, d] = endDate.split('-').map(Number);
  const baseMs = Date.UTC(y, m - 1, d, 12, 0, 0);
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(baseMs - i * 86_400_000);
    const yr = dt.getUTCFullYear();
    const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dy = String(dt.getUTCDate()).padStart(2, '0');
    result.push(`${yr}-${mo}-${dy}`);
  }
  return result;
}

/**
 * Formats an ISO timestamp in Asia/Jakarta time (e.g., "10 Des 2026, 15:20 WIB").
 */
export function formatJakartaTimestamp(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const mIdx = Number(get('month')) - 1;
  const dayNum = Number(get('day'));
  const monthShort = INDONESIAN_SHORT_MONTHS[mIdx] ?? get('month');
  return `${dayNum} ${monthShort} ${get('year')}, ${get('hour')}:${get('minute')} WIB`;
}
