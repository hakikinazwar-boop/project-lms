import mongoose, { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  TaskModel,
  TaskSubmissionModel,
  UserModel,
  type TaskSubmissionAttachment,
} from "@/models";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session || !["Siswa", "Guru"].includes(session.user.role)) {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id, fileId } = await context.params;
  if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(fileId)) {
    return NextResponse.json({ message: "ID tugas atau berkas tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const database = mongoose.connection.db;
    if (!database) {
      throw new Error("Database MongoDB tidak tersedia.");
    }

    const task = await TaskModel.findById(id).select("teacher").lean();
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan." }, { status: 404 });
    }

    if (session.user.role === "Siswa") {
      const student = await UserModel.exists({
        _id: session.user.id,
        role: "Siswa",
        status: "Aktif",
      });
      if (!student) {
        return NextResponse.json({ message: "Akun siswa tidak ditemukan atau tidak aktif." }, { status: 403 });
      }
    } else {
      const teacher = await UserModel.exists({
        _id: session.user.id,
        role: "Guru",
        status: "Aktif",
      });
      if (!teacher || task.teacher.toString() !== session.user.id) {
        return NextResponse.json({ message: "Anda tidak memiliki akses ke berkas tugas ini." }, { status: 403 });
      }
    }

    const submission = await TaskSubmissionModel.findOne({
      task: id,
      ...(session.user.role === "Siswa" ? { student: session.user.id } : {}),
      "attachments.fileId": new Types.ObjectId(fileId),
    })
      .select("attachments")
      .lean();
    const attachment = submission?.attachments?.find(
      (item: TaskSubmissionAttachment) => item.fileId.toString() === fileId,
    );
    if (!attachment) {
      return NextResponse.json({ message: "Berkas tugas tidak ditemukan." }, { status: 404 });
    }

    if (session.user.role === "Siswa") {
      await TaskSubmissionModel.updateOne(
        { task: id, student: session.user.id },
        {
          $push: {
            activityLog: {
              $each: [{ message: `Lampiran diunduh: ${attachment.filename}`, createdAt: new Date() }],
              $slice: -20,
            },
          },
        },
      );
    }

    const bucket = new mongoose.mongo.GridFSBucket(database, { bucketName: "studentTaskFiles" });
    const storedFile = await bucket.find({ _id: new Types.ObjectId(fileId) }).next();
    if (!storedFile) {
      return NextResponse.json({ message: "Berkas tugas tidak ditemukan di penyimpanan." }, { status: 404 });
    }

    const stream = bucket.openDownloadStream(new Types.ObjectId(fileId));
    const safeFilename = attachment.filename.replace(/["\r\n]/g, "_");
    const headers = new Headers({
      "Content-Type": attachment.contentType,
      "Content-Disposition": `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodeURIComponent(attachment.filename)}`,
      "Content-Length": String(attachment.size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        stream.on("data", (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
        stream.once("end", () => controller.close());
        stream.once("error", (error: Error) => controller.error(error));
      },
      cancel() {
        stream.destroy();
      },
    });

    return new Response(body, { headers });
  } catch (error) {
    console.error("Gagal mengunduh lampiran tugas:", error);
    return NextResponse.json({ message: "Gagal mengunduh lampiran tugas." }, { status: 500 });
  }
}
