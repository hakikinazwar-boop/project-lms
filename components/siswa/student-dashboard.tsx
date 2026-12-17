import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  GraduationCap,
  Medal,
  UserRound,
} from "lucide-react";

export interface StudentDashboardData {
  student: string;
  nisn: string;
  classroom: string;
  academicYear: string;
  weekday: string;
  date: string;
  stats: {
    subjects: number;
    pendingTasks: number;
    attendanceRate: number | null;
    averageGrade: number | null;
  };
  tasks: Array<{
    id: string;
    title: string;
    subject: string;
    dueAt: string;
    status: string;
    overdue: boolean;
  }>;
  schedule: Array<{
    id: string;
    weekday: string;
    startTime: string;
    endTime: string;
    subject: string;
    teacher: string;
  }>;
  materials: Array<{
    id: string;
    title: string;
    subject: string;
    fileType: string;
    fileUrl: string;
  }>;
  grades: Array<{
    id: string;
    title: string;
    subject: string;
    type: string;
    score: number;
    assessedAt: string;
  }>;
  hasClassroom: boolean;
}

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

export function StudentDashboard({ data }: { data: StudentDashboardData }) {
  const todaysSchedule = data.schedule.filter(
    (item) => item.weekday.toLowerCase() === data.weekday.toLowerCase(),
  );

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#064b3c] to-[#138365] p-5 text-white shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <div className="mb-3 flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-white/15 px-3 py-1">
                ● Status: {data.hasClassroom ? "Siswa Aktif" : "Kelas belum ditetapkan"}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1">Kelas {data.classroom}</span>
              {data.nisn ? <span className="rounded-full bg-white/15 px-3 py-1">NISN: {data.nisn}</span> : null}
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Selamat Datang Kembali, {data.student}! 👋
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-white/85">
              Pantau materi belajar, tugas, jadwal, dan perkembangan akademikmu dalam satu tempat.
            </p>
            <p className="mt-3 text-xs text-white/75">{data.date} · {data.academicYear}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Link
              href="/siswa/jadwal"
              className="flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-[#075640] hover:bg-[#eaf7f1]"
            >
              <CalendarDays size={16} /> Jadwal Hari Ini
            </Link>
            <Link
              href="/siswa/tugas"
              className="flex items-center gap-2 rounded-lg bg-[#412000] px-4 py-3 text-sm font-semibold text-white hover:bg-[#57300b]"
            >
              <ClipboardList size={16} /> Tugas
            </Link>
          </div>
        </div>
      </section>

      {!data.hasClassroom ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Akunmu belum ditempatkan di kelas aktif. Hubungi Admin sekolah agar jadwal dan materi kelas dapat ditampilkan.
        </section>
      ) : null}

      <section aria-label="Ringkasan akademik" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Mata Pelajaran"
          value={data.stats.subjects.toString()}
          detail="Pelajaran di kelasmu"
          icon={<BookOpen size={18} />}
          color="text-[#08745a] bg-[#e6f8ef]"
        />
        <StatCard
          title="Tugas Tertunda"
          value={data.stats.pendingTasks.toString()}
          detail="Tugas aktif yang belum selesai"
          icon={<ClipboardList size={18} />}
          color="text-[#c73737] bg-[#fff0ef]"
        />
        <StatCard
          title="Tingkat Kehadiran"
          value={data.stats.attendanceRate === null ? "—" : `${data.stats.attendanceRate}%`}
          detail={data.stats.attendanceRate === null ? "Belum ada data absensi" : "Berdasarkan catatan absensi"}
          icon={<UserRound size={18} />}
          color="text-[#0d9271] bg-[#e4fbf2]"
        />
        <StatCard
          title="Rata-rata Nilai"
          value={data.stats.averageGrade === null ? "—" : data.stats.averageGrade.toFixed(1)}
          detail={data.stats.averageGrade === null ? "Nilai belum tersedia" : "Dari seluruh nilai tercatat"}
          icon={<Medal size={18} />}
          color="text-[#4d52a3] bg-[#eeeeff]"
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.8fr)]">
        <section id="tugas" className="scroll-mt-5 rounded-2xl border border-[#e9ebf2] bg-white p-4 sm:p-5">
          <SectionHeading
            icon={<ClipboardList size={17} />}
            title="Tugas Mendatang & Praktik"
            subtitle="Pantau tenggat dan status pengerjaan tugas."
          />
          {data.tasks.length ? (
            <div className="mt-4 space-y-3">
              {data.tasks.map((task) => (
                <article key={task.id} className="rounded-xl border border-[#eceef4] bg-[#fafaff] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#e9efff] px-2.5 py-1 text-[11px] font-semibold text-[#45558b]">
                      {task.subject}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      task.overdue ? "bg-[#fff0ec] text-[#b34126]" : "bg-[#eaf8f1] text-[#08745a]"
                    }`}>
                      {task.overdue ? "Terlambat" : task.status}
                    </span>
                  </div>
                  <h3 className="mt-3 font-semibold text-[#222b37]">{task.title}</h3>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[#6d7582]">
                    <Clock3 size={14} /> Tenggat {dateTime(task.dueAt)}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState text="Belum ada tugas aktif untuk kelasmu." />
          )}
        </section>

        <section id="jadwal" className="scroll-mt-5 rounded-2xl border border-[#e9ebf2] bg-white p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <SectionHeading
              icon={<CalendarDays size={17} />}
              title="Jadwal Hari Ini"
              subtitle={`${data.weekday}, ${data.date}`}
            />
            <Link
              href="/siswa/jadwal"
              className="shrink-0 rounded-lg bg-[#edf6f1] px-3 py-2 text-xs font-semibold text-[#08745a] hover:bg-[#e1f1e8]"
            >
              Jadwal Lengkap
            </Link>
          </div>
          {todaysSchedule.length ? (
            <div className="mt-4 space-y-3">
              {todaysSchedule.map((item) => (
                <article key={item.id} className="rounded-xl bg-[#eafaf2] p-3.5">
                  <p className="text-xs font-semibold text-[#08745a]">
                    {item.startTime} – {item.endTime}
                  </p>
                  <h3 className="mt-1.5 text-sm font-semibold text-[#263b34]">{item.subject}</h3>
                  <p className="mt-1 text-xs text-[#60736c]">{item.teacher}</p>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState text="Tidak ada jadwal kelas untuk hari ini." />
          )}
          {data.schedule.length ? (
            <p className="mt-4 text-xs text-[#7b8390]">
              {data.schedule.length} jadwal tersedia dalam pekan ini.
            </p>
          ) : null}
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section id="materi" className="scroll-mt-5 rounded-2xl border border-[#e9ebf2] bg-white p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <SectionHeading
              icon={<BookOpen size={17} />}
              title="Materi Belajar"
              subtitle="Materi aktif yang tersedia untukmu."
            />
            <Link
              href="/siswa/materi"
              className="shrink-0 rounded-lg bg-[#edf6f1] px-3 py-2 text-xs font-semibold text-[#08745a] hover:bg-[#e1f1e8]"
            >
              Semua Materi
            </Link>
          </div>
          {data.materials.length ? (
            <div className="mt-4 divide-y divide-[#edf0f4]">
              {data.materials.map((material) => (
                <div key={material.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 rounded-lg bg-[#edf6f1] p-2 text-[#08745a]"><FileText size={16} /></span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#293542]">{material.title}</p>
                      <p className="mt-1 text-xs text-[#7a8390]">{material.subject} · {material.fileType}</p>
                    </div>
                  </div>
                  <a
                    href={material.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg border border-[#dbe8e0] px-3 py-2 text-xs font-semibold text-[#08745a] hover:bg-[#f1faf5]"
                  >
                    Buka <ArrowRight size={13} className="ml-1 inline" />
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState text="Belum ada materi aktif untuk kelasmu." />
          )}
        </section>

        <section id="nilai" className="scroll-mt-5 rounded-2xl border border-[#e9ebf2] bg-white p-4 sm:p-5">
          <SectionHeading
            icon={<Medal size={17} />}
            title="Transkrip Nilai"
            subtitle="Hasil penilaian terbaru dari guru."
          />
          {data.grades.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[430px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-[#7b8390]">
                  <tr>
                    <th className="pb-2 pr-3 font-semibold">Penilaian</th>
                    <th className="pb-2 pr-3 font-semibold">Mata Pelajaran</th>
                    <th className="pb-2 text-right font-semibold">Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  {data.grades.map((grade) => (
                    <tr key={grade.id} className="border-t border-[#edf0f4]">
                      <td className="py-3 pr-3">
                        <p className="font-medium text-[#293542]">{grade.title}</p>
                        <p className="mt-1 text-xs text-[#818995]">{grade.type}</p>
                      </td>
                      <td className="py-3 pr-3 text-[#5e6875]">{grade.subject}</td>
                      <td className="py-3 text-right font-bold text-[#08745a]">{grade.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState text="Nilai akan muncul di sini setelah guru melakukan penilaian." />
          )}
        </section>
      </div>

      <footer className="flex items-center justify-between gap-4 rounded-2xl bg-[#064b3c] p-5 text-white">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#91e2bf]">
            <CheckCircle2 size={15} /> SMK Bisa Hebat
          </p>
          <p className="mt-2 text-sm font-medium">Terus belajar, berkarya, dan raih prestasi terbaikmu.</p>
          <p className="mt-1 text-xs text-white/70">SMK Citra Negara · Depok</p>
        </div>
        <GraduationCap size={35} className="shrink-0 text-[#9be9c3]" />
      </footer>
    </div>
  );
}

function StatCard({
  title,
  value,
  detail,
  icon,
  color,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <article className="rounded-xl border border-[#e9ebf2] bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#77808b]">{title}</p>
          <p className="mt-1 text-2xl font-bold text-[#1e2936]">{value}</p>
        </div>
        <span className={`rounded-lg p-2 ${color}`}>{icon}</span>
      </div>
      <p className="mt-2 text-[11px] text-[#7a8390]">{detail}</p>
    </article>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-[#08745a]">{icon}</span>
      <div>
        <h2 className="font-semibold text-[#25313e]">{title}</h2>
        <p className="mt-1 text-xs text-[#7b8390]">{subtitle}</p>
      </div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#f7f8fb] px-3 py-4 text-sm text-[#7b8390]">
      <GraduationCap size={16} />
      {text}
    </div>
  );
}
