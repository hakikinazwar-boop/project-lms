"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ListChecks,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

type TaskStatus = "Aktif" | "Draft";
type TaskFilter = "Semua Tugas" | "Aktif" | "Draft";
type SubmissionStatus = "Belum Selesai" | "Sedang Dikerjakan" | "Selesai";

interface StudentProgress {
  id: string;
  name: string;
  nisn: string;
  status: SubmissionStatus;
  completedAt: string | null;
}

interface TaskItem {
  id: string;
  title: string;
  description: string;
  dueAt: string;
  status: TaskStatus;
  classroom: string;
  subject: string;
  teacher: string;
  students: StudentProgress[];
}

interface TaskOptions {
  classrooms: { id: string; name: string; academicYear: string }[];
  subjects: { id: string; name: string }[];
  teachers: { id: string; name: string }[];
  students: { id: string; name: string; nisn: string; classroomId: string; classroom: string }[];
}

interface TaskForm {
  title: string;
  description: string;
  classroom: string;
  subject: string;
  teacher: string;
  dueAt: string;
  status: TaskStatus;
}

interface StudentPlacementForm {
  studentId: string;
  classroomId: string;
}

const emptyForm: TaskForm = {
  title: "",
  description: "",
  classroom: "",
  subject: "",
  teacher: "",
  dueAt: "",
  status: "Aktif",
};

const emptyStudentPlacement: StudentPlacementForm = { studentId: "", classroomId: "" };

const filters: TaskFilter[] = ["Semua Tugas", "Aktif", "Draft"];

function formatDeadline(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function isDueSoon(value: string) {
  const remaining = new Date(value).getTime() - Date.now();
  return remaining >= 0 && remaining <= 48 * 60 * 60 * 1000;
}

function dateKey(value: Date) {
  return `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`;
}

function isSubmissionStatus(value: string): value is SubmissionStatus {
  return value === "Belum Selesai" || value === "Sedang Dikerjakan" || value === "Selesai";
}

export function TaskManagement() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [options, setOptions] = useState<TaskOptions>({
    classrooms: [],
    subjects: [],
    teachers: [],
    students: [],
  });
  const [filter, setFilter] = useState<TaskFilter>("Semua Tugas");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [studentPlacement, setStudentPlacement] = useState(emptyStudentPlacement);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPlacementOpen, setIsPlacementOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPlacement, setIsSavingPlacement] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [updatingStudentId, setUpdatingStudentId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadTasks = useCallback(async () => {
    const response = await fetch("/api/Admin/tugas");
    const data = (await response.json()) as {
      tasks?: TaskItem[];
      options?: TaskOptions;
      message?: string;
    };
    if (!response.ok || !data.tasks || !data.options) {
      throw new Error(data.message ?? "Daftar tugas gagal dimuat.");
    }
    setTasks(data.tasks);
    setOptions(data.options);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/Admin/tugas")
      .then(async (response) => {
        const data = (await response.json()) as {
          tasks?: TaskItem[];
          options?: TaskOptions;
          message?: string;
        };
        if (!response.ok || !data.tasks || !data.options) {
          throw new Error(data.message ?? "Daftar tugas gagal dimuat.");
        }
        if (active) {
          setTasks(data.tasks);
          setOptions(data.options);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Daftar tugas gagal dimuat.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return tasks.filter((task) => {
      const matchesFilter = filter === "Semua Tugas" || task.status === filter;
      const matchesSearch = [
        task.title,
        task.description,
        task.subject,
        task.classroom,
        task.teacher,
      ].some((value) => value.toLocaleLowerCase("id").includes(query));
      return matchesFilter && matchesSearch;
    });
  }, [filter, search, tasks]);

  const dueSoonCount = tasks.filter((task) => task.status === "Aktif" && isDueSoon(task.dueAt)).length;
  const submissionCounts = tasks.reduce(
    (counts, task) => {
      for (const student of task.students) {
        counts.total += 1;
        if (student.status === "Selesai") counts.completed += 1;
        if (student.status === "Sedang Dikerjakan") counts.inProgress += 1;
        if (student.status === "Belum Selesai") counts.pending += 1;
      }
      return counts;
    },
    { total: 0, completed: 0, inProgress: 0, pending: 0 },
  );
  const completionRate = submissionCounts.total
    ? Math.round((submissionCounts.completed / submissionCounts.total) * 100)
    : 0;
  const weeklyCompletions = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - 6 + index);
      const count = tasks.reduce(
        (total, task) =>
          total +
          task.students.filter(
            (student) =>
              student.completedAt !== null &&
              dateKey(new Date(student.completedAt)) === dateKey(date),
          ).length,
        0,
      );
      return {
        label: new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(date),
        count,
      };
    });
  }, [tasks]);
  const maxWeeklyCompletions = Math.max(1, ...weeklyCompletions.map((day) => day.count));

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const response = await fetch("/api/Admin/tugas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, dueAt: new Date(form.dueAt).toISOString() }),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Tugas gagal disimpan.");
      }

      await loadTasks();
      setForm(emptyForm);
      setIsFormOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tugas gagal disimpan.");
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteTask(task: TaskItem) {
    if (!window.confirm(`Hapus tugas "${task.title}"?`)) return;

    setError("");
    try {
      const response = await fetch(`/api/Admin/tugas/${task.id}`, { method: "DELETE" });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Tugas gagal dihapus.");
      }
      setTasks((current) => current.filter((item) => item.id !== task.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tugas gagal dihapus.");
    }
  }

  async function updateStudentStatus(task: TaskItem, student: StudentProgress, status: SubmissionStatus) {
    setUpdatingStudentId(student.id);
    setError("");
    try {
      const response = await fetch(`/api/Admin/tugas/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.id, status }),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Status siswa gagal diperbarui.");
      }
      await loadTasks();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Status siswa gagal diperbarui.");
    } finally {
      setUpdatingStudentId(null);
    }
  }

  async function saveStudentPlacement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingPlacement(true);
    setError("");
    try {
      const response = await fetch("/api/Admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: studentPlacement.studentId,
          classroomId: studentPlacement.classroomId || null,
        }),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Penempatan kelas siswa gagal diperbarui.");
      }
      await loadTasks();
      setStudentPlacement(emptyStudentPlacement);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Penempatan kelas siswa gagal diperbarui.");
    } finally {
      setIsSavingPlacement(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px] 2xl:text-[52px]">
            Daftar Tugas
          </h1>
          <p className="mt-3 text-lg text-[#4d4d4d]">
            Kelola tugas akademik, mata pelajaran, kelas, dan deadline.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError("");
            setIsFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#382878] px-5 py-3 font-semibold text-white shadow-[0_10px_20px_rgba(56,40,120,0.2)]"
        >
          <Plus size={18} />
          Tambah Tugas
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-form-title"
            className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 id="task-form-title" className="text-2xl font-bold text-[#1b1b1b]">
                Tambah Tugas
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Tutup formulir"
                className="rounded-lg p-2 text-[#4d4d4d] hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {options.classrooms.length === 0 ||
            options.subjects.length === 0 ||
            options.teachers.length === 0 ? (
              <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                Tambahkan kelas, mata pelajaran, dan akun guru aktif terlebih dahulu sebelum membuat tugas.
              </p>
            ) : (
              <form onSubmit={createTask} className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium text-[#333] sm:col-span-2">
                  Judul tugas
                  <input
                    required
                    minLength={3}
                    maxLength={150}
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] px-3"
                    placeholder="Contoh: Latihan Aljabar Linear"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333] sm:col-span-2">
                  Deskripsi / materi
                  <textarea
                    required
                    maxLength={5000}
                    rows={3}
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    className="rounded-lg border border-[#d7ddd8] px-3 py-2"
                    placeholder="Jelaskan tugas yang harus dikerjakan siswa"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Mata pelajaran
                  <select
                    required
                    value={form.subject}
                    onChange={(event) => setForm({ ...form, subject: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  >
                    <option value="">Pilih mata pelajaran</option>
                    {options.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>{subject.name}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Kelas
                  <select
                    required
                    value={form.classroom}
                    onChange={(event) => setForm({ ...form, classroom: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  >
                    <option value="">Pilih kelas</option>
                    {options.classrooms.map((classroom) => (
                      <option key={classroom.id} value={classroom.id}>
                        {classroom.name} ({classroom.academicYear})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Guru
                  <select
                    required
                    value={form.teacher}
                    onChange={(event) => setForm({ ...form, teacher: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  >
                    <option value="">Pilih guru</option>
                    {options.teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Deadline
                  <input
                    required
                    type="datetime-local"
                    value={form.dueAt}
                    onChange={(event) => setForm({ ...form, dueAt: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] px-3"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Status tugas
                  <select
                    value={form.status}
                    onChange={(event) => setForm({ ...form, status: event.target.value as TaskStatus })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Draft">Draft</option>
                  </select>
                </label>
                <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="rounded-xl border border-[#d7ddd8] px-4 py-2.5 font-semibold text-[#333]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl bg-[#382878] px-5 py-2.5 font-semibold text-white disabled:opacity-60"
                  >
                    {isSaving ? "Menyimpan..." : "Simpan Tugas"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Tugas Aktif", value: tasks.filter((task) => task.status === "Aktif").length, icon: ClipboardList },
          { label: "Mendekati Deadline", value: dueSoonCount, icon: CalendarClock },
          { label: "Status Selesai", value: `${completionRate}%`, icon: ListChecks },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-[#e2dff0] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 text-[#4d4d4d]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f0ecff] text-[#382878]">
                <Icon size={20} />
              </span>
              {label}
            </div>
            <div className="mt-4 text-3xl font-black text-[#1b1b1b]">{value}</div>
          </div>
        ))}
      </div>

      <section className="mt-6 grid gap-5 xl:grid-cols-[1.7fr_0.8fr]">
        <div className="rounded-2xl border border-[#e2dff0] bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#27243a]">Wawasan Tugas Pekan Ini</h2>
              <p className="mt-1 text-sm text-[#706c7d]">Tugas yang ditandai selesai selama 7 hari terakhir</p>
            </div>
            <span className="rounded-full bg-[#f0ecff] px-3 py-1 text-xs font-semibold text-[#382878]">Mingguan</span>
          </div>
          <div className="mt-6 flex h-44 items-end justify-around gap-3 border-b border-[#eeeaf6] px-2">
            {weeklyCompletions.map((day, index) => (
              <div key={`${day.label}-${index}`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-xs text-[#706c7d]">{day.count}</span>
                <div
                  title={`${day.count} tugas selesai`}
                  className={`w-full max-w-12 rounded-t-lg ${index === 6 ? "bg-[#c6b5ff]" : "bg-[#eee8ff]"}`}
                  style={{ height: `${Math.max(4, (day.count / maxWeeklyCompletions) * 78)}%` }}
                />
                <span className="text-xs text-[#706c7d]">{day.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-[#382878] p-5 text-white shadow-sm">
          <div className="text-sm text-white/75">Ringkasan pengerjaan</div>
          <div className="mt-4 text-4xl font-black">{completionRate}%</div>
          <div className="mt-2 text-sm text-white/75">
            {submissionCounts.completed} dari {submissionCounts.total} penugasan siswa selesai
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-lime-300" style={{ width: `${completionRate}%` }} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div><span className="font-bold">{submissionCounts.pending}</span> belum selesai</div>
            <div><span className="font-bold">{submissionCounts.inProgress}</span> dikerjakan</div>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-[#e2dff0] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#27243a]">Penempatan Siswa</h2>
            <p className="mt-1 text-sm text-[#706c7d]">
              Hubungkan akun siswa dengan kelas agar progres tugasnya dapat dipantau.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsPlacementOpen((open) => !open)}
            className="rounded-xl border border-[#d7d2e8] px-4 py-2 text-sm font-semibold text-[#382878]"
          >
            {isPlacementOpen ? "Tutup" : "Atur Penempatan"}
          </button>
        </div>
        {isPlacementOpen ? (
          <form onSubmit={saveStudentPlacement} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <label className="grid gap-1.5 text-sm font-medium text-[#333]">
              Akun siswa
              <select
                required
                value={studentPlacement.studentId}
                onChange={(event) => {
                  const selected = options.students.find((student) => student.id === event.target.value);
                  setStudentPlacement({
                    studentId: event.target.value,
                    classroomId: selected?.classroomId ?? "",
                  });
                }}
                className="h-11 rounded-lg border border-[#d7d2e8] bg-white px-3"
              >
                <option value="">Pilih siswa</option>
                {options.students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}{student.nisn ? ` (${student.nisn})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-[#333]">
              Kelas
              <select
                value={studentPlacement.classroomId}
                onChange={(event) => setStudentPlacement({ ...studentPlacement, classroomId: event.target.value })}
                className="h-11 rounded-lg border border-[#d7d2e8] bg-white px-3"
              >
                <option value="">Tidak ditempatkan</option>
                {options.classrooms.map((classroom) => (
                  <option key={classroom.id} value={classroom.id}>
                    {classroom.name} ({classroom.academicYear})
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={isSavingPlacement || options.students.length === 0}
              className="self-end rounded-xl bg-[#382878] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {isSavingPlacement ? "Menyimpan..." : "Simpan"}
            </button>
            {options.students.length === 0 ? (
              <p className="text-sm text-[#706c7d] sm:col-span-3">Belum ada akun siswa aktif untuk ditempatkan.</p>
            ) : null}
          </form>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {options.students.map((student) => (
            <span key={student.id} className="rounded-full bg-[#f5f2ff] px-3 py-1.5 text-xs text-[#343047]">
              {student.name}: {student.classroom || "belum ditempatkan"}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-[24px] border border-[#e2dff0] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" aria-label="Filter status tugas">
            {filters.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                aria-pressed={filter === item}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  filter === item
                    ? "border-[#382878] bg-[#382878] text-white"
                    : "border-[#d7d2e8] bg-white text-[#343047] hover:bg-[#f5f2ff]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="relative w-full max-w-[390px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari tugas atau mata pelajaran..."
              className="h-11 w-full rounded-full border border-[#d7d2e8] bg-[#faf9ff] pl-11 pr-4 text-sm focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e2dff0]">
          <table className="min-w-[900px] w-full text-left">
            <thead className="bg-[#faf9ff] text-xs font-semibold uppercase tracking-wide text-[#615d70]">
              <tr>
                <th className="px-4 py-3">Judul Tugas</th>
                <th className="px-4 py-3">Mata Pelajaran</th>
                <th className="px-4 py-3">Kelas &amp; Guru</th>
                <th className="px-4 py-3">Deadline</th>
                <th className="px-4 py-3">Progres Siswa</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-[#6a6a6a]">Memuat daftar tugas...</td></tr>
              ) : visibleTasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#6a6a6a]">
                    {tasks.length === 0 ? "Belum ada tugas. Tambahkan tugas pertama." : "Tugas tidak ditemukan."}
                  </td>
                </tr>
              ) : (
                visibleTasks.map((task) => {
                  const completed = task.students.filter((student) => student.status === "Selesai").length;
                  const progress = task.students.length
                    ? Math.round((completed / task.students.length) * 100)
                    : 0;
                  const isExpanded = expandedTaskId === task.id;

                  return (
                    <Fragment key={task.id}>
                      <tr key={task.id} className="border-t border-[#eeeaf6]">
                        <td className="max-w-[280px] px-4 py-4">
                          <div className="font-semibold text-[#27243a]">{task.title}</div>
                          <div className="mt-1 truncate text-sm text-[#706c7d]">{task.description}</div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="rounded-full bg-[#f0ecff] px-3 py-1 text-sm font-medium text-[#382878]">
                            {task.subject}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-sm text-[#4d4d4d]">
                          <div className="font-medium">{task.classroom}</div>
                          <div className="mt-1">{task.teacher}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm text-[#343047]">{formatDeadline(task.dueAt)}</div>
                          {task.status === "Aktif" && isDueSoon(task.dueAt) ? (
                            <span className="mt-1 inline-block rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                              SEGERA
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                            className="min-w-28 text-left"
                            aria-expanded={isExpanded}
                          >
                            <span className="text-sm font-semibold text-[#343047]">
                              {completed}/{task.students.length} selesai
                            </span>
                            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#eeeaf6]">
                              <span className="block h-full rounded-full bg-[#6f55c9]" style={{ width: `${progress}%` }} />
                            </span>
                          </button>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            task.status === "Aktif"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}>
                            {task.status}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                              aria-label={`${isExpanded ? "Tutup" : "Lihat"} progres siswa ${task.title}`}
                              className="rounded-lg border border-[#d7d2e8] p-2 text-[#382878] hover:bg-[#f5f2ff]"
                            >
                              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteTask(task)}
                              aria-label={`Hapus tugas ${task.title}`}
                              className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr key={`${task.id}-progress`} className="bg-[#faf9ff]">
                          <td colSpan={7} className="px-5 py-4">
                            <h3 className="font-semibold text-[#27243a]">Status pengerjaan siswa</h3>
                            {task.students.length === 0 ? (
                              <p className="mt-2 text-sm text-[#706c7d]">
                                Belum ada siswa aktif yang terhubung ke kelas ini. Tetapkan kelas pada akun siswa agar progres dapat dipantau.
                              </p>
                            ) : (
                              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                {task.students.map((student) => (
                                  <div key={student.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#e2dff0] bg-white p-3">
                                    <div className="min-w-0">
                                      <div className="truncate text-sm font-semibold text-[#27243a]">{student.name}</div>
                                      <div className="mt-0.5 text-xs text-[#706c7d]">{student.nisn || "NISN belum diisi"}</div>
                                    </div>
                                    <select
                                      value={student.status}
                                      disabled={updatingStudentId === student.id}
                                      onChange={(event) => {
                                        if (isSubmissionStatus(event.target.value)) {
                                          void updateStudentStatus(task, student, event.target.value);
                                        }
                                      }}
                                      aria-label={`Status tugas ${student.name}`}
                                      className="max-w-48 rounded-lg border border-[#d7d2e8] bg-white px-2 py-2 text-xs font-medium text-[#343047] disabled:opacity-60"
                                    >
                                      <option value="Belum Selesai">Belum Selesai</option>
                                      <option value="Sedang Dikerjakan">Sedang Dikerjakan</option>
                                      <option value="Selesai">Selesai</option>
                                    </select>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-[#706c7d]">
          Menampilkan {visibleTasks.length} dari {tasks.length} tugas.
        </p>
      </section>
    </>
  );
}
