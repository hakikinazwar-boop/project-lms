import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { getCurriculumGradePreview } from "@/lib/curriculum-grade-generation";
import { formatSchoolDate } from "@/lib/school-calendar";
import { CurriculumReportModel } from "@/models";

const requestSchema = z.object({
  subjectId: z.string().regex(/^[\da-f]{24}$/i),
  classroomId: z.string().regex(/^[\da-f]{24}$/i),
  semester: z.enum(["1", "2"]),
});
const MAX_REPORT_BYTES = 8 * 1024 * 1024;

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
  if (session?.user.role !== "Kurikulum") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  if (!/^[\da-f]{24}$/i.test(session.user.id)) {
    return NextResponse.json({ message: "Akun Kurikulum tidak valid." }, { status: 401 });
  }

  try {
    await connectToDatabase();
    const reports = await CurriculumReportModel.find({ createdBy: session.user.id })
      .select("title format rowCount createdAt")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return NextResponse.json({
      reports: reports.map((report) => ({
        id: report._id.toString(),
        title: report.title,
        format: report.format,
        rowCount: report.rowCount,
        createdAt: report.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Kurikulum gagal memuat riwayat ekspor:", error);
    return NextResponse.json(
      { message: "Riwayat ekspor gagal dimuat." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kurikulum") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  if (!/^[\da-f]{24}$/i.test(session.user.id)) {
    return NextResponse.json({ message: "Akun Kurikulum tidak valid." }, { status: 401 });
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
      { message: parsed.error.issues[0]?.message ?? "Filter laporan tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const now = new Date();
    const semester = Number(parsed.data.semester) as 1 | 2;
    const reportData = await getCurriculumGradePreview(
      parsed.data.subjectId,
      parsed.data.classroomId,
      semester,
      now,
    );
    if (!reportData) {
      return NextResponse.json(
        { message: "Mata pelajaran atau kelas tidak aktif." },
        { status: 404 },
      );
    }

    const rows: (string | number)[][] = [
      [
        "Nama Siswa",
        "NISN",
        "Mata Pelajaran",
        "Kelas",
        "Semester",
        "Tahun Ajaran",
        "Rata-rata Nilai",
        "Status",
      ],
      ...reportData.students.map((student) => [
        student.name,
        student.nisn,
        reportData.subject.name,
        reportData.classroom.name,
        reportData.semester,
        reportData.academicYear,
        student.averageScore === null ? "-" : student.averageScore,
        student.status === "Ready" ? "Ada Nilai" : "Belum Ada Nilai",
      ]),
    ];
    const content = toCsv(rows);
    if (Buffer.byteLength(content, "utf8") > MAX_REPORT_BYTES) {
      return NextResponse.json(
        { message: "Ukuran laporan melebihi batas arsip 8 MB." },
        { status: 413 },
      );
    }

    const title = `${reportData.subject.name} · ${reportData.classroom.name} · Semester ${semester} · ${reportData.academicYear}`;
    const report = await CurriculumReportModel.create({
      title,
      subject: reportData.subject.id,
      classroom: reportData.classroom.id,
      academicYear: reportData.academicYear,
      semester,
      format: "csv",
      rowCount: reportData.students.length,
      createdBy: session.user.id,
      content,
    });
    const safeSubject = reportData.subject.code.replace(/[^A-Z0-9_-]/gi, "-");
    const safeClassroom = reportData.classroom.name.replace(/[^A-Z0-9_-]/gi, "-");
    const filename = `${safeSubject}-${safeClassroom}-S${semester}-${formatSchoolDate(now)}.csv`;

    return new Response(content, {
      status: 201,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Report-Id": report._id.toString(),
      },
    });
  } catch (error) {
    console.error("Kurikulum gagal membuat laporan nilai:", error);
    return NextResponse.json(
      { message: "Laporan nilai gagal dibuat dan disimpan." },
      { status: 500 },
    );
  }
}
