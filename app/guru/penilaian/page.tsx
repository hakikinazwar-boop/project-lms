import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { TeacherGrades } from "@/components/guru/teacher-grades";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  ScheduleModel,
  SubjectModel,
  TaskModel,
  TaskSubmissionModel,
  TeachingAssignmentModel,
  UserModel,
  type TaskSubmissionAttachment,
} from "@/models";

export default async function TeacherGradesPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Guru") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const teacherId = new Types.ObjectId(session.user.id);
  const [teacher, assignments, schedules, tasks] = await Promise.all([
    UserModel.findOne({ _id: teacherId, role: "Guru", status: "Aktif" }).select("name nip").lean(),
    TeachingAssignmentModel.find({ teacher: teacherId }).lean(),
    ScheduleModel.find({ teacher: teacherId }).lean(),
    TaskModel.find({ teacher: teacherId }).sort({ dueAt: -1 }).limit(100).lean(),
  ]);
  if (!teacher) redirect("/login");

  const classroomIds = [
    ...new Set([
      ...assignments.map((item) => item.classroom.toString()),
      ...schedules.map((item) => item.classroom.toString()),
      ...tasks.map((item) => item.classroom.toString()),
    ]),
  ];
  const subjectIds = [
    ...new Set([
      ...assignments.map((item) => item.subject.toString()),
      ...schedules.map((item) => item.subject.toString()),
      ...tasks.map((item) => item.subject.toString()),
    ]),
  ];
  const taskIds = tasks.map((item) => item._id);

  const [classrooms, subjects, submissions, students] = await Promise.all([
    classroomIds.length
      ? ClassroomModel.find({ _id: { $in: classroomIds } }).select("name status").lean()
      : [],
    subjectIds.length
      ? SubjectModel.find({ _id: { $in: subjectIds } }).select("name status").lean()
      : [],
    taskIds.length
      ? TaskSubmissionModel.find({ task: { $in: taskIds } }).lean()
      : [],
    classroomIds.length
      ? UserModel.find({ role: "Siswa", status: "Aktif", classroom: { $in: classroomIds } })
          .select("_id name classroom")
          .lean()
      : [],
  ]);

  const gradeRows = await (taskIds.length
    ? GradeModel.find({
        teacher: teacherId,
        classroom: { $in: classroomIds },
        title: { $in: tasks.map((item) => item.title) },
      }).lean()
    : Promise.resolve([]));

  const classroomNames = new Map(classrooms.map((item) => [item._id.toString(), item.name]));
  const subjectNames = new Map(subjects.map((item) => [item._id.toString(), item.name]));
  const assignmentOptions = new Map<string, { classroomId: string; classroom: string; subjectId: string; subject: string }>();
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

  const studentCounts = new Map<string, number>();
  for (const student of students) {
    if (!student.classroom) continue;
    const key = student.classroom.toString();
    studentCounts.set(key, (studentCounts.get(key) ?? 0) + 1);
  }
  const studentNames = new Map(students.map((item) => [item._id.toString(), item.name]));

  const submissionsByTask = new Map<string, typeof submissions>();
  for (const submission of submissions) {
    const taskId = submission.task.toString();
    submissionsByTask.set(taskId, [...(submissionsByTask.get(taskId) ?? []), submission]);
  }
  const gradesByTask = new Map<string, typeof gradeRows>();
  for (const grade of gradeRows) {
    const key = tasks.find(
      (task) =>
        task.classroom.toString() === grade.classroom.toString() &&
        task.subject.toString() === grade.subject.toString() &&
        task.title === grade.title,
    )?._id.toString();
    if (key) gradesByTask.set(key, [...(gradesByTask.get(key) ?? []), grade]);
  }

  const taskCards = tasks.map((task) => {
    const taskId = task._id.toString();
    const taskSubmissions = submissionsByTask.get(taskId) ?? [];
    const completed = taskSubmissions.filter((item) => item.status === "Selesai");
    const taskGrades = gradesByTask.get(taskId) ?? [];
    const pending = completed.filter(
      (submission) => !taskGrades.some((grade) => grade.student.toString() === submission.student.toString()),
    );
    const avg = taskGrades.length
      ? taskGrades.reduce((sum, grade) => sum + grade.score, 0) / taskGrades.length
      : null;
    return {
      id: taskId,
      title: task.title,
      description: task.description,
      classroomId: task.classroom.toString(),
      classroom: classroomNames.get(task.classroom.toString()) ?? "Kelas tidak tersedia",
      subject: subjectNames.get(task.subject.toString()) ?? "Mata pelajaran tidak tersedia",
      dueAt: task.dueAt.toISOString(),
      status: task.status,
      completed: completed.length,
      target: studentCounts.get(task.classroom.toString()) ?? taskSubmissions.length,
      graded: taskGrades.length,
      average: avg === null ? null : Number(avg.toFixed(1)),
      pendingStudents: pending.map((submission) => ({
        id: submission.student.toString(),
        name: studentNames.get(submission.student.toString()) ?? "Siswa",
        githubUrl: submission.githubUrl ?? "",
        note: submission.note ?? "",
        attachments: (submission.attachments ?? []).map(
          (attachment: TaskSubmissionAttachment) => ({
            fileId: attachment.fileId.toString(),
            filename: attachment.filename,
          }),
        ),
      })),
      gradedStudents: taskGrades.map((grade) => ({
        id: grade.student.toString(),
        name: studentNames.get(grade.student.toString()) ?? "Siswa",
        score: grade.score,
        feedback: grade.feedback ?? "",
      })),
    };
  });

  const data = {
    teacher: teacher.name,
    nip: teacher.nip ?? "",
    assignments: [...assignmentOptions.values()],
    tasks: taskCards,
  };

  return <TeacherGrades data={data} />;
}
