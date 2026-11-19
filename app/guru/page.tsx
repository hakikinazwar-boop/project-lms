import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { TeacherDashboard, type TeacherDashboardData } from "@/components/guru/teacher-dashboard";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  LearningMaterialModel,
  ScheduleModel,
  SubjectModel,
  TaskModel,
  TaskSubmissionModel,
  TeacherActivityModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";

export default async function TeacherPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Guru") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const teacherId = new Types.ObjectId(session.user.id);
  const [
    teacher,
    materialCount,
    materials,
    tasks,
    schedules,
    assignments,
    activities,
    homeroomClassrooms,
  ] = await Promise.all([
      UserModel.findOne({ _id: teacherId, role: "Guru", status: "Aktif" })
        .select("name nip")
        .lean(),
      LearningMaterialModel.countDocuments({ teacher: teacherId }),
      LearningMaterialModel.find({ teacher: teacherId }).sort({ createdAt: -1 }).limit(8).lean(),
      TaskModel.find({ teacher: teacherId, status: "Aktif" }).sort({ dueAt: 1 }).lean(),
      ScheduleModel.find({ teacher: teacherId }).sort({ weekday: 1, startTime: 1 }).lean(),
      TeachingAssignmentModel.find({ teacher: teacherId }).lean(),
      TeacherActivityModel.find({ actor: teacherId }).sort({ createdAt: -1 }).limit(5).lean(),
      ClassroomModel.find({ homeroomTeacher: teacherId, status: "Aktif" }).select("_id").lean(),
    ]);

  if (!teacher) {
    redirect("/login");
  }

  const taskIds = tasks.map((task) => task._id);
  const [submissions, grades] = taskIds.length
    ? await Promise.all([
        TaskSubmissionModel.find({ task: { $in: taskIds }, status: "Selesai" })
          .sort({ updatedAt: -1 })
          .lean(),
        GradeModel.find({
          teacher: teacherId,
          classroom: { $in: [...new Set(tasks.map((task) => task.classroom.toString()))] },
          academicYear: { $in: [...new Set(tasks.map((task) => task.academicYear))] },
        })
          .select("student subject classroom title academicYear")
          .lean(),
      ])
    : [[], []];
  const tasksById = new Map(tasks.map((task) => [task._id.toString(), task]));
  const gradeKey = (
    studentId: Types.ObjectId,
    task: (typeof tasks)[number],
  ) =>
    [
      studentId.toString(),
      task.classroom.toString(),
      task.subject.toString(),
      task.title,
      task.academicYear,
    ].join(":");
  const gradedSubmissions = new Set(
    grades.map((grade) =>
      [
        grade.student.toString(),
        grade.classroom.toString(),
        grade.subject.toString(),
        grade.title,
        grade.academicYear,
      ].join(":"),
    ),
  );
  const pendingSubmissions = submissions.filter((submission) => {
    const task = tasksById.get(submission.task.toString());
    return task && !gradedSubmissions.has(gradeKey(submission.student, task));
  });
  const teacherClassIds = new Set([
    ...assignments.map((item) => item.classroom.toString()),
    ...schedules.map((item) => item.classroom.toString()),
    ...homeroomClassrooms.map((item) => item._id.toString()),
  ]);
  const classroomIds = [
    ...new Set(
      [
        ...teacherClassIds,
        ...tasks.map((item) => item.classroom.toString()),
        ...materials.flatMap((item) => (item.classroom ? [item.classroom.toString()] : [])),
      ],
    ),
  ];
  const subjectIds = [
    ...new Set([
      ...assignments.map((item) => item.subject.toString()),
      ...schedules.map((item) => item.subject.toString()),
      ...tasks.map((item) => item.subject.toString()),
      ...materials.map((item) => item.subject.toString()),
    ]),
  ];
  const studentIds = [...new Set(pendingSubmissions.map((item) => item.student.toString()))];

  const [classrooms, subjects, students, totalStudents] = await Promise.all([
    ClassroomModel.find({ _id: { $in: classroomIds } }).select("name status").lean(),
    SubjectModel.find({ _id: { $in: subjectIds } }).select("name status").lean(),
    studentIds.length
      ? UserModel.find({ _id: { $in: studentIds }, role: "Siswa" }).select("_id name").lean()
      : [],
    teacherClassIds.size
      ? UserModel.countDocuments({
          role: "Siswa",
          status: "Aktif",
          classroom: { $in: [...teacherClassIds] },
        })
    : 0,
  ]);
  const classroomNames = new Map(classrooms.map((item) => [item._id.toString(), item.name]));
  const subjectNames = new Map(subjects.map((item) => [item._id.toString(), item.name]));
  const studentNames = new Map(students.map((item) => [item._id.toString(), item.name]));
  const taskNames = new Map(tasks.map((item) => [item._id.toString(), item.title]));
  const taskClassrooms = new Map(
    tasks.map((item) => [item._id.toString(), classroomNames.get(item.classroom.toString()) ?? "Kelas"]),
  );
  const assignmentPairs = new Map<string, { classroomId: string; classroom: string; subjectId: string; subject: string }>();
  for (const assignment of [...assignments, ...schedules]) {
    const classroomId = assignment.classroom.toString();
    const subjectId = assignment.subject.toString();
    const key = `${classroomId}:${subjectId}`;
    if (!assignmentPairs.has(key)) {
      assignmentPairs.set(key, {
        classroomId,
        classroom: classroomNames.get(classroomId) ?? "Kelas tidak tersedia",
        subjectId,
        subject: subjectNames.get(subjectId) ?? "Mata pelajaran tidak tersedia",
      });
    }
  }

  const weekday = new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(new Date());
  const todaySchedule = schedules.filter((item) => item.weekday.toLowerCase() === weekday.toLowerCase());
  const agendaSchedule = todaySchedule;
  const teacherClasses = classrooms.filter(
    (classroom) => classroom.status === "Aktif" && teacherClassIds.has(classroom._id.toString()),
  );

  const data: TeacherDashboardData = {
    teacher: teacher.name,
    nip: teacher.nip ?? "",
    stats: {
      materials: materialCount,
      tasks: tasks.length,
      pendingGrades: pendingSubmissions.length,
      classes: teacherClasses.length,
      students: totalStudents,
    },
    materials: materials.map((item) => ({
      id: item._id.toString(),
      title: item.title,
      fileType: item.fileType,
      fileUrl: item.fileUrl,
      subject: subjectNames.get(item.subject.toString()) ?? "Mata pelajaran tidak tersedia",
      classroom: item.classroom
        ? classroomNames.get(item.classroom.toString()) ?? "Kelas tidak tersedia"
        : "Semua kelas",
      createdAt: item.createdAt.toISOString(),
    })),
    tasks: tasks.slice(0, 6).map((item) => ({
      id: item._id.toString(),
      title: item.title,
      subject: subjectNames.get(item.subject.toString()) ?? "Mata pelajaran tidak tersedia",
      classroom: classroomNames.get(item.classroom.toString()) ?? "Kelas tidak tersedia",
      dueAt: item.dueAt.toISOString(),
    })),
    schedule: agendaSchedule.map((item) => ({
      id: item._id.toString(),
      weekday: item.weekday,
      startTime: item.startTime,
      endTime: item.endTime,
      subject: subjectNames.get(item.subject.toString()) ?? "Mata pelajaran tidak tersedia",
      classroom: classroomNames.get(item.classroom.toString()) ?? "Kelas tidak tersedia",
    })),
    pendingSubmissions: pendingSubmissions.slice(0, 5).map((item) => ({
      id: item._id.toString(),
      student: studentNames.get(item.student.toString()) ?? "Siswa tidak tersedia",
      task: taskNames.get(item.task.toString()) ?? "Tugas tidak tersedia",
      classroom: taskClassrooms.get(item.task.toString()) ?? "Kelas",
      submittedAt: (item.updatedAt ?? item.createdAt).toISOString(),
    })),
    activities: activities.map((item) => ({
      id: item._id.toString(),
      type: item.type,
      message: item.message,
      createdAt: (item.createdAt ?? new Date()).toISOString(),
    })),
    assignmentOptions: [...assignmentPairs.values()],
    weekday,
  };

  return <TeacherDashboard data={data} />;
}
