"use client";

import Link from "next/link";
import { useState } from "react";

type AssignmentOption = {
  classroomId: string;
  classroom: string;
  academicYear: string;
  subjectId: string;
  subject: string;
};

type Report = {
  academicYear: string;
  semester: number;
  classroom: { id: string; name: string };
  subject: { id: string; name: string; code: string };
  totalStudents: number;
  students: {
    id: string;
    name: string;
    nisn: string;
    averageScore: number | null;
    gradeCount: number;
  }[];
};

function csvCell(value: string | number | null) {
  let text = value === null ? "" : String(value);
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function TeacherGradeReport({
  teacher,
  assignments,
  defaultSemester,
}: {
  teacher: string;
  assignments: AssignmentOption[];
  defaultSemester: 1 | 2;
}) {
  const [assignmentKey, setAssignmentKey] = useState("");
  const [semester, setSemester] = useState<1 | 2>(defaultSemester);
  const [report, setReport] = useState<Report | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const assignment = assignments.find(
      (item) => `${item.classroomId}:${item.subjectId}` === assignmentKey,
    );
    if (!assignment) {
      setNotice("Pilih kelas dan mata pelajaran terlebih dahulu.");
      return;
    }

    setLoading(true);
    setReport(null);
    setNotice("");
    try {
      const query = new URLSearchParams({
        classroomId: assignment.classroomId,
        subjectId: assignment.subjectId,
        semester: String(semester),
      });
      const response = await fetch(`/api/Guru/nilai/rekap?${query.toString()}`, {
        cache: "no-store",
      });
      const body = (await response.json()) as Report & { message?: string };
      if (!response.ok) {
        setNotice(body.message ?? "Rekap nilai gagal dimuat.");
        return;
      }
      setReport(body);
    } catch (error) {
      console.error("Gagal memuat rekap nilai:", error);
      setNotice("Tidak dapat menghubungi server untuk memuat rekap nilai.");
    } finally {
      setLoading(false);
    }
  }

  function downloadCsv() {
    if (!report) return;
    const rows = [
      ["No.", "Nama Siswa", "NISN", "Nilai Rata-rata", "Jumlah Penilaian"],
      ...report.students.map((student, index) => [
        String(index + 1),
        student.name,
        student.nisn,
        student.averageScore === null ? "" : student.averageScore.toFixed(2),
        String(student.gradeCount),
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const filePart = `${report.classroom.name}-${report.subject.name}`
      .normalize("NFKD")
      .replace(/[^\w-]+/g, "-")
      .replace(/^-|-$/g, "");
    link.href = url;
    link.download = `rekap-nilai-${filePart}-semester-${report.semester}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <p className="text-sm font-medium text-emerald-700">Ruang Guru · {teacher}</p>
          <h1 className="mt-1 text-2xl font-bold">Rekap Nilai Siswa</h1>
          <p className="mt-2 text-sm text-slate-600">
            Tampilkan dan unduh nilai rata-rata siswa untuk kelas dan mata pelajaran yang Anda ampu.
          </p>
          <nav aria-label="Navigasi guru" className="mt-4 flex flex-wrap gap-2">
            {[
              ["Dashboard", "/guru"],
              ["Kuis & Ujian", "/guru/asesmen"],
              ["Penilaian Tugas", "/guru/penilaian"],
              ["Rekap Nilai", "/guru/rekap-nilai"],
            ].map(([label, href]) => (
              <Link
                key={href}
                href={href}
                aria-current={href === "/guru/rekap-nilai" ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  href === "/guru/rekap-nilai"
                    ? "bg-emerald-800 text-white"
                    : "bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <form onSubmit={(event) => void loadReport(event)} className="grid gap-4 md:grid-cols-[1fr_180px_auto] md:items-end">
            <label className="text-sm font-medium text-slate-700">
              Kelas dan mata pelajaran
              <select
                required
                value={assignmentKey}
                onChange={(event) => {
                  setAssignmentKey(event.target.value);
                  setReport(null);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Pilih kelas dan mata pelajaran</option>
                {assignments.map((item) => (
                  <option
                    key={`${item.classroomId}:${item.subjectId}`}
                    value={`${item.classroomId}:${item.subjectId}`}
                  >
                    {item.classroom} · {item.subject} · {item.academicYear}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Semester
              <select
                value={semester}
                onChange={(event) => {
                  setSemester(Number(event.target.value) as 1 | 2);
                  setReport(null);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value={1}>Semester 1</option>
                <option value={2}>Semester 2</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={loading || assignments.length === 0}
              className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {loading ? "Memuat..." : "Tampilkan"}
            </button>
          </form>
          {!assignments.length ? (
            <p className="mt-4 text-sm text-amber-800">
              Belum ada penugasan kelas dan mata pelajaran aktif.
            </p>
          ) : null}
          {notice ? <p role="status" className="mt-4 text-sm text-rose-700">{notice}</p> : null}
        </section>

        {report ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
              <div>
                <h2 className="font-semibold">{report.classroom.name} · {report.subject.name}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Tahun ajaran {report.academicYear} · Semester {report.semester} ·{" "}
                  {report.totalStudents} siswa
                </p>
              </div>
              <button
                type="button"
                onClick={downloadCsv}
                className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                Unduh CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-5 py-3">No.</th>
                    <th className="px-5 py-3">Nama siswa</th>
                    <th className="px-5 py-3">NISN</th>
                    <th className="px-5 py-3">Rata-rata</th>
                    <th className="px-5 py-3">Jumlah penilaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.students.map((student, index) => (
                    <tr key={student.id}>
                      <td className="px-5 py-3">{index + 1}</td>
                      <td className="px-5 py-3 font-medium">{student.name}</td>
                      <td className="px-5 py-3">{student.nisn || "—"}</td>
                      <td className="px-5 py-3">
                        {student.averageScore === null ? "Belum ada nilai" : student.averageScore.toFixed(2)}
                      </td>
                      <td className="px-5 py-3">{student.gradeCount}</td>
                    </tr>
                  ))}
                  {!report.students.length ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-slate-600">
                        Belum ada siswa aktif di kelas ini.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
