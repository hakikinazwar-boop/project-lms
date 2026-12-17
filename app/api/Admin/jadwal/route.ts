import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  ScheduleModel,
  SubjectModel,
  UserModel,
  weekdays,
} from "@/models";

const createScheduleSchema = z
  .object({
    weekday: z.enum(weekdays),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    classroom: z.string().regex(/^[\da-f]{24}$/i),
    subject: z.string().regex(/^[\da-f]{24}$/i),
    teacher: z.string().regex(/^[\da-f]{24}$/i),
  })
  .refine((schedule) => schedule.startTime < schedule.endTime, {
    path: ["endTime"],
    message: "Waktu selesai harus setelah waktu mulai.",
  });

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const [schedules, classrooms, subjects, teachers] = await Promise.all([
      ScheduleModel.find().sort({ weekday: 1, startTime: 1 }).lean(),
      ClassroomModel.find().select("_id name academicYear status").sort({ name: 1 }).lean(),
      SubjectModel.find().select("_id name status").sort({ name: 1 }).lean(),
      UserModel.find({ role: "Guru" }).select("_id name status").sort({ name: 1 }).lean(),
    ]);
    const classroomsById = new Map(classrooms.map((classroom) => [classroom._id.toString(), classroom.name]));
    const subjectsById = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
    const teachersById = new Map(teachers.map((teacher) => [teacher._id.toString(), teacher.name]));

    return NextResponse.json({
      schedules: schedules.map((schedule) => ({
        id: schedule._id.toString(),
        weekday: schedule.weekday,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        classroomId: schedule.classroom.toString(),
        subjectId: schedule.subject.toString(),
        teacherId: schedule.teacher.toString(),
        classroom: classroomsById.get(schedule.classroom.toString()) ?? "Kelas tidak tersedia",
        subject: subjectsById.get(schedule.subject.toString()) ?? "Mata pelajaran tidak tersedia",
        teacher: teachersById.get(schedule.teacher.toString()) ?? "Guru tidak tersedia",
      })),
      options: {
        weekdays,
        classrooms: classrooms.filter((classroom) => classroom.status === "Aktif").map((classroom) => ({
          id: classroom._id.toString(),
          name: classroom.name,
          academicYear: classroom.academicYear,
        })),
        subjects: subjects.filter((subject) => subject.status === "Aktif").map((subject) => ({
          id: subject._id.toString(),
          name: subject.name,
        })),
        teachers: teachers.filter((teacher) => teacher.status === "Aktif").map((teacher) => ({
          id: teacher._id.toString(),
          name: teacher.name,
        })),
      },
    });
  } catch (error) {
    console.error("Gagal memuat jadwal:", error);
    return NextResponse.json({ message: "Gagal memuat jadwal dari database." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = createScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data jadwal tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const [classroom, subject, teacher] = await Promise.all([
      ClassroomModel.findOne({ _id: parsed.data.classroom, status: "Aktif" }).lean(),
      SubjectModel.findOne({ _id: parsed.data.subject, status: "Aktif" }).lean(),
      UserModel.findOne({ _id: parsed.data.teacher, role: "Guru", status: "Aktif" }).lean(),
    ]);

    if (!classroom || !subject || !teacher) {
      return NextResponse.json(
        { message: "Pilih kelas, mata pelajaran, dan guru yang masih aktif." },
        { status: 400 },
      );
    }

    const overlap = {
      weekday: parsed.data.weekday,
      academicYear: classroom.academicYear,
      startTime: { $lt: parsed.data.endTime },
      endTime: { $gt: parsed.data.startTime },
    };
    const conflict = await ScheduleModel.exists({
      ...overlap,
      $or: [{ classroom: classroom._id }, { teacher: teacher._id }],
    });
    if (conflict) {
      return NextResponse.json(
        { message: "Jadwal bertabrakan dengan jadwal kelas atau guru pada waktu tersebut." },
        { status: 409 },
      );
    }

    const schedule = await ScheduleModel.create({
      ...parsed.data,
      classroom: classroom._id,
      subject: subject._id,
      teacher: teacher._id,
      academicYear: classroom.academicYear,
    });

    return NextResponse.json(
      {
        id: schedule._id.toString(),
        message: "Jadwal berhasil ditambahkan.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Gagal membuat jadwal:", error);
    return NextResponse.json({ message: "Gagal menyimpan jadwal." }, { status: 500 });
  }
}
