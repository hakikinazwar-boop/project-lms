import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { TeacherClassManagement } from "@/components/guru/kelola-kelas";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  AttendanceRecordModel,
  ClassroomModel,
  ScheduleModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";

function getSchoolDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: "year" | "month" | "day") =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export default async function TeacherClassesPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Guru" || !Types.ObjectId.isValid(session.user.id)) {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }

  await connectToDatabase();
  const teacherId = new Types.ObjectId(session.user.id);
  const teacher = await UserModel.findOne({
    _id: teacherId,
    role: "Guru",
    status: "Aktif",
  })
    .select("_id")
    .lean();
  if (!teacher) {
    redirect("/login");
  }

  const [assignments, schedules, homeroomClassrooms] = await Promise.all([
    TeachingAssignmentModel.find({ teacher: teacherId }).select("classroom subject").lean(),
    ScheduleModel.find({ teacher: teacherId }).select("classroom subject").lean(),
    ClassroomModel.find({ homeroomTeacher: teacherId, status: "Aktif" }).select("_id").lean(),
  ]);
  const teacherClassIds = [
    ...new Set([
      ...assignments.map((item) => item.classroom.toString()),
      ...schedules.map((item) => item.classroom.toString()),
      ...homeroomClassrooms.map((item) => item._id.toString()),
    ]),
  ];
  const subjectIds = [
    ...new Set([
      ...assignments.map((item) => item.subject.toString()),
      ...schedules.map((item) => item.subject.toString()),
    ]),
  ];
  const schoolDate = getSchoolDate();

  const [classrooms, subjects, students, attendances] = await Promise.all([
    teacherClassIds.length
      ? ClassroomModel.find({
          _id: { $in: teacherClassIds },
          status: "Aktif",
        })
          .select("name grade academicYear")
          .sort({ grade: 1, name: 1 })
          .lean()
      : [],
    subjectIds.length
      ? SubjectModel.find({ _id: { $in: subjectIds } }).select("name").lean()
      : [],
    teacherClassIds.length
      ? UserModel.find({
          role: "Siswa",
          status: "Aktif",
          classroom: { $in: teacherClassIds },
        })
          .select("_id name nisn classroom")
          .sort({ name: 1 })
          .lean()
      : [],
    teacherClassIds.length
      ? AttendanceRecordModel.find({
          classroom: { $in: teacherClassIds },
          date: schoolDate,
        })
          .select("classroom student status")
          .lean()
      : [],
  ]);

  const subjectNames = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
  const subjectsByClass = new Map<string, Set<string>>();
  for (const assignment of [...assignments, ...schedules]) {
    const classroomId = assignment.classroom.toString();
    const subjectName = subjectNames.get(assignment.subject.toString());
    if (!subjectName) continue;
    const classSubjects = subjectsByClass.get(classroomId) ?? new Set<string>();
    classSubjects.add(subjectName);
    subjectsByClass.set(classroomId, classSubjects);
  }

  const studentsByClass = new Map<string, typeof students>();
  for (const student of students) {
    const classroomId = student.classroom?.toString();
    if (!classroomId) continue;
    const classStudents = studentsByClass.get(classroomId) ?? [];
    classStudents.push(student);
    studentsByClass.set(classroomId, classStudents);
  }
  const attendanceByStudent = new Map(
    attendances.map((record) => [
      `${record.classroom.toString()}:${record.student.toString()}`,
      record.status,
    ]),
  );

  return (
    <TeacherClassManagement
      date={schoolDate}
      classes={classrooms.map((classroom) => {
        const classroomId = classroom._id.toString();
        return {
          id: classroomId,
          name: classroom.name,
          grade: classroom.grade,
          academicYear: classroom.academicYear,
          subjects: [...(subjectsByClass.get(classroomId) ?? [])],
          students: (studentsByClass.get(classroomId) ?? []).map((student) => ({
            id: student._id.toString(),
            name: student.name,
            nisn: student.nisn ?? "",
            attendance:
              attendanceByStudent.get(`${classroomId}:${student._id.toString()}`) ?? null,
          })),
        };
      })}
    />
  );
}
