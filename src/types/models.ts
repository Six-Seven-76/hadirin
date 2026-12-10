export type AttendanceStatus = 'HADIR' | 'IZIN' | 'SAKIT' | 'ALPA';

export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  'HADIR',
  'IZIN',
  'SAKIT',
  'ALPA',
] as const;

export type PageRoute = 'dashboard' | 'absensi' | 'siswa' | 'laporan' | 'pengaturan';

export interface Student {
  id: string;
  orderNumber: number;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  deactivatedAt?: string | null;
}

export interface AttendanceRecord {
  /** Deterministic composite primary key: `${date}__${studentId}` */
  id: string;
  /** YYYY-MM-DD in Asia/Jakarta timezone */
  date: string;
  studentId: string;
  status: AttendanceStatus;
  note: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  date: string;
  type: 'ATTENDANCE_SAVED' | 'STUDENTS_IMPORTED' | 'STUDENT_UPDATED' | 'BACKUP_RESTORED';
  summary: string;
  timestamp: string;
}

export interface AppSettings {
  id: 'default';
  schoolName: string;
  teacherName: string;
  classroom: string;
  academicYear: string;
  city: string;
  theme: 'light' | 'dark';
  onboardingDismissed: boolean;
  updatedAt: string;
}

export interface DailySummary {
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  recordedCount: number;
  unmarkedCount: number;
  totalActive: number;
}

export interface MonthlyStudentRow {
  studentId: string;
  orderNumber: number;
  name: string;
  active: boolean;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  totalRecorded: number;
}

export interface MonthlyReportResult {
  year: number;
  month: number;
  rows: MonthlyStudentRow[];
  totalHadir: number;
  totalSakit: number;
  totalIzin: number;
  totalAlpa: number;
  totalStudents: number;
  totalEntries: number;
}

export interface BackupPayload {
  app: 'HADIRIN';
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  students: Student[];
  attendance: AttendanceRecord[];
  activityLogs: ActivityLog[];
}
