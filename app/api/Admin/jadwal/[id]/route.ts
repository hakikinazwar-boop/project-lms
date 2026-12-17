import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  ScheduleModel,
  SubjectModel,
  UserModel,
  weekdays,
} from "@/models";

const updateScheduleSchema = z
  .object({
    weekday: z.enum(weekdays),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    classroom: z.string().regex(/^[\da-f]{24}$/i),
    subject: z.string().regex(/^[\da-f]{24}$/i),
    teacher: z.string().regex(/^[\da-f]{24}$/i),
  })
  .refine((schedule) => schedule.startTime < schedule.endTime, {
    path: ["endTime"],
    message: "Waktu selesai harus setelah waktu mulai.",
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
    return NextResponse.json({ message: "ID jadwal tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = updateScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data jadwal tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const [existingSchedule, classroom, subject, teacher] = await Promise.all([
      ScheduleModel.findById(id).select("_id").lean(),
      ClassroomModel.findOne({ _id: parsed.data.classroom, status: "Aktif" }).lean(),
      SubjectModel.findOne({ _id: parsed.data.subject, status: "Aktif" }).lean(),
      UserModel.findOne({ _id: parsed.data.teacher, role: "Guru", status: "Aktif" }).lean(),
    ]);
    if (!existingSchedule) {
      return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 });
    }
    if (!classroom || !subject || !teacher) {
      return NextResponse.json(
        { message: "Pilih kelas, mata pelajaran, dan guru yang masih aktif." },
        { status: 400 },
      );
    }

    const conflict = await ScheduleModel.exists({
      _id: { $ne: existingSchedule._id },
      weekday: parsed.data.weekday,
      academicYear: classroom.academicYear,
      startTime: { $lt: parsed.data.endTime },
      endTime: { $gt: parsed.data.startTime },
      $or: [{ classroom: classroom._id }, { teacher: teacher._id }],
    });
    if (conflict) {
      return NextResponse.json(
        { message: "Jadwal bertabrakan dengan jadwal kelas atau guru pada waktu tersebut." },
        { status: 409 },
      );
    }

    const updatedSchedule = await ScheduleModel.findOneAndUpdate(
      { _id: existingSchedule._id },
      {
        $set: {
          ...parsed.data,
          classroom: classroom._id,
          subject: subject._id,
          teacher: teacher._id,
          academicYear: classroom.academicYear,
        },
      },
      { new: true, runValidators: true },
    );
    if (!updatedSchedule) {
      return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ message: "Jadwal berhasil diperbarui." });
  } catch (error) {
    console.error("Gagal memperbarui jadwal:", error);
    return NextResponse.json({ message: "Gagal memperbarui jadwal." }, { status: 500 });
  }
}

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
    return NextResponse.json({ message: "ID jadwal tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const schedule = await ScheduleModel.findByIdAndDelete(id);
    if (!schedule) {
      return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Jadwal berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus jadwal:", error);
    return NextResponse.json({ message: "Gagal menghapus jadwal." }, { status: 500 });
  }
}
