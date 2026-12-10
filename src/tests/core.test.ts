import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addStudent,
  deleteStudentAndRenumber,
  ensureDefaultSettings,
  HadirinDatabase,
  importStudentsBulk,
  saveDailyAttendance,
  updateSettings,
  updateStudent,
} from '../db/database';
import {
  calculateDailySummary,
  calculateMonthlyReport,
} from '../utils/attendance';
import {
  exportBackupPayload,
  restoreBackupPayload,
  validateBackupPayload,
} from '../utils/backup';
import { parsePastedStudentNames, parseStudentCsv } from '../utils/csv';
import {
  formatIndonesianDate,
  formatIndonesianMonthYear,
  getTodayJakarta,
} from '../utils/date';

describe('Date utilities (Asia/Jakarta)', () => {
  it('computes Asia/Jakarta calendar date accurately across UTC day boundary', () => {
    // 2026-12-10T20:00:00Z is 2026-12-11T03:00:00+07:00 in Jakarta
    const utcEvening = new Date('2026-12-10T20:00:00.000Z');
    expect(getTodayJakarta(utcEvening)).toBe('2026-12-11');
    expect(formatIndonesianDate('2026-12-10')).toBe('Kamis, 10 Desember 2026');
    expect(formatIndonesianMonthYear(2026, 12)).toBe('Desember 2026');
  });
});

describe('CSV and multi-line paste import', () => {
  it('supports UTF-8 BOM and preserves order while flagging blanks & duplicates', () => {
    const csvWithBom =
      '\uFEFFNama Siswa\nSiswa Pertama\n\nSiswa Kedua\nSiswa Pertama\n';
    const parsed = parseStudentCsv(csvWithBom, ['Siswa Terdaftar']);
    expect(parsed.error).toBeNull();
    expect(parsed.detectedHeader).toBe(true);
    expect(parsed.rows.map((r) => ({ name: r.name, issue: r.issue }))).toEqual([
      { name: 'Siswa Pertama', issue: null },
      { name: '', issue: 'blank' },
      { name: 'Siswa Kedua', issue: null },
      { name: 'Siswa Pertama', issue: 'duplicate_in_file' },
    ]);
  });

  it('rejects CSV missing Nama Siswa header when multi-column', () => {
    const parsed = parseStudentCsv('Kolom Lain,Usia\nSiswa X,12');
    expect(parsed.error).toContain('Nama Siswa');
    expect(parsed.rows).toHaveLength(0);
  });

  it('parses pasted numbered list and detects existing duplicates', () => {
    const rows = parsePastedStudentNames('1. Siswa Baru\n2. Siswa Lama', ['Siswa Lama']);
    expect(rows.map((r) => ({ name: r.name, issue: r.issue }))).toEqual([
      { name: 'Siswa Baru', issue: null },
      { name: 'Siswa Lama', issue: 'duplicate_existing' },
    ]);
  });
});

describe('IndexedDB persistence, attendance rules, monthly report, and backup/restore', () => {
  let testDb: HadirinDatabase;

  beforeEach(async () => {
    testDb = new HadirinDatabase(`hadirin_test_${Math.random().toString(36).slice(2)}`);
    await ensureDefaultSettings(testDb);
  });

  it('manages students with stable IDs and renumbers after deletion', async () => {
    const imported = await importStudentsBulk(['Siswa Satu', 'Siswa Dua', 'Siswa Tiga'], 'append', testDb);
    expect(imported.map((s) => s.orderNumber)).toEqual([1, 2, 3]);

    // Rename keeps same ID
    const renamed = await updateStudent(imported[0].id, { name: 'Siswa Satu Revisi' }, testDb);
    expect(renamed.id).toBe(imported[0].id);
    expect(renamed.name).toBe('Siswa Satu Revisi');

    // Delete middle student -> remaining renumber to 1, 2
    await deleteStudentAndRenumber(imported[1].id, true, testDb);
    const remaining = await testDb.students.orderBy('orderNumber').toArray();
    expect(remaining.map((s) => [s.orderNumber, s.name])).toEqual([
      [1, 'Siswa Satu Revisi'],
      [2, 'Siswa Tiga'],
    ]);
  });

  it('prevents duplicate attendance per date, leaves unmarked unmarked, and computes monthly totals accurately', async () => {
    const students = await importStudentsBulk(
      ['Siswa A', 'Siswa B', 'Siswa C', 'Siswa D'],
      'append',
      testDb
    );

    // Day 1: 4 statuses, Student D unmarked on Day 2
    await saveDailyAttendance(
      '2026-12-01',
      [
        { studentId: students[0].id, status: 'HADIR', note: '' },
        { studentId: students[1].id, status: 'SAKIT', note: 'Demam' },
        { studentId: students[2].id, status: 'IZIN', note: 'Acara keluarga' },
        { studentId: students[3].id, status: 'ALPA', note: '' },
      ],
      testDb
    );

    // Edit same date -> updates existing records, zero duplicates!
    await saveDailyAttendance(
      '2026-12-01',
      [
        { studentId: students[0].id, status: 'HADIR', note: 'Tepat waktu' },
        { studentId: students[1].id, status: 'HADIR', note: 'Sudah sembuh' },
        { studentId: students[2].id, status: 'IZIN', note: 'Acara keluarga' },
        { studentId: students[3].id, status: null, note: '' },
      ],
      testDb
    );

    const day1Records = await testDb.attendance.where('date').equals('2026-12-01').toArray();
    expect(day1Records).toHaveLength(3); // Student D was cleared (not saved as ALPA!)

    const summary = calculateDailySummary(day1Records, 4);
    expect(summary).toEqual({
      hadir: 2,
      sakit: 0,
      izin: 1,
      alpa: 0,
      recordedCount: 3,
      unmarkedCount: 1,
      totalActive: 4,
    });

    // Save another date in December and one in November (different month!)
    await saveDailyAttendance(
      '2026-12-02',
      [
        { studentId: students[0].id, status: 'SAKIT', note: '' },
        { studentId: students[1].id, status: 'ALPA', note: '' },
      ],
      testDb
    );
    await saveDailyAttendance(
      '2026-11-28',
      [{ studentId: students[0].id, status: 'HADIR', note: '' }],
      testDb
    );

    // Deactivate Siswa B, ensure Siswa B still appears in December historical report
    await updateStudent(students[1].id, { active: false }, testDb);

    const allStudents = await testDb.students.toArray();
    const allAttendance = await testDb.attendance.toArray();
    const decReport = calculateMonthlyReport(allStudents, allAttendance, 2026, 12);

    expect(decReport.totalStudents).toBe(4); // Includes Siswa D (0 records) and Siswa B (deactivated with Dec records)
    expect(decReport.totalHadir).toBe(2);
    expect(decReport.totalSakit).toBe(1);
    expect(decReport.totalIzin).toBe(1);
    expect(decReport.totalAlpa).toBe(1);
    expect(decReport.totalEntries).toBe(5);
    expect(decReport.rows.find((r) => r.studentId === students[3].id)).toMatchObject({
      hadir: 0,
      sakit: 0,
      izin: 0,
      alpa: 0,
    });
  });

  it('exports, validates, and restores JSON backup cleanly', async () => {
    const s = await addStudent('Siswa Cadangan', testDb);
    await updateSettings({ schoolName: 'SD Harapan', teacherName: 'Ibu Sari' }, testDb);
    await saveDailyAttendance(
      '2026-12-10',
      [{ studentId: s.id, status: 'HADIR', note: '' }],
      testDb
    );

    const payload = await exportBackupPayload(testDb);
    const validation = validateBackupPayload(JSON.parse(JSON.stringify(payload)));
    expect(validation.valid).toBe(true);
    expect(validation.payload?.students).toHaveLength(1);

    // Corrupt status must be rejected
    const bad = JSON.parse(JSON.stringify(payload));
    bad.attendance[0].status = 'INVALID_STATUS';
    expect(validateBackupPayload(bad).valid).toBe(false);

    // Restore into a fresh DB instance
    const freshDb = new HadirinDatabase(`hadirin_restore_${Math.random().toString(36).slice(2)}`);
    await restoreBackupPayload(validation.payload!, freshDb);

    const restoredStudents = await freshDb.students.toArray();
    const restoredAttendance = await freshDb.attendance.toArray();
    const restoredSettings = await freshDb.settings.get('default');
    expect(restoredStudents).toHaveLength(1);
    expect(restoredAttendance).toHaveLength(1);
    expect(restoredSettings?.schoolName).toBe('SD Harapan');
    expect(restoredSettings?.teacherName).toBe('Ibu Sari');
  });
});
