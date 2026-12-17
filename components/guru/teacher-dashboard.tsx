"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckCheck,
  ClipboardCheck,
  Clock3,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import type { MaterialFileType } from "@/models";

type MaterialRow = {
  id: string;
  title: string;
  fileType: MaterialFileType;
  fileUrl: string;
  subject: string;
  classroom: string;
  createdAt: string;
};

export type TeacherDashboardData = {
  teacher: string;
  nip: string;
  stats: { materials: number; tasks: number; pendingGrades: number; classes: number; students: number };
  materials: MaterialRow[];
  tasks: { id: string; title: string; subject: string; classroom: string; dueAt: string }[];
  schedule: {
    id: string;
    weekday: string;
    startTime: string;
    endTime: string;
    subject: string;
    classroom: string;
  }[];
  pendingSubmissions: {
    id: string;
    student: string;
    task: string;
    classroom: string;
    submittedAt: string;
  }[];
  activities: { id: string; type: string; message: string; createdAt: string }[];
  assignmentOptions: {
    classroomId: string;
    classroom: string;
    subjectId: string;
    subject: string;
  }[];
  weekday: string;
};

const navigation = [
  { href: "/guru", label: "Dashboard", icon: LayoutDashboard },
  { href: "/guru/kelolakelas", label: "Kelas Mengajar", icon: Users },
  { href: "/guru/materitugas", label: "Materi & Tugas", icon: BookOpen },
  { href: "/guru/asesmen", label: "Kuis & Ujian", icon: ClipboardCheck },
  { href: "/guru/penilaian", label: "Penilaian", icon: ClipboardCheck },
  { href: "/guru/jadwal", label: "Jadwal Mengajar", icon: CalendarDays },
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(
    new Date(value),
  );
}

export function TeacherDashboard({ data }: { data: TeacherDashboardData }) {
  const router = useRouter();
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  const [showMaterialForm, setShowMaterialForm] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(
    data.assignmentOptions[0]
      ? `${data.assignmentOptions[0].classroomId}:${data.assignmentOptions[0].subjectId}`
      : "",
  );
  const visibleMaterials = data.materials.filter((material) =>
    `${material.title} ${material.subject} ${material.classroom}`.toLowerCase().includes(search.toLowerCase()),
  );

  async function createMaterial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const assignment = data.assignmentOptions.find(
      (item) => `${item.classroomId}:${item.subjectId}` === selectedAssignment,
    );
    if (!assignment) {
      setMessage("Belum ada kelas dan mata pelajaran yang ditugaskan kepada Anda.");
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch("/api/Guru/materi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.get("title"),
          description: formData.get("description"),
          classroom: assignment.classroomId,
          subject: assignment.subjectId,
          fileType: formData.get("fileType"),
          fileUrl: formData.get("fileUrl"),
        }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setMessage(result.message ?? "Materi gagal disimpan.");
        return;
      }

      setMessage(result.message ?? "Materi berhasil ditambahkan.");
      setShowMaterialForm(false);
      router.refresh();
    } catch (error) {
      console.error("Gagal menghubungi server untuk menyimpan materi:", error);
      setMessage("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#faf8ff] text-[#292733]">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-[#ece8f3] bg-white lg:flex">
          <div className="flex items-center gap-3 border-b border-[#f0edf5] px-5 py-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#e7d96f] bg-[#f7f5dc] text-xs font-black text-[#493381]">
              SMK
            </div>
            <div>
              <p className="text-lg font-black leading-tight text-[#493381]">SMK Citra Negara</p>
              <p className="text-xs text-[#77727f]">Portal Guru</p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4">
            {navigation.map(({ href, label, icon: Icon }) => {
              const isActive = href === "/guru"
                ? pathname === href
                : !href.includes("#") && pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-[#493381] text-white shadow-[0_8px_18px_rgba(73,51,129,0.2)]"
                      : "text-[#55515d] hover:bg-[#f4f1fb]"
                  }`}
                >
                  <Icon size={18} />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[#f0edf5] px-3 py-3">
            <SignOutButton className="w-full rounded-xl px-3 py-3 text-left text-sm font-medium text-[#d34f4f] hover:bg-red-50" />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 flex min-h-[72px] items-center justify-between gap-4 border-b border-[#ece8f3] bg-white/95 px-5 backdrop-blur sm:px-8">
            <div className="min-w-0">
              <p className="truncate text-sm text-[#77727f]">Dashboard / Ringkasan Aktivitas</p>
            </div>
            <div className="flex items-center gap-3">
              <label className="relative hidden w-64 md:block">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#77727f]" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari materi..."
                  className="h-10 w-full rounded-full border border-[#ece8f3] bg-[#faf8ff] pl-9 pr-4 text-sm outline-none focus:border-[#7661ac]"
                />
              </label>
              <button type="button" aria-label="Notifikasi" className="rounded-full p-2 text-[#55515d] hover:bg-[#f4f1fb]">
                <Bell size={19} />
              </button>
              <div className="hidden items-center gap-2 sm:flex">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eee8fb] text-sm font-bold text-[#493381]">
                  {data.teacher.slice(0, 2).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="max-w-40 truncate text-sm font-semibold">{data.teacher}</p>
                  <p className="text-xs text-[#77727f]">{data.nip || "Guru"}</p>
                </div>
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#493381]">PORTAL GURU · SMK CITRA NEGARA</p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                  Halo, {data.teacher.split(" ")[0]} 👋
                </h1>
                <p className="mt-2 text-sm text-[#77727f]">Berikut ringkasan aktivitas mengajar Anda.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowMaterialForm((visible) => !visible)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#493381] px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(73,51,129,0.2)] hover:bg-[#3f2a74]"
              >
                {showMaterialForm ? <X size={18} /> : <Plus size={18} />}
                {showMaterialForm ? "Tutup Form" : "Tambah Materi Baru"}
              </button>
            </div>

            {message ? (
              <p role="status" className="mb-5 rounded-xl border border-[#e2def0] bg-white px-4 py-3 text-sm text-[#493381]">
                {message}
              </p>
            ) : null}

            {showMaterialForm ? (
              <form onSubmit={createMaterial} className="mb-7 rounded-2xl border border-[#e8e2f2] bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-bold">Tambah materi pembelajaran</h2>
                    <p className="mt-1 text-sm text-[#77727f]">Materi hanya tersedia untuk kelas dan mapel yang ditugaskan.</p>
                  </div>
                </div>
                {data.assignmentOptions.length ? (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="text-sm font-medium">
                        Kelas & mata pelajaran
                        <select
                          value={selectedAssignment}
                          onChange={(event) => setSelectedAssignment(event.target.value)}
                          className="mt-2 h-11 w-full rounded-lg border border-[#e2def0] bg-white px-3 outline-none focus:border-[#7661ac]"
                        >
                          {data.assignmentOptions.map((item) => (
                            <option key={`${item.classroomId}:${item.subjectId}`} value={`${item.classroomId}:${item.subjectId}`}>
                              {item.classroom} · {item.subject}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-sm font-medium">
                        Jenis file
                        <select name="fileType" required className="mt-2 h-11 w-full rounded-lg border border-[#e2def0] bg-white px-3 outline-none focus:border-[#7661ac]">
                          {(["PDF", "Video", "Slide", "Audio"] as const).map((type) => <option key={type}>{type}</option>)}
                        </select>
                      </label>
                      <label className="text-sm font-medium">
                        Nama materi
                        <input name="title" minLength={3} maxLength={150} required className="mt-2 h-11 w-full rounded-lg border border-[#e2def0] px-3 outline-none focus:border-[#7661ac]" />
                      </label>
                      <label className="text-sm font-medium">
                        Tautan file (HTTP/HTTPS)
                        <input name="fileUrl" type="url" required placeholder="https://..." className="mt-2 h-11 w-full rounded-lg border border-[#e2def0] px-3 outline-none focus:border-[#7661ac]" />
                      </label>
                      <label className="text-sm font-medium md:col-span-2">
                        Deskripsi
                        <textarea name="description" rows={3} maxLength={3000} required className="mt-2 w-full rounded-lg border border-[#e2def0] px-3 py-2 outline-none focus:border-[#7661ac]" />
                      </label>
                    </div>
                    <button disabled={isSubmitting} className="mt-4 rounded-lg bg-[#493381] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                      {isSubmitting ? "Menyimpan..." : "Simpan Materi"}
                    </button>
                  </>
                ) : (
                  <p className="rounded-lg bg-[#faf8ff] p-4 text-sm text-[#625d6b]">
                    Belum ada penugasan kelas dan mata pelajaran. Hubungi Admin untuk mengatur penugasan Anda.
                  </p>
                )}
              </form>
            ) : null}

            <section aria-label="Statistik guru" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Total Materi", value: data.stats.materials, detail: "Materi yang Anda buat", icon: BookOpen, color: "text-[#493381]", bg: "bg-[#f0eaff]" },
                { label: "Tugas Aktif", value: data.stats.tasks, detail: "Tugas yang perlu dipantau", icon: FileText, color: "text-[#3e8b51]", bg: "bg-[#eaf7ed]" },
                { label: "Perlu Dinilai", value: data.stats.pendingGrades, detail: "Pengumpulan selesai", icon: ClipboardCheck, color: "text-[#c84747]", bg: "bg-[#fff0ef]" },
                { label: "Kelas Mengajar", value: data.stats.classes, detail: `${data.stats.students} siswa aktif`, icon: GraduationCap, color: "text-[#9b7411]", bg: "bg-[#fff7df]" },
              ].map(({ label, value, detail, icon: Icon, color, bg }) => (
                <article key={label} className="rounded-2xl border border-[#eeeaf4] bg-white p-5 shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                  <div className="flex items-start justify-between">
                    <p className="text-sm font-medium text-[#77727f]">{label}</p>
                    <span className={`rounded-xl p-2.5 ${bg} ${color}`}><Icon size={19} /></span>
                  </div>
                  <p className={`mt-4 text-4xl font-bold ${label === "Perlu Dinilai" ? color : "text-[#292733]"}`}>{value}</p>
                  <p className="mt-2 text-xs text-[#77727f]">{detail}</p>
                </article>
              ))}
            </section>

            <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.9fr)]">
              <section id="materi" className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#eeeaf4] bg-white shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0edf5] px-5 py-4">
                  <div>
                    <h2 className="font-bold">Daftar Materi</h2>
                    <p className="mt-1 text-xs text-[#77727f]">Materi yang dikelola oleh akun Anda</p>
                  </div>
                  <span className="rounded-full bg-[#f3effb] px-3 py-1 text-xs font-semibold text-[#493381]">{data.stats.materials} materi</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="bg-[#faf9fc] text-[11px] uppercase tracking-wide text-[#77727f]">
                      <tr><th className="px-5 py-3">Nama Materi</th><th className="px-4 py-3">Kelas & Mapel</th><th className="px-4 py-3">Ditambahkan</th><th className="px-4 py-3">File</th></tr>
                    </thead>
                    <tbody>
                      {visibleMaterials.map((item) => (
                        <tr key={item.id} className="border-t border-[#f0edf5]">
                          <td className="px-5 py-4">
                            <p className="font-semibold">{item.title}</p>
                            <p className="mt-1 text-xs text-[#77727f]">{item.fileType}</p>
                          </td>
                          <td className="px-4 py-4">
                            <p>{item.classroom}</p><p className="mt-1 text-xs text-[#77727f]">{item.subject}</p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 text-[#625d6b]">{formatDate(item.createdAt)}</td>
                          <td className="px-4 py-4"><a href={item.fileUrl} target="_blank" rel="noreferrer" className="font-semibold text-[#493381] hover:underline">Buka</a></td>
                        </tr>
                      ))}
                      {!visibleMaterials.length ? (
                        <tr><td colSpan={4} className="px-5 py-10 text-center text-sm text-[#77727f]">{search ? "Materi tidak ditemukan." : "Belum ada materi. Tambahkan materi pertama Anda."}</td></tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </section>

              <section id="jadwal" className="scroll-mt-24 rounded-2xl border border-[#eeeaf4] bg-white shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                <div className="flex items-center justify-between border-b border-[#f0edf5] px-5 py-4">
                  <div>
                    <h2 className="font-bold">Agenda Mengajar</h2>
                    <p className="mt-1 text-xs text-[#77727f]">{data.weekday}</p>
                  </div>
                  <CalendarDays size={19} className="text-[#493381]" />
                </div>
                <div className="divide-y divide-[#f0edf5] px-5">
                  {data.schedule.map((item) => (
                    <div key={item.id} className="flex gap-4 py-4">
                      <div className="w-12 shrink-0 text-xs font-semibold text-[#493381]">{item.startTime}</div>
                      <div className="min-w-0 border-l-2 border-[#d8c9f8] pl-3">
                        <p className="font-semibold">{item.subject}</p>
                        <p className="mt-1 text-xs text-[#77727f]">{item.classroom} · {item.startTime}–{item.endTime}</p>
                      </div>
                    </div>
                  ))}
                  {!data.schedule.length ? <p className="py-8 text-center text-sm text-[#77727f]">Belum ada jadwal mengajar.</p> : null}
                </div>
              </section>
            </div>

            <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
              <section id="penilaian" className="scroll-mt-24 rounded-2xl border border-[#eeeaf4] bg-white p-5 shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                <div className="mb-4 flex items-center justify-between">
                  <div><h2 className="font-bold">Perlu Dinilai</h2><p className="mt-1 text-xs text-[#77727f]">Pengumpulan tugas yang sudah selesai</p></div>
                  <CheckCheck size={19} className="text-[#c84747]" />
                </div>
                <div className="space-y-3">
                  {data.pendingSubmissions.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf9fc] px-4 py-3">
                      <div className="min-w-0"><p className="truncate font-semibold">{item.student}</p><p className="mt-1 truncate text-xs text-[#77727f]">{item.task} · {item.classroom}</p></div>
                      <span className="shrink-0 text-xs text-[#77727f]">{formatDate(item.submittedAt)}</span>
                    </div>
                  ))}
                  {!data.pendingSubmissions.length ? <p className="py-5 text-center text-sm text-[#77727f]">Belum ada pengumpulan yang perlu dinilai.</p> : null}
                </div>
              </section>
            </div>

            <section className="mt-6 rounded-2xl border border-[#eeeaf4] bg-white p-5 shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
              <div className="mb-4 flex items-center justify-between">
                <div><h2 className="font-bold">Tugas Aktif</h2><p className="mt-1 text-xs text-[#77727f]">Tugas dan batas pengumpulan terdekat</p></div>
                <Clock3 size={19} className="text-[#493381]" />
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {data.tasks.map((item) => (
                  <article key={item.id} className="rounded-xl border border-[#f0edf5] p-4">
                    <p className="font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-[#77727f]">{item.subject} · {item.classroom}</p>
                    <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[#493381]"><Clock3 size={14} /> Tenggat {formatDate(item.dueAt)}</p>
                  </article>
                ))}
                {!data.tasks.length ? <p className="py-5 text-sm text-[#77727f]">Belum ada tugas aktif.</p> : null}
              </div>
            </section>

            {data.activities.length ? (
              <section className="mt-6 rounded-2xl border border-[#eeeaf4] bg-white p-5 shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                <h2 className="font-bold">Aktivitas Terbaru</h2>
                <div className="mt-3 space-y-3">
                  {data.activities.map((item) => <p key={item.id} className="text-sm text-[#625d6b]"><span className="font-semibold text-[#292733]">{item.type}:</span> {item.message}</p>)}
                </div>
              </section>
            ) : null}
            <footer className="mt-8 flex items-center justify-center gap-2 pb-5 text-xs text-[#77727f]">
              <GraduationCap size={15} /> SMK Citra Negara · Portal Akademik Guru
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
