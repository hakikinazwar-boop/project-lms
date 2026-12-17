"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Search,
  Users,
  X,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import type { GradeComponent } from "@/models";

type StudentGrade = { id: string; name: string; score: number; feedback: string };
type StudentSubmission = {
  id: string;
  name: string;
  githubUrl: string;
  note: string;
  attachments: { fileId: string; filename: string }[];
};
type TaskGrade = {
  id: string;
  title: string;
  description: string;
  classroomId: string;
  classroom: string;
  subject: string;
  dueAt: string;
  status: string;
  completed: number;
  target: number;
  graded: number;
  average: number | null;
  pendingStudents: StudentSubmission[];
  gradedStudents: StudentGrade[];
};

export type TeacherGradesData = {
  teacher: string;
  nip: string;
  assignments: { classroomId: string; classroom: string; subjectId: string; subject: string }[];
  tasks: TaskGrade[];
};

const navigation = [
  { href: "/guru", label: "Dashboard", icon: LayoutDashboard },
  { href: "/guru/kelolakelas", label: "Kelas Mengajar", icon: Users },
  { href: "/guru/materitugas", label: "Materi & Tugas", icon: BookOpen },
  { href: "/guru/asesmen", label: "Kuis & Ujian", icon: ClipboardList },
  { href: "/guru/penilaian", label: "Penilaian", icon: ClipboardCheck },
  { href: "/guru/rekap-nilai", label: "Rekap Nilai", icon: FileSpreadsheet },
  { href: "/guru/jadwal", label: "Jadwal Mengajar", icon: CalendarDays },
];

export function TeacherGrades({ data }: { data: TeacherGradesData }) {
  const router = useRouter();
  const pathname = usePathname();
  const [classFilter, setClassFilter] = useState("Semua Kelas");
  const [subjectFilter, setSubjectFilter] = useState("Semua Mata Pelajaran");
  const [search, setSearch] = useState("");
  const [selectedTask, setSelectedTask] = useState<TaskGrade | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [component, setComponent] = useState<GradeComponent>("Tugas & Jobsheet");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const classes = [...new Map(data.assignments.map((item) => [item.classroomId, item.classroom]))];
  const subjects = [...new Set(data.assignments.map((item) => item.subject))];
  const filteredTasks = data.tasks.filter((task) =>
    (classFilter === "Semua Kelas" || task.classroomId === classFilter)
    && (subjectFilter === "Semua Mata Pelajaran" || task.subject === subjectFilter)
    && `${task.title} ${task.description} ${task.subject} ${task.classroom}`.toLowerCase().includes(search.toLowerCase()),
  );

  function openGrading(task: TaskGrade) {
    setSelectedTask(task);
    setNotice("");
    setScores(
      Object.fromEntries(task.pendingStudents.map((student) => [student.id, ""]))
    );
    setFeedbacks(Object.fromEntries(task.pendingStudents.map((student) => [student.id, ""])));
    setComponent("Tugas & Jobsheet");
  }

  async function saveScores() {
    if (!selectedTask) return;
    const entries = Object.entries(scores).filter(([, score]) => score !== "");
    if (!entries.length) {
      setNotice("Masukkan minimal satu nilai.");
      return;
    }
    if (entries.some(([, score]) => Number(score) < 0 || Number(score) > 100)) {
      setNotice("Nilai harus berada antara 0 sampai 100.");
      return;
    }

    setSaving(true);
    setNotice("");
    try {
      for (const [studentId, score] of entries) {
        const response = await fetch("/api/Guru/nilai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            taskId: selectedTask.id,
            studentId,
            score: Number(score),
            component,
            feedback: feedbacks[studentId] ?? "",
          }),
        });
        const result = await response.json() as { message?: string };
        if (!response.ok) {
          setNotice(result.message ?? "Nilai gagal disimpan.");
          return;
        }
      }
      setSelectedTask(null);
      setNotice("Nilai berhasil disimpan.");
      router.refresh();
    } catch (error) {
      console.error("Gagal menyimpan penilaian:", error);
      setNotice("Tidak dapat menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#faf8ff] text-[#292733]">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-[#ece8f3] bg-white lg:flex">
          <div className="flex items-center gap-3 border-b border-[#f0edf5] px-5 py-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#e7d96f] bg-[#f7f5dc] text-xs font-black text-[#493381]">SMK</div>
            <div><p className="text-lg font-black leading-tight text-[#493381]">SMK Citra Negara</p><p className="text-xs text-[#77727f]">Portal Guru</p></div>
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
          <header className="min-h-[132px] bg-gradient-to-r from-[#49317b] to-[#542a9d] px-5 py-8 sm:px-8">
            <p className="text-xl font-bold text-white/90">Tugas dan Penilaian oleh guru mata pelajaran</p>
            <p className="mt-2 text-sm text-white/70 lg:hidden">{data.teacher}</p>
          </header>

          <div className="relative z-10 mx-auto max-w-[1260px] px-4 pb-10 sm:px-8">
            <section className="-mt-10 mb-6 rounded-2xl border border-[#ece8f3] bg-white p-5 shadow-[0_12px_30px_rgba(66,52,105,0.10)]">
              <div className="grid items-end gap-4 md:grid-cols-[180px_220px_1fr]">
                <label className="text-xs font-medium text-[#625d6b]">
                  Kelas
                  <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[#ded8e8] bg-white px-3 text-sm">
                    <option>Semua Kelas</option>
                    {classes.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
                <label className="text-xs font-medium text-[#625d6b]">
                  Mata Pelajaran
                  <select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[#ded8e8] bg-white px-3 text-sm">
                    <option>Semua Mata Pelajaran</option>
                    {subjects.map((subject) => <option key={subject}>{subject}</option>)}
                  </select>
                </label>
                <label className="relative">
                  <span className="sr-only">Cari tugas</span>
                  <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#77727f]" />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari tugas..." className="h-11 w-full rounded-lg border border-[#ded8e8] pl-10 pr-3 text-sm outline-none focus:border-[#7661ac]" />
                </label>
              </div>
            </section>

            {notice ? <p role="status" className="mb-5 rounded-xl border border-[#dff0df] bg-[#f3fbf3] px-4 py-3 text-sm text-[#347647]">{notice}</p> : null}

            <section className="grid gap-5 md:grid-cols-2">
              {filteredTasks.map((task) => {
                const isCompleted = task.completed > 0 && task.graded >= task.completed;
                const progress = task.target ? Math.min(100, (task.completed / task.target) * 100) : 0;
                return (
                  <article key={task.id} className="overflow-hidden rounded-2xl border border-[#ece8f3] bg-white shadow-[0_8px_20px_rgba(45,34,72,0.05)]">
                    <div className={`h-1 ${isCompleted ? "bg-[#9bd15d]" : "bg-[#f4b83f]"}`} />
                    <div className="p-5">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${isCompleted ? "bg-[#dff4dc] text-[#4a7d38]" : "bg-[#fff1d5] text-[#a36b14]"}`}>
                        {isCompleted ? <CheckCircle2 size={12} /> : <span className="h-2 w-2 rounded-full bg-[#f4b83f]" />}
                        {isCompleted ? "Selesai" : "Perlu Dinilai"}
                      </span>
                      <h2 className="mt-3 text-lg font-bold">{task.title}</h2>
                      <p className="mt-1 text-sm text-[#625d6b]">{task.classroom} · {task.subject}</p>

                      {isCompleted ? (
                        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                          <div><p className="text-xs text-[#77727f]">Rata-rata Nilai</p><p className="mt-1 text-lg font-bold text-[#3f8d45]">{task.average?.toFixed(1) ?? "-"}</p></div>
                          <div><p className="text-xs text-[#77727f]">Terkumpul</p><p className="mt-1 text-lg font-bold">{task.graded} / {task.completed}</p></div>
                        </div>
                      ) : (
                        <div className="mt-5 grid grid-cols-2 gap-3">
                          <div className="rounded-xl bg-[#f7f5fb] p-3"><p className="text-xs text-[#77727f]">Terkumpul</p><p className="mt-1 text-sm font-bold">{task.completed} / {task.target}</p></div>
                          <div className="rounded-xl bg-[#f7f5fb] p-3"><p className="text-xs text-[#77727f]">Sudah Dinilai</p><p className="mt-1 text-sm font-bold">{task.graded} / {task.completed}</p></div>
                        </div>
                      )}

                      {!isCompleted ? (
                        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#eeeaf4]"><div className="h-full rounded-full bg-[#493381]" style={{ width: `${progress}%` }} /></div>
                      ) : null}
                      <div className="mt-5 flex justify-end">
                        {task.pendingStudents.length ? (
                          <button type="button" onClick={() => openGrading(task)} className="rounded-lg bg-[#493381] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#3f2a74]">Mulai Menilai</button>
                        ) : (
                          <button type="button" onClick={() => openGrading(task)} className="rounded-lg border border-[#7661ac] px-4 py-2.5 text-xs font-bold text-[#493381]">Lihat Hasil</button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
              {!filteredTasks.length ? (
                <div className="col-span-full rounded-2xl border border-[#ece8f3] bg-white py-14 text-center">
                  <ClipboardCheck className="mx-auto text-[#b8afc9]" size={30} />
                  <p className="mt-3 font-semibold">Tugas belum tersedia</p>
                  <p className="mt-1 text-sm text-[#77727f]">Buat tugas dari menu Materi & Tugas.</p>
                </div>
              ) : null}
            </section>
          </div>
        </div>
      </div>

      {selectedTask ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#201a2d]/45 p-4">
          <section role="dialog" aria-modal="true" className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div><h2 className="text-xl font-bold">{selectedTask.title}</h2><p className="mt-1 text-sm text-[#77727f]">{selectedTask.classroom} · {selectedTask.subject}</p></div>
              <button type="button" aria-label="Tutup" onClick={() => setSelectedTask(null)} className="rounded-lg p-2 text-[#77727f] hover:bg-[#f4f1fb]"><X size={19} /></button>
            </div>
            {selectedTask.pendingStudents.length ? (
              <div className="mt-6 space-y-3">
                <label className="block text-xs font-medium text-[#625d6b]">
                  Komponen penilaian
                  <select
                    value={component}
                    onChange={(event) => setComponent(event.target.value as GradeComponent)}
                    className="mt-2 h-10 w-full rounded-lg border border-[#ded8e8] bg-white px-3 text-sm"
                  >
                    <option value="Tugas & Jobsheet">Tugas &amp; Jobsheet (25%)</option>
                    <option value="Kuis & Responsif">Kuis &amp; Responsif (15%)</option>
                    <option value="Praktik Lab">Praktik Lab (35%)</option>
                    <option value="Sumatif PTS">Sumatif PTS (25%)</option>
                  </select>
                </label>
                {selectedTask.pendingStudents.map((student) => (
                  <div key={student.id} className="rounded-xl border border-[#ece8f3] px-4 py-3">
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <span className="font-medium">{student.name}</span>
                      <label className="flex items-center gap-2 text-xs text-[#77727f]">
                        Nilai
                        <input type="number" min={0} max={100} value={scores[student.id] ?? ""} onChange={(event) => setScores((current) => ({ ...current, [student.id]: event.target.value }))} placeholder="0-100" className="h-10 w-24 rounded-lg border border-[#ded8e8] px-3 text-right text-sm text-[#292733]" />
                      </label>
                    </div>
                    {student.githubUrl || student.attachments.length || student.note ? (
                      <div className="mt-3 space-y-2 border-t border-[#f0edf5] pt-3 text-xs">
                        {student.githubUrl ? (
                          <a href={student.githubUrl} target="_blank" rel="noreferrer" className="block font-medium text-[#493381] hover:underline">
                            Repository: {student.githubUrl}
                          </a>
                        ) : null}
                        {student.attachments.map((file) => (
                          <a key={file.fileId} href={`/api/Siswa/tugas/${selectedTask.id}/files/${file.fileId}`} className="block font-medium text-[#493381] hover:underline">
                            Lampiran: {file.filename}
                          </a>
                        ))}
                        {student.note ? <p className="whitespace-pre-wrap text-[#625d6b]">{student.note}</p> : null}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#a36b14]">Belum ada lampiran atau tautan pada pengumpulan ini.</p>
                    )}
                    <label className="mt-3 block text-xs text-[#77727f]">
                      Catatan untuk siswa
                      <textarea
                        value={feedbacks[student.id] ?? ""}
                        onChange={(event) => setFeedbacks((current) => ({ ...current, [student.id]: event.target.value }))}
                        maxLength={1000}
                        rows={2}
                        placeholder="Berikan masukan untuk hasil pekerjaan siswa..."
                        className="mt-1 w-full resize-y rounded-lg border border-[#ded8e8] px-3 py-2 text-sm text-[#292733]"
                      />
                    </label>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-6 space-y-2">
                {selectedTask.gradedStudents.map((student) => (
                  <div key={student.id} className="rounded-xl border border-[#ece8f3] px-4 py-3 text-sm">
                    <div className="flex items-center justify-between gap-4"><span>{student.name}</span><strong>{student.score}</strong></div>
                    {student.feedback ? <p className="mt-2 text-xs text-[#625d6b]">{student.feedback}</p> : null}
                  </div>
                ))}
                {!selectedTask.gradedStudents.length ? <p className="rounded-xl bg-[#faf8ff] p-4 text-sm text-[#77727f]">Belum ada nilai.</p> : null}
              </div>
            )}
            {notice ? <p className="mt-4 text-sm text-[#a36b14]">{notice}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setSelectedTask(null)} className="rounded-lg border border-[#ded8e8] px-4 py-2.5 text-sm font-semibold">Tutup</button>
              {selectedTask.pendingStudents.length ? <button type="button" disabled={saving} onClick={saveScores} className="rounded-lg bg-[#493381] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Menyimpan..." : "Simpan Nilai"}</button> : null}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
