import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  HeartPulse,
  Info,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ActivityLog,
  AppSettings,
  AttendanceRecord,
  PageRoute,
  Student,
} from '../types/models';
import {
  calculateDailySummary,
  calculateMonthlyReport,
  calculateWeeklyOverview,
  STATUS_META,
} from '../utils/attendance';
import {
  formatIndonesianDate,
  formatIndonesianMonthYear,
  formatJakartaTimestamp,
  getCurrentJakartaYearMonth,
  getTodayJakarta,
} from '../utils/date';

interface DashboardPageProps {
  settings: AppSettings;
  students: Student[];
  attendance: AttendanceRecord[];
  activityLogs: ActivityLog[];
  onNavigate: (route: PageRoute) => void;
  onOpenImportModal: () => void;
}

export function DashboardPage({
  settings,
  students,
  attendance,
  activityLogs,
  onNavigate,
  onOpenImportModal,
}: DashboardPageProps) {
  const today = getTodayJakarta();
  const { year: currentYear, month: currentMonth } = getCurrentJakartaYearMonth();

  const activeStudents = useMemo(() => students.filter((s) => s.active), [students]);

  const todayRecords = useMemo(
    () => attendance.filter((r) => r.date === today),
    [attendance, today]
  );

  const dailySummary = useMemo(
    () => calculateDailySummary(todayRecords, activeStudents.length),
    [todayRecords, activeStudents.length]
  );

  const monthlyReport = useMemo(
    () => calculateMonthlyReport(students, attendance, currentYear, currentMonth),
    [students, attendance, currentYear, currentMonth]
  );

  const weeklyData = useMemo(
    () => calculateWeeklyOverview(attendance, today, 7),
    [attendance, today]
  );

  const distributionData = useMemo(
    () => [
      { name: 'Hadir', value: monthlyReport.totalHadir, color: STATUS_META.HADIR.chartColor },
      { name: 'Sakit', value: monthlyReport.totalSakit, color: STATUS_META.SAKIT.chartColor },
      { name: 'Izin', value: monthlyReport.totalIzin, color: STATUS_META.IZIN.chartColor },
      { name: 'Alpa', value: monthlyReport.totalAlpa, color: STATUS_META.ALPA.chartColor },
    ],
    [monthlyReport]
  );

  const hasMonthlyEntries = monthlyReport.totalEntries > 0;
  const hasWeeklyEntries = weeklyData.some(
    (d) => d.hadir + d.sakit + d.izin + d.alpa > 0
  );

  const recentLogs = useMemo(
    () =>
      activityLogs
        .slice()
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 6),
    [activityLogs]
  );

  const kpiCards = [
    {
      label: 'Total Siswa',
      value: activeStudents.length,
      sub: `${students.length} terdaftar`,
      icon: Users,
      accent: 'text-[#173B65] bg-slate-100 dark:text-sky-300 dark:bg-slate-800',
      border: 'border-slate-200/90 dark:border-slate-800',
    },
    {
      label: 'Hadir Hari Ini',
      value: dailySummary.hadir,
      sub:
        activeStudents.length > 0
          ? `${Math.round((dailySummary.hadir / activeStudents.length) * 100)}% dari siswa aktif`
          : 'Belum ada siswa',
      icon: UserCheck,
      accent: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60',
      border: 'border-emerald-200/70 dark:border-emerald-900/60',
    },
    {
      label: 'Sakit Hari Ini',
      value: dailySummary.sakit,
      sub: 'Tercatat hari ini',
      icon: HeartPulse,
      accent: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60',
      border: 'border-amber-200/70 dark:border-amber-900/60',
    },
    {
      label: 'Izin Hari Ini',
      value: dailySummary.izin,
      sub: 'Tercatat hari ini',
      icon: Info,
      accent: 'text-sky-700 bg-sky-50 dark:text-sky-300 dark:bg-sky-950/60',
      border: 'border-sky-200/70 dark:border-sky-900/60',
    },
    {
      label: 'Alpa Hari Ini',
      value: dailySummary.alpa,
      sub: 'Tanpa keterangan',
      icon: UserX,
      accent: 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/60',
      border: 'border-rose-200/70 dark:border-rose-900/60',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A] sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
            <CalendarDays className="h-3.5 w-3.5 text-[#3978C6]" />
            <span>{formatIndonesianDate(today)}</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#173B65] dark:text-white">
            Selamat Datang, Bu Guru!
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola kehadiran siswa dengan mudah dan praktis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:flex-col sm:items-end">
          <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3.5 py-2 text-left dark:border-slate-800 dark:bg-slate-900/70 sm:text-right">
            <div className="text-xs font-semibold text-[#173B65] dark:text-sky-300">
              {settings.classroom} • Tahun Ajaran {settings.academicYear}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {settings.schoolName} — {settings.teacherName}
            </div>
          </div>
        </div>
      </div>

      {/* First-Time Setup Card when roster is empty */}
      {students.length === 0 && (
        <div className="rounded-2xl border border-[#3978C6]/35 bg-sky-50/70 p-5 dark:border-sky-800/60 dark:bg-sky-950/25">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#173B65] text-white">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#173B65] dark:text-sky-200">
                  Setup Awal: Impor Daftar Siswa {settings.classroom}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Belum ada data siswa tersimpan. Impor file CSV daftar siswa atau tambahkan siswa
                  secara manual untuk mulai mencatat absensi harian.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenImportModal}
                className="inline-flex items-center gap-2 rounded-xl bg-[#173B65] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#102A49]"
              >
                <Upload className="h-4 w-4" />
                Impor CSV Siswa
              </button>
              <button
                type="button"
                onClick={() => onNavigate('siswa')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Kelola Siswa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('absensi')}
          className="group flex items-center justify-between rounded-xl bg-[#173B65] px-4 py-3.5 text-left text-white shadow-sm transition hover:bg-[#102A49]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">Mulai Absensi</div>
              <div className="text-xs text-sky-100/80">Catat kehadiran hari ini</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 opacity-75 transition group-hover:translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('siswa')}
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 text-left shadow-2xs transition hover:border-[#3978C6]/50 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:bg-slate-800/70"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-[#3978C6] dark:bg-sky-950/60 dark:text-sky-400">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Kelola Data Siswa
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Tambah, edit, atau impor CSV
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('laporan')}
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 text-left shadow-2xs transition hover:border-[#3978C6]/50 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:bg-slate-800/70"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <FileBarChart2 className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Lihat Laporan Bulanan
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Rekap &amp; cetak PDF A4
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-2xl border bg-white p-4 shadow-2xs dark:bg-[#0F172A] ${card.border}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {card.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Weekly Overview */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Ringkasan Kehadiran 7 Hari Terakhir
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Data aktual tercatat per hari (zona waktu WIB)
              </p>
            </div>
          </div>

          <div className="mt-4 h-60 w-full">
            {hasWeeklyEntries ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.5} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="hadir" name="Hadir" stackId="a" fill={STATUS_META.HADIR.chartColor} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="sakit" name="Sakit" stackId="a" fill={STATUS_META.SAKIT.chartColor} />
                  <Bar dataKey="izin" name="Izin" stackId="a" fill={STATUS_META.IZIN.chartColor} />
                  <Bar dataKey="alpa" name="Alpa" stackId="a" fill={STATUS_META.ALPA.chartColor} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center dark:border-slate-800 dark:bg-slate-900/40">
                <AlertCircle className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  Belum ada catatan absensi dalam 7 hari terakhir
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Mulai isi absensi harian untuk melihat grafik tren kehadiran.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Monthly Distribution Chart */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Distribusi Kehadiran
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bulan {formatIndonesianMonthYear(currentYear, currentMonth)}
          </p>

          <div className="mt-3 h-44 w-full">
            {hasMonthlyEntries ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distributionData.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={68}
                    paddingAngle={2}
                  >
                    {distributionData
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center dark:border-slate-800 dark:bg-slate-900/40">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Belum ada data bulan ini
                </p>
              </div>
            )}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {distributionData.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Monthly Summary & Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Monthly Summary Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Ringkasan Bulanan ({formatIndonesianMonthYear(currentYear, currentMonth)})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dihitung dari catatan absensi yang tersimpan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="text-xs font-medium text-[#3978C6] hover:underline"
            >
              Buka Laporan
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Entri</div>
              <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {monthlyReport.totalEntries}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Hadir</div>
              <div className="mt-1 text-lg font-bold text-emerald-800 dark:text-emerald-200">
                {monthlyReport.totalHadir}
              </div>
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="text-[11px] text-amber-700 dark:text-amber-300">Sakit</div>
              <div className="mt-1 text-lg font-bold text-amber-800 dark:text-amber-200">
                {monthlyReport.totalSakit}
              </div>
            </div>
            <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3 dark:border-sky-900/50 dark:bg-sky-950/30">
              <div className="text-[11px] text-sky-700 dark:text-sky-300">Izin</div>
              <div className="mt-1 text-lg font-bold text-sky-800 dark:text-sky-200">
                {monthlyReport.totalIzin}
              </div>
            </div>
            <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-3 dark:border-rose-900/50 dark:bg-rose-950/30">
              <div className="text-[11px] text-rose-700 dark:text-rose-300">Alpa</div>
              <div className="mt-1 text-lg font-bold text-rose-800 dark:text-rose-200">
                {monthlyReport.totalAlpa}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Siswa Aktif</div>
              <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {activeStudents.length}
              </div>
            </div>
          </div>

          {dailySummary.unmarkedCount > 0 && activeStudents.length > 0 && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <span>
                Masih ada <strong>{dailySummary.unmarkedCount}</strong> siswa belum dicatat hari ini.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('absensi')}
                className="font-semibold underline"
              >
                Lanjutkan
              </button>
            </div>
          )}
        </div>

        {/* Recent Activities */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Aktivitas Absensi Terbaru
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Riwayat penyimpanan dan pembaruan data lokal
          </p>

          <div className="mt-4 space-y-2.5">
            {recentLogs.length > 0 ? (
              recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      {log.summary}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      <span>{formatJakartaTimestamp(log.timestamp)}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Belum ada aktivitas tercatat. Aktivitas akan muncul saat Anda mengimpor siswa atau
                menyimpan absensi harian.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Local-First Privacy Informational Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-400">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#173B65] dark:text-sky-400" />
        <p className="leading-relaxed">
          <strong className="text-slate-800 dark:text-slate-200">Penyimpanan Lokal &amp; Privasi:</strong>{' '}
          Seluruh data siswa dan catatan kehadiran disimpan secara lokal di browser dan perangkat ini
          (IndexedDB), tidak dikirim ke server eksternal dan tidak disinkronkan antar-perangkat secara
          otomatis. Gunakan fitur <strong>Cadangkan JSON</strong> di menu Pengaturan secara berkala.
        </p>
      </div>
    </div>
  );
}
