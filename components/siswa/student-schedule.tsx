"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Mail,
  MapPin,
  Printer,
  Radio,
  ShieldCheck,
  UserRound,
} from "lucide-react";

type ScheduleEntry = {
  id: string;
  weekday: string;
  startTime: string;
  endTime: string;
  subject: string;
  teacher: string;
  teacherEmail: string;
  classroom: string;
};

type WeekDate = {
  weekday: string;
  date: string;
  dateLabel: string;
};

export interface StudentScheduleData {
  student: string;
  classroom: string;
  academicYear: string;
  today: string;
  todayDate: string;
  currentTime: string;
  weekdays: string[];
  weekDates: WeekDate[];
  attendanceRate: number | null;
  schedules: ScheduleEntry[];
}

function escapeCalendarText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatCalendarDate(value: Date) {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function downloadCalendar(data: StudentScheduleData) {
  const dateByWeekday = new Map(data.weekDates.map((item) => [item.weekday, item.date]));
  const stamp = formatCalendarDate(new Date());
  const now = new Date();
  const events: string[] = [];

  for (let week = 0; week < 8; week += 1) {
    for (const schedule of data.schedules) {
      const baseDate = dateByWeekday.get(schedule.weekday);
      if (!baseDate) continue;

      const eventDate = new Date(`${baseDate}T00:00:00Z`);
      eventDate.setUTCDate(eventDate.getUTCDate() + week * 7);
      const eventDay = eventDate.toISOString().slice(0, 10);
      const start = new Date(`${eventDay}T${schedule.startTime}:00+07:00`);
      const end = new Date(`${eventDay}T${schedule.endTime}:00+07:00`);
      if (start < now) continue;
      events.push(
        [
          "BEGIN:VEVENT",
          `UID:${schedule.id}-${eventDay}@citralearn.local`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${formatCalendarDate(start)}`,
          `DTEND:${formatCalendarDate(end)}`,
          `SUMMARY:${escapeCalendarText(schedule.subject)}`,
          `DESCRIPTION:${escapeCalendarText(`${schedule.teacher} · ${data.classroom}`)}`,
          `LOCATION:${escapeCalendarText(data.classroom)}`,
          "END:VEVENT",
        ].join("\r\n"),
      );
    }
  }

  const calendar = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CitraLearn//Jadwal Siswa//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "jadwal-citralearn.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatLongDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00Z`));
}

function durationInMinutes(startTime: string, endTime: string) {
  const [startHour = 0, startMinute = 0] = startTime.split(":").map(Number);
  const [endHour = 0, endMinute = 0] = endTime.split(":").map(Number);
  return endHour * 60 + endMinute - (startHour * 60 + startMinute);
}

export function StudentSchedule({ data }: { data: StudentScheduleData }) {
  const [view, setView] = useState<"week" | "day">("week");
  const [selectedDay, setSelectedDay] = useState(data.today);
  const [subjectFilter, setSubjectFilter] = useState("Semua Mata Pelajaran");
  const subjects = [...new Set(data.schedules.map((schedule) => schedule.subject))].sort();
  const selectedDaySchedule = useMemo(
    () =>
      data.schedules.filter(
        (schedule) =>
          schedule.weekday === selectedDay &&
          (subjectFilter === "Semua Mata Pelajaran" || schedule.subject === subjectFilter),
      ),
    [data.schedules, selectedDay, subjectFilter],
  );
  const todaySchedule = data.schedules.filter((schedule) => schedule.weekday === data.today);
  const activeSchedule =
    todaySchedule.find(
      (schedule) =>
        schedule.startTime <= data.currentTime && schedule.endTime > data.currentTime,
    ) ?? todaySchedule.find((schedule) => schedule.startTime > data.currentTime);
  const isLive = Boolean(
    activeSchedule &&
      activeSchedule.startTime <= data.currentTime &&
      activeSchedule.endTime > data.currentTime,
  );
  const durationToday = todaySchedule.reduce(
    (total, schedule) => total + durationInMinutes(schedule.startTime, schedule.endTime),
    0,
  );
  const contacts = [
    ...new Map(
      data.schedules
        .filter((schedule) => schedule.teacherEmail)
        .map((schedule) => [
          schedule.teacherEmail,
          { name: schedule.teacher, email: schedule.teacherEmail },
        ]),
    ).values(),
  ];

  return (
    <div className="mx-auto max-w-[1500px] space-y-4">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#72788a]">
            Portal Vokasi Siswa <span className="px-1 text-[#a2a4b2]">›</span>
            <span className="text-[#08745a]">Jadwal Pelajaran &amp; Praktikum Lab</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#173c35] sm:text-3xl">
              Jadwal Pelajaran &amp; Praktikum Lab
            </h1>
            <span className="rounded-full bg-[#dff6e9] px-2.5 py-1 text-[10px] font-bold text-[#08734f]">
              ● Kelas {data.classroom}
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-5 text-[#70788a]">
            Jadwal resmi kegiatan belajar mengajar dan sesi intensif praktikum laboratorium kejuruan kelas {data.classroom}.
          </p>
          <p className="mt-2 text-[10px] font-semibold text-[#08745a]">
            Semester {data.academicYear}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#e5e7ee] bg-white px-3 py-2.5 text-xs font-semibold text-[#344153] hover:bg-[#f8f9fc]"
          >
            <Printer size={15} /> Cetak / Simpan PDF
          </button>
          <button
            type="button"
            onClick={() => downloadCalendar(data)}
            disabled={!data.schedules.length}
            className="inline-flex items-center gap-2 rounded-lg bg-[#075640] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#064a37] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={15} /> Ekspor Kalender
          </button>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan jadwal">
        <SummaryCard
          label="Sesi Hari Ini"
          value={`${todaySchedule.length} Sesi Aktif`}
          detail={`${data.today} · ${formatLongDate(data.todayDate)}`}
          icon={<Clock3 size={18} />}
          color="text-[#08745a] bg-[#e6f8ef]"
        />
        <SummaryCard
          label="Jam Terjadwal Hari Ini"
          value={`${(durationToday / 60).toFixed(1)} Jam`}
          detail={`${todaySchedule.length} sesi pelajaran / praktik`}
          icon={<CalendarDays size={18} />}
          color="text-[#16916d] bg-[#e2fbf0]"
        />
        <SummaryCard
          label="Presensi Kejuruan"
          value={data.attendanceRate === null ? "—" : `${data.attendanceRate}%`}
          detail={data.attendanceRate === null ? "Belum ada data absensi" : "Dari absensi kelas tercatat"}
          icon={<CheckCircle2 size={18} />}
          color="text-[#4d5794] bg-[#edf0ff]"
        />
        <SummaryCard
          label="Sesi Minggu Ini"
          value={data.schedules.length}
          detail="Pelajaran terjadwal di kelasmu"
          icon={<ShieldCheck size={18} />}
          color="text-[#a45a22] bg-[#fff1e5]"
        />
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(290px,0.8fr)]">
        <section className="overflow-hidden rounded-2xl border border-[#e8e9f0] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-[#eceef3] p-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1 rounded-lg bg-[#f0f1fc] p-1">
              <button
                type="button"
                onClick={() => setView("week")}
                className={`rounded-md px-3 py-2 text-[11px] font-semibold ${
                  view === "week" ? "bg-[#075640] text-white" : "text-[#51576d]"
                }`}
              >
                ▥ Tampilan Mingguan
              </button>
              <button
                type="button"
                onClick={() => setView("day")}
                className={`rounded-md px-3 py-2 text-[11px] font-semibold ${
                  view === "day" ? "bg-[#075640] text-white" : "text-[#51576d]"
                }`}
              >
                ☷ Daftar Harian
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {data.weekdays.map((day) => {
                const date = data.weekDates.find((item) => item.weekday === day);
                const isToday = day === data.today;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setSelectedDay(day);
                      setView("day");
                    }}
                    className={`rounded-md px-2.5 py-2 text-[10px] font-semibold ${
                      selectedDay === day && view === "day"
                        ? "bg-[#07805e] text-white"
                        : isToday
                          ? "bg-[#e3f7ec] text-[#08734f]"
                          : "text-[#60687a] hover:bg-[#f2f4f8]"
                    }`}
                    aria-label={`${day} ${date?.dateLabel ?? ""}`}
                  >
                    {day.slice(0, 3)}
                    {isToday ? " •" : ""}
                  </button>
                );
              })}
              <label className="ml-1">
                <span className="sr-only">Filter mata pelajaran</span>
                <select
                  value={subjectFilter}
                  onChange={(event) => setSubjectFilter(event.target.value)}
                  className="h-8 max-w-36 rounded-md border border-[#e4e6ed] bg-white px-2 text-[10px]"
                >
                  <option>Semua Mata Pelajaran</option>
                  {subjects.map((subject) => <option key={subject}>{subject}</option>)}
                </select>
              </label>
            </div>
          </div>

          {view === "day" ? (
            <div className="p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-[#273347]">{selectedDay}</h2>
                  <p className="mt-1 text-xs text-[#798091]">
                    {formatLongDate(data.weekDates.find((item) => item.weekday === selectedDay)?.date ?? data.todayDate)}
                  </p>
                </div>
                <span className="rounded-full bg-[#edf0ff] px-2.5 py-1 text-[10px] font-semibold text-[#4c598b]">
                  {selectedDaySchedule.length} sesi
                </span>
              </div>
              <ScheduleList
                schedules={selectedDaySchedule}
                activeScheduleId={selectedDay === data.today && isLive ? activeSchedule?.id : undefined}
              />
            </div>
          ) : (
            <div className="space-y-3 p-3 sm:p-4">
              {data.weekdays.map((day) => {
                const date = data.weekDates.find((item) => item.weekday === day);
                const daySchedules = data.schedules.filter(
                  (schedule) =>
                    schedule.weekday === day &&
                    (subjectFilter === "Semua Mata Pelajaran" || schedule.subject === subjectFilter),
                );
                return (
                  <section
                    key={day}
                    className={`rounded-xl border p-3 ${
                      day === data.today
                        ? "border-[#9ccdb5] bg-[#fbfefc]"
                        : "border-[#eceef3] bg-white"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                          day === data.today ? "bg-[#075640] text-white" : "bg-[#eef0ff] text-[#48558c]"
                        }`}>
                          {date?.dateLabel ?? ""}
                        </span>
                        <h2 className="text-sm font-bold text-[#273347]">{day}</h2>
                        {day === data.today ? (
                          <span className="rounded-full bg-[#e0f6e9] px-2 py-0.5 text-[9px] font-bold text-[#08734f]">
                            HARI INI
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[10px] text-[#788091]">{daySchedules.length} sesi</span>
                    </div>
                    <ScheduleList
                      schedules={daySchedules}
                      activeScheduleId={day === data.today && isLive ? activeSchedule?.id : undefined}
                    />
                  </section>
                );
              })}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#273347]">
                <CalendarDays size={16} className="text-[#07805e]" /> Detail Praktik Hari Ini
              </h2>
              <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${
                isLive ? "bg-[#dff7e9] text-[#08734f]" : "bg-[#eef0f6] text-[#5b6374]"
              }`}>
                {isLive ? "Berlangsung" : activeSchedule ? "Sesi Berikutnya" : "Tidak Ada Sesi"}
              </span>
            </div>
            {activeSchedule ? (
              <>
                <div className="mt-3 rounded-xl bg-[#075640] p-3.5 text-white">
                  <p className="flex items-center justify-between gap-2 text-[10px] text-white/75">
                    <span>{isLive ? "STATUS SESI SAAT INI" : "JADWAL SESI BERIKUTNYA"}</span>
                    {isLive ? <Radio size={13} className="animate-pulse" /> : <Clock3 size={13} />}
                  </p>
                  <p className="mt-2 text-sm font-bold">{activeSchedule.subject}</p>
                  <p className="mt-1 text-[10px] text-white/75">{activeSchedule.teacher}</p>
                  <p className="mt-3 text-xs font-semibold">
                    {activeSchedule.startTime} – {activeSchedule.endTime} WIB
                  </p>
                </div>
                <p className="mt-3 flex items-center gap-2 text-xs text-[#555e6f]">
                  <MapPin size={14} className="text-[#07805e]" /> Kelas {activeSchedule.classroom}
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-lg bg-[#f5f6fa] p-3 text-xs leading-5 text-[#71798a]">
                Tidak ada jadwal tersisa untuk hari ini. Lihat jadwal mingguan untuk sesi berikutnya.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#273347]">
              <ShieldCheck size={16} className="text-[#07805e]" /> Persiapan Praktikum
            </h2>
            <ul className="mt-3 space-y-2.5 text-[11px] leading-4 text-[#596273]">
              {[
                "Periksa kembali jadwal dan ruang kelas sebelum sesi dimulai.",
                "Bawa perlengkapan belajar sesuai instruksi guru pengampu.",
                "Ikuti aturan keselamatan dan tata tertib laboratorium.",
                "Laporkan kendala perangkat kepada guru atau petugas lab.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#148364]" />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#273347]">
              <UserRound size={16} className="text-[#07805e]" /> Guru Pengampu
            </h2>
            {contacts.length ? (
              <div className="mt-3 space-y-2">
                {contacts.map((contact) => (
                  <div key={contact.email} className="flex items-center justify-between gap-3 rounded-lg bg-[#f2f3fc] p-2.5">
                    <span className="min-w-0 truncate text-xs font-semibold text-[#3e475b]">{contact.name}</span>
                    <a
                      href={`mailto:${contact.email}`}
                      aria-label={`Email ${contact.name}`}
                      className="shrink-0 rounded-md bg-white p-2 text-[#08745a] hover:bg-[#e6f8ef]"
                    >
                      <Mail size={14} />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#788091]">Kontak pengajar belum tersedia.</p>
            )}
          </section>
        </aside>
      </div>

      <footer className="flex items-center justify-between gap-4 rounded-xl bg-[#064b3c] p-4 text-white">
        <div>
          <p className="text-xs font-semibold text-[#9be9c3]">CitraLearn · {data.student}</p>
          <p className="mt-1 text-[11px] text-white/75">Jadwal kelas {data.classroom}</p>
        </div>
        <p className="hidden text-xs text-white/70 sm:block">{data.academicYear}</p>
      </footer>
    </div>
  );
}

function ScheduleList({
  schedules,
  activeScheduleId,
}: {
  schedules: ScheduleEntry[];
  activeScheduleId?: string;
}) {
  if (!schedules.length) {
    return (
      <p className="rounded-lg bg-[#f7f8fb] px-3 py-4 text-xs text-[#788091]">
        Tidak ada jadwal pada hari ini.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {schedules.map((schedule, index) => {
        const active = schedule.id === activeScheduleId;
        return (
          <article
            key={schedule.id}
            className={`rounded-xl border p-3 ${
              active
                ? "border-[#75b99a] bg-[#eaf9f1]"
                : "border-transparent bg-[#f4f5fc]"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  active ? "bg-[#d5f3e3] text-[#08734f]" : "bg-white text-[#576184]"
                }`}>
                  {active ? <Radio size={14} /> : <span className="text-[10px] font-bold">{index + 1}</span>}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-bold text-[#2c374b]">{schedule.subject}</h3>
                    {active ? (
                      <span className="rounded-full bg-[#c9f1dc] px-2 py-0.5 text-[8px] font-bold text-[#08734f]">
                        BERLANGSUNG
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[10px] text-[#697283]">{schedule.teacher}</p>
                  <p className="mt-1 flex items-center gap-1 text-[9px] text-[#7b8290]">
                    <MapPin size={11} /> Kelas {schedule.classroom}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-md bg-white px-2 py-1 text-[9px] font-semibold text-[#505a73]">
                {schedule.startTime} – {schedule.endTime}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <article className="rounded-xl border border-[#e8e9f0] bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#73798a]">{label}</p>
          <p className="mt-1 truncate text-xl font-bold text-[#222b3c]">{value}</p>
        </div>
        <span className={`rounded-lg p-2 ${color}`}>{icon}</span>
      </div>
      <p className="mt-2 text-[10px] text-[#808697]">{detail}</p>
    </article>
  );
}
