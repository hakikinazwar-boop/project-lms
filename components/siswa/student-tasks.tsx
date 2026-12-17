"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock3,
  CloudUpload,
  FileArchive,
  FileText,
  Filter,
  GitBranch,
  History,
  Link2,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";

export type StudentTaskStatus =
  | "Belum Kumpul"
  | "Draft Tersimpan"
  | "Menunggu Review"
  | "Sudah Dinilai";

type ChecklistId = "project" | "files" | "repository";

type TaskAttachment = {
  fileId: string;
  filename: string;
  size: number;
};

type TaskChecklist = {
  id: ChecklistId;
  label: string;
  completed: boolean;
};

type TaskActivity = {
  message: string;
  createdAt: string;
};

export type StudentTaskItem = {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectCode: string;
  teacher: string;
  dueAt: string;
  overdue: boolean;
  urgent: boolean;
  status: StudentTaskStatus;
  score: number | null;
  githubUrl: string;
  note: string;
  attachments: TaskAttachment[];
  checklist: TaskChecklist[];
  activityLog: TaskActivity[];
  savedAt: string | null;
};

export interface StudentTasksData {
  student: string;
  classroom: string;
  academicYear: string;
  tasks: StudentTaskItem[];
}

type TaskFilter = "Semua Tugas" | "Belum Dikerjakan" | "Tersimpan Draft" | "Menunggu Review" | "Sudah Dinilai";
type SubmissionStatus = "Sedang Dikerjakan" | "Selesai";

type UpdatedSubmission = {
  status: SubmissionStatus;
  githubUrl: string;
  note: string;
  attachments: TaskAttachment[];
  checklist: TaskChecklist[];
  submittedAt: string | null;
  completedAt: string | null;
  activityLog: TaskActivity[];
  updatedAt: string;
};

type SaveResponse = {
  message?: string;
  submission?: UpdatedSubmission;
};

const checklistDefaults: TaskChecklist[] = [
  { id: "project", label: "Pekerjaan sudah sesuai instruksi tugas", completed: false },
  { id: "files", label: "Berkas proyek sudah diperiksa dan siap dikirim", completed: false },
  { id: "repository", label: "Tautan Git dapat dibuka oleh guru", completed: false },
];

const filters: TaskFilter[] = [
  "Semua Tugas",
  "Belum Dikerjakan",
  "Tersimpan Draft",
  "Menunggu Review",
  "Sudah Dinilai",
];

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

const formatSize = (size: number) =>
  size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;

const statusClass: Record<StudentTaskStatus, string> = {
  "Belum Kumpul": "bg-[#fff0ee] text-[#c33b35]",
  "Draft Tersimpan": "bg-[#fff3e5] text-[#a75e1e]",
  "Menunggu Review": "bg-[#e9edff] text-[#48589a]",
  "Sudah Dinilai": "bg-[#e1f8eb] text-[#08734f]",
};

function getTaskCount(tasks: StudentTaskItem[], filter: TaskFilter) {
  if (filter === "Semua Tugas") return tasks.length;
  if (filter === "Belum Dikerjakan") {
    return tasks.filter((task) => task.status === "Belum Kumpul").length;
  }
  if (filter === "Tersimpan Draft") {
    return tasks.filter((task) => task.status === "Draft Tersimpan").length;
  }
  if (filter === "Menunggu Review") {
    return tasks.filter((task) => task.status === "Menunggu Review").length;
  }
  return tasks.filter((task) => task.status === "Sudah Dinilai").length;
}

export function StudentTasks({ data }: { data: StudentTasksData }) {
  const [tasks, setTasks] = useState(data.tasks);
  const [activeFilter, setActiveFilter] = useState<TaskFilter>("Semua Tugas");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("Semua Mata Pelajaran");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(data.tasks[0]?.id ?? "");

  const subjects = [...new Set(tasks.map((task) => task.subject))];
  const urgentCount = tasks.filter((task) => task.urgent).length;
  const reviewCount = tasks.filter((task) => task.status === "Menunggu Review").length;
  const gradedTasks = tasks.filter((task) => task.score !== null);
  const averageScore = gradedTasks.length
    ? gradedTasks.reduce((total, task) => total + (task.score ?? 0), 0) / gradedTasks.length
    : null;
  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesStatus =
        activeFilter === "Semua Tugas" ||
        (activeFilter === "Belum Dikerjakan" && task.status === "Belum Kumpul") ||
        (activeFilter === "Tersimpan Draft" && task.status === "Draft Tersimpan") ||
        (activeFilter === "Menunggu Review" && task.status === "Menunggu Review") ||
        (activeFilter === "Sudah Dinilai" && task.status === "Sudah Dinilai");
      const matchesSubject = subjectFilter === "Semua Mata Pelajaran" || task.subject === subjectFilter;
      const matchesSearch =
        !query || `${task.title} ${task.description} ${task.subject} ${task.teacher}`.toLowerCase().includes(query);
      return matchesStatus && matchesSubject && matchesSearch && (!urgentOnly || task.urgent);
    });
  }, [activeFilter, search, subjectFilter, tasks, urgentOnly]);
  const selectedTask =
    filteredTasks.find((task) => task.id === selectedTaskId) ?? filteredTasks[0] ?? null;

  function updateTask(updatedTask: StudentTaskItem) {
    setTasks((current) =>
      current.map((task) => (task.id === updatedTask.id ? updatedTask : task)),
    );
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-4">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#72788a]">
            Portal Vokasi Siswa <span className="px-1 text-[#a2a4b2]">›</span>
            <span className="text-[#08745a]">Kompetensi Keahlian</span>
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#173c35] sm:text-3xl">
            Tugas &amp; Praktik Kejuruan
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-5 text-[#70788a]">
            Kelola jobsheet lab, unggah repositori praktikum teknis, dan pantau hasil evaluasi pengajar secara real-time.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/siswa/materi"
            className="inline-flex items-center gap-2 rounded-lg border border-[#e5e7ee] bg-white px-3 py-2.5 text-xs font-semibold text-[#354153] hover:bg-[#f8f9fc]"
          >
            <BookOpen size={15} /> Materi Belajar
          </Link>
          <a
            href="https://docs.github.com/id/get-started"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-[#075640] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#064a37]"
          >
            <GitBranch size={15} /> Petunjuk Git
          </a>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan tugas">
        <SummaryCard
          label="Semester"
          value={data.academicYear}
          detail={`${tasks.length} total tugas aktif`}
          icon={<CheckSquare size={18} />}
          color="text-[#46589a] bg-[#edf0ff]"
        />
        <SummaryCard
          label="Tindakan Diperlukan"
          value={urgentCount}
          detail="Tenggat dalam 24 jam atau lewat"
          icon={<Clock3 size={18} />}
          color="text-[#ca443d] bg-[#fff0ee]"
        />
        <SummaryCard
          label="Menunggu Review"
          value={reviewCount}
          detail="Tugas terkumpul, menunggu guru"
          icon={<FileText size={18} />}
          color="text-[#4c5791] bg-[#edf0ff]"
        />
        <SummaryCard
          label="Pencapaian Kompetensi"
          value={averageScore === null ? "—" : averageScore.toFixed(1)}
          detail={`${gradedTasks.length} tugas sudah dinilai`}
          icon={<CheckCircle2 size={18} />}
          color="text-[#08734f] bg-[#e1f8eb]"
        />
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => setActiveFilter(filter)}
            className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-[11px] font-semibold ${
              activeFilter === filter
                ? "bg-[#075640] text-white"
                : "bg-white text-[#4c5265] ring-1 ring-[#e8e9f0] hover:bg-[#f6f7fb]"
            }`}
          >
            {filter}
            <span className={`rounded-full px-1.5 py-0.5 text-[9px] ${
              activeFilter === filter ? "bg-white/15" : "bg-[#eef0f6]"
            }`}>
              {getTaskCount(tasks, filter)}
            </span>
          </button>
        ))}
      </div>

      <section className="grid gap-2 lg:grid-cols-[minmax(240px,1fr)_230px_185px_auto]">
        <label className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#878d9b]" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari judul modul, instruktur, atau kata kunci jobsheet..."
            className="h-10 w-full rounded-lg border border-[#e5e7ee] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#65ad91]"
          />
        </label>
        <select
          aria-label="Filter mata pelajaran"
          value={subjectFilter}
          onChange={(event) => setSubjectFilter(event.target.value)}
          className="h-10 rounded-lg border border-[#e5e7ee] bg-white px-3 text-xs text-[#42495d]"
        >
          <option>Semua Mata Pelajaran</option>
          {subjects.map((subject) => <option key={subject}>{subject}</option>)}
        </select>
        <button
          type="button"
          onClick={() => setUrgentOnly((current) => !current)}
          aria-pressed={urgentOnly}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold ${
            urgentOnly
              ? "border-[#efb9b4] bg-[#fff0ee] text-[#b23c36]"
              : "border-[#e5e7ee] bg-white text-[#545b6e]"
          }`}
        >
          <Filter size={14} /> Tenggat Terdekat {urgentOnly ? "✓" : ""}
        </button>
        <button
          type="button"
          onClick={() => {
            setSearch("");
            setSubjectFilter("Semua Mata Pelajaran");
            setUrgentOnly(false);
            setActiveFilter("Semua Tugas");
          }}
          className="h-10 rounded-lg border border-[#e5e7ee] bg-white px-3 text-xs font-medium text-[#616879] hover:bg-[#f8f9fc]"
        >
          Reset Filter
        </button>
      </section>

      {!data.tasks.length ? (
        <section className="rounded-2xl border border-dashed border-[#d9dce6] bg-white px-5 py-14 text-center">
          <FileText className="mx-auto text-[#8b91a2]" size={32} />
          <h2 className="mt-3 font-semibold text-[#343b4f]">Belum ada tugas aktif</h2>
          <p className="mt-1 text-sm text-[#747c8c]">
            Tugas kelas {data.classroom} akan muncul setelah guru menerbitkannya.
          </p>
        </section>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(250px,0.82fr)_minmax(0,1.18fr)]">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#273347]">Daftar Modul Praktik</h2>
              <span className="text-[10px] text-[#7b8190]">Menampilkan {filteredTasks.length} dari {tasks.length} tugas</span>
            </div>
            {filteredTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                selected={selectedTask?.id === task.id}
                onSelect={() => setSelectedTaskId(task.id)}
              />
            ))}
            {!filteredTasks.length ? (
              <div className="rounded-xl border border-dashed border-[#d8dce6] bg-white p-8 text-center text-sm text-[#757d8c]">
                Tidak ada tugas yang cocok dengan filter.
              </div>
            ) : null}
          </section>

          {selectedTask ? (
            <TaskDetail
              key={selectedTask.id}
              task={selectedTask}
              onSaved={updateTask}
            />
          ) : null}
        </div>
      )}

      <footer className="flex items-center justify-between gap-4 rounded-xl bg-[#064b3c] p-4 text-white">
        <div>
          <p className="text-xs font-semibold text-[#9be9c3]">SMK Bisa Hebat · {data.student}</p>
          <p className="mt-1 text-[11px] text-white/75">Kelas {data.classroom}</p>
        </div>
        <p className="hidden text-xs text-white/70 sm:block">{data.academicYear}</p>
      </footer>
    </div>
  );
}

function TaskCard({
  task,
  selected,
  onSelect,
}: {
  task: StudentTaskItem;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`block w-full rounded-xl border bg-white p-3.5 text-left shadow-sm transition hover:border-[#60a78b] ${
        selected ? "border-l-4 border-l-[#07805e] border-[#78b89f]" : "border-[#e8e9f0]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-md bg-[#edf0ff] px-2 py-1 text-[9px] font-bold text-[#48578e]">
          {task.subject}
        </span>
        <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${statusClass[task.status]}`}>
          {task.status}
        </span>
      </div>
      <h3 className="mt-2.5 text-sm font-bold leading-5 text-[#283449]">{task.title}</h3>
      <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#727a89]">{task.description}</p>
      {task.score !== null ? (
        <p className="mt-2 text-xs font-semibold text-[#08734f]">Nilai: {task.score}</p>
      ) : null}
      <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-[#697283]">
        <span className="truncate">{task.teacher}</span>
        <span className={`shrink-0 font-semibold ${task.overdue ? "text-[#bd3a34]" : ""}`}>
          {task.overdue ? "Terlambat · " : "Tenggat · "}{dateTime(task.dueAt)}
        </span>
      </div>
    </button>
  );
}

function TaskDetail({
  task,
  onSaved,
}: {
  task: StudentTaskItem;
  onSaved: (task: StudentTaskItem) => void;
}) {
  const graded = task.status === "Sudah Dinilai";
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#edf0ff] px-2 py-1 text-[9px] font-bold text-[#48578e]">
                {task.subject}
              </span>
              <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${statusClass[task.status]}`}>
                {task.status}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold leading-6 text-[#283449]">{task.title}</h2>
          </div>
          {task.score !== null ? (
            <div className="rounded-xl bg-[#e7f8ef] px-3 py-2 text-center">
              <p className="text-[9px] font-semibold text-[#507364]">Nilai</p>
              <p className="text-lg font-bold text-[#08734f]">{task.score}</p>
            </div>
          ) : null}
        </div>

        <div className="mt-4 grid gap-2 rounded-xl bg-[#f3f4fc] p-3 sm:grid-cols-3">
          <InfoCell label="Batas Tenggat" value={dateTime(task.dueAt)} alert={task.overdue} />
          <InfoCell label="Nilai Guru" value={task.score === null ? "Menunggu penilaian" : `${task.score} / 100`} />
          <InfoCell label="Penguji/Guru" value={task.teacher} />
        </div>

        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#29364a]">
            <CheckSquare size={15} className="text-[#08745a]" /> Instruksi &amp; Kriteria Penilaian
          </h3>
          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-[#596273]">{task.description}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              "Implementasi mengikuti instruksi jobsheet",
              "Berkas proyek dapat dibuka dan diperiksa",
              "Repository dapat diakses guru",
              "Catatan pengumpulan menjelaskan hasil pekerjaan",
            ].map((requirement) => (
              <div key={requirement} className="flex items-start gap-2 rounded-lg bg-[#f0f1ff] p-2.5 text-[10px] leading-4 text-[#515b79]">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#148364]" />
                {requirement}
              </div>
            ))}
          </div>
        </div>
      </section>

      <TaskSubmissionForm
        key={task.id}
        task={task}
        locked={graded}
        onSaved={onSaved}
      />

      <TaskHistory task={task} />
    </div>
  );
}

function TaskSubmissionForm({
  task,
  locked,
  onSaved,
}: {
  task: StudentTaskItem;
  locked: boolean;
  onSaved: (task: StudentTaskItem) => void;
}) {
  const [savedTask, setSavedTask] = useState(task);
  const [githubUrl, setGithubUrl] = useState(task.githubUrl);
  const [note, setNote] = useState(task.note);
  const [checklist, setChecklist] = useState(
    task.checklist.length ? task.checklist : checklistDefaults,
  );
  const [files, setFiles] = useState<File[]>([]);
  const [savingAction, setSavingAction] = useState<"draft" | "submit" | "delete" | null>(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const existingSize = savedTask.attachments.reduce((total, file) => total + file.size, 0);
  const selectedSize = files.reduce((total, file) => total + file.size, 0);
  const totalSize = existingSize + selectedSize;
  const checklistComplete =
    checklist.length === checklistDefaults.length && checklist.every((item) => item.completed);

  function addFiles(fileList: FileList | File[]) {
    if (locked) return;
    setMessage("");
    const allowed = /\.(zip|rar|7z|tar|gz|pdf)$/i;
    const nextFiles = Array.from(fileList);
    if (nextFiles.some((file) => !allowed.test(file.name))) {
      setIsError(true);
      setMessage("Format berkas harus ZIP, RAR, 7Z, TAR, GZ, atau PDF.");
      return;
    }
    if (savedTask.attachments.length + files.length + nextFiles.length > 5) {
      setIsError(true);
      setMessage("Maksimal 5 berkas untuk tugas ini.");
      return;
    }
    if (totalSize + nextFiles.reduce((sum, file) => sum + file.size, 0) > 50 * 1024 * 1024) {
      setIsError(true);
      setMessage("Total ukuran lampiran maksimal 50 MB.");
      return;
    }
    setFiles((current) => [...current, ...nextFiles]);
  }

  async function saveSubmission(action: "draft" | "submit") {
    setMessage("");
    setIsError(false);
    if (action === "submit") {
      if (!checklistComplete) {
        setIsError(true);
        setMessage("Centang semua checklist sebelum mengumpulkan tugas.");
        return;
      }
      if (!githubUrl.trim() && savedTask.attachments.length + files.length === 0) {
        setIsError(true);
        setMessage("Lampirkan berkas proyek atau tautan Git sebelum mengumpulkan tugas.");
        return;
      }
    }

    const formData = new FormData();
    formData.set("action", action);
    formData.set("githubUrl", githubUrl);
    formData.set("note", note);
    formData.set("checklist", JSON.stringify(checklist));
    files.forEach((file) => formData.append("files", file));

    setSavingAction(action);
    try {
      const response = await fetch(`/api/Siswa/tugas/${task.id}`, {
        method: "PATCH",
        body: formData,
      });
      const result: SaveResponse = await response.json();
      if (!response.ok || !result.submission) {
        throw new Error(result.message ?? "Pengumpulan tugas gagal disimpan.");
      }

      const submission = result.submission;
      const nextTask: StudentTaskItem = {
        ...savedTask,
        status: submission.status === "Selesai" ? "Menunggu Review" : "Draft Tersimpan",
        githubUrl: submission.githubUrl,
        note: submission.note,
        attachments: submission.attachments,
        checklist: submission.checklist,
        activityLog: submission.activityLog,
        savedAt: submission.updatedAt,
        overdue:
          savedTask.overdue &&
          submission.status !== "Selesai",
        urgent: savedTask.urgent && submission.status !== "Selesai",
      };
      setSavedTask(nextTask);
      setFiles([]);
      setChecklist(submission.checklist);
      onSaved(nextTask);
      setMessage(result.message ?? "Perubahan tersimpan.");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi server.");
    } finally {
      setSavingAction(null);
    }
  }

  async function deleteDraft() {
    if (!window.confirm(`Hapus draf tugas "${task.title}" beserta lampirannya?`)) return;
    setMessage("");
    setIsError(false);
    setSavingAction("delete");
    try {
      const response = await fetch(`/api/Siswa/tugas/${task.id}`, { method: "DELETE" });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        throw new Error(result.message ?? "Draf tugas gagal dihapus.");
      }

      const nextTask: StudentTaskItem = {
        ...savedTask,
        status: "Belum Kumpul",
        githubUrl: "",
        note: "",
        attachments: [],
        checklist: checklistDefaults,
        activityLog: [],
        savedAt: null,
      };
      setSavedTask(nextTask);
      setGithubUrl("");
      setNote("");
      setFiles([]);
      setChecklist(checklistDefaults);
      onSaved(nextTask);
      setMessage(result.message ?? "Draf tugas berhasil dihapus.");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi server.");
    } finally {
      setSavingAction(null);
    }
  }

  return (
    <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#283449]">
            <CloudUpload size={17} className="text-[#08745a]" /> Unggah Berkas &amp; Repositori Tugas
          </h2>
          <p className="mt-1 text-[10px] text-[#737b8a]">
            Kirim pekerjaan akhir untuk evaluasi guru mata pelajaran.
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${
          savedTask.status === "Menunggu Review" || savedTask.status === "Sudah Dinilai"
            ? "bg-[#e9edff] text-[#48589a]"
            : "bg-[#e1f8eb] text-[#08734f]"
        }`}>
          {savedTask.status}
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div>
          <label htmlFor={`files-${task.id}`} className="mb-1.5 block text-[10px] font-semibold text-[#4d5567]">
            Berkas Proyek (ZIP / PDF, maks. 50 MB)
          </label>
          <label
            htmlFor={`files-${task.id}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              addFiles(event.dataTransfer.files);
            }}
            className="flex min-h-[116px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#89c9ad] bg-[#f4fbf7] p-4 text-center hover:bg-[#eef9f3]"
          >
            <CloudUpload size={23} className="text-[#07805e]" />
            <span className="mt-2 text-xs font-semibold text-[#3d4c46]">Pilih atau tarik berkas ke sini</span>
            <span className="mt-1 text-[10px] text-[#758178]">ZIP, RAR, 7Z, TAR, GZ, PDF · maksimal 5 berkas / 50 MB</span>
          </label>
          <input
            id={`files-${task.id}`}
            type="file"
            multiple
            accept=".zip,.rar,.7z,.tar,.gz,.pdf"
            className="sr-only"
            disabled={locked}
            onChange={(event) => {
              if (event.target.files) addFiles(event.target.files);
              event.target.value = "";
            }}
          />
          {savedTask.attachments.map((file) => (
            <a
              key={file.fileId}
              href={`/api/Siswa/tugas/${task.id}/files/${file.fileId}`}
              className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#e5e8ee] p-2.5 text-xs hover:bg-[#f8f9fc]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FileArchive size={16} className="shrink-0 text-[#168264]" />
                <span className="truncate font-medium text-[#414a5d]">{file.filename}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-[10px] text-[#758091]">
                {formatSize(file.size)} <ArrowDownToLine size={13} />
              </span>
            </a>
          ))}
          {files.map((file, index) => (
            <div key={`${file.name}-${file.lastModified}-${index}`} className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#dcefe4] bg-[#f5fbf7] p-2.5 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <FileArchive size={16} className="shrink-0 text-[#168264]" />
                <span className="truncate font-medium text-[#414a5d]">{file.name}</span>
                <span className="shrink-0 text-[10px] text-[#758091]">{formatSize(file.size)}</span>
              </span>
              <button
                type="button"
                aria-label={`Hapus ${file.name}`}
                onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                className="rounded p-1 text-[#778090] hover:bg-white hover:text-red-600"
              >
                <X size={14} />
              </button>
            </div>
          ))}
          <p className="mt-1 text-right text-[10px] text-[#788091]">{formatSize(totalSize)} / 50 MB terpakai</p>
        </div>

        <div className="space-y-3">
          <label className="block text-[10px] font-semibold text-[#4d5567]">
            <span className="flex items-center gap-1.5"><Link2 size={13} /> Tautan GitHub / GitLab</span>
            <input
              type="url"
              value={githubUrl}
              onChange={(event) => setGithubUrl(event.target.value)}
              disabled={locked}
              placeholder="https://github.com/username/repository"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#dfe2e9] px-3 text-xs font-normal outline-none focus:border-[#69ac91] disabled:bg-[#f4f5f8]"
            />
          </label>
          <label className="block text-[10px] font-semibold text-[#4d5567]">
            Catatan untuk Pengajar (opsional)
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={locked}
              maxLength={1500}
              rows={3}
              placeholder="Jelaskan hasil pekerjaan atau kendala yang perlu diketahui guru."
              className="mt-1.5 w-full resize-y rounded-lg border border-[#dfe2e9] p-3 text-xs font-normal leading-5 outline-none focus:border-[#69ac91] disabled:bg-[#f4f5f8]"
            />
          </label>
          <div className="rounded-xl bg-[#f1f2fc] p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-bold text-[#444e72]">
              <CheckSquare size={13} /> Checklist Kesiapan Tugas ({checklist.filter((item) => item.completed).length}/{checklist.length})
            </p>
            <div className="mt-2 space-y-2">
              {checklist.map((item) => (
                <label key={item.id} className="flex cursor-pointer items-start gap-2 text-[10px] leading-4 text-[#4d566d]">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    disabled={locked}
                    onChange={(event) =>
                      setChecklist((current) =>
                        current.map((entry) =>
                          entry.id === item.id ? { ...entry, completed: event.target.checked } : entry,
                        ),
                      )
                    }
                    className="mt-0.5 accent-[#08745a]"
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {message ? (
        <p
          role={isError ? "alert" : "status"}
          className={`mt-3 rounded-lg px-3 py-2 text-xs ${
            isError ? "bg-red-50 text-red-700" : "bg-[#eff9f3] text-[#08734f]"
          }`}
        >
          {message}
        </p>
      ) : null}

      <div className="mt-4 flex flex-col-reverse justify-between gap-3 border-t border-[#eceef2] pt-4 sm:flex-row sm:items-center">
        <p className="text-[10px] text-[#7b8290]">
          {savedTask.savedAt ? `Terakhir disimpan ${dateTime(savedTask.savedAt)}` : "Draf belum disimpan"}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          {savedTask.status === "Draft Tersimpan" && (
            <button
              type="button"
              onClick={() => void deleteDraft()}
              disabled={locked || savingAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 size={14} />
              {savingAction === "delete" ? "Menghapus..." : "Hapus Draf"}
            </button>
          )}
          <button
            type="button"
            onClick={() => saveSubmission("draft")}
            disabled={locked || savingAction !== null}
            className="rounded-lg border border-[#e0e3ec] bg-white px-3 py-2.5 text-xs font-semibold text-[#454c60] hover:bg-[#f7f8fb] disabled:opacity-50"
          >
            {savingAction === "draft" ? "Menyimpan..." : "Simpan sebagai Draf"}
          </button>
          <button
            type="button"
            onClick={() => saveSubmission("submit")}
            disabled={locked || savingAction !== null}
            className="inline-flex items-center gap-2 rounded-lg bg-[#075640] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#064a37] disabled:opacity-50"
          >
            <Send size={14} />
            {savingAction === "submit" ? "Mengirim..." : "Kirim & Kumpulkan Tugas"}
          </button>
        </div>
      </div>
      {locked ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-[#08734f]">
          <CheckCircle2 size={14} /> Tugas ini sudah dinilai dan pengumpulan dikunci.
        </p>
      ) : null}
    </section>
  );
}

function TaskHistory({ task }: { task: StudentTaskItem }) {
  return (
    <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 text-sm font-bold text-[#29364a]">
        <History size={15} className="text-[#6b7182]" /> Riwayat Pengumpulan &amp; Log Aktivitas
        <span className="ml-auto text-[10px] font-medium text-[#7b8290]">
          {task.activityLog.length} aktivitas
        </span>
      </h2>
      {task.activityLog.length ? (
        <div className="mt-3 space-y-2">
          {[...task.activityLog].reverse().map((activity, index) => (
            <div key={`${activity.createdAt}-${index}`} className="flex items-start gap-2 rounded-lg bg-[#f6f7fb] p-2.5">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#168264]" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#42495c]">{activity.message}</p>
                <p className="mt-1 text-[10px] text-[#7b8290]">{dateTime(activity.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#7b8290]">Aktivitas pengumpulan tugas akan tercatat di sini.</p>
      )}
    </section>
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

function InfoCell({
  label,
  value,
  alert = false,
}: {
  label: string;
  value: string;
  alert?: boolean;
}) {
  return (
    <div>
      <p className="text-[9px] font-medium text-[#757c8b]">{label}</p>
      <p className={`mt-1 text-xs font-semibold ${alert ? "text-[#c23832]" : "text-[#263449]"}`}>{value}</p>
    </div>
  );
}
