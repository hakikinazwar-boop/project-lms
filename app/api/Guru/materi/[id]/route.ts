import { Types } from "mongoose";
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
  StudentMaterialProgressModel,
  TeachingAssignmentModel,
  UserModel,
  materialFileTypes,
  materialStatuses,
} from "@/models";

const updateMaterialSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(1).max(3000),
  classroom: z.string().regex(/^[\da-f]{24}$/i),
  subject: z.string().regex(/^[\da-f]{24}$/i),
  fileType: z.enum(materialFileTypes),
  status: z.enum(materialStatuses),
  fileUrl: z.url().refine(
    (value) => ["http:", "https:"].includes(new URL(value).protocol),
    { message: "Tautan materi harus menggunakan HTTP atau HTTPS." },
  ),
}).strict();
const updateMaterialStatusSchema = z.object({ status: z.enum(materialStatuses) }).strict();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Guru") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID materi tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = updateMaterialSchema.safeParse(body);
  const parsedStatus = updateMaterialStatusSchema.safeParse(body);
  if (!parsed.success && !parsedStatus.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data materi tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    if (!parsed.success && parsedStatus.success) {
      const teacher = await UserModel.exists({
        _id: session.user.id,
        role: "Guru",
        status: "Aktif",
      });
      if (!teacher) {
        return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
      }
      const material = await LearningMaterialModel.findOneAndUpdate(
        { _id: id, teacher: session.user.id },
        { $set: { status: parsedStatus.data.status } },
        { new: true, runValidators: true },
      );
      if (!material) {
        return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
      }
      return NextResponse.json({ message: "Status materi berhasil diperbarui." });
    }

    if (!parsed.success) {
      return NextResponse.json({ message: "Data materi tidak valid." }, { status: 400 });
    }
    const [teacher, classroom, subject, assignment, scheduledClass, existingMaterial] = await Promise.all([
      UserModel.exists({ _id: session.user.id, role: "Guru", status: "Aktif" }),
      ClassroomModel.findOne({ _id: parsed.data.classroom, status: "Aktif" }).lean(),
      SubjectModel.findOne({ _id: parsed.data.subject, status: "Aktif" }).lean(),
      TeachingAssignmentModel.exists({
        teacher: session.user.id,
        classroom: parsed.data.classroom,
        subject: parsed.data.subject,
      }),
      ScheduleModel.exists({
        teacher: session.user.id,
        classroom: parsed.data.classroom,
        subject: parsed.data.subject,
      }),
      LearningMaterialModel.findOne({ _id: id, teacher: session.user.id })
        .select("_id classroom subject")
        .lean(),
    ]);
    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    if (!existingMaterial) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }
    if (!classroom || !subject) {
      return NextResponse.json({ message: "Pilih kelas dan mata pelajaran yang masih aktif." }, { status: 400 });
    }
    if (!assignment && !scheduledClass) {
      return NextResponse.json(
        { message: "Materi hanya dapat ditujukan ke kelas dan mata pelajaran yang ditugaskan kepada Anda." },
        { status: 403 },
      );
    }
    const hasProgress = await StudentMaterialProgressModel.exists({ material: existingMaterial._id });
    const assignmentChanged =
      existingMaterial.classroom?.toString() !== classroom._id.toString() ||
      existingMaterial.subject.toString() !== subject._id.toString();
    if (hasProgress && assignmentChanged) {
      return NextResponse.json(
        { message: "Kelas dan mata pelajaran tidak dapat diubah setelah siswa memiliki progres." },
        { status: 409 },
      );
    }

    const updatedMaterial = await LearningMaterialModel.findOneAndUpdate(
      { _id: existingMaterial._id, teacher: session.user.id },
      {
        $set: {
          ...parsed.data,
          classroom: classroom._id,
          subject: subject._id,
          academicYear: classroom.academicYear,
        },
      },
      { new: true, runValidators: true },
    );
    if (!updatedMaterial) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Materi berhasil diperbarui." });
  } catch (error) {
    console.error("Guru gagal memperbarui materi:", error);
    return NextResponse.json({ message: "Gagal memperbarui materi." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Guru") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID materi tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const teacher = await UserModel.exists({
      _id: session.user.id,
      role: "Guru",
      status: "Aktif",
    });
    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    const material = await LearningMaterialModel.findOne({
      _id: id,
      teacher: session.user.id,
    })
      .select("_id")
      .lean();
    if (!material) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }

    if (await StudentMaterialProgressModel.exists({ material: material._id })) {
      return NextResponse.json(
        { message: "Materi sudah memiliki riwayat belajar siswa dan tidak dapat dihapus." },
        { status: 409 },
      );
    }
    await LearningMaterialModel.deleteOne({ _id: material._id, teacher: session.user.id });
    return NextResponse.json({ message: "Materi berhasil dihapus." });
  } catch (error) {
    console.error("Guru gagal menghapus materi:", error);
    return NextResponse.json({ message: "Gagal menghapus materi." }, { status: 500 });
  }
}
