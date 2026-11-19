import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { TaskModel, UserModel, taskStatuses } from "@/models";

const updateTaskSchema = z.object({
  status: z.enum(taskStatuses),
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
    return NextResponse.json({ message: "ID tugas tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Status tugas tidak valid." }, { status: 400 });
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
    const task = await TaskModel.findOneAndUpdate(
      { _id: id, teacher: session.user.id },
      { $set: { status: parsed.data.status } },
      { new: true, runValidators: true },
    );
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Status tugas berhasil diperbarui." });
  } catch (error) {
    console.error("Guru gagal memperbarui status tugas:", error);
    return NextResponse.json({ message: "Gagal memperbarui status tugas." }, { status: 500 });
  }
}
