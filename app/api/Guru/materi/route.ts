import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  LearningMaterialModel,
  ScheduleModel,
  SubjectModel,
  TeacherActivityModel,
  TeachingAssignmentModel,
  UserModel,
  materialFileTypes,
  materialStatuses,
} from "@/models";

const createMaterialSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(1).max(3000),
  classroom: z.string().regex(/^[\da-f]{24}$/i),
  subject: z.string().regex(/^[\da-f]{24}$/i),
  fileType: z.enum(materialFileTypes),
  status: z.enum(materialStatuses).default("Aktif"),
  fileUrl: z
    .url()
    .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
      message: "Tautan materi harus menggunakan HTTP atau HTTPS.",
    }),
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

  const parsed = createMaterialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data materi tidak valid." },
      { status: 400 },
    );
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
        { message: "Materi hanya dapat dibuat untuk kelas dan mata pelajaran yang ditugaskan kepada Anda." },
        { status: 403 },
      );
    }

    const material = await LearningMaterialModel.create({
      ...parsed.data,
      teacher: teacher._id,
      classroom: classroom._id,
      subject: subject._id,
      academicYear: classroom.academicYear,
    });
    try {
      await TeacherActivityModel.create({
        actor: teacher._id,
        type: "Unggah Materi",
        message: `Menambahkan materi "${material.title}" untuk ${classroom.name}.`,
      });
    } catch (error) {
      console.error("Materi tersimpan, tetapi aktivitas guru gagal dicatat:", error);
      return NextResponse.json(
        { id: material._id.toString(), message: "Materi tersimpan, tetapi catatan aktivitas gagal diperbarui." },
        { status: 201 },
      );
    }

    return NextResponse.json(
      { id: material._id.toString(), message: "Materi berhasil ditambahkan." },
      { status: 201 },
    );
  } catch (error) {
    console.error("Guru gagal menyimpan materi:", error);
    return NextResponse.json({ message: "Gagal menyimpan materi." }, { status: 500 });
  }
}
