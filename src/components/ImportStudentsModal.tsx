import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  parsePastedStudentNames,
  parseStudentCsv,
  revalidateImportRows,
  type ParsedImportRow,
} from '../utils/csv';

interface ImportStudentsModalProps {
  open: boolean;
  existingNames: string[];
  onClose: () => void;
  onConfirmImport: (names: string[], mode: 'append' | 'replace') => Promise<void>;
}

export function ImportStudentsModal({
  open,
  existingNames,
  onClose,
  onConfirmImport,
}: ImportStudentsModalProps) {
  const [tab, setTab] = useState<'csv' | 'paste'>('csv');
  const [pasteText, setPasteText] = useState('');
  const [rows, setRows] = useState<ParsedImportRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveExisting = useMemo(
    () => (importMode === 'replace' ? [] : existingNames),
    [importMode, existingNames]
  );

  const revalidatedRows = useMemo(
    () => revalidateImportRows(rows, effectiveExisting),
    [rows, effectiveExisting]
  );

  const stats = useMemo(() => {
    let valid = 0;
    let blank = 0;
    let duplicate = 0;
    for (const r of revalidatedRows) {
      if (r.issue === 'blank') blank += 1;
      else if (r.issue === 'duplicate_in_file' || r.issue === 'duplicate_existing') duplicate += 1;
      else valid += 1;
    }
    return { valid, blank, duplicate, total: revalidatedRows.length };
  }, [revalidatedRows]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setParseError(null);
    try {
      const text = await file.text();
      const parsed = parseStudentCsv(text, effectiveExisting);
      if (parsed.error) {
        setParseError(parsed.error);
        setRows([]);
      } else {
        setRows(parsed.rows);
      }
    } catch {
      setParseError('Gagal membaca file CSV. Pastikan file berformat UTF-8 yang valid.');
      setRows([]);
    }
  };

  const handleParsePaste = () => {
    setParseError(null);
    const parsed = parsePastedStudentNames(pasteText, effectiveExisting);
    if (parsed.length === 0) {
      setParseError('Belum ada nama siswa yang ditempel.');
      setRows([]);
      return;
    }
    setRows(parsed);
  };

  const handleRowNameChange = (tempId: string, nextValue: string) => {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, name: nextValue } : r))
    );
  };

  const handleRemoveRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleRemoveIssues = () => {
    setRows((prev) => {
      const evaluated = revalidateImportRows(prev, effectiveExisting);
      return evaluated.filter((r) => r.issue === null);
    });
  };

  const canConfirm =
    revalidatedRows.length > 0 &&
    stats.valid > 0 &&
    stats.blank === 0 &&
    stats.duplicate === 0 &&
    !submitting;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    try {
      const finalNames = revalidatedRows.map((r) => r.name.trim());
      await onConfirmImport(finalNames, importMode);
      setRows([]);
      setPasteText('');
      setFileName(null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Impor Daftar Siswa
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Unggah file CSV (UTF-8 / BOM, kolom &quot;Nama Siswa&quot;) atau tempel daftar nama.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Tabs */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={() => setTab('csv')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                tab === 'csv'
                  ? 'bg-white text-[#173B65] shadow-2xs dark:bg-slate-900 dark:text-sky-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Unggah File CSV
            </button>
            <button
              type="button"
              onClick={() => setTab('paste')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                tab === 'paste'
                  ? 'bg-white text-[#173B65] shadow-2xs dark:bg-slate-900 dark:text-sky-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Tempel Banyak Nama
            </button>
          </div>

          {tab === 'csv' ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5 text-center dark:border-slate-700 dark:bg-slate-800/30">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
                id="csv-file-input"
              />
              <Upload className="mx-auto h-7 w-7 text-[#3978C6]" />
              <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                {fileName ? `File dipilih: ${fileName}` : 'Pilih file CSV daftar siswa'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Mendukung UTF-8 &amp; UTF-8 BOM dengan kolom header <code>Nama Siswa</code>.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#173B65] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#102A49]"
              >
                Pilih File CSV
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'Tempel satu nama per baris, contoh:\nNama Siswa 1\nNama Siswa 2'}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#3978C6] focus:outline-none focus:ring-2 focus:ring-[#3978C6]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleParsePaste}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#173B65] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#102A49]"
              >
                Pratinjau Daftar Nama
              </button>
            </div>
          )}

          {parseError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {existingNames.length > 0 && revalidatedRows.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40">
              <span className="font-medium text-slate-700 dark:text-slate-300">Mode Impor:</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'append'}
                  onChange={() => setImportMode('append')}
                />
                <span>Tambahkan ke daftar saat ini</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                <span className="text-rose-600 dark:text-rose-400">
                  Ganti seluruh data siswa (hapus riwayat lama)
                </span>
              </label>
            </div>
          )}

          {/* Preview Table */}
          {revalidatedRows.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Valid: {stats.valid}
                  </span>
                  {stats.duplicate > 0 && (
                    <span className="rounded-md bg-amber-50 px-2 py-1 font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      Duplikat: {stats.duplicate}
                    </span>
                  )}
                  {stats.blank > 0 && (
                    <span className="rounded-md bg-rose-50 px-2 py-1 font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      Kosong: {stats.blank}
                    </span>
                  )}
                </div>
                {(stats.blank > 0 || stats.duplicate > 0) && (
                  <button
                    type="button"
                    onClick={handleRemoveIssues}
                    className="text-xs font-medium text-[#3978C6] hover:underline"
                  >
                    Hapus semua baris bermasalah
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="w-12 px-3 py-2">No.</th>
                      <th className="px-3 py-2">Nama Siswa (dapat diedit)</th>
                      <th className="w-36 px-3 py-2">Status</th>
                      <th className="w-12 px-3 py-2 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {revalidatedRows.map((row, idx) => (
                      <tr
                        key={row.tempId}
                        className={
                          row.issue
                            ? 'bg-rose-50/40 dark:bg-rose-950/20'
                            : 'bg-white dark:bg-slate-900'
                        }
                      >
                        <td className="px-3 py-2 text-xs font-medium text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-1.5">
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) => handleRowNameChange(row.tempId, e.target.value)}
                            placeholder="Nama siswa..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-sm text-slate-800 focus:border-[#3978C6] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          />
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {row.issue === null && (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Siap
                            </span>
                          )}
                          {row.issue === 'blank' && (
                            <span className="font-medium text-rose-600 dark:text-rose-400">
                              Nama kosong
                            </span>
                          )}
                          {row.issue === 'duplicate_in_file' && (
                            <span className="font-medium text-amber-600 dark:text-amber-400">
                              Duplikat di daftar
                            </span>
                          )}
                          {row.issue === 'duplicate_existing' && (
                            <span className="font-medium text-amber-600 dark:text-amber-400">
                              Sudah terdaftar
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.tempId)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                            aria-label="Hapus baris"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {stats.blank > 0 || stats.duplicate > 0
              ? 'Perbaiki atau hapus baris kosong/duplikat sebelum menyimpan.'
              : 'Urutan asli siswa akan dipertahankan.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirm}
              className="rounded-lg bg-[#173B65] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#102A49] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? 'Menyimpan...' : `Simpan ${stats.valid} Siswa`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
