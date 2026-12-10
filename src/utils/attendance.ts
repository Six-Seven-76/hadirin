import type {
  AttendanceRecord,
  AttendanceStatus,
  DailySummary,
  MonthlyReportResult,
  MonthlyStudentRow,
  Student,
} from '../types/models';
import {
  formatCompactDayMonth,
  getLastNDaysJakarta,
  getMonthPrefix,
  getTodayJakarta,
} from './date';

export const STATUS_META: Record<
  AttendanceStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    pillActiveClass: string;
    dotClass: string;
    chartColor: string;
  }
> = {
  HADIR: {
    label: 'Hadir',
    shortLabel: 'H',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
    pillActiveClass:
      'bg-emerald-600 text-white border-emerald-600 shadow-sm dark:bg-emerald-600 dark:border-emerald-500',
    dotClass: 'bg-emerald-500',
    chartColor: '#16A34A',
  },
  SAKIT: {
    label: 'Sakit',
    shortLabel: 'S',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
    pillActiveClass:
      'bg-amber-500 text-white border-amber-500 shadow-sm dark:bg-amber-500 dark:border-amber-400',
    dotClass: 'bg-amber-500',
    chartColor: '#F59E0B',
  },
  IZIN: {
    label: 'Izin',
    shortLabel: 'I',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70',
    pillActiveClass:
      'bg-sky-600 text-white border-sky-600 shadow-sm dark:bg-sky-600 dark:border-sky-500',
    dotClass: 'bg-sky-500',
    chartColor: '#0284C7',
  },
  ALPA: {
    label: 'Alpa',
    shortLabel: 'A',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
    pillActiveClass:
      'bg-rose-600 text-white border-rose-600 shadow-sm dark:bg-rose-600 dark:border-rose-500',
    dotClass: 'bg-rose-500',
    chartColor: '#E11D48',
  },
};

/**
 * Computes daily attendance summary for a specific date from saved records.
 * Unmarked students are counted in `unmarkedCount` and NEVER counted as ALPA.
 */
export function calculateDailySummary(
  recordsForDate: AttendanceRecord[],
  totalActiveStudents: number
): DailySummary {
  const uniqueByStudent = new Map<string, AttendanceRecord>();
  for (const rec of recordsForDate) {
    uniqueByStudent.set(rec.studentId, rec);
  }

  let hadir = 0;
  let sakit = 0;
  let izin = 0;
  let alpa = 0;

  for (const rec of uniqueByStudent.values()) {
    switch (rec.status) {
      case 'HADIR':
        hadir += 1;
        break;
      case 'SAKIT':
        sakit += 1;
        break;
      case 'IZIN':
        izin += 1;
        break;
      case 'ALPA':
        alpa += 1;
        break;
    }
  }

  const recordedCount = hadir + sakit + izin + alpa;
  const unmarkedCount = Math.max(0, totalActiveStudents - recordedCount);

  return {
    hadir,
    sakit,
    izin,
    alpa,
    recordedCount,
    unmarkedCount,
    totalActive: totalActiveStudents,
  };
}

/**
 * Computes monthly attendance report for a selected calendar year and 1-based month.
 * Rules:
 * - Counts ONLY saved attendance records in the selected calendar month & year.
 * - Deduplicates defensively by `${date}__${studentId}` so one record is never counted twice.
 * - Counts Hadir, Sakit, Izin, Alpa separately.
 * - Never counts unrecorded dates as Alpa.
 * - Includes all active students (even with 0 records) AND previously deactivated students
 *   who have records in the selected month or were deactivated during/after that month.
 */
export function calculateMonthlyReport(
  students: Student[],
  records: AttendanceRecord[],
  year: number,
  month: number
): MonthlyReportResult {
  const prefix = getMonthPrefix(year, month);
  const monthEndDate = `${prefix}-31`;

  // Deduplicate records defensively by (date, studentId)
  const uniqueMonthRecords = new Map<string, AttendanceRecord>();
  for (const record of records) {
    if (record.date.startsWith(`${prefix}-`)) {
      uniqueMonthRecords.set(`${record.date}__${record.studentId}`, record);
    }
  }

  const countsByStudent = new Map<
    string,
    { hadir: number; sakit: number; izin: number; alpa: number }
  >();

  for (const record of uniqueMonthRecords.values()) {
    let bucket = countsByStudent.get(record.studentId);
    if (!bucket) {
      bucket = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
      countsByStudent.set(record.studentId, bucket);
    }
    switch (record.status) {
      case 'HADIR':
        bucket.hadir += 1;
        break;
      case 'SAKIT':
        bucket.sakit += 1;
        break;
      case 'IZIN':
        bucket.izin += 1;
        break;
      case 'ALPA':
        bucket.alpa += 1;
        break;
    }
  }

  const includedStudents = students
    .filter((student) => {
      if (student.active) return true;
      const hasRecordsInMonth = countsByStudent.has(student.id);
      if (hasRecordsInMonth) return true;
      if (student.deactivatedAt) {
        const deactivatedMonth = student.deactivatedAt.slice(0, 7);
        const createdDate = student.createdAt.slice(0, 10);
        return deactivatedMonth >= prefix && createdDate <= monthEndDate;
      }
      return false;
    })
    .slice()
    .sort((a, b) => a.orderNumber - b.orderNumber || a.name.localeCompare(b.name, 'id'));

  const rows: MonthlyStudentRow[] = includedStudents.map((student, index) => {
    const counts = countsByStudent.get(student.id) ?? {
      hadir: 0,
      sakit: 0,
      izin: 0,
      alpa: 0,
    };
    const totalRecorded = counts.hadir + counts.sakit + counts.izin + counts.alpa;
    return {
      studentId: student.id,
      orderNumber: student.orderNumber > 0 ? student.orderNumber : index + 1,
      name: student.name,
      active: student.active,
      hadir: counts.hadir,
      sakit: counts.sakit,
      izin: counts.izin,
      alpa: counts.alpa,
      totalRecorded,
    };
  });

  let totalHadir = 0;
  let totalSakit = 0;
  let totalIzin = 0;
  let totalAlpa = 0;

  for (const row of rows) {
    totalHadir += row.hadir;
    totalSakit += row.sakit;
    totalIzin += row.izin;
    totalAlpa += row.alpa;
  }

  return {
    year,
    month,
    rows,
    totalHadir,
    totalSakit,
    totalIzin,
    totalAlpa,
    totalStudents: rows.length,
    totalEntries: totalHadir + totalSakit + totalIzin + totalAlpa,
  };
}

export interface WeeklyDayPoint {
  date: string;
  label: string;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
}

export function calculateWeeklyOverview(
  records: AttendanceRecord[],
  endDate: string = getTodayJakarta(),
  days = 7
): WeeklyDayPoint[] {
  const dateList = getLastNDaysJakarta(days, endDate);
  const byDate = new Map<string, Map<string, AttendanceRecord>>();

  for (const d of dateList) {
    byDate.set(d, new Map());
  }

  for (const rec of records) {
    const bucket = byDate.get(rec.date);
    if (bucket) {
      bucket.set(rec.studentId, rec);
    }
  }

  return dateList.map((date) => {
    const bucket = byDate.get(date)!;
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;
    for (const rec of bucket.values()) {
      if (rec.status === 'HADIR') hadir += 1;
      else if (rec.status === 'SAKIT') sakit += 1;
      else if (rec.status === 'IZIN') izin += 1;
      else if (rec.status === 'ALPA') alpa += 1;
    }
    return {
      date,
      label: formatCompactDayMonth(date),
      hadir,
      sakit,
      izin,
      alpa,
    };
  });
}
