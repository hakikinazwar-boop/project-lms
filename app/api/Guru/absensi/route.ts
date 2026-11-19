import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  AttendanceRecordModel,
  ClassroomModel,
  ScheduleModel,
  TeachingAssignmentModel,
  UserModel,
  attendanceStatuses,
} from "@/models";

function getSchoolDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: "year" | "month" | "day") =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const attendanceSchema = z
  .object({
    classroom: z.string().regex(/^[\da-f]{24}$/i),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    records: z
      .array(
        z.object({
          student: z.string().regex(/^[\da-f]{24}$/i),
          status: z.enum(attendanceStatuses),
        }),
      )
      .min(1)
      .max(200),
  })
  .superRefine((attendance, context) => {
    const studentIds = attendance.records.map((record) => record.student.toLowerCase());
    if (new Set(studentIds).size !== studentIds.length) {
      context.addIssue({
        code: "custom",
        path: ["records"],
        message: "Siswa tidak boleh tercatat lebih dari satu kali.",
      });
    }
  });

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Guru") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data absensi tidak valid." },
      { status: 400 },
    );
  }
  if (parsed.data.date !== getSchoolDate()) {
    return NextResponse.json(
      { message: "Absensi hanya dapat disimpan untuk tanggal hari ini." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const [teacher, classroom] = await Promise.all([
      UserModel.findOne({ _id: session.user.id, role: "Guru", status: "Aktif" })
        .select("_id")
        .lean(),
      ClassroomModel.findOne({
        _id: parsed.data.classroom,
        status: "Aktif",
      }).select("_id name homeroomTeacher").lean(),
    ]);

    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    if (!classroom) {
      return NextResponse.json({ message: "Kelas tidak ditemukan atau tidak aktif." }, { status: 404 });
    }

    const [assignment, scheduledClass] = await Promise.all([
      TeachingAssignmentModel.exists({
        teacher: teacher._id,
        classroom: classroom._id,
      }),
      ScheduleModel.exists({
        teacher: teacher._id,
        classroom: classroom._id,
      }),
    ]);
    const isHomeroomTeacher = classroom.homeroomTeacher?.toString() === teacher._id.toString();
    if (!assignment && !scheduledClass && !isHomeroomTeacher) {
      return NextResponse.json(
        { message: "Anda tidak memiliki akses absensi untuk kelas ini." },
        { status: 403 },
      );
    }

    const students = await UserModel.find({
      role: "Siswa",
      status: "Aktif",
      classroom: classroom._id,
    })
      .select("_id")
      .lean();
    const expectedStudents = new Set(students.map((student) => student._id.toString()));
    const submittedStudents = new Set(parsed.data.records.map((record) => record.student.toLowerCase()));
    if (
      expectedStudents.size !== submittedStudents.size ||
      [...expectedStudents].some((studentId) => !submittedStudents.has(studentId))
    ) {
      return NextResponse.json(
        { message: "Daftar absensi harus mencakup setiap siswa aktif di kelas tepat satu kali." },
        { status: 400 },
      );
    }

    await Promise.all(
      parsed.data.records.map((record) =>
        AttendanceRecordModel.findOneAndUpdate(
          {
            classroom: classroom._id,
            student: record.student,
            date: parsed.data.date,
          },
          {
            $set: {
              teacher: teacher._id,
              status: record.status,
            },
          },
          { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
        ),
      ),
    );

    return NextResponse.json({ message: "Absensi kelas berhasil disimpan." });
  } catch (error) {
    console.error("Guru gagal menyimpan absensi:", error);
    return NextResponse.json({ message: "Gagal menyimpan absensi." }, { status: 500 });
  }
}
