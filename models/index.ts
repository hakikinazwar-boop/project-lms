import { model, models, Query, Schema, Types } from "mongoose";

export const userRoles = ["Siswa", "Guru", "Admin", "Kepsek", "Kurikulum"] as const;
export type UserRole = (typeof userRoles)[number];
export type RecordStatus = "Aktif" | "Tidak Aktif";

export interface User {
  name: string;
  email: string;
  username?: string;
  passwordHash: string;
  role: UserRole;
  status: RecordStatus;
  bootstrap?: boolean;
  nisn?: string;
  nip?: string;
  classroom?: Types.ObjectId;
}

const userSchema = new Schema<User>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: userRoles, required: true },
    status: { type: String, enum: ["Aktif", "Tidak Aktif"], default: "Aktif" },
    bootstrap: { type: Boolean, immutable: true, select: false },
    nisn: { type: String, trim: true, sparse: true, unique: true },
    nip: { type: String, trim: true, sparse: true, unique: true },
    classroom: { type: Schema.Types.ObjectId, ref: "Classroom" },
  },
  { timestamps: true },
);

const protectedBootstrapFields = new Set(["username", "passwordHash", "bootstrap"]);

function includesProtectedBootstrapField(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some(includesProtectedBootstrapField);
  }
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return Object.entries(value).some(([key, nestedValue]) => {
    const fieldName = key.split(".").at(-1);
    return (
      (fieldName !== undefined && protectedBootstrapFields.has(fieldName)) ||
      includesProtectedBootstrapField(nestedValue)
    );
  });
}

userSchema.pre("save", async function () {
  if (this.isNew || (!this.isModified("username") && !this.isModified("passwordHash"))) {
    return;
  }

  if (await UserModel.exists({ _id: this._id, bootstrap: true })) {
    throw new Error("ID dan kata sandi akun admin utama tidak dapat diubah.");
  }
});

async function protectBootstrapCredentials(this: Query<unknown, User>) {
  if (!includesProtectedBootstrapField(this.getUpdate())) {
    return;
  }

  const bootstrapAdmin = await this.model.exists({
    $and: [this.getFilter(), { bootstrap: true }],
  });
  if (bootstrapAdmin) {
    throw new Error("ID dan kata sandi akun admin utama tidak dapat diubah.");
  }
}

userSchema.pre("findOneAndUpdate", protectBootstrapCredentials);
userSchema.pre("updateOne", protectBootstrapCredentials);
userSchema.pre("updateMany", protectBootstrapCredentials);
userSchema.pre("replaceOne", protectBootstrapCredentials);
userSchema.pre("findOneAndReplace", protectBootstrapCredentials);

userSchema.index(
  { bootstrap: 1 },
  { unique: true, partialFilterExpression: { bootstrap: true } },
);

export const UserModel = models.User || model<User>("User", userSchema);

export interface Classroom {
  name: string;
  grade: number;
  academicYear: string;
  homeroomTeacher?: Types.ObjectId;
  status: RecordStatus;
}

const classroomSchema = new Schema<Classroom>(
  {
    name: { type: String, required: true, trim: true },
    grade: { type: Number, required: true, min: 10, max: 12 },
    academicYear: { type: String, required: true, trim: true },
    homeroomTeacher: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ["Aktif", "Tidak Aktif"], default: "Aktif" },
  },
  { timestamps: true },
);
classroomSchema.index({ name: 1, academicYear: 1 }, { unique: true });

export const ClassroomModel =
  models.Classroom || model<Classroom>("Classroom", classroomSchema);

export const attendanceStatuses = ["Hadir", "Izin", "Sakit", "Alpa"] as const;
export type AttendanceStatus = (typeof attendanceStatuses)[number];

export interface AttendanceRecord {
  teacher: Types.ObjectId;
  classroom: Types.ObjectId;
  student: Types.ObjectId;
  date: string;
  status: AttendanceStatus;
}

const attendanceRecordSchema = new Schema<AttendanceRecord>(
  {
    teacher: { type: Schema.Types.ObjectId, ref: "User", required: true },
    classroom: { type: Schema.Types.ObjectId, ref: "Classroom", required: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: attendanceStatuses, required: true },
  },
  { timestamps: true },
);
attendanceRecordSchema.index({ classroom: 1, date: 1, student: 1 }, { unique: true });
attendanceRecordSchema.index({ teacher: 1, date: 1 });

export const AttendanceRecordModel =
  models.AttendanceRecord || model<AttendanceRecord>("AttendanceRecord", attendanceRecordSchema);

export interface Subject {
  name: string;
  code: string;
  category: string;
  status: RecordStatus;
}

const subjectSchema = new Schema<Subject>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    category: { type: String, required: true, trim: true },
    status: { type: String, enum: ["Aktif", "Tidak Aktif"], default: "Aktif" },
  },
  { timestamps: true },
);

export const SubjectModel = models.Subject || model<Subject>("Subject", subjectSchema);

export interface TeachingAssignment {
  teacher: Types.ObjectId;
  subject: Types.ObjectId;
  classroom: Types.ObjectId;
  academicYear: string;
}

const teachingAssignmentSchema = new Schema<TeachingAssignment>(
  {
    teacher: { type: Schema.Types.ObjectId, ref: "User", required: true },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    classroom: { type: Schema.Types.ObjectId, ref: "Classroom", required: true },
    academicYear: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);
teachingAssignmentSchema.index(
  { teacher: 1, subject: 1, classroom: 1, academicYear: 1 },
  { unique: true },
);

export const TeachingAssignmentModel =
  models.TeachingAssignment ||
  model<TeachingAssignment>("TeachingAssignment", teachingAssignmentSchema);

export const weekdays = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;
export type Weekday = (typeof weekdays)[number];

export interface Schedule {
  weekday: Weekday;
  startTime: string;
  endTime: string;
  classroom: Types.ObjectId;
  subject: Types.ObjectId;
  teacher: Types.ObjectId;
  academicYear: string;
}

const scheduleSchema = new Schema<Schedule>(
  {
    weekday: { type: String, enum: weekdays, required: true },
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    classroom: { type: Schema.Types.ObjectId, ref: "Classroom", required: true },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    teacher: { type: Schema.Types.ObjectId, ref: "User", required: true },
    academicYear: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);
scheduleSchema.index({ classroom: 1, weekday: 1, startTime: 1, academicYear: 1 });
scheduleSchema.index({ teacher: 1, weekday: 1, startTime: 1, academicYear: 1 });
scheduleSchema.pre("validate", function () {
  if (this.startTime >= this.endTime) {
    this.invalidate("endTime", "Waktu selesai harus setelah waktu mulai.");
  }
});

export const ScheduleModel = models.Schedule || model<Schedule>("Schedule", scheduleSchema);

export const taskStatuses = ["Draft", "Aktif"] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export interface Task {
  title: string;
  description: string;
  classroom: Types.ObjectId;
  subject: Types.ObjectId;
  teacher: Types.ObjectId;
  dueAt: Date;
  academicYear: string;
  status: TaskStatus;
}

const taskSchema = new Schema<Task>(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    classroom: { type: Schema.Types.ObjectId, ref: "Classroom", required: true },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    teacher: { type: Schema.Types.ObjectId, ref: "User", required: true },
    dueAt: { type: Date, required: true },
    academicYear: { type: String, required: true, trim: true },
    status: { type: String, enum: taskStatuses, default: "Aktif", required: true },
  },
  { timestamps: true },
);
taskSchema.index({ classroom: 1, subject: 1, dueAt: 1 });
taskSchema.index({ status: 1, dueAt: 1 });
taskSchema.index({ teacher: 1, status: 1, dueAt: 1 });

export const TaskModel = models.Task || model<Task>("Task", taskSchema);

export const taskSubmissionStatuses = ["Belum Selesai", "Sedang Dikerjakan", "Selesai"] as const;
export type TaskSubmissionStatus = (typeof taskSubmissionStatuses)[number];

export interface TaskSubmission {
  task: Types.ObjectId;
  student: Types.ObjectId;
  status: TaskSubmissionStatus;
  completedAt?: Date;
}

const taskSubmissionSchema = new Schema<TaskSubmission>(
  {
    task: { type: Schema.Types.ObjectId, ref: "Task", required: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: taskSubmissionStatuses,
      default: "Belum Selesai",
      required: true,
    },
    completedAt: { type: Date },
  },
  { timestamps: true },
);
taskSubmissionSchema.index({ task: 1, student: 1 }, { unique: true });

export const TaskSubmissionModel =
  models.TaskSubmission || model<TaskSubmission>("TaskSubmission", taskSubmissionSchema);

export const materialFileTypes = ["PDF", "Video", "Slide", "Audio"] as const;
export type MaterialFileType = (typeof materialFileTypes)[number];
export const materialStatuses = ["Draft", "Aktif"] as const;
export type MaterialStatus = (typeof materialStatuses)[number];

export interface LearningMaterial {
  title: string;
  description: string;
  subject: Types.ObjectId;
  teacher: Types.ObjectId;
  classroom?: Types.ObjectId;
  academicYear?: string;
  fileType: MaterialFileType;
  fileUrl: string;
  durationMinutes?: number;
  status: MaterialStatus;
}

const learningMaterialSchema = new Schema<LearningMaterial>(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    teacher: { type: Schema.Types.ObjectId, ref: "User", required: true },
    classroom: { type: Schema.Types.ObjectId, ref: "Classroom" },
    academicYear: { type: String, trim: true },
    fileType: { type: String, enum: materialFileTypes, required: true },
    fileUrl: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, min: 1, max: 1000 },
    status: { type: String, enum: materialStatuses, default: "Aktif", required: true },
  },
  { timestamps: true },
);
learningMaterialSchema.index({ subject: 1, status: 1, createdAt: -1 });
learningMaterialSchema.index({ classroom: 1, status: 1 });
learningMaterialSchema.index({ teacher: 1, createdAt: -1 });

export const LearningMaterialModel =
  models.LearningMaterial || model<LearningMaterial>("LearningMaterial", learningMaterialSchema);

export const assessmentTypes = ["Tugas", "Ujian", "Proyek"] as const;
export type AssessmentType = (typeof assessmentTypes)[number];

export interface Grade {
  student: Types.ObjectId;
  subject: Types.ObjectId;
  teacher: Types.ObjectId;
  classroom: Types.ObjectId;
  title: string;
  type: AssessmentType;
  score: number;
  semester: 1 | 2;
  academicYear: string;
  assessedAt: Date;
}

const gradeSchema = new Schema<Grade>(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    teacher: { type: Schema.Types.ObjectId, ref: "User", required: true },
    classroom: { type: Schema.Types.ObjectId, ref: "Classroom", required: true },
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: assessmentTypes, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    semester: { type: Number, enum: [1, 2], required: true },
    academicYear: { type: String, required: true, trim: true },
    assessedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
gradeSchema.index(
  { student: 1, subject: 1, title: 1, semester: 1, academicYear: 1 },
  { unique: true },
);

export const GradeModel = models.Grade || model<Grade>("Grade", gradeSchema);

export const teacherActivityTypes = [
  "Unggah Materi",
  "Penilaian",
  "Kelas Langsung",
  "Pengumuman",
] as const;
export type TeacherActivityType = (typeof teacherActivityTypes)[number];

export interface TeacherActivity {
  actor: Types.ObjectId;
  type: TeacherActivityType;
  message: string;
  attachmentName?: string;
  createdAt?: Date;
}

const teacherActivitySchema = new Schema<TeacherActivity>(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: teacherActivityTypes, required: true },
    message: { type: String, required: true, trim: true },
    attachmentName: { type: String, trim: true },
  },
  { timestamps: true },
);
teacherActivitySchema.index({ createdAt: -1 });

export const TeacherActivityModel =
  models.TeacherActivity ||
  model<TeacherActivity>("TeacherActivity", teacherActivitySchema);
