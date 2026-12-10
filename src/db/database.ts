import Dexie, { type Table } from 'dexie';
import type {
  ActivityLog,
  AppSettings,
  AttendanceRecord,
  AttendanceStatus,
  Student,
} from '../types/models';
import { getTodayJakarta } from '../utils/date';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  schoolName: 'SD Negeri',
  teacherName: 'Bu Guru',
  classroom: 'Kelas 6',
  academicYear: '2026/2027',
  city: 'Jakarta',
  theme: 'light',
  onboardingDismissed: false,
  updatedAt: new Date().toISOString(),
};

export class HadirinDatabase extends Dexie {
  students!: Table<Student, string>;
  attendance!: Table<AttendanceRecord, string>;
  settings!: Table<AppSettings, string>;
  activityLogs!: Table<ActivityLog, string>;

  constructor(name = 'hadirin_db') {
    super(name);
    this.version(1).stores({
      students: 'id, orderNumber, name, active',
      attendance: 'id, date, studentId, status, [date+studentId]',
      settings: 'id',
      activityLogs: 'id, timestamp, date, type',
    });
  }
}

export const db = new HadirinDatabase();

export function makeAttendanceId(date: string, studentId: string): string {
  return `${date}__${studentId}`;
}

export async function ensureDefaultSettings(database: HadirinDatabase = db): Promise<AppSettings> {
  const existing = await database.settings.get('default');
  if (existing) return existing;
  const created: AppSettings = {
    ...DEFAULT_SETTINGS,
    updatedAt: new Date().toISOString(),
  };
  await database.settings.put(created);
  return created;
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'id'>>,
  database: HadirinDatabase = db
): Promise<AppSettings> {
  const current = await ensureDefaultSettings(database);
  const next: AppSettings = {
    ...current,
    ...patch,
    id: 'default',
    updatedAt: new Date().toISOString(),
  };
  await database.settings.put(next);
  return next;
}

export async function addStudent(
  name: string,
  database: HadirinDatabase = db
): Promise<Student> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Nama siswa tidak boleh kosong.');
  }

  return database.transaction('rw', database.students, database.activityLogs, async () => {
    const all = await database.students.toArray();
    const maxOrder = all.reduce((max, s) => Math.max(max, s.orderNumber), 0);
    const now = new Date().toISOString();
    const student: Student = {
      id: crypto.randomUUID(),
      orderNumber: maxOrder + 1,
      name: trimmed,
      active: true,
      createdAt: now,
      updatedAt: now,
      deactivatedAt: null,
    };
    await database.students.add(student);
    await database.activityLogs.add({
      id: crypto.randomUUID(),
      date: getTodayJakarta(),
      type: 'STUDENT_UPDATED',
      summary: `Menambahkan siswa baru: ${trimmed}`,
      timestamp: now,
    });
    return student;
  });
}

export async function importStudentsBulk(
  names: string[],
  mode: 'append' | 'replace' = 'append',
  database: HadirinDatabase = db
): Promise<Student[]> {
  const cleaned = names.map((n) => n.trim()).filter((n) => n.length > 0);
  if (cleaned.length === 0) {
    throw new Error('Tidak ada nama siswa valid untuk diimpor.');
  }

  return database.transaction(
    'rw',
    database.students,
    database.attendance,
    database.activityLogs,
    async () => {
      const now = new Date().toISOString();
      let startOrder = 1;

      if (mode === 'replace') {
        await database.students.clear();
        await database.attendance.clear();
      } else {
        const existing = await database.students.toArray();
        startOrder = existing.reduce((max, s) => Math.max(max, s.orderNumber), 0) + 1;
      }

      const created: Student[] = cleaned.map((name, idx) => ({
        id: crypto.randomUUID(),
        orderNumber: startOrder + idx,
        name,
        active: true,
        createdAt: now,
        updatedAt: now,
        deactivatedAt: null,
      }));

      await database.students.bulkAdd(created);
      await database.activityLogs.add({
        id: crypto.randomUUID(),
        date: getTodayJakarta(),
        type: 'STUDENTS_IMPORTED',
        summary: `Mengimpor ${created.length} data siswa`,
        timestamp: now,
      });
      return created;
    }
  );
}

export async function updateStudent(
  id: string,
  patch: { name?: string; active?: boolean },
  database: HadirinDatabase = db
): Promise<Student> {
  return database.transaction('rw', database.students, database.activityLogs, async () => {
    const existing = await database.students.get(id);
    if (!existing) {
      throw new Error('Data siswa tidak ditemukan.');
    }

    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!nextName) {
      throw new Error('Nama siswa tidak boleh kosong.');
    }

    const nextActive = patch.active !== undefined ? patch.active : existing.active;
    const now = new Date().toISOString();

    let deactivatedAt = existing.deactivatedAt ?? null;
    if (patch.active === false && existing.active) {
      deactivatedAt = getTodayJakarta();
    } else if (patch.active === true && !existing.active) {
      deactivatedAt = null;
    }

    const updated: Student = {
      ...existing,
      name: nextName,
      active: nextActive,
      deactivatedAt,
      updatedAt: now,
    };

    await database.students.put(updated);
    await database.activityLogs.add({
      id: crypto.randomUUID(),
      date: getTodayJakarta(),
      type: 'STUDENT_UPDATED',
      summary:
        patch.active !== undefined && patch.active !== existing.active
          ? `${nextActive ? 'Mengaktifkan' : 'Menonaktifkan'} siswa: ${nextName}`
          : `Memperbarui data siswa: ${nextName}`,
      timestamp: now,
    });
    return updated;
  });
}

export async function deleteStudentAndRenumber(
  id: string,
  deleteAttendanceHistory = true,
  database: HadirinDatabase = db
): Promise<void> {
  await database.transaction(
    'rw',
    database.students,
    database.attendance,
    database.activityLogs,
    async () => {
      const target = await database.students.get(id);
      if (!target) return;

      await database.students.delete(id);
      if (deleteAttendanceHistory) {
        await database.attendance.where('studentId').equals(id).delete();
      }

      const remaining = await database.students.orderBy('orderNumber').toArray();
      const now = new Date().toISOString();
      const renumbered = remaining.map((student, index) => ({
        ...student,
        orderNumber: index + 1,
        updatedAt: student.orderNumber === index + 1 ? student.updatedAt : now,
      }));
      if (renumbered.length > 0) {
        await database.students.bulkPut(renumbered);
      }

      await database.activityLogs.add({
        id: crypto.randomUUID(),
        date: getTodayJakarta(),
        type: 'STUDENT_UPDATED',
        summary: `Menghapus siswa: ${target.name}`,
        timestamp: now,
      });
    }
  );
}

export interface DailyAttendanceInputItem {
  studentId: string;
  status: AttendanceStatus | null;
  note: string;
}

/**
 * Saves daily attendance for a specific YYYY-MM-DD date.
 * - Guarantees at most 1 record per (date, studentId) via deterministic key `${date}__${studentId}`.
 * - Unmarked students (status === null) are NOT saved as ALPA; any previously saved record
 *   for an unmarked student on that date is removed only if explicitly cleared.
 */
export async function saveDailyAttendance(
  date: string,
  items: DailyAttendanceInputItem[],
  database: HadirinDatabase = db
): Promise<{ savedCount: number; clearedCount: number }> {
  return database.transaction('rw', database.attendance, database.activityLogs, async () => {
    const now = new Date().toISOString();
    const toPut: AttendanceRecord[] = [];
    const toDeleteIds: string[] = [];

    for (const item of items) {
      const recordId = makeAttendanceId(date, item.studentId);
      if (item.status === null) {
        toDeleteIds.push(recordId);
      } else {
        toPut.push({
          id: recordId,
          date,
          studentId: item.studentId,
          status: item.status,
          note: item.note.trim(),
          updatedAt: now,
        });
      }
    }

    if (toDeleteIds.length > 0) {
      await database.attendance.bulkDelete(toDeleteIds);
    }
    if (toPut.length > 0) {
      await database.attendance.bulkPut(toPut);
    }

    const counts = toPut.reduce(
      (acc, r) => {
        acc[r.status] += 1;
        return acc;
      },
      { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 }
    );

    await database.activityLogs.add({
      id: crypto.randomUUID(),
      date,
      type: 'ATTENDANCE_SAVED',
      summary: `Absensi tanggal ${date}: ${counts.HADIR} Hadir, ${counts.SAKIT} Sakit, ${counts.IZIN} Izin, ${counts.ALPA} Alpa`,
      timestamp: now,
    });

    return { savedCount: toPut.length, clearedCount: toDeleteIds.length };
  });
}

export async function resetAllData(database: HadirinDatabase = db): Promise<void> {
  await database.transaction(
    'rw',
    database.students,
    database.attendance,
    database.activityLogs,
    database.settings,
    async () => {
      await database.students.clear();
      await database.attendance.clear();
      await database.activityLogs.clear();
      const currentSettings = await database.settings.get('default');
      await database.settings.put({
        ...DEFAULT_SETTINGS,
        theme: currentSettings?.theme ?? 'light',
        updatedAt: new Date().toISOString(),
      });
    }
  );
}
