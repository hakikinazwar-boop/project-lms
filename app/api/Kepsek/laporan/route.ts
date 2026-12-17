import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { formatSchoolDate, getActiveSchoolYear } from "@/lib/school-calendar";
import { getStudentPerformanceData } from "@/lib/student-performance";
import { getPrincipalMonitoringData } from "@/lib/principal-monitoring";
import { getTeacherPerformanceData } from "@/lib/teacher-performance";
import {
  AttendanceRecordModel,
  ClassroomModel,
  GradeModel,
  SchoolReportModel,
  SubjectModel,
  UserModel,
  schoolReportTypes,
} from "@/models";

const requestSchema = z.object({ reportType: z.enum(schoolReportTypes) });
const MAX_REPORT_BYTES = 8 * 1024 * 1024;
const reportTitles = {
  teachers: "Rekap Data Guru",
  "teacher-performance": "Laporan Kinerja Guru",
  "student-performance": "Detail Performa Siswa",
  monitoring: "Monitoring Aktivitas",
  students: "Data Siswa per Kelas",
  grades: "Nilai Akademik",
  attendance: "Kehadiran Siswa",
} as const;

function csvCell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(rows: (string | number)[][]) {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kepsek") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const reports = await SchoolReportModel.find()
      .select("title reportType format rowCount createdAt createdBy")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return NextResponse.json({
      reports: reports.map((report) => ({
        id: report._id.toString(),
        title: report.title,
        reportType: report.reportType,
        format: report.format,
        rowCount: report.rowCount,
        createdAt: report.createdAt.toISOString(),
        createdBy: report.createdBy.toString(),
      })),
    });
  } catch (error) {
    console.error("Kepsek gagal memuat arsip laporan:", error);
    return NextResponse.json({ message: "Arsip laporan gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kepsek") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  if (!/^[\da-f]{24}$/i.test(session.user.id)) {
    return NextResponse.json({ message: "Akun Kepsek tidak valid." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Jenis laporan tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const now = new Date();
    const activeClassrooms = await ClassroomModel.find({ status: "Aktif" })
      .select("_id name academicYear")
      .lean();
    const academicYear = getActiveSchoolYear(
      activeClassrooms.map((classroom) => classroom.academicYear),
      now,
    );
    const classrooms = activeClassrooms.filter((classroom) => classroom.academicYear === academicYear);
    const classroomIds = classrooms.map((classroom) => classroom._id);
    const classroomNames = new Map(
      classrooms.map((classroom) => [classroom._id.toString(), classroom.name]),
    );
    const dateLabel = formatSchoolDate(now);
    let rows: (string | number)[][];

    switch (parsed.data.reportType) {
      case "teachers": {
        const teachers = await UserModel.find({ role: "Guru", status: "Aktif" })
          .select("name email nip")
          .sort({ name: 1 })
          .lean();
        rows = [
          ["Nama Guru", "NIP", "Email", "Status"],
          ...teachers.map((teacher) => [
            teacher.name,
            teacher.nip ?? "",
            teacher.email,
            "Aktif",
          ]),
        ];
        break;
      }
      case "teacher-performance": {
        const performance = await getTeacherPerformanceData(now);
        rows = [
          [
            "Nama Guru",
            "NIP",
            "Kehadiran Siswa (%)",
            "Jumlah Catatan Presensi",
            "Materi Terunggah",
            "Status Presensi",
          ],
          ...performance.teachers.map((teacher) => [
            teacher.name,
            teacher.nip,
            teacher.attendanceRate === null ? "Belum ada data" : teacher.attendanceRate,
            teacher.attendanceRecords,
            teacher.materialCount,
            teacher.status,
          ]),
        ];
        break;
      }
      case "student-performance": {
        const performance = await getStudentPerformanceData(now);
        rows = [
          [
            "Peringkat",
            "Nama Siswa",
            "NISN",
            "Kelas",
            "Rata-rata Nilai",
            "Semester",
            "Tahun Ajaran",
          ],
          ...performance.students.map((student) => [
            student.rank,
            student.name,
            student.nisn,
            student.classroom,
            student.average,
            performance.semester,
            performance.academicYear,
          ]),
        ];
        break;
      }
      case "monitoring": {
        const monitoring = await getPrincipalMonitoringData(now);
        rows = [
          ["Waktu", "Nama", "Role", "Aktivitas", "Detail", "Kategori", "Status"],
          ...monitoring.activities.map((activity) => [
            activity.createdAt,
            activity.actor,
            activity.role,
            activity.action,
            activity.detail,
            activity.category,
            activity.result,
          ]),
        ];
        break;
      }
      case "students": {
        const students = await UserModel.find({ role: "Siswa", status: "Aktif" })
          .select("name email nisn classroom")
          .sort({ name: 1 })
          .lean();
        rows = [
          ["Nama Siswa", "NISN", "Email", "Kelas"],
          ...students.map((student) => [
            student.name,
            student.nisn ?? "",
            student.email,
            student.classroom
              ? classroomNames.get(student.classroom.toString()) ?? "Kelas di luar tahun ajaran aktif"
              : "Belum ditempatkan",
          ]),
        ];
        break;
      }
      case "grades": {
        const grades = classroomIds.length
          ? await GradeModel.find({ classroom: { $in: classroomIds }, academicYear })
              .select("student subject classroom title type component score semester assessedAt")
              .sort({ assessedAt: -1 })
              .lean()
          : [];
        const studentIds = [...new Set(grades.map((grade) => grade.student.toString()))];
        const subjectIds = [...new Set(grades.map((grade) => grade.subject.toString()))];
        const [students, subjects] = await Promise.all([
          studentIds.length
            ? UserModel.find({ _id: { $in: studentIds } }).select("name").lean()
            : [],
          subjectIds.length
            ? SubjectModel.find({ _id: { $in: subjectIds } }).select("name").lean()
            : [],
        ]);
        const studentNames = new Map(students.map((student) => [student._id.toString(), student.name]));
        const subjectNames = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
        rows = [
          ["Siswa", "Kelas", "Mata Pelajaran", "Asesmen", "Jenis", "Komponen", "Semester", "Nilai", "Tanggal"],
          ...grades.map((grade) => [
            studentNames.get(grade.student.toString()) ?? "Siswa",
            classroomNames.get(grade.classroom.toString()) ?? "Kelas",
            subjectNames.get(grade.subject.toString()) ?? "Mata pelajaran",
            grade.title,
            grade.type,
            grade.component ?? grade.type,
            grade.semester,
            grade.score,
            grade.assessedAt.toISOString().slice(0, 10),
          ]),
        ];
        break;
      }
      case "attendance": {
        const startYear = Number(academicYear.slice(0, 4));
        const records = classroomIds.length
          ? await AttendanceRecordModel.find({
              classroom: { $in: classroomIds },
              date: { $gte: `${startYear}-07-01`, $lte: dateLabel },
            })
              .select("student classroom date status")
              .sort({ date: -1 })
              .lean()
          : [];
        const studentIds = [...new Set(records.map((record) => record.student.toString()))];
        const students = studentIds.length
          ? await UserModel.find({ _id: { $in: studentIds } }).select("name").lean()
          : [];
        const studentNames = new Map(students.map((student) => [student._id.toString(), student.name]));
        rows = [
          ["Tanggal", "Siswa", "Kelas", "Status"],
          ...records.map((record) => [
            record.date,
            studentNames.get(record.student.toString()) ?? "Siswa",
            classroomNames.get(record.classroom.toString()) ?? "Kelas",
            record.status,
          ]),
        ];
        break;
      }
    }

    const content = toCsv(rows);
    if (Buffer.byteLength(content, "utf8") > MAX_REPORT_BYTES) {
      return NextResponse.json(
        { message: "Laporan melebihi batas ukuran arsip 8 MB. Gunakan periode yang lebih pendek." },
        { status: 413 },
      );
    }
    const title = `${reportTitles[parsed.data.reportType]} ${academicYear}`;
    const report = await SchoolReportModel.create({
      title,
      reportType: parsed.data.reportType,
      format: "csv",
      rowCount: Math.max(rows.length - 1, 0),
      createdBy: session.user.id,
      content,
    });
    const filename = `${parsed.data.reportType}-${dateLabel}.csv`;

    return new Response(content, {
      status: 201,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Report-Id": report._id.toString(),
      },
    });
  } catch (error) {
    console.error("Kepsek gagal membuat laporan:", error);
    return NextResponse.json({ message: "Laporan gagal dibuat dan disimpan." }, { status: 500 });
  }
}
