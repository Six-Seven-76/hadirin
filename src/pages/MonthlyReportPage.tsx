import { useMemo, useState } from 'react';
import { CalendarRange, Eye, EyeOff, Printer, Users } from 'lucide-react';
import { PrintReportDocument } from '../components/PrintReportDocument';
import type { AppSettings, AttendanceRecord, Student } from '../types/models';
import { calculateMonthlyReport } from '../utils/attendance';
import {
  formatIndonesianMonthYear,
  getCurrentJakartaYearMonth,
  INDONESIAN_MONTHS,
} from '../utils/date';

interface MonthlyReportPageProps {
  settings: AppSettings;
  students: Student[];
  attendance: AttendanceRecord[];
}

export function MonthlyReportPage({
  settings,
  students,
  attendance,
}: MonthlyReportPageProps) {
  const { year: currentYear, month: currentMonth } = getCurrentJakartaYearMonth();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYear - 1, currentYear, currentYear + 1, 2026, 2027]);
    for (const rec of attendance) {
      const yr = Number(rec.date.slice(0, 4));
      if (!Number.isNaN(yr) && yr > 2000) yearSet.add(yr);
    }
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [attendance, currentYear]);

  const report = useMemo(
    () => calculateMonthlyReport(students, attendance, selectedYear, selectedMonth),
    [students, attendance, selectedYear, selectedMonth]
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Screen-only Header & Controls */}
      <div className="no-print flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#173B65] dark:text-white">
            Laporan Bulanan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Rekapitulasi kehadiran {settings.classroom} • Tahun Ajaran {settings.academicYear}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrintPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {showPrintPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showPrintPreview ? 'Tutup Pratinjau A4' : 'Pratinjau Cetak A4'}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-[#173B65] px-4 py-2.5 text-xs font-bold tracking-wide text-white shadow-sm transition hover:bg-[#102A49]"
          >
            <Printer className="h-4 w-4" />
            CETAK LAPORAN
          </button>
        </div>
      </div>

      {/* Screen-only Filter Bar */}
      <div className="no-print flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A] sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          <CalendarRange className="h-4 w-4 text-[#3978C6]" />
          <span>
            Periode: <strong>{formatIndonesianMonthYear(selectedYear, selectedMonth)}</strong> •{' '}
            Tahun Ajaran <strong>{settings.academicYear}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            aria-label="Pilih bulan laporan"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {INDONESIAN_MONTHS.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="Pilih tahun laporan"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Screen-only Interactive Table */}
      <div className="no-print overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
        {report.rows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                <tr>
                  <th className="w-16 px-4 py-3 text-center">No.</th>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="w-24 px-4 py-3 text-center text-emerald-700 dark:text-emerald-400">
                    Hadir
                  </th>
                  <th className="w-24 px-4 py-3 text-center text-amber-700 dark:text-amber-400">
                    Sakit
                  </th>
                  <th className="w-24 px-4 py-3 text-center text-sky-700 dark:text-sky-400">
                    Izin
                  </th>
                  <th className="w-24 px-4 py-3 text-center text-rose-700 dark:text-rose-400">
                    Alpa
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {report.rows.map((row, idx) => (
                  <tr
                    key={row.studentId}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                  >
                    <td className="px-4 py-2.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {row.name}
                      {!row.active && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold text-emerald-700 dark:text-emerald-300">
                      {row.hadir}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold text-amber-700 dark:text-amber-300">
                      {row.sakit}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold text-sky-700 dark:text-sky-300">
                      {row.izin}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold text-rose-700 dark:text-rose-300">
                      {row.alpa}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Belum Ada Data Siswa
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Impor atau tambahkan data siswa di halaman Data Siswa untuk melihat laporan bulanan.
            </p>
          </div>
        )}
      </div>

      {/* Screen-only Class Summary Totals */}
      <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
            Total Hadir
          </div>
          <div className="mt-1 text-xl font-bold text-emerald-800 dark:text-emerald-200">
            {report.totalHadir}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="text-xs font-medium text-amber-700 dark:text-amber-300">
            Total Sakit
          </div>
          <div className="mt-1 text-xl font-bold text-amber-800 dark:text-amber-200">
            {report.totalSakit}
          </div>
        </div>
        <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3.5 dark:border-sky-900/60 dark:bg-sky-950/30">
          <div className="text-xs font-medium text-sky-700 dark:text-sky-300">
            Total Izin
          </div>
          <div className="mt-1 text-xl font-bold text-sky-800 dark:text-sky-200">
            {report.totalIzin}
          </div>
        </div>
        <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/30">
          <div className="text-xs font-medium text-rose-700 dark:text-rose-300">
            Total Alpa
          </div>
          <div className="mt-1 text-xl font-bold text-rose-800 dark:text-rose-200">
            {report.totalAlpa}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Siswa
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            {report.totalStudents}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Entri Tercatat
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            {report.totalEntries}
          </div>
        </div>
      </div>

      {/* Printable A4 Sheet (visible on screen when Pratinjau is active, always visible in @media print) */}
      <div
        className={
          showPrintPreview
            ? 'mx-auto max-w-[210mm] overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-lg print:max-w-none print:rounded-none print:border-none print:shadow-none'
            : 'hidden print:block'
        }
      >
        <PrintReportDocument settings={settings} report={report} />
      </div>
    </div>
  );
}
