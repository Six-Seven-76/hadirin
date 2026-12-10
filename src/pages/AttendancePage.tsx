import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCheck,
  CheckCircle2,
  RotateCcw,
  Save,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { saveDailyAttendance } from '../db/database';
import {
  ATTENDANCE_STATUSES,
  type AppSettings,
  type AttendanceRecord,
  type AttendanceStatus,
  type PageRoute,
  type Student,
} from '../types/models';
import { STATUS_META } from '../utils/attendance';
import { formatIndonesianDate, getLastNDaysJakarta, getTodayJakarta } from '../utils/date';

interface AttendancePageProps {
  settings: AppSettings;
  students: Student[];
  attendance: AttendanceRecord[];
  onNavigate: (route: PageRoute) => void;
}

interface DraftEntry {
  status: AttendanceStatus | null;
  note: string;
}

export function AttendancePage({
  settings,
  students,
  attendance,
  onNavigate,
}: AttendancePageProps) {
  const { showToast } = useToast();
  const today = getTodayJakarta();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [incompleteConfirmOpen, setIncompleteConfirmOpen] = useState(false);

  const recordsForSelectedDate = useMemo(
    () => attendance.filter((r) => r.date === selectedDate),
    [attendance, selectedDate]
  );

  const recordMapForDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of recordsForSelectedDate) {
      map.set(r.studentId, r);
    }
    return map;
  }, [recordsForSelectedDate]);

  // Show active students in roster order + any inactive student who already has a record on this date
  const visibleStudents = useMemo(() => {
    return students
      .filter((s) => s.active || recordMapForDate.has(s.id))
      .slice()
      .sort((a, b) => a.orderNumber - b.orderNumber || a.name.localeCompare(b.name, 'id'));
  }, [students, recordMapForDate]);

  // Synchronize drafts when date or stored records change
  useEffect(() => {
    const next: Record<string, DraftEntry> = {};
    for (const student of visibleStudents) {
      const existing = recordMapForDate.get(student.id);
      next[student.id] = existing
        ? { status: existing.status, note: existing.note }
        : { status: null, note: '' };
    }
    setDrafts(next);
    setDirty(false);
  }, [selectedDate, recordMapForDate, visibleStudents]);

  const counts = useMemo(() => {
    let hadir = 0;
    let izin = 0;
    let sakit = 0;
    let alpa = 0;
    let unmarked = 0;

    for (const student of visibleStudents) {
      const entry = drafts[student.id];
      const st = entry?.status ?? null;
      if (st === 'HADIR') hadir += 1;
      else if (st === 'IZIN') izin += 1;
      else if (st === 'SAKIT') sakit += 1;
      else if (st === 'ALPA') alpa += 1;
      else unmarked += 1;
    }

    const total = visibleStudents.length;
    const marked = total - unmarked;
    const progressPct = total > 0 ? Math.round((marked / total) * 100) : 0;

    return { hadir, izin, sakit, alpa, unmarked, marked, total, progressPct };
  }, [visibleStudents, drafts]);

  const hasSavedDataForDate = recordsForSelectedDate.length > 0;
  const yesterday = getLastNDaysJakarta(2, today)[0];

  const handleSetStatus = (studentId: string, status: AttendanceStatus) => {
    setDrafts((prev) => {
      const current = prev[studentId] ?? { status: null, note: '' };
      const nextStatus = current.status === status ? null : status;
      return {
        ...prev,
        [studentId]: { ...current, status: nextStatus },
      };
    });
    setDirty(true);
  };

  const handleSetNote = (studentId: string, note: string) => {
    setDrafts((prev) => {
      const current = prev[studentId] ?? { status: null, note: '' };
      return {
        ...prev,
        [studentId]: { ...current, note },
      };
    });
    setDirty(true);
  };

  const handleMarkAllHadir = () => {
    if (visibleStudents.length === 0) return;
    setDrafts((prev) => {
      const next: Record<string, DraftEntry> = { ...prev };
      for (const student of visibleStudents) {
        const current = next[student.id] ?? { status: null, note: '' };
        next[student.id] = { ...current, status: 'HADIR' };
      }
      return next;
    });
    setDirty(true);
    showToast('Semua siswa ditandai Hadir. Klik "Simpan Absensi" untuk menyimpan.', 'info');
  };

  const handleResetDraft = () => {
    const next: Record<string, DraftEntry> = {};
    for (const student of visibleStudents) {
      const existing = recordMapForDate.get(student.id);
      next[student.id] = existing
        ? { status: existing.status, note: existing.note }
        : { status: null, note: '' };
    }
    setDrafts(next);
    setDirty(false);
    showToast('Perubahan dikembalikan ke data tersimpan.', 'info');
  };

  const executeSave = async () => {
    setSaving(true);
    try {
      const items = visibleStudents.map((student) => {
        const entry = drafts[student.id] ?? { status: null, note: '' };
        return {
          studentId: student.id,
          status: entry.status,
          note: entry.note,
        };
      });
      const result = await saveDailyAttendance(selectedDate, items);
      setDirty(false);
      showToast(
        `Absensi tanggal ${formatIndonesianDate(selectedDate)} disimpan (${result.savedCount} siswa).`
      );
    } catch {
      showToast('Gagal menyimpan absensi. Silakan coba lagi.', 'error');
    } finally {
      setSaving(false);
      setIncompleteConfirmOpen(false);
    }
  };

  const handleRequestSave = () => {
    if (visibleStudents.length === 0) return;
    if (counts.marked === 0 && !hasSavedDataForDate) {
      showToast('Tandai kehadiran minimal satu siswa sebelum menyimpan.', 'error');
      return;
    }
    if (counts.unmarked > 0) {
      setIncompleteConfirmOpen(true);
      return;
    }
    void executeSave();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#173B65] dark:text-white">
            Absensi Harian
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {settings.classroom} • Tahun Ajaran {settings.academicYear}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(yesterday)}
            className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
              selectedDate === yesterday
                ? 'border-[#3978C6] bg-sky-50 text-[#173B65] dark:bg-sky-950/60 dark:text-sky-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Kemarin
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(today)}
            className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
              selectedDate === today
                ? 'border-[#3978C6] bg-sky-50 text-[#173B65] dark:bg-sky-950/60 dark:text-sky-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Hari Ini
          </button>
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-[#3978C6]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              aria-label="Pilih tanggal absensi"
              className="rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-semibold text-slate-800 shadow-2xs focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Date Status & Completion Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {formatIndonesianDate(selectedDate)}
            </span>
            {hasSavedDataForDate ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Tersimpan ({recordsForSelectedDate.length} catatan)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Belum ada catatan tersimpan
              </span>
            )}
            {dirty && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300">
                Ada perubahan belum disimpan
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={visibleStudents.length === 0}
              onClick={handleMarkAllHadir}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-45 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
            >
              <CheckCheck className="h-4 w-4" />
              Tandai Semua Hadir
            </button>
            {dirty && (
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
            <button
              type="button"
              disabled={saving || visibleStudents.length === 0}
              onClick={handleRequestSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B65] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#102A49] disabled:opacity-45"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Absensi'}
            </button>
          </div>
        </div>

        {/* Counts + Progress */}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300">
              Hadir: {counts.hadir}
            </span>
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-medium text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-300">
              Izin: {counts.izin}
            </span>
            <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300">
              Sakit: {counts.sakit}
            </span>
            <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-300">
              Alpa: {counts.alpa}
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Belum Ditandai: {counts.unmarked}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:w-56">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#3978C6] transition-all duration-200"
                style={{ width: `${counts.progressPct}%` }}
              />
            </div>
            <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {counts.marked}/{counts.total}
            </span>
          </div>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
        {visibleStudents.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                <tr>
                  <th className="w-14 px-4 py-3 text-center">No.</th>
                  <th className="min-w-[180px] px-4 py-3">Nama Siswa</th>
                  <th className="min-w-[270px] px-4 py-3">Status Kehadiran</th>
                  <th className="min-w-[180px] px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {visibleStudents.map((student) => {
                  const entry = drafts[student.id] ?? { status: null, note: '' };
                  return (
                    <tr
                      key={student.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                    >
                      <td className="px-4 py-3 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {student.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {student.name}
                        </div>
                        {!student.active && (
                          <span className="text-[11px] text-slate-400">(Siswa Nonaktif)</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div
                          className="inline-flex flex-wrap gap-1.5"
                          role="group"
                          aria-label={`Status kehadiran ${student.name}`}
                        >
                          {ATTENDANCE_STATUSES.map((statusKey) => {
                            const meta = STATUS_META[statusKey];
                            const isSelected = entry.status === statusKey;
                            return (
                              <button
                                key={statusKey}
                                type="button"
                                onClick={() => handleSetStatus(student.id, statusKey)}
                                aria-pressed={isSelected}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                  isSelected
                                    ? meta.pillActiveClass
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800'
                                }`}
                              >
                                {meta.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          value={entry.note}
                          onChange={(e) => handleSetNote(student.id, e.target.value)}
                          placeholder="Catatan opsional..."
                          aria-label={`Keterangan untuk ${student.name}`}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#3978C6] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Belum Ada Siswa Aktif
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tambahkan atau impor daftar siswa terlebih dahulu sebelum mengisi absensi harian.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('siswa')}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#173B65] px-4 py-2 text-xs font-medium text-white hover:bg-[#102A49]"
            >
              Buka Data Siswa
            </button>
          </div>
        )}
      </div>

      {/* Incomplete Warning Notice */}
      {counts.unmarked > 0 && visibleStudents.length > 0 && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Siswa yang belum ditandai ({counts.unmarked} siswa) tidak akan otomatis dihitung sebagai
            Alpa.
          </span>
        </div>
      )}

      {/* Incomplete Confirmation Dialog */}
      <ConfirmDialog
        open={incompleteConfirmOpen}
        title="Absensi Belum Lengkap"
        description={`Masih ada ${counts.unmarked} siswa yang belum diberi status kehadiran pada tanggal ${formatIndonesianDate(selectedDate)}. Siswa yang belum ditandai TIDAK akan dihitung sebagai Alpa. Tetap simpan catatan yang sudah diisi?`}
        confirmLabel="Tetap Simpan"
        cancelLabel="Kembali Lengkapi"
        variant="warning"
        onCancel={() => setIncompleteConfirmOpen(false)}
        onConfirm={() => void executeSave()}
      />
    </div>
  );
}
