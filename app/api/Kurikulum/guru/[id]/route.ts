import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { UserModel } from "@/models";

const updateTeacherSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  nip: z.string().trim().min(1).max(50),
  status: z.enum(["Aktif", "Tidak Aktif"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kurikulum") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID guru tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = updateTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data guru tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const teacher = await UserModel.findOneAndUpdate(
      { _id: id, role: "Guru" },
      { $set: parsed.data },
      { new: true, runValidators: true },
    )
      .select("name email nip status")
      .lean();

    if (!teacher) {
      return NextResponse.json({ message: "Akun guru tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ teacher });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json({ message: "Email atau NIP sudah digunakan." }, { status: 409 });
    }
    console.error("Gagal memperbarui akun guru dari role Kurikulum:", error);
    return NextResponse.json({ message: "Gagal memperbarui data guru." }, { status: 500 });
  }
}
