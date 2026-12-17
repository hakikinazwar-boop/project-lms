import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { calculateWeightedGrade, resolveGradeComponent, roundGrade } from "@/lib/grade-calculations";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  ScheduleModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";

const querySchema = z.object({
  classroomId: z.string().regex(/^[\da-f]{24}$/i),
  subjectId: z.string().regex(/^[\da-f]{24}$/i),
  semester: z.enum(["1", "2"]),
});

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Guru") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries()),
  );
  if (!parsed.success) {
    return NextResponse.json({ message: "Filter rekap nilai tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const teacher = await UserModel.findOne({
      _id: session.user.id,
      role: "Guru",
      status: "Aktif",
    }).select("_id").lean();
    if (!teacher) {
      return NextResponse.json({ message: "Akun Guru tidak aktif." }, { status: 403 });
    }

    const { classroomId, subjectId, semester } = parsed.data;
    const [classroom, subject] = await Promise.all([
      ClassroomModel.findOne({ _id: classroomId, status: "Aktif" })
        .select("name academicYear")
        .lean(),
      SubjectModel.findOne({ _id: subjectId, status: "Aktif" })
        .select("name code")
        .lean(),
    ]);
    if (!classroom || !subject) {
      return NextResponse.json({ message: "Kelas atau mata pelajaran tidak aktif." }, { status: 404 });
    }
    const [assignment, scheduledClass] = await Promise.all([
      TeachingAssignmentModel.exists({
        teacher: teacher._id,
        classroom: classroomId,
        subject: subjectId,
        academicYear: classroom.academicYear,
      }),
      ScheduleModel.exists({
        teacher: teacher._id,
        classroom: classroomId,
        subject: subjectId,
        academicYear: classroom.academicYear,
      }),
    ]);
    if (!assignment && !scheduledClass) {
      return NextResponse.json({ message: "Anda tidak mengampu kelas dan mata pelajaran ini." }, { status: 403 });
    }

    const students = await UserModel.find({
      role: "Siswa",
      status: "Aktif",
      classroom: classroomId,
    })
      .select("name nisn")
      .sort({ name: 1 })
      .lean();
    const studentIds = students.map((student) => student._id);
    const grades = studentIds.length
      ? await GradeModel.find({
          teacher: teacher._id,
          subject: subjectId,
          classroom: classroomId,
          student: { $in: studentIds },
          academicYear: classroom.academicYear,
          semester: Number(semester),
        })
          .select("student type component score")
          .lean()
      : [];
    const gradesByStudent = new Map<string, { component: ReturnType<typeof resolveGradeComponent>; score: number }[]>();
    for (const grade of grades) {
      const studentId = grade.student.toString();
      gradesByStudent.set(studentId, [
        ...(gradesByStudent.get(studentId) ?? []),
        {
          component: resolveGradeComponent(grade.component, grade.type),
          score: grade.score,
        },
      ]);
    }

    const rows = students.map((student) => {
      const studentGrades = gradesByStudent.get(student._id.toString()) ?? [];
      const average = calculateWeightedGrade(studentGrades);
      return {
        id: student._id.toString(),
        name: student.name,
        nisn: student.nisn ?? "",
        averageScore: average === null ? null : roundGrade(average),
        gradeCount: studentGrades.length,
      };
    });

    return NextResponse.json({
      academicYear: classroom.academicYear,
      semester: Number(semester),
      classroom: { id: classroomId, name: classroom.name },
      subject: { id: subjectId, name: subject.name, code: subject.code },
      totalStudents: rows.length,
      students: rows,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Guru gagal membuat rekap nilai:", error);
    return NextResponse.json({ message: "Gagal membuat rekap nilai." }, { status: 500 });
  }
}
