import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  LearningMaterialModel,
  StudentMaterialProgressModel,
  UserModel,
  studentMaterialProgressStatuses,
} from "@/models";

const updateProgressSchema = z
  .object({
    status: z.enum(studentMaterialProgressStatuses).optional(),
    bookmarked: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.status !== undefined || value.bookmarked !== undefined, {
    message: "Pilih progres atau status bookmark yang ingin diperbarui.",
  });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Siswa") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID materi tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = updateProgressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data progres tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const [student, material] = await Promise.all([
      UserModel.findOne({ _id: session.user.id, role: "Siswa", status: "Aktif" })
        .select("classroom")
        .lean(),
      LearningMaterialModel.findOne({ _id: id, status: "Aktif" })
        .select("classroom")
        .lean(),
    ]);

    if (!student) {
      return NextResponse.json({ message: "Akun siswa tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    if (!material) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }

    if (material.classroom) {
      const hasActiveClassroom =
        student.classroom?.toString() === material.classroom.toString() &&
        Boolean(await ClassroomModel.exists({ _id: material.classroom, status: "Aktif" }));
      if (!hasActiveClassroom) {
        return NextResponse.json({ message: "Materi ini bukan untuk kelas Anda." }, { status: 404 });
      }
    }

    const progress = await StudentMaterialProgressModel.findOneAndUpdate(
      { student: session.user.id, material: id },
      {
        $set: parsed.data,
        $setOnInsert: { student: session.user.id, material: id },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    )
      .select("status bookmarked")
      .lean();

    return NextResponse.json({ progress });
  } catch (error) {
    console.error("Siswa gagal memperbarui progres materi:", error);
    return NextResponse.json({ message: "Gagal memperbarui progres materi." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Siswa") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID materi tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const [student, material] = await Promise.all([
      UserModel.findOne({ _id: session.user.id, role: "Siswa", status: "Aktif" })
        .select("classroom")
        .lean(),
      LearningMaterialModel.findOne({ _id: id, status: "Aktif" })
        .select("classroom")
        .lean(),
    ]);
    if (!student) {
      return NextResponse.json({ message: "Akun siswa tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    if (!material) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }

    if (material.classroom) {
      const hasActiveClassroom =
        student.classroom?.toString() === material.classroom.toString() &&
        Boolean(await ClassroomModel.exists({ _id: material.classroom, status: "Aktif" }));
      if (!hasActiveClassroom) {
        return NextResponse.json({ message: "Materi ini bukan untuk kelas Anda." }, { status: 404 });
      }
    }

    await StudentMaterialProgressModel.deleteOne({
      student: session.user.id,
      material: material._id,
    });
    return NextResponse.json({ message: "Progres materi berhasil dihapus." });
  } catch (error) {
    console.error("Siswa gagal menghapus progres materi:", error);
    return NextResponse.json({ message: "Gagal menghapus progres materi." }, { status: 500 });
  }
}
