import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  OnlineAssessmentModel,
  ScheduleModel,
  SubjectModel,
  TeacherActivityModel,
  TeachingAssignmentModel,
  UserModel,
  onlineAssessmentTypes,
} from "@/models";

const questionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("Pilihan Ganda"),
    prompt: z.string().trim().min(5).max(1000),
    options: z.array(z.string().trim().min(1).max(200)).min(2).max(6),
    correctOption: z.number().int().min(0).max(5),
    points: z.number().int().min(1).max(100),
  }).refine((question) => question.correctOption < question.options.length, {
    message: "Jawaban benar harus sesuai dengan pilihan yang tersedia.",
  }),
  z.object({
    type: z.literal("Esai"),
    prompt: z.string().trim().min(5).max(1000),
    points: z.number().int().min(1).max(100),
  }),
]);

const createAssessmentSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(2000).default(""),
  type: z.enum(onlineAssessmentTypes),
  classroom: z.string().regex(/^[\da-f]{24}$/i),
  subject: z.string().regex(/^[\da-f]{24}$/i),
  opensAt: z.coerce.date(),
  closesAt: z.coerce.date(),
  durationMinutes: z.number().int().min(1).max(180),
  questions: z.array(questionSchema).min(1).max(50),
}).refine((assessment) => assessment.closesAt > assessment.opensAt, {
  message: "Waktu penutupan harus setelah waktu mulai.",
  path: ["closesAt"],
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
  const parsed = createAssessmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data asesmen tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const { classroom: classroomId, subject: subjectId } = parsed.data;
    const [teacher, classroom, subject] = await Promise.all([
      UserModel.findOne({ _id: session.user.id, role: "Guru", status: "Aktif" }).select("_id").lean(),
      ClassroomModel.findOne({ _id: classroomId, status: "Aktif" }).select("_id name academicYear").lean(),
      SubjectModel.findOne({ _id: subjectId, status: "Aktif" }).select("_id").lean(),
    ]);

    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    if (!classroom || !subject) {
      return NextResponse.json({ message: "Pilih kelas dan mata pelajaran yang masih aktif." }, { status: 400 });
    }
    const [assignment, scheduledClass] = await Promise.all([
      TeachingAssignmentModel.exists({
        teacher: teacher._id,
        classroom: classroomId,
        subject: subjectId,
        academicYear: classroom.academicYear,
      }),
      ScheduleModel.exists({
        teacher: teacher._id,
        classroom: classroomId,
        subject: subjectId,
        academicYear: classroom.academicYear,
      }),
    ]);
    if (!assignment && !scheduledClass) {
      return NextResponse.json(
        { message: "Asesmen hanya dapat dibuat untuk kelas dan mata pelajaran yang Anda ampu." },
        { status: 403 },
      );
    }

    const assessment = await OnlineAssessmentModel.create({
      ...parsed.data,
      teacher: teacher._id,
      classroom: classroom._id,
      subject: subject._id,
      academicYear: classroom.academicYear,
      status: "Aktif",
    });
    try {
      await TeacherActivityModel.create({
        actor: teacher._id,
        type: "Penilaian",
        message: `Membuat ${assessment.type.toLowerCase()} "${assessment.title}" untuk ${classroom.name}.`,
      });
    } catch (error) {
      console.error("Asesmen tersimpan, tetapi aktivitas guru gagal dicatat:", error);
      return NextResponse.json(
        { id: assessment._id.toString(), message: "Asesmen tersimpan, tetapi catatan aktivitas gagal diperbarui." },
        { status: 201 },
      );
    }

    return NextResponse.json(
      { id: assessment._id.toString(), message: "Kuis atau ujian berhasil dibuat." },
      { status: 201 },
    );
  } catch (error) {
    console.error("Guru gagal membuat asesmen:", error);
    return NextResponse.json({ message: "Gagal menyimpan kuis atau ujian." }, { status: 500 });
  }
}
