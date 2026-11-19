import bcrypt from "bcrypt";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { ClassroomModel, UserModel, userRoles } from "@/models";

const createUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.email().trim().toLowerCase(),
    username: z.string().trim().min(3).max(50).optional(),
    password: z
      .string()
      .min(12)
      .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
        message: "Kata sandi maksimal 72 byte.",
      }),
    role: z.enum(userRoles),
    nisn: z.string().trim().min(1).optional(),
    nip: z.string().trim().min(1).optional(),
    classroom: z.string().regex(/^[\da-f]{24}$/i).optional(),
  })
  .superRefine((user, context) => {
    if (user.role === "Siswa" && !user.nisn) {
      context.addIssue({
        code: "custom",
        path: ["nisn"],
        message: "NISN wajib diisi untuk akun siswa.",
      });
    }
    if (user.role === "Guru" && !user.nip) {
      context.addIssue({
        code: "custom",
        path: ["nip"],
        message: "NIP wajib diisi untuk akun guru.",
      });
    }
    if (user.classroom && user.role !== "Siswa") {
      context.addIssue({
        code: "custom",
        path: ["classroom"],
        message: "Kelas hanya dapat ditetapkan pada akun siswa.",
      });
    }
  });

const updateStudentClassSchema = z.object({
  userId: z.string().regex(/^[\da-f]{24}$/i),
  classroomId: z.string().regex(/^[\da-f]{24}$/i).nullable(),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  await connectToDatabase();
  const users = await UserModel.find()
    .select("name email username role status nisn nip classroom createdAt")
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = updateStudentClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data penempatan siswa tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    if (
      parsed.data.classroomId &&
      !(await ClassroomModel.exists({ _id: parsed.data.classroomId, status: "Aktif" }))
    ) {
      return NextResponse.json({ message: "Kelas tidak ditemukan atau tidak aktif." }, { status: 400 });
    }

    const student = await UserModel.findOneAndUpdate(
      { _id: parsed.data.userId, role: "Siswa" },
      parsed.data.classroomId
        ? { $set: { classroom: parsed.data.classroomId } }
        : { $unset: { classroom: 1 } },
      { new: true },
    )
      .select("name classroom")
      .lean();
    if (!student) {
      return NextResponse.json({ message: "Akun siswa tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Penempatan kelas siswa berhasil diperbarui." });
  } catch (error) {
    console.error("Gagal memperbarui kelas siswa:", error);
    return NextResponse.json({ message: "Gagal memperbarui kelas siswa." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data akun tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    if (
      parsed.data.classroom &&
      !(await ClassroomModel.exists({ _id: parsed.data.classroom, status: "Aktif" }))
    ) {
      return NextResponse.json({ message: "Kelas tidak ditemukan atau tidak aktif." }, { status: 400 });
    }

    const { password, ...userData } = parsed.data;
    const user = await UserModel.create({
      ...userData,
      passwordHash: await bcrypt.hash(password, 12),
      status: "Aktif",
    });

    return NextResponse.json(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json(
        { message: "Email, username, NISN, atau NIP sudah digunakan." },
        { status: 409 },
      );
    }
    console.error("Gagal membuat akun pengguna:", error);
    return NextResponse.json({ message: "Gagal membuat akun pengguna." }, { status: 500 });
  }
}
