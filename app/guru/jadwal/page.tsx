import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { TeacherSchedule } from "@/components/guru/teacher-schedule";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { ClassroomModel, ScheduleModel, SubjectModel, UserModel } from "@/models";

export default async function TeacherSchedulePage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Guru") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const teacherId = new Types.ObjectId(session.user.id);
  const [teacher, schedules] = await Promise.all([
    UserModel.findOne({ _id: teacherId, role: "Guru", status: "Aktif" }).select("name nip").lean(),
    ScheduleModel.find({ teacher: teacherId })
      .sort({ weekday: 1, startTime: 1 })
      .lean(),
  ]);
  if (!teacher) {
    redirect("/login");
  }

  const classroomIds = [...new Set(schedules.map((item) => item.classroom.toString()))];
  const subjectIds = [...new Set(schedules.map((item) => item.subject.toString()))];
  const [classrooms, subjects] = await Promise.all([
    classroomIds.length
      ? ClassroomModel.find({ _id: { $in: classroomIds } }).select("name status").lean()
      : [],
    subjectIds.length
      ? SubjectModel.find({ _id: { $in: subjectIds } }).select("name category status").lean()
      : [],
  ]);

  const classroomNames = new Map(classrooms.map((item) => [item._id.toString(), item.name]));
  const subjectNames = new Map(subjects.map((item) => [item._id.toString(), item.name]));
  const subjectCategories = new Map(subjects.map((item) => [item._id.toString(), item.category]));

  return (
    <TeacherSchedule
      data={{
        teacher: teacher.name,
        nip: teacher.nip ?? "",
        schedules: schedules.map((item) => ({
          id: item._id.toString(),
          weekday: item.weekday,
          startTime: item.startTime,
          endTime: item.endTime,
          classroom: classroomNames.get(item.classroom.toString()) ?? "Kelas tidak tersedia",
          subject: subjectNames.get(item.subject.toString()) ?? "Mata pelajaran tidak tersedia",
          category: subjectCategories.get(item.subject.toString()) ?? "Lainnya",
        })),
      }}
    />
  );
}
