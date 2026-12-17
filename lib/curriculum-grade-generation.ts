import {
  calculateWeightedGrade,
  resolveGradeComponent,
  roundGrade,
} from "@/lib/grade-calculations";
import { connectToDatabase } from "@/lib/mongoodb";
import { getActiveSchoolYear } from "@/lib/school-calendar";
import {
  ClassroomModel,
  GradeModel,
  SubjectModel,
  UserModel,
} from "@/models";

export type CurriculumGradeOptions = {
  academicYear: string;
  currentSemester: 1 | 2;
  subjects: { id: string; name: string; code: string }[];
  classrooms: { id: string; name: string }[];
};

export type CurriculumGradePreview = {
  academicYear: string;
  semester: 1 | 2;
  subject: { id: string; name: string; code: string };
  classroom: { id: string; name: string };
  students: {
    id: string;
    name: string;
    nisn: string;
    averageScore: number | null;
    status: "Ready" | "Incomplete";
  }[];
  totalStudents: number;
  readyCount: number;
  completionRate: number;
  generatedAt: string;
};

export async function getCurriculumGradeOptions(
  now = new Date(),
): Promise<CurriculumGradeOptions> {
  await connectToDatabase();
  const [allClassrooms, subjects] = await Promise.all([
    ClassroomModel.find({ status: "Aktif" })
      .select("_id name academicYear")
      .sort({ name: 1 })
      .lean(),
    SubjectModel.find({ status: "Aktif" })
      .select("_id name code")
      .sort({ name: 1 })
      .lean(),
  ]);
  const academicYear = getActiveSchoolYear(
    allClassrooms.map((classroom) => classroom.academicYear),
    now,
  );
  const month = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      month: "numeric",
    }).format(now),
  );

  return {
    academicYear,
    currentSemester: month >= 7 ? 1 : 2,
    subjects: subjects.map((subject) => ({
      id: subject._id.toString(),
      name: subject.name,
      code: subject.code,
    })),
    classrooms: allClassrooms
      .filter((classroom) => classroom.academicYear === academicYear)
      .map((classroom) => ({
        id: classroom._id.toString(),
        name: classroom.name,
      })),
  };
}

export async function getCurriculumGradePreview(
  subjectId: string,
  classroomId: string,
  semester: 1 | 2,
  now = new Date(),
): Promise<CurriculumGradePreview | null> {
  const options = await getCurriculumGradeOptions(now);
  const subject = options.subjects.find((item) => item.id === subjectId);
  const classroom = options.classrooms.find((item) => item.id === classroomId);
  if (!subject || !classroom) return null;

  const students = await UserModel.find({
    role: "Siswa",
    status: "Aktif",
    classroom: classroomId,
  })
    .select("_id name nisn")
    .sort({ name: 1 })
    .lean();
  const studentIds = students.map((student) => student._id);
  const grades = studentIds.length
    ? await GradeModel.find({
        subject: subjectId,
        classroom: classroomId,
        student: { $in: studentIds },
        academicYear: options.academicYear,
        semester,
      })
        .select("student type component score")
        .lean()
    : [];
  const gradesByStudent = new Map<
    string,
    { component: ReturnType<typeof resolveGradeComponent>; score: number }[]
  >();
  for (const grade of grades) {
    const id = grade.student.toString();
    const list = gradesByStudent.get(id) ?? [];
    list.push({
      component: resolveGradeComponent(grade.component, grade.type),
      score: grade.score,
    });
    gradesByStudent.set(id, list);
  }

  const studentRows = students.map((student) => {
    const studentGrades = gradesByStudent.get(student._id.toString()) ?? [];
    const score = studentGrades.length
      ? calculateWeightedGrade(studentGrades)
      : null;
    return {
      id: student._id.toString(),
      name: student.name,
      nisn: student.nisn ?? "-",
      averageScore: score === null ? null : roundGrade(score),
      status: score === null ? "Incomplete" as const : "Ready" as const,
    };
  });
  const readyCount = studentRows.filter((student) => student.averageScore !== null).length;

  return {
    academicYear: options.academicYear,
    semester,
    subject,
    classroom,
    students: studentRows,
    totalStudents: studentRows.length,
    readyCount,
    completionRate: studentRows.length
      ? Math.round((readyCount / studentRows.length) * 100)
      : 0,
    generatedAt: now.toISOString(),
  };
}
