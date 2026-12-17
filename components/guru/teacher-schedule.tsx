"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock3,
  LayoutDashboard,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";

type ScheduleItem = {
  id: string;
  weekday: "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu";
  startTime: string;
  endTime: string;
  classroom: string;
  subject: string;
  category: string;
};

export type TeacherScheduleData = {
  teacher: string;
  nip: string;
  schedules: ScheduleItem[];
};

const weekdays: ScheduleItem["weekday"][] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const navigation = [
  { href: "/guru", label: "Dashboard", icon: LayoutDashboard },
  { href: "/guru/kelolakelas", label: "Kelas Mengajar", icon: Users },
  { href: "/guru/materitugas", label: "Materi & Tugas", icon: BookOpen },
  { href: "/guru/asesmen", label: "Kuis & Ujian", icon: ClipboardList },
  { href: "/guru/penilaian", label: "Penilaian", icon: CalendarDays },
  { href: "/guru/jadwal", label: "Jadwal Mengajar", icon: CalendarDays },
];

function dateForWeekday(weekday: ScheduleItem["weekday"]) {
  const today = new Date();
  const mondayOffset = (today.getDay() + 6) % 7;
  const monday = new Date(today);
  monday.setDate(today.getDate() - mondayOffset);
  const index = weekdays.indexOf(weekday);
  monday.setDate(monday.getDate() + index);
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short" }).format(monday);
}

export function TeacherSchedule({ data }: { data: TeacherScheduleData }) {
  const pathname = usePathname();
  const [tab, setTab] = useState<"minggu" | "bulan">("minggu");
  const [search, setSearch] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [category, setCategory] = useState("Semua");

  const categories = [...new Set(data.schedules.map((item) => item.category))];
  const filtered = useMemo(
    () =>
      data.schedules.filter(
        (item) =>
          (category === "Semua" || item.category === category)
          && `${item.subject} ${item.classroom} ${item.category}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [category, data.schedules, search],
  );

  return (
    <main className="min-h-screen bg-[#faf8ff] text-[#292733]">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-[#ece8f3] bg-white lg:flex">
          <div className="flex items-center gap-3 border-b border-[#f0edf5] px-5 py-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#e7d96f] bg-[#f7f5dc] text-xs font-black text-[#493381]">SMK</div>
            <div><p className="text-sm font-black leading-tight text-[#493381]">SMK Citra Negara</p><p className="text-xs text-[#77727f]">Portal Guru</p></div>
          </div>
          <nav className="flex-1 space-y-1 px-3 py-4">
            {navigation.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${pathname === href ? "bg-[#493381] text-white" : "text-[#55515d] hover:bg-[#f4f1fb]"}`}>
                <Icon size={18} />{label}
              </Link>
            ))}
          </nav>
          <div className="border-t border-[#f0edf5] px-3 py-3">
            <SignOutButton className="w-full rounded-xl px-3 py-3 text-left text-sm font-medium text-[#d34f4f] hover:bg-red-50" />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="relative min-h-[132px] overflow-hidden bg-[#49317b] px-5 py-8 text-white sm:px-8">
            <div className="absolute right-0 top-0 h-full w-[42%] rounded-bl-[60%] bg-[#5d48a3]/50" />
            <div className="relative"><h1 className="text-3xl font-black sm:text-4xl">Jadwal Mengajar</h1><p className="mt-2 text-sm text-white/80">Kelola waktu dan kelas Anda dengan presisi.</p></div>
          </header>

          <div className="relative z-10 mx-auto max-w-[1260px] px-4 pb-10 sm:px-8">
            <section className="-mt-10 mb-6 grid items-center gap-3 rounded-2xl border border-[#ece8f3] bg-white p-4 shadow-[0_12px_30px_rgba(66,52,105,0.10)] md:grid-cols-[max-content_1fr]">
              <div className="flex rounded-lg bg-[#f1edf7] p-1">
                <button type="button" onClick={() => setTab("minggu")} className={`rounded-md px-4 py-2 text-xs font-semibold ${tab === "minggu" ? "bg-white text-[#493381] shadow-sm" : "text-[#625d6b]"}`}>Minggu Ini</button>
                <button type="button" onClick={() => setTab("bulan")} className={`rounded-md px-4 py-2 text-xs font-semibold ${tab === "bulan" ? "bg-white text-[#493381] shadow-sm" : "text-[#625d6b]"}`}>Bulan Ini</button>
              </div>
              <div className="flex gap-3 md:justify-end">
                <label className="relative min-w-0 flex-1 md:max-w-md">
                  <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#77727f]" />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari kelas atau mapel..." className="h-11 w-full rounded-lg border border-[#ded8e8] pl-10 pr-3 text-sm" />
                </label>
                <div className="relative">
                  <button type="button" onClick={() => setFilterOpen((open) => !open)} className="flex h-11 items-center gap-2 rounded-lg border border-[#ded8e8] px-3 text-sm"><SlidersHorizontal size={16} />Filter</button>
                  {filterOpen ? (
                    <div className="absolute right-0 top-12 z-20 w-48 rounded-xl border border-[#ece8f3] bg-white p-2 shadow-xl">
                      {["Semua", ...categories].map((value) => (
                        <button key={value} type="button" onClick={() => { setCategory(value); setFilterOpen(false); }} className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${category === value ? "bg-[#eee8fb] text-[#493381]" : "hover:bg-[#f7f4fd]"}`}>{value}</button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="space-y-5">
              {weekdays.map((weekday) => {
                const items = filtered.filter((item) => item.weekday === weekday).sort((a, b) => a.startTime.localeCompare(b.startTime));
                return (
                  <div key={weekday}>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-[#493381]">{weekday} <span className="text-sm font-normal text-[#77727f]">{dateForWeekday(weekday)}</span></h2>
                    {items.length ? (
                      <div className="space-y-3">
                        {items.map((item) => (
                          <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e5e0ef] bg-[#eae6f8] px-5 py-4">
                            <div><h3 className="font-bold">{item.subject}</h3><p className="mt-2 flex items-center gap-1.5 text-xs text-[#625d6b]"><Clock3 size={14} />{item.startTime} - {item.endTime}</p></div>
                            <div className="flex items-center gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs font-medium">{item.classroom}</span><span className="text-xs text-[#625d6b]">{item.category}</span></div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-[#ece8f3] bg-white py-7 text-center text-xs text-[#77727f]">Belum ada jadwal</div>
                    )}
                  </div>
                );
              })}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
