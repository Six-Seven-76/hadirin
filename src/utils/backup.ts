import { db, DEFAULT_SETTINGS, makeAttendanceId, type HadirinDatabase } from '../db/database';
import {
  ATTENDANCE_STATUSES,
  type ActivityLog,
  type AppSettings,
  type AttendanceRecord,
  type AttendanceStatus,
  type BackupPayload,
  type Student,
} from '../types/models';
import { getTodayJakarta, isValidDateString } from './date';

export async function exportBackupPayload(
  database: HadirinDatabase = db
): Promise<BackupPayload> {
  const [students, attendance, settingsRow, activityLogs] = await Promise.all([
    database.students.orderBy('orderNumber').toArray(),
    database.attendance.toArray(),
    database.settings.get('default'),
    database.activityLogs.orderBy('timestamp').toArray(),
  ]);

  return {
    app: 'HADIRIN',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: settingsRow ?? { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() },
    students,
    attendance,
    activityLogs,
  };
}

export interface BackupValidationResult {
  valid: boolean;
  error: string | null;
  payload: BackupPayload | null;
}

function isObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function validateBackupPayload(raw: unknown): BackupValidationResult {
  if (!isObject(raw)) {
    return { valid: false, error: 'Format file backup tidak valid (bukan objek JSON).', payload: null };
  }

  if (raw.app !== 'HADIRIN' || raw.version !== 1) {
    return {
      valid: false,
      error: 'File bukan backup resmi aplikasi HADIRIN versi 1.',
      payload: null,
    };
  }

  if (!Array.isArray(raw.students) || !Array.isArray(raw.attendance)) {
    return {
      valid: false,
      error: 'Struktur data siswa atau riwayat absensi tidak ditemukan dalam file backup.',
      payload: null,
    };
  }

  if (!isObject(raw.settings)) {
    return {
      valid: false,
      error: 'Pengaturan kelas dan guru tidak ditemukan dalam file backup.',
      payload: null,
    };
  }

  const validStatuses = new Set<string>(ATTENDANCE_STATUSES);
  const studentIds = new Set<string>();
  const students: Student[] = [];

  for (let i = 0; i < raw.students.length; i++) {
    const item = raw.students[i];
    if (!isObject(item) || typeof item.id !== 'string' || typeof item.name !== 'string') {
      return {
        valid: false,
        error: `Data siswa pada baris ke-${i + 1} tidak valid.`,
        payload: null,
      };
    }
    const name = item.name.trim();
    if (!name) {
      return {
        valid: false,
        error: `Nama siswa pada baris ke-${i + 1} kosong.`,
        payload: null,
      };
    }
    if (studentIds.has(item.id)) {
      return {
        valid: false,
        error: `Terdapat ID siswa ganda (${item.id}) pada file backup.`,
        payload: null,
      };
    }
    studentIds.add(item.id);
    students.push({
      id: item.id,
      orderNumber:
        typeof item.orderNumber === 'number' && item.orderNumber > 0 ? item.orderNumber : i + 1,
      name,
      active: typeof item.active === 'boolean' ? item.active : true,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
      deactivatedAt: typeof item.deactivatedAt === 'string' ? item.deactivatedAt : null,
    });
  }

  const attendanceMap = new Map<string, AttendanceRecord>();
  for (let i = 0; i < raw.attendance.length; i++) {
    const rec = raw.attendance[i];
    if (
      !isObject(rec) ||
      typeof rec.studentId !== 'string' ||
      typeof rec.date !== 'string' ||
      typeof rec.status !== 'string'
    ) {
      return {
        valid: false,
        error: `Data absensi pada entri ke-${i + 1} tidak lengkap.`,
        payload: null,
      };
    }
    if (!isValidDateString(rec.date)) {
      return {
        valid: false,
        error: `Tanggal absensi "${rec.date}" pada entri ke-${i + 1} tidak valid.`,
        payload: null,
      };
    }
    if (!validStatuses.has(rec.status)) {
      return {
        valid: false,
        error: `Status absensi "${rec.status}" pada entri ke-${i + 1} tidak dikenal.`,
        payload: null,
      };
    }
    const deterministicId = makeAttendanceId(rec.date, rec.studentId);
    attendanceMap.set(deterministicId, {
      id: deterministicId,
      date: rec.date,
      studentId: rec.studentId,
      status: rec.status as AttendanceStatus,
      note: typeof rec.note === 'string' ? rec.note : '',
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
    });
  }

  const s = raw.settings;
  const settings: AppSettings = {
    id: 'default',
    schoolName:
      typeof s.schoolName === 'string' && s.schoolName.trim()
        ? s.schoolName.trim()
        : DEFAULT_SETTINGS.schoolName,
    teacherName:
      typeof s.teacherName === 'string' && s.teacherName.trim()
        ? s.teacherName.trim()
        : DEFAULT_SETTINGS.teacherName,
    classroom:
      typeof s.classroom === 'string' && s.classroom.trim()
        ? s.classroom.trim()
        : DEFAULT_SETTINGS.classroom,
    academicYear:
      typeof s.academicYear === 'string' && s.academicYear.trim()
        ? s.academicYear.trim()
        : DEFAULT_SETTINGS.academicYear,
    city: typeof s.city === 'string' && s.city.trim() ? s.city.trim() : DEFAULT_SETTINGS.city,
    theme: s.theme === 'dark' ? 'dark' : 'light',
    onboardingDismissed: typeof s.onboardingDismissed === 'boolean' ? s.onboardingDismissed : true,
    updatedAt: new Date().toISOString(),
  };

  const activityLogs: ActivityLog[] = Array.isArray(raw.activityLogs)
    ? raw.activityLogs
        .filter(
          (log): log is ActivityLog =>
            isObject(log) &&
            typeof log.id === 'string' &&
            typeof log.date === 'string' &&
            typeof log.summary === 'string' &&
            typeof log.timestamp === 'string'
        )
        .slice(-200)
    : [];

  return {
    valid: true,
    error: null,
    payload: {
      app: 'HADIRIN',
      version: 1,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
      settings,
      students,
      attendance: Array.from(attendanceMap.values()),
      activityLogs,
    },
  };
}

export async function restoreBackupPayload(
  payload: BackupPayload,
  database: HadirinDatabase = db
): Promise<void> {
  await database.transaction(
    'rw',
    database.students,
    database.attendance,
    database.settings,
    database.activityLogs,
    async () => {
      await database.students.clear();
      await database.attendance.clear();
      await database.activityLogs.clear();

      if (payload.students.length > 0) {
        await database.students.bulkPut(payload.students);
      }
      if (payload.attendance.length > 0) {
        await database.attendance.bulkPut(payload.attendance);
      }
      await database.settings.put({
        ...payload.settings,
        id: 'default',
        updatedAt: new Date().toISOString(),
      });

      const logs = [...payload.activityLogs];
      logs.push({
        id: crypto.randomUUID(),
        date: getTodayJakarta(),
        type: 'BACKUP_RESTORED',
        summary: `Memulihkan backup (${payload.students.length} siswa, ${payload.attendance.length} catatan absensi)`,
        timestamp: new Date().toISOString(),
      });
      await database.activityLogs.bulkPut(logs);
    }
  );
}
