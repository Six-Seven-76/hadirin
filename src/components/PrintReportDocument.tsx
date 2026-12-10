import type { AppSettings, MonthlyReportResult } from '../types/models';
import { formatIndonesianLongDate, formatIndonesianMonthYear, getTodayJakarta } from '../utils/date';

interface PrintReportDocumentProps {
  settings: AppSettings;
  report: MonthlyReportResult;
  printDate?: string;
}

export function PrintReportDocument({
  settings,
  report,
  printDate = getTodayJakarta(),
}: PrintReportDocumentProps) {
  const monthLabel = formatIndonesianMonthYear(report.year, report.month);
  const formattedPrintDate = formatIndonesianLongDate(printDate);

  return (
    <div
      id="print-report-sheet"
      className="bg-white p-6 text-black sm:p-8 print:p-0"
    >
      {/* Formal Document Header */}
      <header className="border-b-2 border-black pb-3 text-center">
        <div className="text-sm font-bold uppercase tracking-wider text-black">
          {settings.schoolName}
        </div>
        <h2 className="mt-1 text-base font-bold uppercase tracking-wide text-black">
          LAPORAN REKAPITULASI ABSENSI SISWA
        </h2>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs text-black">
          <span>
            <strong>Kelas:</strong> {settings.classroom}
          </span>
          <span>
            <strong>Tahun Ajaran:</strong> {settings.academicYear}
          </span>
          <span>
            <strong>Bulan:</strong> {monthLabel}
          </span>
        </div>
      </header>

      {/* Main Attendance Recap Table */}
      <div className="mt-4">
        <table className="w-full border-collapse border border-black text-xs text-black">
          <thead>
            <tr className="bg-slate-100 print:bg-slate-100">
              <th className="w-12 border border-black px-2 py-2 text-center font-bold">
                No.
              </th>
              <th className="border border-black px-3 py-2 text-left font-bold">
                Nama Siswa
              </th>
              <th className="w-20 border border-black px-2 py-2 text-center font-bold">
                Hadir
              </th>
              <th className="w-20 border border-black px-2 py-2 text-center font-bold">
                Sakit
              </th>
              <th className="w-20 border border-black px-2 py-2 text-center font-bold">
                Izin
              </th>
              <th className="w-20 border border-black px-2 py-2 text-center font-bold">
                Alpa
              </th>
            </tr>
          </thead>
          <tbody>
            {report.rows.length > 0 ? (
              report.rows.map((row, idx) => (
                <tr key={row.studentId}>
                  <td className="border border-black px-2 py-1.5 text-center">
                    {idx + 1}
                  </td>
                  <td className="border border-black px-3 py-1.5 text-left font-medium">
                    {row.name}
                    {!row.active ? ' (Nonaktif)' : ''}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center">
                    {row.hadir}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center">
                    {row.sakit}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center">
                    {row.izin}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center">
                    {row.alpa}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={6}
                  className="border border-black px-3 py-4 text-center italic"
                >
                  Belum ada data siswa terdaftar.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold print:bg-slate-100">
              <td colSpan={2} className="border border-black px-3 py-2 text-right">
                TOTAL KESELURUHAN
              </td>
              <td className="border border-black px-2 py-2 text-center">
                {report.totalHadir}
              </td>
              <td className="border border-black px-2 py-2 text-center">
                {report.totalSakit}
              </td>
              <td className="border border-black px-2 py-2 text-center">
                {report.totalIzin}
              </td>
              <td className="border border-black px-2 py-2 text-center">
                {report.totalAlpa}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Footer Totals & Teacher Signature */}
      <footer className="print-signature-block mt-5 flex flex-col justify-between gap-6 sm:flex-row">
        <div className="text-xs leading-relaxed text-black">
          <div className="font-bold uppercase">Ringkasan Kelas</div>
          <div className="mt-1 grid grid-cols-2 gap-x-6 gap-y-0.5">
            <span>Total Siswa:</span>
            <span className="font-semibold">{report.totalStudents} siswa</span>
            <span>Total Entri Tercatat:</span>
            <span className="font-semibold">{report.totalEntries} catatan</span>
            <span>Total Hadir:</span>
            <span className="font-semibold">{report.totalHadir}</span>
            <span>Total Sakit / Izin / Alpa:</span>
            <span className="font-semibold">
              {report.totalSakit} / {report.totalIzin} / {report.totalAlpa}
            </span>
          </div>
        </div>

        <div className="min-w-[210px] text-center text-xs text-black sm:text-left">
          <div>
            {settings.city}, {formattedPrintDate}
          </div>
          <div className="mt-0.5 font-medium">Guru {settings.classroom}</div>
          <div className="h-16" />
          <div className="border-b border-black pb-0.5 font-bold">
            {settings.teacherName}
          </div>
        </div>
      </footer>
    </div>
  );
}
