import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import {
  StudentTasks,
  type StudentTaskStatus,
  type StudentTasksData,
} from "@/components/siswa/student-tasks";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  SubjectModel,
  TaskModel,
  TaskSubmissionModel,
  UserModel,
  type TaskSubmissionActivity,
  type TaskSubmissionAttachment,
  type TaskSubmissionChecklistItem,
} from "@/models";

export default async function StudentTasksPage() {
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
    .select("classroom")
    .lean();
  if (!student) {
    redirect("/login");
  }

  const classroom = student.classroom
    ? await ClassroomModel.findOne({ _id: student.classroom, status: "Aktif" })
        .select("name academicYear")
        .lean()
    : null;
  const tasks = classroom
    ? await TaskModel.find({ classroom: classroom._id, status: "Aktif" })
        .sort({ dueAt: 1 })
        .limit(100)
        .lean()
    : [];
  const taskIds = tasks.map((task) => task._id);
  const subjectIds = [...new Set(tasks.map((task) => task.subject.toString()))];
  const teacherIds = [...new Set(tasks.map((task) => task.teacher.toString()))];
  const [submissions, grades, subjects, teachers] = taskIds.length
    ? await Promise.all([
        TaskSubmissionModel.find({ student: studentId, task: { $in: taskIds } }).lean(),
        GradeModel.find({ student: studentId, classroom: classroom?._id }).lean(),
        SubjectModel.find({ _id: { $in: subjectIds } }).select("name code").lean(),
        UserModel.find({ _id: { $in: teacherIds } }).select("name").lean(),
      ])
    : [[], [], [], []];

  const submissionsByTask = new Map(
    submissions.map((submission) => [submission.task.toString(), submission]),
  );
  const subjectsById = new Map(
    subjects.map((subject) => [subject._id.toString(), subject]),
  );
  const teachersById = new Map(
    teachers.map((teacher) => [teacher._id.toString(), teacher.name]),
  );
  const gradesByTask = new Map<string, number>();
  for (const task of tasks) {
    const grade = grades.find(
      (item) =>
        item.subject.toString() === task.subject.toString() &&
        item.title === task.title &&
        item.academicYear === task.academicYear,
    );
    if (grade) {
      gradesByTask.set(task._id.toString(), grade.score);
    }
  }

  const now = new Date();
  const urgentLimit = now.getTime() + 24 * 60 * 60 * 1000;
  const items = tasks.map((task) => {
    const submission = submissionsByTask.get(task._id.toString());
    const score = gradesByTask.get(task._id.toString()) ?? null;
    const status: StudentTaskStatus =
      score !== null
        ? "Sudah Dinilai"
        : submission?.status === "Selesai"
          ? "Menunggu Review"
          : submission?.status === "Sedang Dikerjakan"
            ? "Draft Tersimpan"
            : "Belum Kumpul";
    return {
      id: task._id.toString(),
      title: task.title,
      description: task.description,
      subject: subjectsById.get(task.subject.toString())?.name ?? "Mata pelajaran",
      subjectCode: subjectsById.get(task.subject.toString())?.code ?? "",
      teacher: teachersById.get(task.teacher.toString()) ?? "Guru",
      dueAt: task.dueAt.toISOString(),
      overdue: task.dueAt.getTime() < now.getTime() && status !== "Menunggu Review" && status !== "Sudah Dinilai",
      urgent:
        task.dueAt.getTime() <= urgentLimit &&
        status !== "Menunggu Review" &&
        status !== "Sudah Dinilai",
      status,
      score,
      githubUrl: submission?.githubUrl ?? "",
      note: submission?.note ?? "",
      attachments: (submission?.attachments ?? []).map((attachment: TaskSubmissionAttachment) => ({
        fileId: attachment.fileId.toString(),
        filename: attachment.filename,
        size: attachment.size,
      })),
      checklist: (submission?.checklist ?? []).map((item: TaskSubmissionChecklistItem) => ({
        id: item.id,
        label: item.label,
        completed: item.completed,
      })),
      activityLog: (submission?.activityLog ?? []).map((item: TaskSubmissionActivity) => ({
        message: item.message,
        createdAt: item.createdAt.toISOString(),
      })),
      savedAt: submission?.updatedAt?.toISOString() ?? null,
    };
  });
  const data: StudentTasksData = {
    student: session.user.name ?? "Siswa",
    classroom: classroom?.name ?? "Belum ditempatkan",
    academicYear: classroom?.academicYear ?? "Tahun ajaran belum ditentukan",
    tasks: items,
  };

  return <StudentTasks data={data} />;
}
