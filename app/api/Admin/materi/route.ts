import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  LearningMaterialModel,
  SubjectModel,
  UserModel,
  materialFileTypes,
  materialStatuses,
} from "@/models";

const materialUrlSchema = z
  .url()
  .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
    message: "Tautan materi harus menggunakan HTTP atau HTTPS.",
  });

const createMaterialSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(1).max(3000),
  subject: z.string().regex(/^[\da-f]{24}$/i),
  teacher: z.string().regex(/^[\da-f]{24}$/i),
  classroom: z.string().regex(/^[\da-f]{24}$/i).optional(),
  fileType: z.enum(materialFileTypes),
  fileUrl: materialUrlSchema,
  durationMinutes: z.number().int().min(1).max(1000).optional(),
  status: z.enum(materialStatuses),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const [materials, classrooms, subjects, teachers] = await Promise.all([
      LearningMaterialModel.find().sort({ createdAt: -1 }).lean(),
      ClassroomModel.find().select("_id name academicYear status").sort({ name: 1 }).lean(),
      SubjectModel.find().select("_id name status").sort({ name: 1 }).lean(),
      UserModel.find({ role: "Guru" }).select("_id name status").sort({ name: 1 }).lean(),
    ]);

    const classroomsById = new Map(
      classrooms.map((classroom) => [classroom._id.toString(), classroom.name]),
    );
    const subjectsById = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
    const teachersById = new Map(teachers.map((teacher) => [teacher._id.toString(), teacher.name]));

    return NextResponse.json({
      materials: materials.map((material) => ({
        id: material._id.toString(),
        title: material.title,
        description: material.description,
        subjectId: material.subject.toString(),
        subject: subjectsById.get(material.subject.toString()) ?? "Mata pelajaran tidak tersedia",
        teacherId: material.teacher.toString(),
        teacher: teachersById.get(material.teacher.toString()) ?? "Guru tidak tersedia",
        classroomId: material.classroom?.toString() ?? "",
        classroom: material.classroom
          ? classroomsById.get(material.classroom.toString()) ?? "Kelas tidak tersedia"
          : "Semua kelas",
        fileType: material.fileType,
        fileUrl: material.fileUrl,
        durationMinutes: material.durationMinutes ?? null,
        status: material.status,
        createdAt: material.createdAt.toISOString(),
      })),
      options: {
        classrooms: classrooms
          .filter((classroom) => classroom.status === "Aktif")
          .map((classroom) => ({
            id: classroom._id.toString(),
            name: classroom.name,
            academicYear: classroom.academicYear,
          })),
        subjects: subjects
          .filter((subject) => subject.status === "Aktif")
          .map((subject) => ({ id: subject._id.toString(), name: subject.name })),
        teachers: teachers
          .filter((teacher) => teacher.status === "Aktif")
          .map((teacher) => ({ id: teacher._id.toString(), name: teacher.name })),
      },
    });
  } catch (error) {
    console.error("Gagal memuat materi:", error);
    return NextResponse.json({ message: "Gagal memuat materi dari database." }, { status: 500 });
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

  const parsed = createMaterialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data materi tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const [subject, teacher, classroom] = await Promise.all([
      SubjectModel.findOne({ _id: parsed.data.subject, status: "Aktif" }).lean(),
      UserModel.findOne({ _id: parsed.data.teacher, role: "Guru", status: "Aktif" }).lean(),
      parsed.data.classroom
        ? ClassroomModel.findOne({ _id: parsed.data.classroom, status: "Aktif" }).lean()
        : Promise.resolve(null),
    ]);

    if (!subject || !teacher || (parsed.data.classroom && !classroom)) {
      return NextResponse.json(
        { message: "Pilih mata pelajaran, guru, dan kelas yang masih aktif." },
        { status: 400 },
      );
    }

    const material = await LearningMaterialModel.create({
      ...parsed.data,
      subject: subject._id,
      teacher: teacher._id,
      classroom: classroom?._id,
      academicYear: classroom?.academicYear,
    });

    return NextResponse.json(
      { id: material._id.toString(), message: "Materi berhasil ditambahkan." },
      { status: 201 },
    );
  } catch (error) {
    console.error("Gagal membuat materi:", error);
    return NextResponse.json({ message: "Gagal menyimpan materi." }, { status: 500 });
  }
}
