import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { GradeModel, TaskModel, TaskSubmissionModel, UserModel } from "@/models";

const gradeSchema = z.object({
  taskId: z.string().regex(/^[\da-f]{24}$/i),
  studentId: z.string().regex(/^[\da-f]{24}$/i),
  score: z.number().min(0).max(100),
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
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Nilai tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const task = await TaskModel.findOne({ _id: parsed.data.taskId, teacher: session.user.id });
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }
    const submission = await TaskSubmissionModel.exists({
      task: task._id,
      student: parsed.data.studentId,
      status: "Selesai",
    });
    if (!submission) {
      return NextResponse.json(
        { message: "Siswa belum menyelesaikan tugas ini." },
        { status: 400 },
      );
    }
    const student = await UserModel.exists({
      _id: parsed.data.studentId,
      role: "Siswa",
      status: "Aktif",
      classroom: task.classroom,
    });
    if (!student) {
      return NextResponse.json({ message: "Siswa tidak valid untuk tugas ini." }, { status: 400 });
    }

    const now = new Date();
    const month = now.getMonth() + 1;
    await GradeModel.findOneAndUpdate(
      {
        student: parsed.data.studentId,
        subject: task.subject,
        teacher: session.user.id,
        classroom: task.classroom,
        title: task.title,
        semester: month >= 7 ? 1 : 2,
        academicYear: task.academicYear,
      },
      {
        $set: {
          type: "Tugas",
          score: parsed.data.score,
          assessedAt: now,
        },
        $setOnInsert: {
          student: parsed.data.studentId,
          subject: task.subject,
          teacher: session.user.id,
          classroom: task.classroom,
          title: task.title,
          semester: month >= 7 ? 1 : 2,
          academicYear: task.academicYear,
        },
      },
      { upsert: true, runValidators: true, new: true },
    );

    return NextResponse.json({ message: "Nilai berhasil disimpan." });
  } catch (error) {
    console.error("Guru gagal menyimpan nilai:", error);
    return NextResponse.json({ message: "Gagal menyimpan nilai." }, { status: 500 });
  }
}
