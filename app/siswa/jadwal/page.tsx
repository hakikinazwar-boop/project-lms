import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import {
  StudentSchedule,
  type StudentScheduleData,
} from "@/components/siswa/student-schedule";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  AttendanceRecordModel,
  ClassroomModel,
  ScheduleModel,
  SubjectModel,
  UserModel,
  weekdays,
} from "@/models";

function getSchoolDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  const year = part("year");
  const month = part("month");
  const day = part("day");
  return {
    date: `${year}-${month}-${day}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}

export default async function StudentSchedulePage() {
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
  const [schedules, attendance] = classroom
    ? await Promise.all([
        ScheduleModel.find({
          classroom: classroom._id,
          academicYear: classroom.academicYear,
        })
          .sort({ weekday: 1, startTime: 1 })
          .lean(),
        AttendanceRecordModel.find({
          student: studentId,
          classroom: classroom._id,
        })
          .select("status")
          .lean(),
      ])
    : [[], []];

  const subjectIds = [...new Set(schedules.map((schedule) => schedule.subject.toString()))];
  const teacherIds = [...new Set(schedules.map((schedule) => schedule.teacher.toString()))];
  const [subjects, teachers] = subjectIds.length || teacherIds.length
    ? await Promise.all([
        subjectIds.length
          ? SubjectModel.find({ _id: { $in: subjectIds } }).select("name").lean()
          : [],
        teacherIds.length
          ? UserModel.find({ _id: { $in: teacherIds } })
              .select("name email")
              .lean()
          : [],
      ])
    : [[], []];
  const subjectsById = new Map(
    subjects.map((subject) => [subject._id.toString(), subject.name]),
  );
  const teachersById = new Map(
    teachers.map((teacher) => [
      teacher._id.toString(),
      { name: teacher.name, email: teacher.email },
    ]),
  );

  const now = new Date();
  const schoolNow = getSchoolDate(now);
  const todayName = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
  }).format(now);
  const schoolWeekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
  }).format(now);
  const todayIndex = weekdays.findIndex(
    (weekday) => weekday.toLowerCase() === todayName.toLowerCase(),
  );
  const monday = new Date(`${schoolNow.date}T00:00:00Z`);
  const weekOffset = schoolWeekday === "Sun" ? 6 : todayIndex < 0 ? 0 : todayIndex;
  monday.setUTCDate(monday.getUTCDate() - weekOffset);
  const weekDates = weekdays.map((weekday, index) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + index);
    return {
      weekday,
      date: date.toISOString().slice(0, 10),
      dateLabel: new Intl.DateTimeFormat("id-ID", {
        timeZone: "UTC",
        day: "2-digit",
        month: "short",
      }).format(date),
    };
  });
  const attendanceRate = attendance.length
    ? Math.round(
        (attendance.filter((record) => record.status === "Hadir").length / attendance.length) *
          100,
      )
    : null;

  const data: StudentScheduleData = {
    student: session.user.name ?? "Siswa",
    classroom: classroom?.name ?? "Belum ditempatkan",
    academicYear: classroom?.academicYear ?? "Tahun ajaran belum ditentukan",
    today: todayName,
    todayDate: schoolNow.date,
    currentTime: schoolNow.time,
    weekdays: [...weekdays],
    weekDates,
    attendanceRate,
    schedules: schedules.map((schedule) => {
      const teacher = teachersById.get(schedule.teacher.toString());
      return {
        id: schedule._id.toString(),
        weekday: schedule.weekday,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        subject: subjectsById.get(schedule.subject.toString()) ?? "Mata pelajaran",
        teacher: teacher?.name ?? "Guru",
        teacherEmail: teacher?.email ?? "",
        classroom: classroom?.name ?? "Kelas",
      };
    }),
  };

  return <StudentSchedule data={data} />;
}
