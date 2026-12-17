import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { StudentDashboard, type StudentDashboardData } from "@/components/siswa/student-dashboard";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  AttendanceRecordModel,
  ClassroomModel,
  GradeModel,
  LearningMaterialModel,
  ScheduleModel,
  SubjectModel,
  TaskModel,
  TaskSubmissionModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";

function getSchoolWeekday(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
  }).format(date);
}

export default async function StudentPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Siswa") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const studentId = new Types.ObjectId(session.user.id);
  const student = await UserModel.findOne({
    _id: studentId,
    role: "Siswa",
    status: "Aktif",
  })
    .select("name nisn classroom")
    .lean();

  if (!student) {
    redirect("/login");
  }

  const classroomId = student.classroom;
  const classroom = classroomId
    ? await ClassroomModel.findOne({ _id: classroomId, status: "Aktif" })
        .select("name academicYear")
        .lean()
    : null;
  const [assignments, schedules, tasks, materials, grades, attendance] = classroom
    ? await Promise.all([
          TeachingAssignmentModel.find({ classroom: classroomId }).select("subject").lean(),
          ScheduleModel.find({ classroom: classroomId })
            .sort({ weekday: 1, startTime: 1 })
            .lean(),
          TaskModel.find({ classroom: classroomId, status: "Aktif" })
            .sort({ dueAt: 1 })
            .lean(),
          LearningMaterialModel.find({
            status: "Aktif",
            $or: [{ classroom: classroomId }, { classroom: { $exists: false } }],
          })
            .sort({ createdAt: -1 })
            .limit(8)
            .lean(),
          GradeModel.find({ student: studentId, classroom: classroomId })
            .sort({ assessedAt: -1 })
            .lean(),
          AttendanceRecordModel.find({ student: studentId, classroom: classroomId })
            .select("status")
            .lean(),
        ])
    : [[], [], [], [], [], []];

  const taskIds = tasks.map((task) => task._id);
  const submissions = taskIds.length
    ? await TaskSubmissionModel.find({ student: studentId, task: { $in: taskIds } }).lean()
    : [];
  const submissionByTask = new Map(
    submissions.map((submission) => [submission.task.toString(), submission]),
  );
  const subjectIds = [
    ...new Set([
      ...assignments.map((assignment) => assignment.subject.toString()),
      ...schedules.map((schedule) => schedule.subject.toString()),
      ...tasks.map((task) => task.subject.toString()),
      ...materials.map((material) => material.subject.toString()),
      ...grades.map((grade) => grade.subject.toString()),
    ]),
  ];
  const teacherIds = [...new Set(schedules.map((schedule) => schedule.teacher.toString()))];
  const [subjects, teachers] = subjectIds.length || teacherIds.length
    ? await Promise.all([
        subjectIds.length
          ? SubjectModel.find({ _id: { $in: subjectIds } }).select("name").lean()
          : [],
        teacherIds.length
          ? UserModel.find({ _id: { $in: teacherIds } }).select("name").lean()
          : [],
      ])
    : [[], []];

  const subjectNames = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
  const teacherNames = new Map(teachers.map((teacher) => [teacher._id.toString(), teacher.name]));
  const subjectName = (id: Types.ObjectId) =>
    subjectNames.get(id.toString()) ?? "Mata pelajaran";
  const now = new Date();
  const completedTasks = tasks.filter(
    (task) => submissionByTask.get(task._id.toString())?.status === "Selesai",
  ).length;
  const averageGrade = grades.length
    ? grades.reduce((total, grade) => total + grade.score, 0) / grades.length
    : null;
  const attendedCount = attendance.filter((record) => record.status === "Hadir").length;
  const attendanceRate = attendance.length
    ? Math.round((attendedCount / attendance.length) * 100)
    : null;
  const weekday = getSchoolWeekday(now);

  const data: StudentDashboardData = {
    student: student.name,
    nisn: student.nisn ?? "",
    classroom: classroom?.name ?? "Belum ditempatkan",
    academicYear: classroom?.academicYear ?? "Tahun ajaran belum ditentukan",
    weekday,
    date: new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(now),
    stats: {
      subjects: subjectIds.length,
      pendingTasks: tasks.length - completedTasks,
      attendanceRate,
      averageGrade: averageGrade === null ? null : Number(averageGrade.toFixed(1)),
    },
    tasks: tasks.slice(0, 6).map((task) => {
      const submission = submissionByTask.get(task._id.toString());
      return {
        id: task._id.toString(),
        title: task.title,
        subject: subjectName(task.subject),
        dueAt: task.dueAt.toISOString(),
        status: submission?.status ?? "Belum Selesai",
        overdue: task.dueAt < now && submission?.status !== "Selesai",
      };
    }),
    schedule: schedules.map((schedule) => ({
      id: schedule._id.toString(),
      weekday: schedule.weekday,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      subject: subjectName(schedule.subject),
      teacher: teacherNames.get(schedule.teacher.toString()) ?? "Guru",
    })),
    materials: materials.map((material) => ({
      id: material._id.toString(),
      title: material.title,
      subject: subjectName(material.subject),
      fileType: material.fileType,
      fileUrl: material.fileUrl,
    })),
    grades: grades.slice(0, 8).map((grade) => ({
      id: grade._id.toString(),
      title: grade.title,
      subject: subjectName(grade.subject),
      type: grade.type,
      score: grade.score,
      assessedAt: grade.assessedAt.toISOString(),
    })),
    hasClassroom: Boolean(classroom),
  };

  return <StudentDashboard data={data} />;
}
