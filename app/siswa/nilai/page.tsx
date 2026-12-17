import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import {
  StudentTranscript,
  type StudentTranscriptData,
} from "@/components/siswa/student-transcript";
import { authOptions } from "@/lib/auth";
import {
  calculateWeightedGrade,
  resolveGradeComponent,
  roundGrade,
  type GradeComponent,
} from "@/lib/grade-calculations";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  ScheduleModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";

type Period = "all" | "1" | "2";

function rankForPeriod(
  gradeRows: Awaited<ReturnType<typeof GradeModel.find>>,
  studentId: string,
  period: Period,
  totalStudents: number,
) {
  const rows = period === "all" ? gradeRows : gradeRows.filter((grade) => grade.semester === Number(period));
  const gradesByStudent = new Map<string, Map<string, { component: GradeComponent; score: number }[]>>();

  for (const grade of rows) {
    const id = grade.student.toString();
    const subjectId = grade.subject.toString();
    const subjects = gradesByStudent.get(id) ?? new Map();
    const subjectGrades = subjects.get(subjectId) ?? [];
    subjectGrades.push({
      component: resolveGradeComponent(grade.component, grade.type),
      score: grade.score,
    });
    subjects.set(subjectId, subjectGrades);
    gradesByStudent.set(id, subjects);
  }

  const averages = [...gradesByStudent.entries()].map(([id, subjects]) => {
    const subjectScores = [...subjects.values()]
      .map(calculateWeightedGrade)
      .filter((score): score is number => score !== null);
    const average = subjectScores.length
      ? roundGrade(subjectScores.reduce((sum, score) => sum + score, 0) / subjectScores.length)
      : null;
    return { id, average };
  });
  const ownAverage = averages.find((item) => item.id === studentId)?.average;
  return {
    rank: ownAverage === undefined || ownAverage === null
      ? null
      : 1 + averages.filter((item) => item.average !== null && item.average > ownAverage).length,
    total: totalStudents,
  };
}

export default async function StudentTranscriptPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Siswa") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) redirect("/login");

  await connectToDatabase();
  const studentId = new Types.ObjectId(session.user.id);
  const student = await UserModel.findOne({
    _id: studentId,
    role: "Siswa",
    status: "Aktif",
  }).select("classroom name").lean();
  if (!student) redirect("/login");

  const classroom = student.classroom
    ? await ClassroomModel.findOne({ _id: student.classroom, status: "Aktif" })
        .select("name academicYear")
        .lean()
    : null;
  const academicYear = classroom?.academicYear ?? "";
  const classroomId = classroom?._id;

  const [allGradeRows, assignments, schedules, activeStudents] = classroomId
    ? await Promise.all([
        GradeModel.find({ classroom: classroomId, academicYear }).select(
          "student subject title type component score feedback semester assessedAt teacher",
        ).lean(),
        TeachingAssignmentModel.find({ classroom: classroomId, academicYear })
          .select("subject")
          .lean(),
        ScheduleModel.find({ classroom: classroomId, academicYear }).select("subject").lean(),
        UserModel.find({ classroom: classroomId, role: "Siswa", status: "Aktif" })
          .select("_id")
          .lean(),
      ])
    : [[], [], [], []];
  const activeStudentIds = new Set(activeStudents.map((item) => item._id.toString()));
  const gradeRows = allGradeRows.filter((grade) => activeStudentIds.has(grade.student.toString()));
  const totalStudents = activeStudents.length;

  const subjectIds = [
    ...new Set([
      ...gradeRows.map((grade) => grade.subject.toString()),
      ...assignments.map((item) => item.subject.toString()),
      ...schedules.map((item) => item.subject.toString()),
    ]),
  ];
  const subjects = subjectIds.length
    ? await SubjectModel.find({ _id: { $in: subjectIds } })
        .select("name code minimumPassingScore")
        .lean()
    : [];
  const subjectsById = new Map(subjects.map((subject) => [subject._id.toString(), subject]));
  const studentGrades = gradeRows.filter((grade) => grade.student.toString() === studentId.toString());
  const ranks = {
    all: rankForPeriod(gradeRows, studentId.toString(), "all", totalStudents),
    "1": rankForPeriod(gradeRows, studentId.toString(), "1", totalStudents),
    "2": rankForPeriod(gradeRows, studentId.toString(), "2", totalStudents),
  };
  const currentMonth = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", month: "numeric" }).format(new Date()),
  );
  const currentSemester = currentMonth >= 7 ? 1 : 2;
  const initialPeriod: Period = studentGrades.some((grade) => grade.semester === currentSemester)
    ? currentSemester === 1 ? "1" : "2"
    : "all";

  const gradesBySubject = new Map<string, typeof studentGrades>();
  for (const grade of studentGrades) {
    const key = grade.subject.toString();
    gradesBySubject.set(key, [...(gradesBySubject.get(key) ?? []), grade]);
  }
  const data: StudentTranscriptData = {
    student: student.name,
    classroom: classroom?.name ?? "Belum ditempatkan",
    academicYear: academicYear || "Tahun ajaran belum ditentukan",
    initialPeriod,
    totalStudents,
    ranks,
    subjects: subjectIds.map((id) => {
      const subject = subjectsById.get(id);
      return {
        id,
        name: subject?.name ?? "Mata pelajaran",
        code: subject?.code ?? "",
        minimumPassingScore: subject?.minimumPassingScore ?? 75,
        grades: (gradesBySubject.get(id) ?? []).map((grade) => ({
          id: grade._id.toString(),
          title: grade.title,
          type: grade.type,
          component: resolveGradeComponent(grade.component, grade.type),
          score: grade.score,
          feedback: grade.feedback ?? "",
          semester: grade.semester,
          assessedAt: grade.assessedAt.toISOString(),
        })),
      };
    }).sort((a, b) => a.name.localeCompare(b.name, "id")),
    generatedAt: new Date().toISOString(),
  };

  return <StudentTranscript data={data} />;
}
