import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { getCurriculumGradePreview } from "@/lib/curriculum-grade-generation";

const querySchema = z.object({
  subjectId: z.string().regex(/^[\da-f]{24}$/i),
  classroomId: z.string().regex(/^[\da-f]{24}$/i),
  semester: z.enum(["1", "2"]),
});

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kurikulum") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries()),
  );
  if (!parsed.success) {
    return NextResponse.json({ message: "Filter laporan tidak valid." }, { status: 400 });
  }

  try {
    const preview = await getCurriculumGradePreview(
      parsed.data.subjectId,
      parsed.data.classroomId,
      Number(parsed.data.semester) as 1 | 2,
    );
    if (!preview) {
      return NextResponse.json(
        { message: "Mata pelajaran atau kelas tidak aktif." },
        { status: 404 },
      );
    }
    return NextResponse.json(preview, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Kurikulum gagal memuat pratinjau nilai:", error);
    return NextResponse.json(
      { message: "Pratinjau nilai gagal dimuat." },
      { status: 500 },
    );
  }
}
