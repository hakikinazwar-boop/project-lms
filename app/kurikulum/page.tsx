import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Users,
} from "lucide-react";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  ScheduleModel,
  SubjectModel,
  TeacherActivityModel,
  UserModel,
} from "@/models";

const weekdays = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function getScheduleDistance(weekday: string, startTime: string, now: Date) {
  const scheduleDay = weekdays.indexOf(weekday);
  if (scheduleDay < 1) return Number.MAX_SAFE_INTEGER;

  let dayOffset = (scheduleDay - now.getDay() + 7) % 7;
  const [hours, minutes] = startTime.split(":").map(Number);
  if (dayOffset === 0 && hours * 60 + minutes <= now.getHours() * 60 + now.getMinutes()) {
    dayOffset = 7;
  }
  return dayOffset * 1440 + hours * 60 + minutes;
}

export default async function KurikulumPage() {
  await connectToDatabase();
  const [teacherCount, gradeCount, subjectCount, classroomCount, teacherDirectory, grades, schedules, activities, averages] =
    await Promise.all([
      UserModel.countDocuments({ role: "Guru", status: "Aktif" }),
      GradeModel.countDocuments(),
      SubjectModel.countDocuments({ status: "Aktif" }),
      ClassroomModel.countDocuments({ status: "Aktif" }),
      UserModel.find({ role: "Guru", status: "Aktif" })
        .select("name email nip")
        .sort({ name: 1 })
        .limit(6)
        .lean(),
      GradeModel.find().sort({ assessedAt: -1 }).limit(5).lean(),
      ScheduleModel.find().sort({ weekday: 1, startTime: 1 }).limit(100).lean(),
      TeacherActivityModel.find().sort({ createdAt: -1 }).limit(4).lean(),
      GradeModel.aggregate<{ _id: string; average: number; count: number }>([
        { $group: { _id: "$subject", average: { $avg: "$score" }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

  const subjectIds = [
    ...new Set([
      ...grades.map((grade) => grade.subject.toString()),
      ...schedules.map((schedule) => schedule.subject.toString()),
      ...averages.map((item) => item._id.toString()),
    ]),
  ];
  const teacherIds = [
    ...new Set([
      ...grades.map((grade) => grade.teacher.toString()),
      ...schedules.map((schedule) => schedule.teacher.toString()),
    ]),
  ];
  const classroomIds = [
    ...new Set([
      ...grades.map((grade) => grade.classroom.toString()),
      ...schedules.map((schedule) => schedule.classroom.toString()),
    ]),
  ];
  const studentIds = [...new Set(grades.map((grade) => grade.student.toString()))];

  const [subjects, teachers, classrooms, students] = await Promise.all([
    SubjectModel.find({ _id: { $in: subjectIds } }).select("name").lean(),
    UserModel.find({ _id: { $in: teacherIds } }).select("_id name").lean(),
    ClassroomModel.find({ _id: { $in: classroomIds } }).select("_id name").lean(),
    UserModel.find({ _id: { $in: studentIds } }).select("_id name").lean(),
  ]);
  const subjectNames = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
  const teacherNames = new Map(teachers.map((teacher) => [teacher._id.toString(), teacher.name]));
  const classroomNames = new Map(classrooms.map((classroom) => [classroom._id.toString(), classroom.name]));
  const studentNames = new Map(students.map((student) => [student._id.toString(), student.name]));
  const now = new Date();
  const upcomingSchedules = schedules
    .map((schedule) => ({
      ...schedule,
      distance: getScheduleDistance(schedule.weekday, schedule.startTime, now),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 4);
  const averageBySubject = averages.map((item) => ({
    name: subjectNames.get(item._id.toString()) ?? "Mapel tidak tersedia",
    average: Math.round(item.average),
    count: item.count,
  }));
  const greetingName = "Kurikulum";

  return (
    <>
      <section
        id="dashboard"
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#3617a8] via-[#6045bd] to-[#8180bb] px-6 py-7 text-white shadow-[0_12px_24px_rgba(56,31,159,0.18)] sm:px-8"
      >
        <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border-[28px] border-white/10" />
        <p className="relative text-2xl font-bold">Selamat Datang, {greetingName}!</p>
        <p className="relative mt-2 max-w-xl text-sm leading-6 text-white/80">
          Pantau aktivitas akademik, kelola data guru, dan tinjau perkembangan nilai dalam satu dashboard.
        </p>
        <Link
          href="#grades"
          className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#3517a8] hover:bg-[#f1edff]"
        >
          <ClipboardCheck size={15} />
          Lihat Rekap Nilai
        </Link>
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Guru Aktif", value: teacherCount, note: "Akun guru aktif", icon: Users },
          { label: "Nilai Tercatat", value: gradeCount.toLocaleString("id-ID"), note: "Seluruh semester", icon: GraduationCap },
          { label: "Mata Pelajaran", value: subjectCount, note: "Mapel aktif", icon: BookOpenCheck },
          { label: "Kelas Aktif", value: classroomCount, note: "Kelas terdaftar", icon: CalendarDays },
        ].map(({ label, value, note, icon: Icon }) => (
          <article key={label} className="rounded-xl border border-[#ece9f8] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#77728e]">{label}</span>
              <span className="rounded-lg bg-[#f0edff] p-2 text-[#512bc6]"><Icon size={17} /></span>
            </div>
            <div className="mt-3 text-2xl font-bold text-[#211452]">{value}</div>
            <div className="mt-1 text-[11px] text-[#89859a]">{note}</div>
          </article>
        ))}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.8fr)]">
        <section className="rounded-xl border border-[#ece9f8] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-[#211452]">Aktivitas Kurikulum</h2>
              <p className="mt-1 text-xs text-[#89859a]">Aktivitas terbaru yang tercatat di sistem</p>
            </div>
            <Link href="/kurikulum/guru" className="text-xs font-semibold text-[#4924c1] hover:underline">
              Lihat semua <ArrowRight className="ml-1 inline" size={14} />
            </Link>
          </div>
          <div className="mt-4 divide-y divide-[#f0eef7]">
            {activities.length ? activities.map((activity) => (
              <div key={activity._id.toString()} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className="mt-0.5 rounded-full bg-[#eeeaff] p-2 text-[#512bc6]"><ClipboardCheck size={16} /></span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#282344]">{activity.type}</p>
                  <p className="mt-1 text-xs leading-5 text-[#77728e]">{activity.message}</p>
                </div>
                <span className="ml-auto shrink-0 text-[10px] text-[#89859a]">
                  {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(activity.createdAt)}
                </span>
              </div>
            )) : (
              <p className="py-6 text-center text-sm text-[#89859a]">Belum ada aktivitas guru yang tercatat.</p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-[#ece9f8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-[#211452]">Rata-rata Nilai per Mapel</h2>
          <p className="mt-1 text-xs text-[#89859a]">Berdasarkan nilai yang sudah diinput</p>
          <div className="mt-5 space-y-4">
            {averageBySubject.length ? averageBySubject.map((item) => (
              <div key={item.name}>
                <div className="mb-1.5 flex justify-between gap-3 text-xs">
                  <span className="truncate text-[#625d76]">{item.name}</span>
                  <span className="font-semibold text-[#282344]">{item.average}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#ece9fa]">
                  <div className="h-full rounded-full bg-[#512bc6]" style={{ width: `${Math.min(item.average, 100)}%` }} />
                </div>
                <p className="mt-1 text-[10px] text-[#89859a]">{item.count} nilai</p>
              </div>
            )) : <p className="py-6 text-center text-sm text-[#89859a]">Belum ada data nilai.</p>}
          </div>
        </section>
      </div>

      <section id="teachers" className="mt-4 scroll-mt-5 rounded-xl border border-[#ece9f8] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-[#211452]">Daftar Guru Aktif</h2>
            <p className="mt-1 text-xs text-[#89859a]">Guru yang terdaftar pada sistem akademik</p>
          </div>
          <span className="rounded-full bg-[#f0edff] px-3 py-1 text-xs font-semibold text-[#4924c1]">
            {teacherCount} guru
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {teacherDirectory.map((teacher) => (
            <article key={teacher._id.toString()} className="flex items-center gap-3 rounded-lg bg-[#f8f7ff] p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e8e1ff] text-xs font-bold text-[#4924c1]">
                {teacher.name.split(" ").map((word: string) => word[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#282344]">{teacher.name}</p>
                <p className="truncate text-xs text-[#77728e]">{teacher.email}</p>
                <p className="mt-0.5 text-[10px] text-[#89859a]">NIP: {teacher.nip ?? "-"}</p>
              </div>
            </article>
          ))}
          {!teacherDirectory.length && (
            <p className="py-5 text-sm text-[#89859a]">Belum ada guru aktif yang terdaftar.</p>
          )}
        </div>
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <section id="grades" className="scroll-mt-5 rounded-xl border border-[#ece9f8] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-[#211452]">Nilai Terbaru</h2>
              <p className="mt-1 text-xs text-[#89859a]">Entri nilai terakhir dari database</p>
            </div>
            <span className="rounded-full bg-[#f0edff] px-3 py-1 text-xs font-semibold text-[#4924c1]">
              {gradeCount.toLocaleString("id-ID")} total
            </span>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[510px] text-left text-xs">
              <thead className="text-[10px] uppercase tracking-wide text-[#89859a]">
                <tr>
                  <th className="pb-2 font-semibold">Siswa</th>
                  <th className="pb-2 font-semibold">Kelas / Mapel</th>
                  <th className="pb-2 text-right font-semibold">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((grade) => (
                  <tr key={grade._id.toString()} className="border-t border-[#f0eef7]">
                    <td className="py-3 font-medium text-[#282344]">{studentNames.get(grade.student.toString()) ?? "Siswa"}</td>
                    <td className="py-3 text-[#77728e]">
                      {classroomNames.get(grade.classroom.toString()) ?? "Kelas"} · {subjectNames.get(grade.subject.toString()) ?? "Mapel"}
                    </td>
                    <td className="py-3 text-right font-bold text-[#4924c1]">{grade.score}</td>
                  </tr>
                ))}
                {!grades.length && (
                  <tr><td colSpan={3} className="py-7 text-center text-[#89859a]">Belum ada nilai yang tersimpan.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section id="schedule" className="scroll-mt-5 rounded-xl border border-[#ece9f8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-[#211452]">Jadwal Akademik</h2>
          <p className="mt-1 text-xs text-[#89859a]">Agenda pelajaran terdekat</p>
          <div className="mt-4 space-y-3">
            {upcomingSchedules.length ? upcomingSchedules.map((schedule) => (
              <div key={schedule._id.toString()} className="flex items-center gap-3 rounded-lg bg-[#f8f7ff] p-3">
                <div className="min-w-12 text-center">
                  <div className="text-[10px] font-semibold text-[#77728e]">{schedule.weekday}</div>
                  <div className="mt-1 text-xs font-bold text-[#4924c1]">{schedule.startTime}</div>
                </div>
                <div className="min-w-0 border-l border-[#dfd9f4] pl-3">
                  <div className="truncate text-xs font-semibold text-[#282344]">{subjectNames.get(schedule.subject.toString()) ?? "Mata pelajaran"}</div>
                  <div className="mt-1 truncate text-[10px] text-[#77728e]">
                    {classroomNames.get(schedule.classroom.toString()) ?? "Kelas"} · {teacherNames.get(schedule.teacher.toString()) ?? "Guru"}
                  </div>
                </div>
              </div>
            )) : <p className="py-6 text-center text-sm text-[#89859a]">Belum ada jadwal akademik.</p>}
          </div>
        </section>
      </div>
    </>
  );
}
