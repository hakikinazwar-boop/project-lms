import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { TaskModel, TaskSubmissionModel, UserModel, taskSubmissionStatuses } from "@/models";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID tugas tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const task = await TaskModel.findByIdAndDelete(id);
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Tugas berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus tugas:", error);
    return NextResponse.json({ message: "Gagal menghapus tugas." }, { status: 500 });
  }
}

const updateSubmissionSchema = z.object({
  studentId: z.string().regex(/^[\da-f]{24}$/i),
  status: z.enum(taskSubmissionStatuses),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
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

  const parsed = updateSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Status pengerjaan tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const task = await TaskModel.findById(id).select("classroom").lean();
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }

    const student = await UserModel.findOne({
      _id: parsed.data.studentId,
      role: "Siswa",
      status: "Aktif",
      classroom: task.classroom,
    })
      .select("_id")
      .lean();
    if (!student) {
      return NextResponse.json(
        { message: "Siswa tidak aktif atau tidak terdaftar di kelas tugas ini." },
        { status: 400 },
      );
    }

    const update =
      parsed.data.status === "Selesai"
        ? { $set: { status: parsed.data.status, completedAt: new Date() } }
        : {
            $set: { status: parsed.data.status },
            $unset: { completedAt: 1 },
          };
    await TaskSubmissionModel.findOneAndUpdate(
      { task: task._id, student: student._id },
      update,
      { upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );

    return NextResponse.json({ message: "Status pengerjaan berhasil diperbarui." });
  } catch (error) {
    console.error("Gagal memperbarui status pengerjaan:", error);
    return NextResponse.json({ message: "Gagal memperbarui status pengerjaan." }, { status: 500 });
  }
}
