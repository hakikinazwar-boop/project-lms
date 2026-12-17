"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import type { MaterialFileType, MaterialStatus, TaskStatus } from "@/models";

type TeacherMaterialsTasksData = {
  teacher: string;
  nip: string;
  stats: { materials: number; activeTasks: number };
  assignments: {
    classroomId: string;
    classroom: string;
    subjectId: string;
    subject: string;
  }[];
  materials: {
    id: string;
    title: string;
    description: string;
    fileType: MaterialFileType;
    fileUrl: string;
    status: MaterialStatus;
    classroom: string;
    subject: string;
    classroomId: string;
    subjectId: string;
    createdAt: string;
  }[];
  tasks: {
    id: string;
    title: string;
    description: string;
    status: TaskStatus;
    classroom: string;
    subject: string;
    classroomId: string;
    subjectId: string;
    dueAt: string;
    submissions: { total: number; completed: number };
  }[];
};

type ActiveTab = "materi" | "tugas";
type StatusFilter = "Semua Status" | "Aktif" | "Draft";
type EditingRecord = {
  id: string;
  kind: ActiveTab;
  assignment: string;
  title: string;
  description: string;
  status: MaterialStatus | TaskStatus;
  fileType?: MaterialFileType;
  fileUrl?: string;
  dueAt?: string;
};

const navigation = [
  { href: "/guru", label: "Dashboard", icon: LayoutDashboard },
  { href: "/guru/kelolakelas", label: "Kelas Mengajar", icon: Users },
  { href: "/guru/materitugas", label: "Materi & Tugas", icon: BookOpen },
  { href: "/guru/asesmen", label: "Kuis & Ujian", icon: ClipboardList },
  { href: "/guru/penilaian", label: "Penilaian", icon: CheckCircle2 },
  { href: "/guru/jadwal", label: "Jadwal Mengajar", icon: CalendarDays },
];

function formatDate(value: string, withTime = false) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(value));
}

function statusStyle(status: MaterialStatus | TaskStatus) {
  return status === "Aktif"
    ? "bg-[#eaf7ed] text-[#347647]"
    : "bg-[#fff4df] text-[#946b13]";
}

function toLocalDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function TeacherMaterialsTasks({ data }: { data: TeacherMaterialsTasksData }) {
  const router = useRouter();
  const [tab, setTab] = useState<ActiveTab>("materi");
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("Semua Kelas");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Semua Status");
  const [dialog, setDialog] = useState<ActiveTab | null>(null);
  const [editingRecord, setEditingRecord] = useState<EditingRecord | null>(null);
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [deletingId, setDeletingId] = useState("");

  const classOptions = [...new Map(data.assignments.map((item) => [item.classroomId, item.classroom]))];
  const filteredMaterials = data.materials.filter((item) => {
    const matchesSearch = `${item.title} ${item.description} ${item.subject} ${item.classroom}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesSearch
      && (classFilter === "Semua Kelas" || item.classroomId === classFilter)
      && (statusFilter === "Semua Status" || item.status === statusFilter);
  });
  const filteredTasks = data.tasks.filter((item) => {
    const matchesSearch = `${item.title} ${item.description} ${item.subject} ${item.classroom}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesSearch
      && (classFilter === "Semua Kelas" || item.classroomId === classFilter)
      && (statusFilter === "Semua Status" || item.status === statusFilter);
  });

  async function createRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setIsSaving(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const assignment = data.assignments.find(
      (item) => `${item.classroomId}:${item.subjectId}` === formData.get("assignment"),
    );
    if (!assignment) {
      setNotice("Belum ada kelas dan mata pelajaran aktif yang ditugaskan kepada Anda.");
      setIsSaving(false);
      return;
    }

    const isMaterial = dialog === "materi";
    const body = isMaterial
      ? {
          title: formData.get("title"),
          description: formData.get("description"),
          classroom: assignment.classroomId,
          subject: assignment.subjectId,
          fileType: formData.get("fileType"),
          fileUrl: formData.get("fileUrl"),
          status: formData.get("status"),
        }
      : {
          title: formData.get("title"),
          description: formData.get("description"),
          classroom: assignment.classroomId,
          subject: assignment.subjectId,
          dueAt: formData.get("dueAt"),
          status: formData.get("status"),
        };

    try {
      const response = await fetch(
        editingRecord
          ? `/api/Guru/${editingRecord.kind}/${editingRecord.id}`
          : isMaterial
            ? "/api/Guru/materi"
            : "/api/Guru/tugas",
        {
        method: editingRecord ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        },
      );
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setNotice(result.message ?? "Data gagal disimpan.");
        return;
      }
      setDialog(null);
      setEditingRecord(null);
      setNotice(result.message ?? "Data berhasil disimpan.");
      router.refresh();
    } catch (error) {
      console.error("Gagal menghubungi server untuk menyimpan materi atau tugas:", error);
      setNotice("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  function editMaterial(item: TeacherMaterialsTasksData["materials"][number]) {
    setTab("materi");
    setEditingRecord({
      id: item.id,
      kind: "materi",
      assignment: `${item.classroomId}:${item.subjectId}`,
      title: item.title,
      description: item.description,
      status: item.status,
      fileType: item.fileType,
      fileUrl: item.fileUrl,
    });
    setNotice("");
    setDialog("materi");
  }

  function editTask(item: TeacherMaterialsTasksData["tasks"][number]) {
    setTab("tugas");
    setEditingRecord({
      id: item.id,
      kind: "tugas",
      assignment: `${item.classroomId}:${item.subjectId}`,
      title: item.title,
      description: item.description,
      status: item.status,
      dueAt: item.dueAt,
    });
    setNotice("");
    setDialog("tugas");
  }

  async function changeStatus(kind: ActiveTab, id: string, status: MaterialStatus | TaskStatus) {
    setNotice("");
    setUpdatingId(id);
    try {
      const response = await fetch(`/api/Guru/${kind}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setNotice(result.message ?? "Status gagal diperbarui.");
        return;
      }
      setNotice(result.message ?? "Status berhasil diperbarui.");
      router.refresh();
    } catch (error) {
      console.error("Gagal menghubungi server untuk memperbarui status:", error);
      setNotice("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setUpdatingId("");
    }
  }

  async function deleteRecord(kind: ActiveTab, id: string, title: string) {
    if (!window.confirm(`Hapus ${kind === "materi" ? "materi" : "tugas"} "${title}"?`)) return;
    setNotice("");
    setDeletingId(id);
    try {
      const response = await fetch(`/api/Guru/${kind}/${id}`, { method: "DELETE" });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        setNotice(result.message ?? "Data gagal dihapus.");
        return;
      }
      setNotice(result.message ?? "Data berhasil dihapus.");
      router.refresh();
    } catch (error) {
      console.error("Gagal menghapus materi atau tugas:", error);
      setNotice("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setDeletingId("");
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
              const isActive = href === "/guru/materitugas";
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    isActive ? "bg-[#493381] text-white" : "text-[#55515d] hover:bg-[#f4f1fb]"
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
            <div>
              <p className="text-sm text-[#77727f]">Portal Guru / Materi & Tugas</p>
              <p className="mt-1 text-xs text-[#493381] lg:hidden">SMK Citra Negara · {data.teacher}</p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden items-center gap-2 sm:flex">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eee8fb] text-sm font-bold text-[#493381]">
                  {data.teacher.slice(0, 2).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="max-w-40 truncate text-sm font-semibold">{data.teacher}</p>
                  <p className="text-xs text-[#77727f]">{data.nip || "Guru"}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNotice("");
                  setDialog(tab);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#493381] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#3f2a74] sm:px-4"
              >
                <Plus size={17} /> <span className="hidden sm:inline">Tambah {tab === "materi" ? "Materi" : "Tugas"}</span>
                <span className="sm:hidden">Tambah</span>
              </button>
            </div>
          </header>

          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
            <nav className="mb-5 flex gap-2 overflow-x-auto lg:hidden">
              {navigation.slice(0, 3).map(({ href, label }) => (
                <Link key={href} href={href} className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-medium text-[#625d6b]">
                  {label}
                </Link>
              ))}
            </nav>
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#493381]">SMK CITRA NEGARA · PORTAL GURU</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Materi & Tugas</h1>
              <p className="mt-2 max-w-2xl text-sm text-[#77727f]">
                Kelola materi pembelajaran, bagikan tugas, dan pantau pengumpulan siswa dalam satu tempat.
              </p>
            </div>

            {notice ? (
              <p role="status" className="mb-5 rounded-xl border border-[#e2def0] bg-white px-4 py-3 text-sm text-[#493381]">
                {notice}
              </p>
            ) : null}

            <section aria-label="Ringkasan materi dan tugas" className="mb-6 grid gap-4 sm:grid-cols-3">
              {[
                { label: "Total Materi", value: data.stats.materials, icon: BookOpen },
                { label: "Tugas Aktif", value: data.stats.activeTasks, icon: FileText },
                { label: "Kelas Diampu", value: classOptions.length, icon: GraduationCap },
              ].map(({ label, value, icon: Icon }) => (
                <article key={label} className="flex items-center gap-4 rounded-2xl border border-[#eeeaf4] bg-white p-5 shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                  <span className="rounded-xl bg-[#f0eaff] p-3 text-[#493381]"><Icon size={20} /></span>
                  <div><p className="text-sm text-[#77727f]">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>
                </article>
              ))}
            </section>

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.75fr)]">
              <section className="overflow-hidden rounded-2xl border border-[#eeeaf4] bg-white shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                <div className="border-b border-[#f0edf5] px-5 pt-4">
                  <div className="flex gap-6">
                    {(["materi", "tugas"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setTab(value);
                          setNotice("");
                        }}
                        className={`border-b-2 px-1 pb-3 text-sm font-semibold capitalize ${
                          tab === value ? "border-[#493381] text-[#493381]" : "border-transparent text-[#77727f]"
                        }`}
                      >
                        {value === "materi" ? "Materi" : "Tugas"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-3 border-b border-[#f0edf5] p-4 sm:flex-row">
                  <label className="relative min-w-0 flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#77727f]" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={`Cari ${tab === "materi" ? "materi" : "tugas"}...`}
                      className="h-10 w-full rounded-lg border border-[#e8e3ef] pl-9 pr-3 text-sm outline-none focus:border-[#7661ac]"
                    />
                  </label>
                  <select
                    value={classFilter}
                    onChange={(event) => setClassFilter(event.target.value)}
                    className="h-10 rounded-lg border border-[#e8e3ef] bg-white px-3 text-sm outline-none focus:border-[#7661ac]"
                    aria-label="Filter kelas"
                  >
                    <option>Semua Kelas</option>
                    {classOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                    className="h-10 rounded-lg border border-[#e8e3ef] bg-white px-3 text-sm outline-none focus:border-[#7661ac]"
                    aria-label="Filter status"
                  >
                    <option>Semua Status</option><option>Aktif</option><option>Draft</option>
                  </select>
                </div>

                {tab === "materi" ? (
                  <div className="divide-y divide-[#f0edf5]">
                    {filteredMaterials.map((item) => (
                      <article key={item.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 gap-3">
                          <span className="mt-0.5 rounded-xl bg-[#f3effb] p-2.5 text-[#493381]"><BookOpen size={19} /></span>
                          <div className="min-w-0">
                            <h2 className="truncate font-semibold">{item.title}</h2>
                            <p className="mt-1 line-clamp-2 text-sm text-[#77727f]">{item.description}</p>
                            <p className="mt-2 text-xs text-[#625d6b]">{item.classroom} · {item.subject} · {item.fileType}</p>
                            <p className="mt-1 text-xs text-[#898491]">Ditambahkan {formatDate(item.createdAt)}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(item.status)}`}>{item.status}</span>
                          <a href={item.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-[#e8e3ef] px-3 py-2 text-xs font-semibold text-[#493381] hover:bg-[#f7f4fd]">
                            Buka <ArrowUpRight size={14} />
                          </a>
                          <button
                            type="button"
                            aria-label={`Ubah materi ${item.title}`}
                            onClick={() => editMaterial(item)}
                            className="rounded-lg border border-[#e8e3ef] p-2 text-[#493381] hover:bg-[#f7f4fd]"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === item.id}
                            onClick={() => changeStatus("materi", item.id, item.status === "Aktif" ? "Draft" : "Aktif")}
                            className="rounded-lg border border-[#e8e3ef] px-3 py-2 text-xs font-semibold text-[#625d6b] disabled:opacity-50"
                          >
                            {updatingId === item.id ? "..." : item.status === "Aktif" ? "Jadikan Draft" : "Terbitkan"}
                          </button>
                          <button
                            type="button"
                            aria-label={`Hapus materi ${item.title}`}
                            disabled={deletingId === item.id}
                            onClick={() => deleteRecord("materi", item.id, item.title)}
                            className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </article>
                    ))}
                    {!filteredMaterials.length ? (
                      <div className="px-5 py-12 text-center">
                        <BookOpen className="mx-auto text-[#b8afc9]" size={28} />
                        <p className="mt-3 text-sm font-semibold">Materi belum tersedia</p>
                        <p className="mt-1 text-sm text-[#77727f]">Tambahkan materi untuk kelas yang Anda ampu.</p>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="divide-y divide-[#f0edf5]">
                    {filteredTasks.map((item) => (
                      <article key={item.id} className="p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex min-w-0 gap-3">
                            <span className="mt-0.5 rounded-xl bg-[#eaf7ed] p-2.5 text-[#347647]"><FileText size={19} /></span>
                            <div className="min-w-0">
                              <h2 className="font-semibold">{item.title}</h2>
                              <p className="mt-1 text-sm text-[#77727f]">{item.description}</p>
                              <p className="mt-2 text-xs text-[#625d6b]">{item.classroom} · {item.subject}</p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(item.status)}`}>{item.status}</span>
                            <button
                              type="button"
                              aria-label={`Ubah tugas ${item.title}`}
                              onClick={() => editTask(item)}
                              className="rounded-lg border border-[#e8e3ef] p-2 text-[#493381] hover:bg-[#f7f4fd]"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === item.id}
                              onClick={() => changeStatus("tugas", item.id, item.status === "Aktif" ? "Draft" : "Aktif")}
                              className="rounded-lg border border-[#e8e3ef] px-3 py-2 text-xs font-semibold text-[#625d6b] disabled:opacity-50"
                            >
                              {updatingId === item.id ? "..." : item.status === "Aktif" ? "Jadikan Draft" : "Terbitkan"}
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus tugas ${item.title}`}
                              disabled={deletingId === item.id || item.submissions.total > 0}
                              onClick={() => deleteRecord("tugas", item.id, item.title)}
                              title={item.submissions.total > 0 ? "Tugas dengan pengumpulan siswa tidak dapat dihapus" : "Hapus tugas"}
                              className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50 disabled:opacity-40"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#f4f1f7] pt-3 text-xs text-[#625d6b]">
                          <span className="inline-flex items-center gap-1.5"><Clock3 size={14} /> Tenggat: {formatDate(item.dueAt, true)}</span>
                          <span className="inline-flex items-center gap-1.5"><Users size={14} /> {item.submissions.completed} dari {item.submissions.total} sudah mengumpulkan</span>
                        </div>
                      </article>
                    ))}
                    {!filteredTasks.length ? (
                      <div className="px-5 py-12 text-center">
                        <FileText className="mx-auto text-[#b8afc9]" size={28} />
                        <p className="mt-3 text-sm font-semibold">Tugas belum tersedia</p>
                        <p className="mt-1 text-sm text-[#77727f]">Buat tugas untuk memulai pemantauan pengumpulan.</p>
                      </div>
                    ) : null}
                  </div>
                )}
              </section>

              <aside className="space-y-5">
                <section className="rounded-2xl border border-[#eeeaf4] bg-white p-5 shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                  <div className="flex items-center gap-3">
                    <span className="rounded-xl bg-[#f0eaff] p-2.5 text-[#493381]"><Plus size={19} /></span>
                    <div><h2 className="font-bold">Buat Konten</h2><p className="text-xs text-[#77727f]">Bagikan ke kelas yang Anda ampu</p></div>
                  </div>
                  <div className="mt-5 grid gap-3">
                    <button type="button" onClick={() => { setEditingRecord(null); setTab("materi"); setDialog("materi"); }} className="flex items-center justify-between rounded-xl border border-[#e8e3ef] p-4 text-left hover:border-[#c5b8e4] hover:bg-[#faf8ff]">
                      <span><span className="block text-sm font-semibold">Tambah Materi</span><span className="mt-1 block text-xs text-[#77727f]">Bagikan tautan dokumen/video</span></span><BookOpen size={19} className="text-[#493381]" />
                    </button>
                    <button type="button" onClick={() => { setEditingRecord(null); setTab("tugas"); setDialog("tugas"); }} className="flex items-center justify-between rounded-xl border border-[#e8e3ef] p-4 text-left hover:border-[#c5b8e4] hover:bg-[#faf8ff]">
                      <span><span className="block text-sm font-semibold">Buat Tugas</span><span className="mt-1 block text-xs text-[#77727f]">Atur instruksi dan tenggat</span></span><FileText size={19} className="text-[#347647]" />
                    </button>
                  </div>
                </section>
                <section className="rounded-2xl border border-[#e8e2f2] bg-[#f4f0fc] p-5">
                  <div className="flex items-center gap-2 text-[#493381]"><CalendarDays size={18} /><h2 className="text-sm font-bold">Catatan Materi</h2></div>
                  <p className="mt-2 text-sm leading-6 text-[#625d6b]">
                    File materi disimpan sebagai tautan HTTP/HTTPS. Pastikan tautan dapat dibuka oleh siswa di kelas yang dipilih.
                  </p>
                </section>
              </aside>
            </div>
          </div>
        </div>
      </div>

      {dialog ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#201a2d]/45 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="create-dialog-title" className="my-auto w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="create-dialog-title" className="text-xl font-bold">
                  {editingRecord ? "Ubah" : dialog === "materi" ? "Tambah" : "Buat"} {dialog === "materi" ? "Materi" : "Tugas"}
                </h2>
                <p className="mt-1 text-sm text-[#77727f]">Konten hanya dapat ditujukan ke kelas dan mata pelajaran yang ditugaskan.</p>
              </div>
              <button type="button" aria-label="Tutup form" onClick={() => { setDialog(null); setEditingRecord(null); }} className="rounded-lg p-2 text-[#77727f] hover:bg-[#f4f1fb]"><X size={19} /></button>
            </div>
            {data.assignments.length ? (
              <form key={editingRecord?.id ?? dialog} onSubmit={createRecord} className="space-y-4">
                <label className="block text-sm font-medium">
                  Kelas & mata pelajaran
                  <select name="assignment" required defaultValue={editingRecord?.assignment ?? `${data.assignments[0].classroomId}:${data.assignments[0].subjectId}`} className="mt-1.5 h-11 w-full rounded-lg border border-[#e2def0] bg-white px-3">
                    {data.assignments.map((item) => <option key={`${item.classroomId}:${item.subjectId}`} value={`${item.classroomId}:${item.subjectId}`}>{item.classroom} · {item.subject}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Judul
                  <input name="title" defaultValue={editingRecord?.title} minLength={3} maxLength={150} required className="mt-1.5 h-11 w-full rounded-lg border border-[#e2def0] px-3" />
                </label>
                <label className="block text-sm font-medium">
                  Deskripsi / instruksi
                  <textarea name="description" defaultValue={editingRecord?.description} rows={3} maxLength={dialog === "materi" ? 3000 : 5000} required className="mt-1.5 w-full rounded-lg border border-[#e2def0] px-3 py-2" />
                </label>
                {dialog === "materi" ? (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-medium">
                        Jenis file
                        <select name="fileType" required defaultValue={editingRecord?.fileType ?? "PDF"} className="mt-1.5 h-11 w-full rounded-lg border border-[#e2def0] bg-white px-3">
                          {(["PDF", "Video", "Slide", "Audio"] as const).map((type) => <option key={type}>{type}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">
                        Status
                        <select name="status" defaultValue={editingRecord?.status ?? "Aktif"} className="mt-1.5 h-11 w-full rounded-lg border border-[#e2def0] bg-white px-3"><option>Aktif</option><option>Draft</option></select>
                      </label>
                    </div>
                    <label className="block text-sm font-medium">
                      Tautan file (HTTP/HTTPS)
                      <input name="fileUrl" type="url" defaultValue={editingRecord?.fileUrl} required placeholder="https://..." className="mt-1.5 h-11 w-full rounded-lg border border-[#e2def0] px-3" />
                    </label>
                  </>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium">
                      Tenggat pengumpulan
                      <input name="dueAt" type="datetime-local" defaultValue={editingRecord?.dueAt ? toLocalDateTime(editingRecord.dueAt) : undefined} required min={editingRecord ? undefined : new Date().toISOString().slice(0, 16)} className="mt-1.5 h-11 w-full rounded-lg border border-[#e2def0] px-3" />
                    </label>
                    <label className="block text-sm font-medium">
                      Status
                      <select name="status" defaultValue={editingRecord?.status ?? "Aktif"} className="mt-1.5 h-11 w-full rounded-lg border border-[#e2def0] bg-white px-3"><option>Aktif</option><option>Draft</option></select>
                    </label>
                  </div>
                )}
                {notice ? <p role="status" className="rounded-lg bg-[#fff4ed] px-3 py-2 text-sm text-[#9a4f24]">{notice}</p> : null}
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => { setDialog(null); setEditingRecord(null); }} className="rounded-lg border border-[#e2def0] px-4 py-2.5 text-sm font-semibold text-[#625d6b]">Batal</button>
                  <button type="submit" disabled={isSaving} className="rounded-lg bg-[#493381] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                    {isSaving ? "Menyimpan..." : editingRecord ? "Simpan Perubahan" : dialog === "materi" ? "Simpan Materi" : "Simpan Tugas"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-xl bg-[#faf8ff] p-4 text-sm text-[#625d6b]">
                Belum ada penugasan kelas dan mata pelajaran aktif. Hubungi Admin untuk mengatur penugasan Anda.
              </div>
            )}
          </section>
        </div>
      ) : null}
    </main>
  );
}
