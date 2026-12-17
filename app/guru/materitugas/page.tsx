import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { TeacherMaterialsTasks } from "@/components/guru/teacher-materials-tasks";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  LearningMaterialModel,
  ScheduleModel,
  SubjectModel,
  TaskModel,
  TaskSubmissionModel,
  TeachingAssignmentModel,
  UserModel,
  type MaterialFileType,
  type MaterialStatus,
  type TaskStatus,
} from "@/models";

type AssignmentOption = {
  classroomId: string;
  classroom: string;
  subjectId: string;
  subject: string;
};

export default async function TeacherMaterialsTasksPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Guru") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const teacherId = new Types.ObjectId(session.user.id);
  const [teacher, materials, tasks, materialCount, activeTaskCount, assignments, schedules] =
    await Promise.all([
    UserModel.findOne({ _id: teacherId, role: "Guru", status: "Aktif" }).select("name nip").lean(),
    LearningMaterialModel.find({ teacher: teacherId }).sort({ createdAt: -1 }).limit(100).lean(),
    TaskModel.find({ teacher: teacherId }).sort({ dueAt: 1 }).limit(100).lean(),
    LearningMaterialModel.countDocuments({ teacher: teacherId }),
    TaskModel.countDocuments({ teacher: teacherId, status: "Aktif" }),
    TeachingAssignmentModel.find({ teacher: teacherId }).lean(),
    ScheduleModel.find({ teacher: teacherId }).lean(),
    ]);
  if (!teacher) {
    redirect("/login");
  }

  const classroomIds = [
    ...new Set([
      ...assignments.map((item) => item.classroom.toString()),
      ...schedules.map((item) => item.classroom.toString()),
      ...materials.flatMap((item) => item.classroom ? [item.classroom.toString()] : []),
      ...tasks.map((item) => item.classroom.toString()),
    ]),
  ];
  const subjectIds = [
    ...new Set([
      ...assignments.map((item) => item.subject.toString()),
      ...schedules.map((item) => item.subject.toString()),
      ...materials.map((item) => item.subject.toString()),
      ...tasks.map((item) => item.subject.toString()),
    ]),
  ];
  const taskIds = tasks.map((item) => item._id);
  const [classrooms, subjects, submissionStats] = await Promise.all([
    classroomIds.length
      ? ClassroomModel.find({ _id: { $in: classroomIds } }).select("name status").lean()
      : [],
    subjectIds.length
      ? SubjectModel.find({ _id: { $in: subjectIds } }).select("name status").lean()
      : [],
    taskIds.length
      ? TaskSubmissionModel.aggregate<{
          _id: Types.ObjectId;
          total: number;
          completed: number;
        }>([
          { $match: { task: { $in: taskIds } } },
          {
            $group: {
              _id: "$task",
              total: { $sum: 1 },
              completed: { $sum: { $cond: [{ $eq: ["$status", "Selesai"] }, 1, 0] } },
            },
          },
        ])
      : [],
  ]);

  const classroomNames = new Map(classrooms.map((item) => [item._id.toString(), item.name]));
  const subjectNames = new Map(subjects.map((item) => [item._id.toString(), item.name]));
  const assignmentOptions = new Map<string, AssignmentOption>();
  for (const assignment of [...assignments, ...schedules]) {
    const classroomId = assignment.classroom.toString();
    const subjectId = assignment.subject.toString();
    const classroom = classrooms.find((item) => item._id.toString() === classroomId);
    const subject = subjects.find((item) => item._id.toString() === subjectId);
    if (classroom?.status !== "Aktif" || subject?.status !== "Aktif") continue;
    assignmentOptions.set(`${classroomId}:${subjectId}`, {
      classroomId,
      classroom: classroom.name,
      subjectId,
      subject: subject.name,
    });
  }

  const submissionsByTask = new Map(
    submissionStats.map((item) => [item._id.toString(), { total: item.total, completed: item.completed }]),
  );
  const data = {
    teacher: teacher.name,
    nip: teacher.nip ?? "",
    stats: { materials: materialCount, activeTasks: activeTaskCount },
    assignments: [...assignmentOptions.values()],
    materials: materials.map((item) => ({
      id: item._id.toString(),
      title: item.title,
      description: item.description,
      fileType: item.fileType as MaterialFileType,
      fileUrl: item.fileUrl,
      status: item.status as MaterialStatus,
      classroom: item.classroom
        ? classroomNames.get(item.classroom.toString()) ?? "Kelas tidak tersedia"
        : "Semua kelas",
      subject: subjectNames.get(item.subject.toString()) ?? "Mata pelajaran tidak tersedia",
      classroomId: item.classroom?.toString() ?? "",
      subjectId: item.subject.toString(),
      createdAt: item.createdAt.toISOString(),
    })),
    tasks: tasks.map((item) => ({
      id: item._id.toString(),
      title: item.title,
      description: item.description,
      status: item.status as TaskStatus,
      classroom: classroomNames.get(item.classroom.toString()) ?? "Kelas tidak tersedia",
      subject: subjectNames.get(item.subject.toString()) ?? "Mata pelajaran tidak tersedia",
      classroomId: item.classroom.toString(),
      subjectId: item.subject.toString(),
      dueAt: item.dueAt.toISOString(),
      submissions: submissionsByTask.get(item._id.toString()) ?? { total: 0, completed: 0 },
    })),
  };

  return <TeacherMaterialsTasks data={data} />;
}
