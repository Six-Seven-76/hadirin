import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Info,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { resetAllData, updateSettings } from '../db/database';
import type { AppSettings, BackupPayload } from '../types/models';
import {
  exportBackupPayload,
  restoreBackupPayload,
  validateBackupPayload,
} from '../utils/backup';
import { getTodayJakarta } from '../utils/date';

interface SettingsPageProps {
  settings: AppSettings;
  studentCount: number;
  attendanceCount: number;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

export function SettingsPage({
  settings,
  studentCount,
  attendanceCount,
  canInstallPwa,
  onInstallPwa,
}: SettingsPageProps) {
  const { showToast } = useToast();
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [teacherName, setTeacherName] = useState(settings.teacherName);
  const [classroom, setClassroom] = useState(settings.classroom);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [city, setCity] = useState(settings.city);
  const [saving, setSaving] = useState(false);

  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSchoolName(settings.schoolName);
    setTeacherName(settings.teacherName);
    setClassroom(settings.classroom);
    setAcademicYear(settings.academicYear);
    setCity(settings.city);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim() || !teacherName.trim() || !classroom.trim() || !academicYear.trim()) {
      showToast('Semua kolom identitas sekolah, guru, kelas, dan tahun ajaran harus diisi.', 'error');
      return;
    }

    setSaving(true);
    try {
      await updateSettings({
        schoolName: schoolName.trim(),
        teacherName: teacherName.trim(),
        classroom: classroom.trim(),
        academicYear: academicYear.trim(),
        city: city.trim() || 'Jakarta',
      });
      showToast('Pengaturan kelas dan guru berhasil disimpan.');
    } catch {
      showToast('Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeChange = async (theme: 'light' | 'dark') => {
    try {
      await updateSettings({ theme });
      showToast(`Tema diubah ke mode ${theme === 'dark' ? 'gelap' : 'terang'}.`, 'info');
    } catch {
      showToast('Gagal mengubah tema.', 'error');
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const payload = await exportBackupPayload();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `hadirin-backup-${getTodayJakarta()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      showToast('File backup JSON berhasil diunduh.');
    } catch {
      showToast('Gagal membuat file backup.', 'error');
    }
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsedJson: unknown = JSON.parse(text);
      const validation = validateBackupPayload(parsedJson);
      if (!validation.valid || !validation.payload) {
        showToast(validation.error ?? 'File backup tidak valid.', 'error');
        return;
      }
      setPendingRestore(validation.payload);
    } catch {
      showToast('File bukan JSON yang valid atau rusak.', 'error');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    try {
      await restoreBackupPayload(pendingRestore);
      showToast(
        `Backup dipulihkan (${pendingRestore.students.length} siswa, ${pendingRestore.attendance.length} catatan absensi).`
      );
    } catch {
      showToast('Gagal memulihkan data backup.', 'error');
    } finally {
      setPendingRestore(null);
    }
  };

  const handleConfirmReset = async () => {
    try {
      await resetAllData();
      showToast('Seluruh data aplikasi telah direset.', 'info');
    } catch {
      showToast('Gagal mereset data aplikasi.', 'error');
    } finally {
      setResetConfirmOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#173B65] dark:text-white">
          Pengaturan
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Konfigurasi profil kelas, tampilan tema, serta pencadangan dan pemulihan data.
        </p>
      </div>

      {/* Classroom & Teacher Configuration */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Identitas Sekolah &amp; Kelas
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Informasi ini digunakan pada dashboard dan kop dokumen cetak laporan bulanan.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="setting-school"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Nama Sekolah
            </label>
            <input
              id="setting-school"
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-teacher"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Nama Guru / Wali Kelas
            </label>
            <input
              id="setting-teacher"
              type="text"
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-classroom"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Kelas
            </label>
            <input
              id="setting-classroom"
              type="text"
              value={classroom}
              onChange={(e) => setClassroom(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-year"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Tahun Ajaran
            </label>
            <input
              id="setting-year"
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2026/2027"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="setting-city"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Kota / Tempat Tanda Tangan Laporan
            </label>
            <input
              id="setting-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Jakarta"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white sm:max-w-xs"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#173B65] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#102A49] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Theme & App Installation */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Tampilan Tema
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pilih mode tampilan yang nyaman di layar laptop maupun ponsel.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void handleThemeChange('light')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold transition ${
                settings.theme === 'light'
                  ? 'border-[#173B65] bg-sky-50 text-[#173B65]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Sun className="h-4 w-4 text-amber-500" />
              Mode Terang
            </button>
            <button
              type="button"
              onClick={() => void handleThemeChange('dark')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold transition ${
                settings.theme === 'dark'
                  ? 'border-[#3978C6] bg-sky-950/60 text-sky-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Moon className="h-4 w-4 text-sky-400" />
              Mode Gelap
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Aplikasi Offline (PWA)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            HADIRIN tetap dapat dibuka dan digunakan mencatat absensi meski tanpa koneksi internet.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Smartphone className="h-4 w-4 text-[#3978C6]" />
              <span>
                {canInstallPwa
                  ? 'Siap dipasang ke layar utama perangkat.'
                  : 'Gunakan menu browser "Install / Tambah ke Layar Utama" bila tersedia.'}
              </span>
            </div>
            {canInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                className="rounded-lg bg-[#173B65] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102A49]"
              >
                Pasang Aplikasi
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cadangkan &amp; Pulihkan Data (Backup JSON)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Saat ini tersimpan <strong>{studentCount}</strong> data siswa dan{' '}
              <strong>{attendanceCount}</strong> catatan absensi di perangkat ini.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleDownloadBackup()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B65] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#102A49]"
            >
              <Download className="h-4 w-4" />
              Unduh Backup JSON
            </button>

            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFileChange}
              className="hidden"
              id="restore-backup-input"
            />
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Upload className="h-4 w-4" />
              Pulihkan dari JSON
            </button>
          </div>
        </div>

        {/* Helpful Backup Instructions */}
        <div className="mt-4 space-y-2 rounded-xl border border-sky-200/70 bg-sky-50/50 p-3.5 text-xs text-slate-700 dark:border-sky-900/50 dark:bg-sky-950/20 dark:text-slate-300">
          <div className="flex items-center gap-1.5 font-semibold text-[#173B65] dark:text-sky-300">
            <Info className="h-4 w-4" />
            Panduan Penting Penyimpanan Lokal &amp; Backup
          </div>
          <ul className="list-disc space-y-1 pl-5 leading-relaxed">
            <li>
              Data HADIRIN hanya tersimpan pada browser dan perangkat tempat Anda membukanya (tidak
              ada sinkronisasi cloud otomatis).
            </li>
            <li>
              File backup JSON berisi seluruh data siswa, riwayat absensi, serta pengaturan sekolah
              dan guru.
            </li>
            <li>
              Simpan file backup secara berkala (misalnya setiap akhir pekan atau akhir bulan) ke
              Google Drive pribadi atau folder laptop agar aman jika berganti perangkat.
            </li>
          </ul>
        </div>
      </div>

      {/* Danger Zone: Reset Data */}
      <div className="rounded-2xl border border-rose-200/90 bg-white p-5 shadow-2xs dark:border-rose-900/60 dark:bg-[#0F172A]">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
                Reset Semua Data Aplikasi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menghapus seluruh daftar siswa, riwayat absensi, dan mengembalikan pengaturan ke awal.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Data
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-400">
        <ShieldCheck className="h-4 w-4" />
        <span>HADIRIN — Aplikasi lokal pribadi untuk 1 guru kelas. Tanpa pelacakan atau iklan.</span>
      </div>

      {/* Restore Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="Pulihkan Data dari Backup?"
        description={
          pendingRestore
            ? `File backup valid ditemukan (${pendingRestore.students.length} siswa, ${pendingRestore.attendance.length} catatan absensi, kelas ${pendingRestore.settings.classroom}). Memulihkan backup akan MENGGANTI seluruh data saat ini di browser ini. Lanjutkan?`
            : ''
        }
        confirmLabel="Ya, Pulihkan Data"
        variant="primary"
        onCancel={() => setPendingRestore(null)}
        onConfirm={() => void handleConfirmRestore()}
      />

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Seluruh Data Aplikasi?"
        description="Tindakan ini akan menghapus permanen seluruh daftar siswa dan catatan absensi yang tersimpan di browser ini. Pastikan Anda sudah mengunduh file backup JSON jika masih membutuhkannya."
        confirmLabel="Ya, Hapus Semua Data"
        variant="danger"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => void handleConfirmReset()}
      />
    </div>
  );
}
