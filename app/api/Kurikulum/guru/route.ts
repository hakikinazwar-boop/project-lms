import bcrypt from "bcrypt";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { UserModel } from "@/models";

const createTeacherSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  nip: z.string().trim().min(1).max(50),
  password: z.string().min(12).refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
    message: "Kata sandi maksimal 72 byte.",
  }),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kurikulum") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = createTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data guru tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const teacher = await UserModel.create({
      ...parsed.data,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      role: "Guru",
      status: "Aktif",
    });

    return NextResponse.json(
      {
        teacher: {
          id: teacher._id.toString(),
          name: teacher.name,
          email: teacher.email,
          nip: teacher.nip,
          role: teacher.role,
          status: teacher.status,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json({ message: "Email atau NIP sudah digunakan." }, { status: 409 });
    }
    console.error("Gagal membuat akun guru dari role Kurikulum:", error);
    return NextResponse.json({ message: "Gagal membuat akun guru." }, { status: 500 });
  }
}
