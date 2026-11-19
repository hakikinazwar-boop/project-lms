import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { ClassroomModel, UserModel } from "@/models";

const createClassSchema = z.object({
  name: z.string().trim().min(3).max(60),
  grade: z.number().int().min(10).max(12),
  academicYear: z
    .string()
    .regex(/^\d{4}\/\d{4}$/, "Tahun ajaran harus menggunakan format YYYY/YYYY.")
    .refine((value) => {
      const [start, end] = value.split("/").map(Number);
      return end === start + 1;
    }, "Tahun ajaran harus berurutan, misalnya 2026/2027."),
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

  const parsed = createClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data kelas tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const teacher = await UserModel.findOne({
      _id: session.user.id,
      role: "Guru",
      status: "Aktif",
    })
      .select("_id")
      .lean();
    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan atau tidak aktif." }, { status: 403 });
    }

    const classroom = await ClassroomModel.create({
      ...parsed.data,
      homeroomTeacher: teacher._id,
      status: "Aktif",
    });

    return NextResponse.json(
      { id: classroom._id.toString(), message: "Kelas berhasil ditambahkan." },
      { status: 201 },
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json(
        { message: "Nama kelas sudah digunakan pada tahun ajaran tersebut." },
        { status: 409 },
      );
    }
    console.error("Guru gagal membuat kelas:", error);
    return NextResponse.json({ message: "Gagal menyimpan kelas." }, { status: 500 });
  }
}
