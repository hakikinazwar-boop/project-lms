import { Types } from "mongoose";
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
  TaskSubmissionModel,
  TeachingAssignmentModel,
  UserModel,
  taskStatuses,
} from "@/models";

const updateTaskSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(1).max(5000),
  classroom: z.string().regex(/^[\da-f]{24}$/i),
  subject: z.string().regex(/^[\da-f]{24}$/i),
  dueAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), {
    message: "Tanggal tenggat tidak valid.",
  }),
  status: z.enum(taskStatuses),
}).strict();
const updateTaskStatusSchema = z.object({ status: z.enum(taskStatuses) }).strict();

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
  const parsedStatus = updateTaskStatusSchema.safeParse(body);
  if (!parsed.success && !parsedStatus.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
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
      const task = await TaskModel.findOneAndUpdate(
        { _id: id, teacher: session.user.id },
        { $set: { status: parsedStatus.data.status } },
        { new: true, runValidators: true },
      );
      if (!task) {
        return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
      }
      return NextResponse.json({ message: "Status tugas berhasil diperbarui." });
    }
    if (!parsed.success) {
      return NextResponse.json({ message: "Data tugas tidak valid." }, { status: 400 });
    }
    const [teacher, existingTask, classroom, subject, assignment, scheduledClass] = await Promise.all([
      UserModel.exists({ _id: session.user.id, role: "Guru", status: "Aktif" }),
      TaskModel.findOne({ _id: id, teacher: session.user.id })
        .select("title classroom subject dueAt")
        .lean(),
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
    ]);
    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
    }
    if (!existingTask) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }
    if (!classroom || !subject) {
      return NextResponse.json({ message: "Pilih kelas dan mata pelajaran yang masih aktif." }, { status: 400 });
    }
    if (!assignment && !scheduledClass) {
      return NextResponse.json(
        { message: "Tugas hanya dapat ditujukan ke kelas dan mata pelajaran yang ditugaskan kepada Anda." },
        { status: 403 },
      );
    }
    const dueAt = new Date(parsed.data.dueAt);
    if (dueAt <= new Date() && dueAt.getTime() !== existingTask.dueAt.getTime()) {
      return NextResponse.json({ message: "Tenggat baru harus berada di masa mendatang." }, { status: 400 });
    }
    const hasSubmissions = await TaskSubmissionModel.exists({ task: existingTask._id });
    const assignmentChanged =
      existingTask.classroom.toString() !== classroom._id.toString() ||
      existingTask.subject.toString() !== subject._id.toString();
    if (hasSubmissions && (assignmentChanged || existingTask.title !== parsed.data.title)) {
      return NextResponse.json(
        { message: "Kelas, mata pelajaran, dan judul tidak dapat diubah setelah ada pengumpulan siswa." },
        { status: 409 },
      );
    }

    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: existingTask._id, teacher: session.user.id },
      {
        $set: {
          ...parsed.data,
          classroom: classroom._id,
          subject: subject._id,
          dueAt,
          academicYear: classroom.academicYear,
        },
      },
      { new: true, runValidators: true },
    );
    if (!updatedTask) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Tugas berhasil diperbarui." });
  } catch (error) {
    console.error("Guru gagal memperbarui tugas:", error);
    return NextResponse.json({ message: "Gagal memperbarui tugas." }, { status: 500 });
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
    return NextResponse.json({ message: "ID tugas tidak valid." }, { status: 400 });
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
    const task = await TaskModel.findOne({
      _id: id,
      teacher: session.user.id,
    })
      .select("_id")
      .lean();
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }
    if (await TaskSubmissionModel.exists({ task: task._id })) {
      return NextResponse.json(
        { message: "Tugas sudah memiliki pengumpulan siswa dan tidak dapat dihapus." },
        { status: 409 },
      );
    }
    await TaskModel.deleteOne({ _id: task._id, teacher: session.user.id });
    return NextResponse.json({ message: "Tugas berhasil dihapus." });
  } catch (error) {
    console.error("Guru gagal menghapus tugas:", error);
    return NextResponse.json({ message: "Gagal menghapus tugas." }, { status: 500 });
  }
}
