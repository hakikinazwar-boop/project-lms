import {
  calculateWeightedGrade,
  resolveGradeComponent,
  roundGrade,
} from "@/lib/grade-calculations";
import { connectToDatabase } from "@/lib/mongoodb";
import { getActiveSchoolYear } from "@/lib/school-calendar";
import { ClassroomModel, GradeModel, UserModel } from "@/models";

export interface RankedStudent {
  id: string;
  rank: number;
  name: string;
  nisn: string;
  classroom: string;
  average: number;
}

export interface StudentPerformanceData {
  academicYear: string;
  semester: 1 | 2;
  generatedAt: string;
  studentCount: number;
  rankedCount: number;
  students: RankedStudent[];
}

export async function getStudentPerformanceData(
  now = new Date(),
): Promise<StudentPerformanceData> {
  await connectToDatabase();
  const activeClassrooms = await ClassroomModel.find({ status: "Aktif" })
    .select("_id name academicYear")
    .lean();
  const academicYear = getActiveSchoolYear(
    activeClassrooms.map((classroom) => classroom.academicYear),
    now,
  );
  const classrooms = activeClassrooms.filter(
    (classroom) => classroom.academicYear === academicYear,
  );
  const classroomIds = classrooms.map((classroom) => classroom._id);
  const currentMonth = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      month: "numeric",
    }).format(now),
  );
  const semester: 1 | 2 = currentMonth >= 7 ? 1 : 2;
  const roster = classroomIds.length
    ? await UserModel.find({
        role: "Siswa",
        status: "Aktif",
        classroom: { $in: classroomIds },
      })
        .select("_id name nisn classroom")
        .lean()
    : [];
  const studentIds = roster.map((student) => student._id);
  const grades = studentIds.length
    ? await GradeModel.find({
        student: { $in: studentIds },
        classroom: { $in: classroomIds },
        academicYear,
        semester,
      })
        .select("student subject type component score")
        .lean()
    : [];

  const classroomNames = new Map(
    classrooms.map((classroom) => [classroom._id.toString(), classroom.name]),
  );
  const studentsById = new Map(
    roster.map((student) => [student._id.toString(), student]),
  );
  const gradesByStudent = new Map<
    string,
    Map<string, { component: ReturnType<typeof resolveGradeComponent>; score: number }[]>
  >();

  for (const grade of grades) {
    const studentId = grade.student.toString();
    const subjectId = grade.subject.toString();
    const subjects = gradesByStudent.get(studentId) ?? new Map();
    const subjectGrades = subjects.get(subjectId) ?? [];
    subjectGrades.push({
      component: resolveGradeComponent(grade.component, grade.type),
      score: grade.score,
    });
    subjects.set(subjectId, subjectGrades);
    gradesByStudent.set(studentId, subjects);
  }

  const ranked = [...gradesByStudent.entries()]
    .map(([studentId, subjects]) => {
      const student = studentsById.get(studentId);
      if (!student) return null;
      const subjectScores = [...subjects.values()]
        .map(calculateWeightedGrade)
        .filter((score): score is number => score !== null);
      if (!subjectScores.length) return null;
      return {
        id: studentId,
        rank: 0,
        name: student.name,
        nisn: student.nisn ?? "-",
        classroom: student.classroom
          ? classroomNames.get(student.classroom.toString()) ?? "Kelas"
          : "Kelas",
        average: roundGrade(
          subjectScores.reduce((total, score) => total + score, 0) /
            subjectScores.length,
        ),
      };
    })
    .filter((student): student is NonNullable<typeof student> => student !== null)
    .sort((a, b) => b.average - a.average || a.name.localeCompare(b.name, "id"));
  const students = ranked.slice(0, 10).map((student) => ({
    ...student,
    rank:
      1 +
      ranked.filter((candidate) => candidate.average > student.average).length,
  }));

  return {
    academicYear,
    semester,
    generatedAt: now.toISOString(),
    studentCount: roster.length,
    rankedCount: ranked.length,
    students,
  };
}
