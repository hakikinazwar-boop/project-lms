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
    } else if (user.role !== "Siswa" && user.nisn) {
      context.addIssue({
        code: "custom",
        path: ["nisn"],
        message: "NISN hanya dapat diisi untuk akun siswa.",
      });
    }
    if (user.role === "Guru" && !user.nip) {
      context.addIssue({
        code: "custom",
        path: ["nip"],
        message: "NIP wajib diisi untuk akun guru.",
      });
    } else if (user.role !== "Guru" && user.nip) {
      context.addIssue({
        code: "custom",
        path: ["nip"],
        message: "NIP hanya dapat diisi untuk akun guru.",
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

const updateStudentSchema = z
  .object({
    userId: z.string().regex(/^[\da-f]{24}$/i),
    classroomId: z.string().regex(/^[\da-f]{24}$/i).nullable().optional(),
    name: z.string().trim().min(2).max(100).optional(),
    email: z.email().trim().toLowerCase().optional(),
    nisn: z.string().trim().min(1).max(50).optional(),
    status: z.enum(["Aktif", "Tidak Aktif"]).optional(),
  })
  .refine(
    (user) =>
      user.classroomId !== undefined ||
      user.name !== undefined ||
      user.email !== undefined ||
      user.nisn !== undefined ||
      user.status !== undefined,
    { message: "Pilih data siswa yang ingin diperbarui." },
  );

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const [users, classrooms] = await Promise.all([
      UserModel.find()
        .select("name email username role status nisn nip classroom createdAt +bootstrap")
        .sort({ createdAt: -1 })
        .lean(),
      ClassroomModel.find()
        .select("_id name academicYear status")
        .sort({ academicYear: -1, name: 1 })
        .lean(),
    ]);

    return NextResponse.json({
      users: users.map((user) => {
        const { bootstrap, ...account } = user;
        return {
          ...account,
          _id: user._id.toString(),
          classroom: user.classroom?.toString(),
          isProtected: Boolean(bootstrap),
        };
      }),
      classrooms: classrooms.map((classroom) => ({
        id: classroom._id.toString(),
        name: classroom.name,
        academicYear: classroom.academicYear,
        status: classroom.status,
      })),
    });
  } catch (error) {
    console.error("Gagal memuat akun dan kelas:", error);
    return NextResponse.json({ message: "Data akun dan kelas gagal dimuat." }, { status: 500 });
  }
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

  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data penempatan siswa tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    if (parsed.data.classroomId &&
      !(await ClassroomModel.exists({ _id: parsed.data.classroomId, status: "Aktif" }))) {
      return NextResponse.json({ message: "Kelas tidak ditemukan atau tidak aktif." }, { status: 400 });
    }

    const { userId, classroomId, ...profile } = parsed.data;
    const update: Record<string, unknown> = {};
    if (Object.keys(profile).length) update.$set = profile;
    if (classroomId === null) {
      update.$unset = { classroom: 1 };
    } else if (classroomId) {
      update.$set = { ...profile, classroom: classroomId };
    }

    const student = await UserModel.findOneAndUpdate(
      { _id: userId, role: "Siswa" },
      update,
      { new: true, runValidators: true },
    )
      .select("name email nisn status classroom")
      .lean();
    if (!student) {
      return NextResponse.json({ message: "Akun siswa tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Data siswa berhasil diperbarui." });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json({ message: "Email atau NISN sudah digunakan." }, { status: 409 });
    }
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
