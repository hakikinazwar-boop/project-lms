import { connectToDatabase } from "@/lib/mongoodb";
import { formatSchoolDate } from "@/lib/school-calendar";
import {
  AttendanceRecordModel,
  ClassroomModel,
  TaskModel,
  TaskSubmissionModel,
  TeacherActivityModel,
  UserModel,
} from "@/models";

export type PrincipalActivity = {
  id: string;
  actor: string;
  role: "Guru" | "Siswa" | "Admin" | "Kepsek" | "Kurikulum" | "Pengguna";
  action: string;
  detail: string;
  category: string;
  result: "Berhasil" | "Selesai" | "Disimpan" | "Tercatat";
  createdAt: string;
  attachmentName?: string;
};

export async function getPrincipalMonitoringData(now = new Date()) {
  await connectToDatabase();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [teacherActivities, attendanceRecords, submissions] = await Promise.all([
    TeacherActivityModel.find()
      .sort({ createdAt: -1 })
      .limit(60)
      .select("actor type message attachmentName createdAt")
      .lean(),
    AttendanceRecordModel.find({
      date: { $gte: formatSchoolDate(oneWeekAgo), $lte: formatSchoolDate(now) },
    })
      .sort({ updatedAt: -1 })
      .limit(500)
      .select("teacher classroom student date updatedAt")
      .lean(),
    TaskSubmissionModel.find({ "activityLog.0": { $exists: true } })
      .sort({ updatedAt: -1 })
      .limit(60)
      .select("task student activityLog")
      .lean(),
  ]);
  const taskIds = [...new Set(submissions.map((submission) => submission.task.toString()))];
  const tasks = taskIds.length
    ? await TaskModel.find({ _id: { $in: taskIds } })
        .select("title classroom teacher")
        .lean()
    : [];
  const taskById = new Map(tasks.map((task) => [task._id.toString(), task]));
  const attendanceGroups = new Map<
    string,
    {
      teacherId: string;
      classroomId: string;
      date: string;
      updatedAt: Date;
      studentIds: Set<string>;
    }
  >();

  for (const record of attendanceRecords) {
    const teacherId = record.teacher.toString();
    const classroomId = record.classroom.toString();
    const key = `${teacherId}:${classroomId}:${record.date}`;
    const group = attendanceGroups.get(key) ?? {
      teacherId,
      classroomId,
      date: record.date,
      updatedAt: record.updatedAt,
      studentIds: new Set<string>(),
    };
    group.studentIds.add(record.student.toString());
    if (record.updatedAt > group.updatedAt) group.updatedAt = record.updatedAt;
    attendanceGroups.set(key, group);
  }

  const userIds = new Set<string>();
  const classroomIds = new Set<string>();
  for (const activity of teacherActivities) userIds.add(activity.actor.toString());
  for (const group of attendanceGroups.values()) {
    userIds.add(group.teacherId);
    classroomIds.add(group.classroomId);
  }
  for (const submission of submissions) {
    userIds.add(submission.student.toString());
    const task = taskById.get(submission.task.toString());
    if (task) {
      userIds.add(task.teacher.toString());
      classroomIds.add(task.classroom.toString());
    }
  }

  const [users, classrooms] = await Promise.all([
    userIds.size
      ? UserModel.find({ _id: { $in: [...userIds] } }).select("name role").lean()
      : [],
    classroomIds.size
      ? ClassroomModel.find({ _id: { $in: [...classroomIds] } }).select("name").lean()
      : [],
  ]);
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  const classroomById = new Map(
    classrooms.map((classroom) => [classroom._id.toString(), classroom.name]),
  );
  const activities: PrincipalActivity[] = teacherActivities.map((activity) => {
    const user = userById.get(activity.actor.toString());
    return {
      id: `teacher-activity-${activity._id.toString()}`,
      actor: user?.name ?? "Pengguna",
      role: user?.role ?? "Pengguna",
      action: activity.type,
      detail: activity.message,
      category: activity.type,
      result: activity.type === "Unggah Materi" ? "Berhasil" : "Selesai",
      createdAt: activity.createdAt.toISOString(),
      ...(activity.attachmentName ? { attachmentName: activity.attachmentName } : {}),
    };
  });

  for (const submission of submissions) {
    const task = taskById.get(submission.task.toString());
    if (!task) continue;
    const classroomName = classroomById.get(task.classroom.toString()) ?? "Kelas";
    for (const [index, item] of (submission.activityLog ?? []).entries()) {
      const teacherAction = item.message.startsWith("Penilaian selesai:");
      const user = userById.get(
        (teacherAction ? task.teacher : submission.student).toString(),
      );
      const studentAction = item.message === "Tugas dikumpulkan untuk penilaian";
      const draftAction = item.message.startsWith("Draf tugas");
      activities.push({
        id: `submission-${submission._id.toString()}-${index}`,
        actor: user?.name ?? (teacherAction ? "Guru" : "Siswa"),
        role: teacherAction ? "Guru" : "Siswa",
        action: teacherAction
          ? "Penilaian tugas"
          : studentAction
            ? "Pengumpulan tugas"
            : draftAction
              ? "Draf tugas"
              : "Aktivitas tugas",
        detail: `${item.message} · ${task.title} · ${classroomName}`,
        category: teacherAction ? "Penilaian" : studentAction ? "Pengumpulan" : "Tugas",
        result: studentAction
          ? "Berhasil"
          : teacherAction
            ? "Selesai"
            : draftAction
              ? "Disimpan"
              : "Tercatat",
        createdAt: item.createdAt.toISOString(),
      });
    }
  }

  for (const [key, group] of attendanceGroups) {
    const user = userById.get(group.teacherId);
    const classroomName = classroomById.get(group.classroomId) ?? "Kelas";
    activities.push({
      id: `attendance-${key}`,
      actor: user?.name ?? "Guru",
      role: "Guru",
      action: "Presensi kelas",
      detail: `Mencatat kehadiran ${group.studentIds.size} siswa · ${classroomName} · ${group.date}`,
      category: "Absensi",
      result: "Tercatat",
      createdAt: group.updatedAt.toISOString(),
    });
  }

  activities.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return {
    activities: activities.slice(0, 100),
    updatedAt: now.toISOString(),
  };
}
