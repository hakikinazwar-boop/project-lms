import { Readable } from "node:stream";
import mongoose, { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  TaskModel,
  TaskSubmissionModel,
  UserModel,
  type TaskSubmissionActivity,
  type TaskSubmissionAttachment,
} from "@/models";

const maximumFileSize = 50 * 1024 * 1024;
const maximumFiles = 5;

const checklistSchema = z
  .array(
    z.object({
      id: z.enum(["project", "files", "repository"]),
      label: z.string().trim().min(1).max(120),
      completed: z.boolean(),
    }),
  )
  .length(3)
  .refine((items) => new Set(items.map((item) => item.id)).size === items.length, {
    message: "Checklist tugas tidak valid.",
  });

const submissionSchema = z.object({
  action: z.enum(["draft", "submit"]),
  githubUrl: z.string().trim().max(500),
  note: z.string().trim().max(1500),
  checklist: checklistSchema,
});

function isAllowedRepositoryUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      ["github.com", "www.github.com", "gitlab.com", "www.gitlab.com"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

function getAllowedFileType(filename: string) {
  const lowerName = filename.toLowerCase();
  if (lowerName.endsWith(".tar.gz")) return { extension: ".tar.gz", contentType: "application/gzip" };
  const extension = lowerName.slice(lowerName.lastIndexOf("."));
  const allowed: Record<string, string> = {
    ".zip": "application/zip",
    ".rar": "application/vnd.rar",
    ".7z": "application/x-7z-compressed",
    ".tar": "application/x-tar",
    ".gz": "application/gzip",
    ".pdf": "application/pdf",
  };
  const contentType = allowed[extension];
  return contentType ? { extension, contentType } : null;
}

async function uploadSubmissionFile(
  bucket: mongoose.mongo.GridFSBucket,
  file: File,
  taskId: string,
  studentId: string,
) {
  const fileType = getAllowedFileType(file.name);
  if (!fileType) {
    throw new Error("Format berkas harus ZIP, RAR, 7Z, TAR, GZ, atau PDF.");
  }

  const safeBaseName = file.name
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^\w.-]/g, "_")
    .slice(0, 130) || `tugas${fileType.extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const upload = bucket.openUploadStream(safeBaseName, {
    metadata: {
      taskId,
      studentId,
      contentType: fileType.contentType,
    },
  });

  await new Promise<void>((resolve, reject) => {
    upload.once("error", reject);
    upload.once("finish", resolve);
    Readable.from([buffer]).pipe(upload);
  });

  return {
    fileId: upload.id,
    filename: safeBaseName,
    contentType: fileType.contentType,
    size: file.size,
  };
}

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
    return NextResponse.json({ message: "ID tugas tidak valid." }, { status: 400 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ message: "Format pengumpulan tugas tidak valid." }, { status: 400 });
  }

  const checklistValue = formData.get("checklist");
  let checklist: unknown;
  try {
    checklist = typeof checklistValue === "string" ? JSON.parse(checklistValue) : [];
  } catch {
    return NextResponse.json({ message: "Checklist tugas tidak valid." }, { status: 400 });
  }

  const rawGithubUrl = formData.get("githubUrl");
  const rawNote = formData.get("note");
  const parsed = submissionSchema.safeParse({
    action: formData.get("action"),
    githubUrl: typeof rawGithubUrl === "string" ? rawGithubUrl : "",
    note: typeof rawNote === "string" ? rawNote : "",
    checklist,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data pengumpulan tidak valid." },
      { status: 400 },
    );
  }
  if (parsed.data.githubUrl && !isAllowedRepositoryUrl(parsed.data.githubUrl)) {
    return NextResponse.json(
      { message: "Tautan harus menggunakan HTTPS dari GitHub atau GitLab." },
      { status: 400 },
    );
  }

  const rawFiles = formData.getAll("files");
  if (rawFiles.some((value) => typeof value === "string")) {
    return NextResponse.json({ message: "Lampiran tugas tidak valid." }, { status: 400 });
  }
  const files = rawFiles.filter((value): value is File => value instanceof File && value.size > 0);
  if (files.some((file) => !getAllowedFileType(file.name))) {
    return NextResponse.json(
      { message: "Format berkas harus ZIP, RAR, 7Z, TAR, GZ, atau PDF." },
      { status: 400 },
    );
  }
  if (files.some((file) => file.size > maximumFileSize)) {
    return NextResponse.json({ message: "Ukuran setiap berkas maksimal 50 MB." }, { status: 400 });
  }

  if (
    parsed.data.action === "submit" &&
    parsed.data.checklist.length !== 3
  ) {
    return NextResponse.json(
      { message: "Lengkapi semua checklist sebelum mengumpulkan tugas." },
      { status: 400 },
    );
  }

  const uploadedIds: Types.ObjectId[] = [];
  let bucket: mongoose.mongo.GridFSBucket | null = null;
  let submissionSaved = false;
  try {
    await connectToDatabase();
    const database = mongoose.connection.db;
    if (!database) {
      throw new Error("Database MongoDB tidak tersedia.");
    }

    const student = await UserModel.findOne({
      _id: session.user.id,
      role: "Siswa",
      status: "Aktif",
    })
      .select("classroom")
      .lean();
    if (!student?.classroom) {
      return NextResponse.json({ message: "Akun siswa belum ditempatkan di kelas." }, { status: 403 });
    }

    const [classroom, task] = await Promise.all([
      ClassroomModel.findOne({ _id: student.classroom, status: "Aktif" }).select("_id").lean(),
      TaskModel.findOne({
        _id: id,
        classroom: student.classroom,
        status: "Aktif",
      })
        .select("classroom subject title academicYear dueAt")
        .lean(),
    ]);
    if (!classroom) {
      return NextResponse.json({ message: "Kelas siswa tidak aktif." }, { status: 403 });
    }
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan untuk kelas Anda." }, { status: 404 });
    }

    const [existingSubmission, grade] = await Promise.all([
      TaskSubmissionModel.findOne({ task: task._id, student: student._id }).lean(),
      GradeModel.exists({
        student: student._id,
        subject: task.subject,
        classroom: task.classroom,
        title: task.title,
        academicYear: task.academicYear,
      }),
    ]);
    if (grade) {
      return NextResponse.json(
        { message: "Tugas ini sudah dinilai dan tidak dapat diubah." },
        { status: 409 },
      );
    }

    const existingAttachments = existingSubmission?.attachments ?? [];
    if (existingAttachments.length + files.length > maximumFiles) {
      return NextResponse.json({ message: "Maksimal 5 berkas untuk setiap tugas." }, { status: 400 });
    }
    const currentSize = existingAttachments.reduce(
      (total: number, file: TaskSubmissionAttachment) => total + file.size,
      0,
    );
    const newSize = files.reduce((total, file) => total + file.size, 0);
    if (currentSize + newSize > maximumFileSize) {
      return NextResponse.json(
        { message: "Total ukuran lampiran maksimal 50 MB untuk setiap tugas." },
        { status: 400 },
      );
    }
    if (
      parsed.data.action === "submit" &&
      !parsed.data.githubUrl &&
      existingAttachments.length + files.length === 0
    ) {
      return NextResponse.json(
        { message: "Lampirkan berkas proyek atau tautan Git sebelum mengumpulkan tugas." },
        { status: 400 },
      );
    }
    if (
      parsed.data.action === "submit" &&
      parsed.data.checklist.some((item) => !item.completed)
    ) {
      return NextResponse.json(
        { message: "Pastikan semua checklist kesiapan tugas sudah terpenuhi." },
        { status: 400 },
      );
    }

    bucket = new mongoose.mongo.GridFSBucket(database, { bucketName: "studentTaskFiles" });
    const attachments = [...existingAttachments];
    for (const file of files) {
      const attachment = await uploadSubmissionFile(
        bucket,
        file,
        task._id.toString(),
        student._id.toString(),
      );
      uploadedIds.push(attachment.fileId);
      attachments.push(attachment);
    }

    const now = new Date();
    const isSubmitted = parsed.data.action === "submit";
    const setFields: Record<string, unknown> = {
      status: isSubmitted ? "Selesai" : "Sedang Dikerjakan",
      attachments,
      checklist: parsed.data.checklist,
      ...(isSubmitted ? { completedAt: now, submittedAt: now } : {}),
    };
    const unsetFields: Record<string, 1> = {};
    if (parsed.data.githubUrl) {
      setFields.githubUrl = parsed.data.githubUrl;
    } else {
      unsetFields.githubUrl = 1;
    }
    if (parsed.data.note) {
      setFields.note = parsed.data.note;
    } else {
      unsetFields.note = 1;
    }
    if (!isSubmitted) {
      unsetFields.completedAt = 1;
      unsetFields.submittedAt = 1;
    }
    const update: Record<string, unknown> = {
      $set: setFields,
      ...(Object.keys(unsetFields).length ? { $unset: unsetFields } : {}),
      $push: {
        activityLog: {
          $each: [
            {
              message: isSubmitted
                ? "Tugas dikumpulkan untuk penilaian"
                : "Draf tugas disimpan",
              createdAt: now,
            },
          ],
          $slice: -20,
        },
      },
      $setOnInsert: { task: task._id, student: student._id },
    };

    const submission = await TaskSubmissionModel.findOneAndUpdate(
      { task: task._id, student: student._id },
      update,
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    )
      .select("status githubUrl note attachments checklist submittedAt completedAt activityLog updatedAt")
      .lean();

    if (!submission) {
      throw new Error("Data pengumpulan tidak berhasil disimpan.");
    }
    submissionSaved = true;

    return NextResponse.json({
      message: isSubmitted ? "Tugas berhasil dikumpulkan." : "Draf tugas berhasil disimpan.",
      submission: {
        status: submission.status,
        githubUrl: submission.githubUrl ?? "",
        note: submission.note ?? "",
        attachments: (submission.attachments ?? []).map((attachment: TaskSubmissionAttachment) => ({
          fileId: attachment.fileId.toString(),
          filename: attachment.filename,
          contentType: attachment.contentType,
          size: attachment.size,
        })),
        checklist: submission.checklist ?? [],
        submittedAt: submission.submittedAt?.toISOString() ?? null,
        completedAt: submission.completedAt?.toISOString() ?? null,
        activityLog: (submission.activityLog ?? []).map((activity: TaskSubmissionActivity) => ({
          message: activity.message,
          createdAt: activity.createdAt.toISOString(),
        })),
        updatedAt: submission.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    const cleanupBucket = bucket;
    if (!submissionSaved && cleanupBucket && uploadedIds.length) {
      const cleanup = await Promise.allSettled(
        uploadedIds.map((fileId) => cleanupBucket.delete(fileId)),
      );
      cleanup.forEach((result) => {
        if (result.status === "rejected") {
          console.error("Gagal membersihkan berkas pengumpulan sementara:", result.reason);
        }
      });
    }
    console.error("Siswa gagal menyimpan pengumpulan tugas:", error);
    return NextResponse.json({ message: "Gagal menyimpan pengumpulan tugas." }, { status: 500 });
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
    return NextResponse.json({ message: "ID tugas tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const database = mongoose.connection.db;
    if (!database) {
      throw new Error("Database MongoDB tidak tersedia.");
    }

    const student = await UserModel.findOne({
      _id: session.user.id,
      role: "Siswa",
      status: "Aktif",
    })
      .select("classroom")
      .lean();
    if (!student?.classroom) {
      return NextResponse.json({ message: "Akun siswa belum ditempatkan di kelas." }, { status: 403 });
    }

    const [classroom, task] = await Promise.all([
      ClassroomModel.findOne({ _id: student.classroom, status: "Aktif" }).select("_id").lean(),
      TaskModel.findOne({ _id: id, classroom: student.classroom })
        .select("classroom subject title academicYear")
        .lean(),
    ]);
    if (!classroom) {
      return NextResponse.json({ message: "Kelas siswa tidak aktif." }, { status: 403 });
    }
    if (!task) {
      return NextResponse.json({ message: "Tugas tidak ditemukan untuk kelas Anda." }, { status: 404 });
    }

    const [submission, grade] = await Promise.all([
      TaskSubmissionModel.findOne({
        task: task._id,
        student: student._id,
      })
        .select("_id status attachments")
        .lean(),
      GradeModel.exists({
        student: student._id,
        subject: task.subject,
        classroom: task.classroom,
        title: task.title,
        academicYear: task.academicYear,
      }),
    ]);
    if (!submission) {
      return NextResponse.json({ message: "Draf tugas tidak ditemukan." }, { status: 404 });
    }
    if (submission.status !== "Sedang Dikerjakan" || grade) {
      return NextResponse.json(
        { message: "Hanya draf yang belum dikumpulkan atau dinilai yang dapat dihapus." },
        { status: 409 },
      );
    }

    const deleted = await TaskSubmissionModel.deleteOne({
      _id: submission._id,
      student: student._id,
      status: "Sedang Dikerjakan",
    });
    if (deleted.deletedCount !== 1) {
      return NextResponse.json({ message: "Draf berubah dan tidak dapat dihapus. Muat ulang halaman." }, { status: 409 });
    }

    const bucket = new mongoose.mongo.GridFSBucket(database, { bucketName: "studentTaskFiles" });
    const cleanupResults = await Promise.allSettled(
      (submission.attachments ?? []).map((attachment: TaskSubmissionAttachment) =>
        bucket.delete(attachment.fileId),
      ),
    );
    const cleanupFailures = cleanupResults.filter((result) => result.status === "rejected");
    if (cleanupFailures.length) {
      cleanupFailures.forEach((result) => {
        if (result.status === "rejected") {
          console.error("Gagal membersihkan lampiran draf siswa:", result.reason);
        }
      });
      return NextResponse.json({
        message: "Draf berhasil dihapus, tetapi sebagian lampiran gagal dibersihkan. Hubungi Admin.",
      });
    }

    return NextResponse.json({ message: "Draf tugas berhasil dihapus." });
  } catch (error) {
    console.error("Siswa gagal menghapus draf tugas:", error);
    return NextResponse.json({ message: "Gagal menghapus draf tugas." }, { status: 500 });
  }
}
