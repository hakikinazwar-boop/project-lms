import bcrypt from "bcrypt";
import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { ClassroomModel, UserModel } from "@/models";

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  username: z.string().trim().min(3).max(50).nullable().optional(),
  password: z
    .string()
    .min(12)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
      message: "Kata sandi maksimal 72 byte.",
    })
    .optional(),
  nisn: z.string().trim().min(1).max(50).nullable().optional(),
  nip: z.string().trim().min(1).max(50).nullable().optional(),
  classroomId: z.string().regex(/^[\da-f]{24}$/i).nullable().optional(),
  status: z.enum(["Aktif", "Tidak Aktif"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID akun tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data akun tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const user = await UserModel.findById(id).select("+bootstrap").lean();
    if (!user) {
      return NextResponse.json({ message: "Akun tidak ditemukan." }, { status: 404 });
    }
    if (user.bootstrap) {
      return NextResponse.json({ message: "Akun admin utama tidak dapat diubah." }, { status: 403 });
    }

    const { name, email, username, password, nisn, nip, classroomId, status } = parsed.data;
    if (session.user.id === id && status !== "Aktif") {
      return NextResponse.json(
        { message: "Akun yang sedang digunakan tidak dapat dinonaktifkan." },
        { status: 400 },
      );
    }
    const set: Record<string, unknown> = { name, email, status };
    const unset: Record<string, 1> = {};

    if (username !== undefined) {
      if (username === null) unset.username = 1;
      else set.username = username;
    }
    if (password) set.passwordHash = await bcrypt.hash(password, 12);

    if (user.role === "Siswa") {
      const nextNisn = nisn === undefined ? user.nisn : nisn;
      if (!nextNisn) {
        return NextResponse.json({ message: "NISN wajib diisi untuk akun siswa." }, { status: 400 });
      }
      if (nisn !== undefined) set.nisn = nisn;
      if (nip) {
        return NextResponse.json({ message: "NIP hanya dapat diisi untuk akun guru." }, { status: 400 });
      }
      if (classroomId !== undefined) {
        if (classroomId === null) {
          unset.classroom = 1;
        } else {
          const currentClassroomId = user.classroom?.toString();
          const classroomIsActive = currentClassroomId === classroomId ||
            await ClassroomModel.exists({ _id: classroomId, status: "Aktif" });
          if (!classroomIsActive) {
            return NextResponse.json({ message: "Kelas tidak ditemukan atau tidak aktif." }, { status: 400 });
          }
          set.classroom = classroomId;
        }
      }
    } else if (user.role === "Guru") {
      const nextNip = nip === undefined ? user.nip : nip;
      if (!nextNip) {
        return NextResponse.json({ message: "NIP wajib diisi untuk akun guru." }, { status: 400 });
      }
      if (nip !== undefined) set.nip = nip;
      if (nisn || classroomId) {
        return NextResponse.json(
          { message: "NISN dan kelas hanya dapat diisi untuk akun siswa." },
          { status: 400 },
        );
      }
    } else if (nisn || nip || classroomId) {
      return NextResponse.json(
        { message: "NISN, NIP, dan kelas hanya dapat diisi untuk akun siswa atau guru." },
        { status: 400 },
      );
    }

    const update: Record<string, Record<string, unknown>> = { $set: set };
    if (Object.keys(unset).length) update.$unset = unset;
    const updatedUser = await UserModel.findOneAndUpdate(
      { _id: id },
      update,
      { new: true, runValidators: true },
    )
      .select("name email username role status nisn nip classroom")
      .lean();
    if (!updatedUser) {
      return NextResponse.json({ message: "Akun tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Akun berhasil diperbarui." });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json(
        { message: "Email, username, NISN, atau NIP sudah digunakan." },
        { status: 409 },
      );
    }
    console.error("Admin gagal memperbarui akun:", error);
    return NextResponse.json({ message: "Akun gagal diperbarui." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID akun tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const user = await UserModel.findById(id).select("+bootstrap").lean();
    if (!user) {
      return NextResponse.json({ message: "Akun tidak ditemukan." }, { status: 404 });
    }
    if (user.bootstrap) {
      return NextResponse.json({ message: "Akun admin utama tidak dapat dinonaktifkan." }, { status: 403 });
    }
    if (session.user.id === id) {
      return NextResponse.json({ message: "Akun yang sedang digunakan tidak dapat dinonaktifkan." }, { status: 400 });
    }
    if (user.status !== "Aktif") {
      return NextResponse.json({ message: "Akun aktif tidak ditemukan." }, { status: 404 });
    }

    const account = await UserModel.findOneAndUpdate(
      { _id: id, status: "Aktif" },
      { $set: { status: "Tidak Aktif" } },
      { new: true, runValidators: true },
    )
      .select("_id")
      .lean();
    if (!account) {
      return NextResponse.json({ message: "Akun aktif tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Akun dinonaktifkan. Riwayat terkait tetap tersimpan." });
  } catch (error) {
    console.error("Admin gagal menonaktifkan akun:", error);
    return NextResponse.json({ message: "Akun gagal dinonaktifkan." }, { status: 500 });
  }
}
