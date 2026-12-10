import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { addStudent, deleteStudentAndRenumber, updateStudent } from '../db/database';
import type { Student } from '../types/models';

interface StudentsPageProps {
  students: Student[];
  onOpenImportModal: () => void;
}

type SortField = 'order' | 'name_asc' | 'name_desc' | 'status';

export function StudentsPage({ students, onOpenImportModal }: StudentsPageProps) {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('order');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Add student state
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit student modal state
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editName, setEditName] = useState('');

  // Delete confirmation state
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const activeCount = useMemo(() => students.filter((s) => s.active).length, [students]);
  const inactiveCount = students.length - activeCount;

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = students.filter((student) => {
      if (statusFilter === 'active' && !student.active) return false;
      if (statusFilter === 'inactive' && student.active) return false;
      if (q && !student.name.toLowerCase().includes(q)) return false;
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name, 'id');
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name, 'id');
      if (sortBy === 'status') {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.orderNumber - b.orderNumber;
      }
      return a.orderNumber - b.orderNumber;
    });
  }, [students, searchQuery, sortBy, statusFilter]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      showToast('Nama siswa tidak boleh kosong.', 'error');
      return;
    }
    const isDup = students.some((s) => s.name.trim().toLowerCase() === trimmed.toLowerCase());
    if (isDup) {
      showToast('Siswa dengan nama yang sama sudah terdaftar.', 'error');
      return;
    }

    setAdding(true);
    try {
      await addStudent(trimmed);
      setNewName('');
      showToast(`Siswa "${trimmed}" berhasil ditambahkan.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah siswa.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleOpenEdit = (student: Student) => {
    setEditingStudent(student);
    setEditName(student.name);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      showToast('Nama siswa tidak boleh kosong.', 'error');
      return;
    }
    const isDup = students.some(
      (s) => s.id !== editingStudent.id && s.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (isDup) {
      showToast('Nama siswa tersebut sudah digunakan siswa lain.', 'error');
      return;
    }

    try {
      await updateStudent(editingStudent.id, { name: trimmed });
      setEditingStudent(null);
      showToast('Nama siswa berhasil diperbarui (riwayat absensi tetap terhubung).');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui nama.', 'error');
    }
  };

  const handleToggleActive = async (student: Student) => {
    try {
      await updateStudent(student.id, { active: !student.active });
      showToast(
        student.active
          ? `${student.name} dinonaktifkan dari absensi harian.`
          : `${student.name} diaktifkan kembali.`
      );
    } catch {
      showToast('Gagal mengubah status siswa.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    try {
      await deleteStudentAndRenumber(deletingStudent.id, true);
      showToast(`Siswa "${deletingStudent.name}" telah dihapus.`);
    } catch {
      showToast('Gagal menghapus data siswa.', 'error');
    } finally {
      setDeletingStudent(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#173B65] dark:text-white">
            Data Siswa
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola daftar siswa, nomor urut otomatis, impor CSV, dan status keaktifan.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenImportModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#173B65] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#102A49]"
        >
          <Upload className="h-4 w-4" />
          Impor CSV / Tempel Nama
        </button>
      </div>

      {/* Quick Add & Stats */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <form
          onSubmit={handleAddStudent}
          className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-2"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tambah siswa baru secara manual (ketik nama lengkap)..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#3978C6] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white"
          />
          <button
            type="submit"
            disabled={adding}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#3978C6] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#275996] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah
          </button>
        </form>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#173B65] dark:bg-slate-800 dark:text-sky-300">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Terdaftar</div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {students.length} Siswa
              </div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-medium text-emerald-600 dark:text-emerald-400">
              {activeCount} Aktif
            </div>
            <div className="text-slate-400">{inactiveCount} Nonaktif</div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#0F172A] sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama siswa..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-[#3978C6] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            aria-label="Filter status siswa"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">Semua Status ({students.length})</option>
            <option value="active">Aktif ({activeCount})</option>
            <option value="inactive">Nonaktif ({inactiveCount})</option>
          </select>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortField)}
              aria-label="Urutkan siswa"
              className="bg-transparent font-medium text-slate-700 focus:outline-none dark:text-slate-200"
            >
              <option value="order">Nomor Urut (1 - N)</option>
              <option value="name_asc">Nama (A - Z)</option>
              <option value="name_desc">Nama (Z - A)</option>
              <option value="status">Status Aktif</option>
            </select>
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0F172A]">
        {filteredStudents.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                <tr>
                  <th className="w-16 px-4 py-3 text-center">No.</th>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="w-32 px-4 py-3">Status</th>
                  <th className="w-44 px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredStudents.map((student) => (
                  <tr
                    key={student.id}
                    className={`transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                      !student.active ? 'opacity-65' : ''
                    }`}
                  >
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {student.orderNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {student.name}
                    </td>
                    <td className="px-4 py-3">
                      {student.active ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(student)}
                          title="Edit nama siswa"
                          aria-label={`Edit ${student.name}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-[#173B65] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(student)}
                          title={student.active ? 'Nonaktifkan siswa' : 'Aktifkan siswa'}
                          aria-label={
                            student.active
                              ? `Nonaktifkan ${student.name}`
                              : `Aktifkan ${student.name}`
                          }
                          className={`rounded-lg border p-1.5 transition ${
                            student.active
                              ? 'border-amber-200 text-amber-600 hover:bg-amber-50 dark:border-amber-900/60 dark:text-amber-400 dark:hover:bg-amber-950/40'
                              : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          {student.active ? (
                            <UserMinus className="h-3.5 w-3.5" />
                          ) : (
                            <UserCheck className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingStudent(student)}
                          title="Hapus siswa"
                          aria-label={`Hapus ${student.name}`}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
              {students.length === 0 ? 'Belum Ada Data Siswa' : 'Siswa Tidak Ditemukan'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {students.length === 0
                ? 'Klik "Impor CSV / Tempel Nama" atau gunakan kolom tambah siswa di atas.'
                : 'Coba ubah kata kunci pencarian atau filter status.'}
            </p>
          </div>
        )}
      </div>

      {/* Edit Student Modal */}
      {editingStudent && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Edit Nama Siswa
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Riwayat absensi sebelumnya akan tetap terhubung secara otomatis.
            </p>
            <div className="mt-4">
              <label
                htmlFor="edit-student-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Nama Siswa (No. {editingStudent.orderNumber})
              </label>
              <input
                id="edit-student-name"
                type="text"
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#173B65] px-4 py-2 text-xs font-medium text-white hover:bg-[#102A49]"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title="Hapus Data Siswa?"
        description={
          deletingStudent
            ? `Siswa "${deletingStudent.name}" beserta seluruh riwayat absensinya akan dihapus permanen. Jika hanya pindah atau tidak lagi aktif, sebaiknya gunakan tombol Nonaktifkan agar arsip laporan bulanan tetap terjaga.`
            : ''
        }
        confirmLabel="Ya, Hapus Permanen"
        variant="danger"
        onCancel={() => setDeletingStudent(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
