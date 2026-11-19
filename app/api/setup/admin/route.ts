import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongoodb";
import { UserModel } from "@/models";

const setupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  username: z.string().trim().min(3).max(50).toLowerCase().regex(/^[a-z0-9._-]+$/),
  password: z
    .string()
    .min(12)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
      message: "Kata sandi maksimal 72 byte.",
    }),
  setupToken: z.string().min(1),
});

export async function POST(request: Request) {
  const expectedToken = process.env.INITIAL_ADMIN_SETUP_TOKEN;
  if (!expectedToken || expectedToken.length < 32) {
    return NextResponse.json(
      { message: "Pembuatan admin awal belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Periksa kembali nama, email, dan kata sandi (minimal 12 karakter)." },
      { status: 400 },
    );
  }

  const suppliedToken = Buffer.from(parsed.data.setupToken, "utf8");
  const configuredToken = Buffer.from(expectedToken, "utf8");
  if (
    suppliedToken.length !== configuredToken.length ||
    !timingSafeEqual(suppliedToken, configuredToken)
  ) {
    return NextResponse.json({ message: "Token setup tidak valid." }, { status: 401 });
  }

  try {
    await connectToDatabase();
    await UserModel.init();

    if (await UserModel.exists({})) {
      return NextResponse.json(
        { message: "Setup awal sudah digunakan. Minta admin membuat akun Anda." },
        { status: 409 },
      );
    }

    const user = await UserModel.create({
      name: parsed.data.name,
      email: parsed.data.email,
      username: parsed.data.username,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      role: "Admin",
      status: "Aktif",
      bootstrap: true,
    });

    return NextResponse.json(
      { message: "Akun admin berhasil dibuat.", email: user.email, username: user.username },
      { status: 201 },
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json(
        { message: "Setup admin sudah berjalan atau email sudah digunakan." },
        { status: 409 },
      );
    }
    console.error("Gagal membuat admin awal:", error);
    return NextResponse.json({ message: "Gagal membuat akun admin." }, { status: 500 });
  }
}
