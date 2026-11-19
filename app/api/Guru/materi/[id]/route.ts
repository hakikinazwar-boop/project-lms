import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { LearningMaterialModel, UserModel, materialStatuses } from "@/models";

const updateMaterialSchema = z.object({
  status: z.enum(materialStatuses),
});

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
  if (!parsed.success) {
    return NextResponse.json({ message: "Status materi tidak valid." }, { status: 400 });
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
    const material = await LearningMaterialModel.findOneAndUpdate(
      { _id: id, teacher: session.user.id },
      { $set: { status: parsed.data.status } },
      { new: true, runValidators: true },
    );
    if (!material) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Status materi berhasil diperbarui." });
  } catch (error) {
    console.error("Guru gagal memperbarui status materi:", error);
    return NextResponse.json({ message: "Gagal memperbarui status materi." }, { status: 500 });
  }
}
