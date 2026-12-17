import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { calculateWeightedGrade, resolveGradeComponent, roundGrade } from "@/lib/grade-calculations";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { formatSchoolDate, getActiveSchoolYear } from "@/lib/school-calendar";
import { getTeacherPerformanceData } from "@/lib/teacher-performance";
import {
  AttendanceRecordModel,
  ClassroomModel,
  GradeModel,
  SchoolReportModel,
  SubjectModel,
  UserModel,
} from "@/models";
import { PrincipalDashboard, type PrincipalDashboardData } from "@/components/kepsek/principal-dashboard";

export default async function PrincipalDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "Kepsek") {
    redirect(
      session.user.role === "Admin"
        ? "/admin"
        : session.user.role === "Guru"
          ? "/guru"
          : session.user.role === "Kurikulum"
            ? "/kurikulum"
            : session.user.role === "Siswa"
              ? "/siswa"
              : "/portal",
    );
  }

  await connectToDatabase();
  const now = new Date();
  const [allActiveClassrooms, teacherCount, reports] = await Promise.all([
    ClassroomModel.find({ status: "Aktif" }).select("_id name academicYear").lean(),
    UserModel.countDocuments({ role: "Guru", status: "Aktif" }),
    SchoolReportModel.find()
      .select("title reportType format rowCount createdAt createdBy")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);
  const academicYear = getActiveSchoolYear(
    allActiveClassrooms.map((classroom) => classroom.academicYear),
    now,
  );
  const classrooms = allActiveClassrooms.filter((classroom) => classroom.academicYear === academicYear);
  const classroomIds = classrooms.map((classroom) => classroom._id);
  const academicYearStart = Number(academicYear.match(/^\d{4}/)?.[0] ?? 0);
  const classroomNames = new Map(
    classrooms.map((classroom) => [classroom._id.toString(), classroom.name]),
  );
  const [students, attendance] = classroomIds.length
    ? await Promise.all([
        UserModel.find({
          role: "Siswa",
          status: "Aktif",
          classroom: { $in: classroomIds },
        }).select("_id name classroom").sort({ name: 1 }).lean(),
        AttendanceRecordModel.find({
          classroom: { $in: classroomIds },
          date: { $gte: `${academicYearStart}-07-01`, $lte: formatSchoolDate(now) },
        })
          .select("status")
          .lean(),
      ])
    : [[], []];
  const studentIds = students.map((student) => student._id);
  const gradeRows = classroomIds.length && studentIds.length
    ? await GradeModel.find({
        classroom: { $in: classroomIds },
        student: { $in: studentIds },
        academicYear,
      }).select("student subject type component score").lean()
    : [];
  const subjectIds = [...new Set(gradeRows.map((grade) => grade.subject.toString()))];
  const subjects = subjectIds.length
    ? await SubjectModel.find({ _id: { $in: subjectIds } })
        .select("minimumPassingScore")
        .lean()
    : [];
  const minimumScores = new Map(
    subjects.map((subject) => [subject._id.toString(), subject.minimumPassingScore ?? 75]),
  );

  const gradesByStudent = new Map<string, Map<string, { component: ReturnType<typeof resolveGradeComponent>; score: number }[]>>();
  for (const grade of gradeRows) {
    const studentId = grade.student.toString();
    const subjectId = grade.subject.toString();
    const subjectsByStudent = gradesByStudent.get(studentId) ?? new Map();
    const subjectGrades = subjectsByStudent.get(subjectId) ?? [];
    subjectGrades.push({
      component: resolveGradeComponent(grade.component, grade.type),
      score: grade.score,
    });
    subjectsByStudent.set(subjectId, subjectGrades);
    gradesByStudent.set(studentId, subjectsByStudent);
  }

  const studentNames = new Map(students.map((student) => [student._id.toString(), student.name]));
  const studentAverages = [...gradesByStudent.entries()].map(([studentId, subjectsByStudent]) => {
    const subjectScores = [...subjectsByStudent.entries()]
      .map(([subjectId, grades]) => ({
        subjectId,
        score: calculateWeightedGrade(grades),
      }))
      .filter((item): item is { subjectId: string; score: number } => item.score !== null);
    return {
      studentId,
      average: subjectScores.length
        ? subjectScores.reduce((total, item) => total + item.score, 0) / subjectScores.length
        : null,
      subjects: subjectScores,
    };
  });
  const allSubjectScores = studentAverages.flatMap((student) => student.subjects);
  const schoolAverage = allSubjectScores.length
    ? roundGrade(allSubjectScores.reduce((total, item) => total + item.score, 0) / allSubjectScores.length)
    : null;
  const metMinimum = allSubjectScores.filter(
    (item) => item.score >= (minimumScores.get(item.subjectId) ?? 75),
  ).length;
  const kkmRate = allSubjectScores.length
    ? Math.round((metMinimum / allSubjectScores.length) * 100)
    : null;
  const attendanceRate = attendance.length
    ? Math.round(
        (attendance.filter((record) => record.status === "Hadir").length / attendance.length) * 100,
      )
    : null;
  const topPerformers = studentAverages
    .filter((student): student is typeof student & { average: number } => student.average !== null)
    .sort((a, b) => b.average - a.average)
    .slice(0, 3)
    .map((student) => {
      const rosterStudent = students.find((item) => item._id.toString() === student.studentId);
      return {
        id: student.studentId,
        name: studentNames.get(student.studentId) ?? "Siswa",
        classroom: rosterStudent?.classroom
          ? classroomNames.get(rosterStudent.classroom.toString()) ?? "Kelas"
          : "Kelas",
        score: roundGrade(student.average),
      };
    });

  const teacherPerformance = await getTeacherPerformanceData(now);
  const data: PrincipalDashboardData = {
    currentUserId: session.user.id,
    principal: session.user.name ?? "Kepala Sekolah",
    academicYear,
    generatedAt: now.toISOString(),
    studentCount: students.length,
    teacherCount,
    classroomCount: classrooms.length,
    schoolAverage,
    kkmRate,
    attendanceRate,
    topPerformers,
    teacherPerformance,
    reports: reports.map((report) => ({
      id: report._id.toString(),
      title: report.title,
      reportType: report.reportType,
      format: report.format,
      rowCount: report.rowCount,
      createdAt: report.createdAt.toISOString(),
      createdBy: report.createdBy.toString(),
    })),
  };

  return <PrincipalDashboard data={data} />;
}
