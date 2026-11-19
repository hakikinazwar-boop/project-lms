import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { LearningMaterialModel, materialStatuses } from "@/models";

const updateMaterialSchema = z.object({
  status: z.enum(materialStatuses),
});

async function authorizeAdmin() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  return null;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await authorizeAdmin();
  if (denied) return denied;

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
    const material = await LearningMaterialModel.findByIdAndUpdate(
      id,
      { $set: { status: parsed.data.status } },
      { new: true, runValidators: true },
    );
    if (!material) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Status materi berhasil diperbarui." });
  } catch (error) {
    console.error("Gagal memperbarui status materi:", error);
    return NextResponse.json({ message: "Gagal memperbarui status materi." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await authorizeAdmin();
  if (denied) return denied;

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID materi tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const material = await LearningMaterialModel.findByIdAndDelete(id);
    if (!material) {
      return NextResponse.json({ message: "Materi tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Materi berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus materi:", error);
    return NextResponse.json({ message: "Gagal menghapus materi." }, { status: 500 });
  }
}
