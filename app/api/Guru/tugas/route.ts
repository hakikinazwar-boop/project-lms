import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  ScheduleModel,
  SubjectModel,
  TaskModel,
  TeachingAssignmentModel,
  UserModel,
  taskStatuses,
} from "@/models";

const createTaskSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(1).max(5000),
  classroom: z.string().regex(/^[\da-f]{24}$/i),
  subject: z.string().regex(/^[\da-f]{24}$/i),
  dueAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), {
    message: "Tanggal tenggat tidak valid.",
  }),
  status: z.enum(taskStatuses).default("Aktif"),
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
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
      { status: 400 },
    );
  }
  if (new Date(parsed.data.dueAt) <= new Date()) {
    return NextResponse.json({ message: "Tenggat tugas harus berada di masa mendatang." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const { classroom: classroomId, subject: subjectId } = parsed.data;
    const [teacher, classroom, subject, assignment, scheduledClass] = await Promise.all([
      UserModel.findOne({ _id: session.user.id, role: "Guru", status: "Aktif" })
        .select("_id")
        .lean(),
      ClassroomModel.findOne({ _id: classroomId, status: "Aktif" }).lean(),
      SubjectModel.findOne({ _id: subjectId, status: "Aktif" }).lean(),
      TeachingAssignmentModel.exists({
        teacher: session.user.id,
        classroom: classroomId,
        subject: subjectId,
      }),
      ScheduleModel.exists({
        teacher: session.user.id,
        classroom: classroomId,
        subject: subjectId,
      }),
    ]);

    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    if (!classroom || !subject) {
      return NextResponse.json(
        { message: "Pilih kelas dan mata pelajaran yang masih aktif." },
        { status: 400 },
      );
    }
    if (!assignment && !scheduledClass) {
      return NextResponse.json(
        { message: "Tugas hanya dapat dibuat untuk kelas dan mata pelajaran yang ditugaskan kepada Anda." },
        { status: 403 },
      );
    }

    const task = await TaskModel.create({
      ...parsed.data,
      teacher: teacher._id,
      classroom: classroom._id,
      subject: subject._id,
      dueAt: new Date(parsed.data.dueAt),
      academicYear: classroom.academicYear,
    });

    return NextResponse.json(
      { id: task._id.toString(), message: "Tugas berhasil ditambahkan." },
      { status: 201 },
    );
  } catch (error) {
    console.error("Guru gagal menyimpan tugas:", error);
    return NextResponse.json({ message: "Gagal menyimpan tugas." }, { status: 500 });
  }
}
