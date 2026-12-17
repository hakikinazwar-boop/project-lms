import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { TeacherGradeReport } from "@/components/guru/teacher-grade-report";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  ScheduleModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";

export default async function TeacherGradeReportPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Guru") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const teacherId = new Types.ObjectId(session.user.id);
  const [teacher, assignments, schedules] = await Promise.all([
    UserModel.findOne({ _id: teacherId, role: "Guru", status: "Aktif" }).select("name").lean(),
    TeachingAssignmentModel.find({ teacher: teacherId }).lean(),
    ScheduleModel.find({ teacher: teacherId }).lean(),
  ]);
  if (!teacher) redirect("/login");

  const classroomIds = [...new Set(
    [...assignments, ...schedules].map((item) => item.classroom.toString()),
  )];
  const subjectIds = [...new Set(
    [...assignments, ...schedules].map((item) => item.subject.toString()),
  )];
  const [classrooms, subjects] = await Promise.all([
    classroomIds.length
      ? ClassroomModel.find({ _id: { $in: classroomIds }, status: "Aktif" })
          .select("name academicYear")
          .lean()
      : [],
    subjectIds.length
      ? SubjectModel.find({ _id: { $in: subjectIds }, status: "Aktif" })
          .select("name code")
          .lean()
      : [],
  ]);
  const classroomById = new Map(classrooms.map((item) => [item._id.toString(), item]));
  const subjectById = new Map(subjects.map((item) => [item._id.toString(), item]));
  const assignmentOptions = new Map<
    string,
    { classroomId: string; classroom: string; academicYear: string; subjectId: string; subject: string }
  >();

  for (const assignment of [...assignments, ...schedules]) {
    const classroomId = assignment.classroom.toString();
    const subjectId = assignment.subject.toString();
    const classroom = classroomById.get(classroomId);
    const subject = subjectById.get(subjectId);
    if (!classroom || !subject) continue;
    assignmentOptions.set(`${classroomId}:${subjectId}`, {
      classroomId,
      classroom: classroom.name,
      academicYear: classroom.academicYear,
      subjectId,
      subject: subject.name,
    });
  }

  const month = new Date().getMonth() + 1;
  return (
    <TeacherGradeReport
      teacher={teacher.name}
      assignments={[...assignmentOptions.values()]}
      defaultSemester={month >= 7 ? 1 : 2}
    />
  );
}
