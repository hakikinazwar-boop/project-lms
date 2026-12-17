"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  LoaderCircle,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  CurriculumGradeOptions,
  CurriculumGradePreview,
} from "@/lib/curriculum-grade-generation";

type CurriculumReportHistoryItem = {
  id: string;
  title: string;
  format: "csv";
  rowCount: number;
  createdAt: string;
};

const PAGE_SIZE = 4;

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function escapeCsv(value: string) {
  const safeValue = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

export function GradeGeneration({
  options,
  initialPreview,
}: {
  options: CurriculumGradeOptions;
  initialPreview: CurriculumGradePreview | null;
}) {
  const [subjectId, setSubjectId] = useState(initialPreview?.subject.id ?? "");
  const [classroomId, setClassroomId] = useState(initialPreview?.classroom.id ?? "");
  const [semester, setSemester] = useState<"1" | "2">(String(options.currentSemester) as "1" | "2");
  const [preview, setPreview] = useState(initialPreview);
  const [history, setHistory] = useState<CurriculumReportHistoryItem[]>([]);
  const [page, setPage] = useState(0);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    if (!subjectId || !classroomId) {
      return () => controller.abort();
    }

    async function loadPreview() {
      setLoadingPreview(true);
      try {
        const query = new URLSearchParams({ subjectId, classroomId, semester });
        const response = await fetch(`/api/Kurikulum/nilai?${query}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json() as CurriculumGradePreview | { message?: string };
        if (!response.ok) {
          throw new Error("message" in result ? result.message : "Pratinjau nilai gagal dimuat.");
        }
        setPreview(result as CurriculumGradePreview);
        setPage(0);
        setNotice("");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("Gagal memuat pratinjau nilai Kurikulum:", error);
        setPreview(null);
        setNotice(error instanceof Error ? error.message : "Pratinjau nilai gagal dimuat.");
      } finally {
        if (!controller.signal.aborted) setLoadingPreview(false);
      }
    }

    void loadPreview();
    return () => controller.abort();
  }, [subjectId, classroomId, semester]);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      try {
        const response = await fetch("/api/Kurikulum/laporan", { cache: "no-store" });
        const result = await response.json() as {
          message?: string;
          reports?: CurriculumReportHistoryItem[];
        };
        if (!response.ok) throw new Error(result.message ?? "Riwayat ekspor gagal dimuat.");
        if (active) setHistory(result.reports ?? []);
      } catch (error) {
        console.error("Gagal memuat riwayat ekspor Kurikulum:", error);
        if (active) setNotice(error instanceof Error ? error.message : "Riwayat ekspor gagal dimuat.");
      }
    }
    void loadHistory();
    return () => {
      active = false;
    };
  }, []);

  const totalPages = Math.ceil((preview?.students.length ?? 0) / PAGE_SIZE);
  const visibleStudents = useMemo(
    () => preview?.students.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) ?? [],
    [preview, page],
  );

  async function generateReport() {
    if (!preview) return;
    setGenerating(true);
    setNotice("");
    try {
      const response = await fetch("/api/Kurikulum/laporan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId, classroomId, semester }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setNotice(result.message ?? "Laporan gagal dibuat.");
        return;
      }

      const filename = response.headers
        .get("Content-Disposition")
        ?.match(/filename="([^"]+)"/)?.[1] ?? "laporan-nilai.csv";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      const historyResponse = await fetch("/api/Kurikulum/laporan", { cache: "no-store" });
      if (!historyResponse.ok) {
        setNotice("Laporan sudah diunduh, tetapi riwayat belum dapat diperbarui.");
        return;
      }
      const result = await historyResponse.json() as { reports: CurriculumReportHistoryItem[] };
      setHistory(result.reports);
      setNotice("Laporan nilai berhasil dibuat dan disimpan ke riwayat.");
    } catch (error) {
      console.error("Gagal membuat laporan nilai Kurikulum:", error);
      setNotice("Tidak dapat menghubungi server untuk membuat laporan.");
    } finally {
      setGenerating(false);
    }
  }

  async function downloadArchivedReport(report: CurriculumReportHistoryItem) {
    try {
      const response = await fetch(`/api/Kurikulum/laporan/${report.id}`);
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setNotice(result.message ?? "Laporan gagal diunduh.");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${report.id}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(`Mengunduh ${report.title}.`);
    } catch (error) {
      console.error("Gagal mengunduh laporan Kurikulum:", error);
      setNotice("Tidak dapat menghubungi server untuk mengunduh laporan.");
    }
  }

  async function deleteArchivedReport(report: CurriculumReportHistoryItem) {
    if (!window.confirm(`Hapus arsip laporan "${report.title}"?`)) return;
    setNotice("");
    try {
      const response = await fetch(`/api/Kurikulum/laporan/${report.id}`, { method: "DELETE" });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        setNotice(result.message ?? "Arsip laporan gagal dihapus.");
        return;
      }
      setHistory((current) => current.filter((item) => item.id !== report.id));
      setNotice(result.message ?? "Arsip laporan berhasil dihapus.");
    } catch (error) {
      console.error("Gagal menghapus arsip laporan Kurikulum:", error);
      setNotice("Tidak dapat menghubungi server untuk menghapus arsip.");
    }
  }

  function exportHistory() {
    const csvRows = [
      ["Judul Laporan", "Format", "Jumlah Siswa", "Tanggal Dibuat"],
      ...history.map((report) => [
        report.title,
        report.format.toUpperCase(),
        String(report.rowCount),
        formatDate(report.createdAt),
      ]),
    ];
    const content = `\uFEFF${csvRows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "riwayat-laporan-nilai.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const pageStart = preview?.students.length ? page * PAGE_SIZE + 1 : 0;
  const pageEnd = Math.min((page + 1) * PAGE_SIZE, preview?.students.length ?? 0);

  return (
    <div className="mx-auto max-w-[1500px] text-[#282344]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#281581]">Generate Nilai per Mata Pelajaran</h1>
          <p className="mt-1 text-sm text-[#79748d]">
            Pilih mata pelajaran dan kelas untuk membuat rekap nilai semester berjalan.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportHistory}
            disabled={!history.length}
            className="inline-flex items-center gap-2 rounded-lg border border-[#dcd8ee] bg-white px-3 py-2 text-xs font-medium text-[#372296] hover:bg-[#f5f2ff] disabled:opacity-50"
          >
            <Download size={14} /> Ekspor Riwayat
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#dcd8ee] bg-white px-3 py-2 text-xs font-medium text-[#514c65] hover:bg-[#f5f2ff] print:hidden"
          >
            <Printer size={14} /> Cetak / PDF
          </button>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(245px,0.65fr)_minmax(0,1.35fr)]">
        <div>
          <section className="rounded-xl border border-[#e6e2f2] bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-[#302568]">Pengaturan Laporan</h2>
            <p className="mt-1 text-[11px] text-[#89859a]">Tahun ajaran {options.academicYear}</p>

            <label className="mt-4 block text-xs text-[#625d76]">
              Mata Pelajaran
              <span className="relative mt-1 block">
                <select
                  value={subjectId}
                  onChange={(event) => {
                    setSubjectId(event.target.value);
                    setPreview(null);
                    setLoadingPreview(false);
                  }}
                  className="h-10 w-full appearance-none rounded-lg border border-[#dcd8ee] bg-[#f7f7ff] px-3 pr-9 text-xs text-[#302568] outline-none focus:border-[#4a2bc1]"
                >
                  <option value="">Pilih Mata Pelajaran</option>
                  {options.subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>{subject.name}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#625d76]" />
              </span>
            </label>

            <label className="mt-3 block text-xs text-[#625d76]">
              Kelas
              <span className="relative mt-1 block">
                <select
                  value={classroomId}
                  onChange={(event) => {
                    setClassroomId(event.target.value);
                    setPreview(null);
                    setLoadingPreview(false);
                  }}
                  className="h-10 w-full appearance-none rounded-lg border border-[#dcd8ee] bg-[#f7f7ff] px-3 pr-9 text-xs text-[#302568] outline-none focus:border-[#4a2bc1]"
                >
                  <option value="">Pilih Kelas</option>
                  {options.classrooms.map((classroom) => (
                    <option key={classroom.id} value={classroom.id}>{classroom.name}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#625d76]" />
              </span>
            </label>

            <fieldset className="mt-4">
              <legend className="text-xs text-[#625d76]">Semester</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {([
                  ["1", "Ganjil"],
                  ["2", "Genap"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={semester === value}
                    onClick={() => {
                      setSemester(value);
                      setPreview(null);
                      setLoadingPreview(false);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      semester === value
                        ? "border-[#4022c4] bg-[#eeeaff] text-[#3216af]"
                        : "border-[#dcd8ee] bg-white text-[#68637d] hover:bg-[#f7f5ff]"
                    }`}
                  >
                    {label} (Semester {value})
                  </button>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              onClick={generateReport}
              disabled={!preview || loadingPreview || generating}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3210bd] text-xs font-semibold text-white shadow-sm hover:bg-[#280b9d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generating ? <LoaderCircle size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {generating ? "Membuat Laporan..." : "Generate Report"}
            </button>
            {!options.subjects.length || !options.classrooms.length ? (
              <p className="mt-3 text-[11px] leading-5 text-[#a46b00]">
                Data mapel atau kelas aktif belum tersedia untuk tahun ajaran ini.
              </p>
            ) : null}
          </section>

          <section className="mt-4 rounded-xl bg-[#3210bd] p-4 text-white shadow-sm">
            <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wide text-white/75">
              Progress Kelengkapan Nilai
              {loadingPreview ? <LoaderCircle size={14} className="animate-spin" /> : null}
            </div>
            <p className="mt-3 text-2xl font-bold">{preview?.completionRate ?? 0}%</p>
            <p className="mt-1 text-[11px] text-white/80">
              {preview
                ? `${preview.readyCount} dari ${preview.totalStudents} siswa memiliki nilai untuk pilihan ini.`
                : "Pilih mata pelajaran dan kelas untuk melihat kelengkapan nilai."}
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{ width: `${preview?.completionRate ?? 0}%` }}
              />
            </div>
            <p className="mt-3 text-[10px] text-white/70">
              Status dihitung dari nilai yang sudah tersimpan untuk semester terpilih.
            </p>
          </section>
        </div>

        <section className="overflow-hidden rounded-xl border border-[#e6e2f2] bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-[#ebe8f5] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#302568]">Pratinjau Konteks Siswa</h2>
              <p className="mt-1 text-[10px] text-[#89859a]">
                {preview
                  ? `${preview.classroom.name} · ${preview.subject.name} · Semester ${preview.semester}`
                  : "Pilih mapel dan kelas untuk melihat siswa"}
              </p>
            </div>
            <span className="w-fit rounded-md bg-[#eeeaff] px-2 py-1 text-[10px] font-medium text-[#4924c1]">
              {preview?.totalStudents ?? 0} Siswa
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-[#f3f4ff] text-[10px] uppercase tracking-wide text-[#69647d]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama Siswa</th>
                  <th className="px-3 py-3 font-semibold">NISN</th>
                  <th className="px-3 py-3 text-right font-semibold">Rata-rata</th>
                  <th className="px-4 py-3 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eeecf5]">
                {visibleStudents.map((student) => (
                  <tr key={student.id}>
                    <td className="px-4 py-3.5 font-medium text-[#302b48]">{student.name}</td>
                    <td className="px-3 py-3.5 font-mono text-[10px] text-[#77728e]">{student.nisn}</td>
                    <td className="px-3 py-3.5 text-right font-semibold text-[#4022c4]">
                      {student.averageScore === null ? "--" : student.averageScore.toFixed(1)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium ${
                        student.status === "Ready"
                          ? "bg-[#e2f4e8] text-[#26834a]"
                          : "bg-[#fff0d3] text-[#9a6500]"
                      }`}>
                        {student.status === "Ready" ? <Check size={11} /> : null}
                        {student.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {!visibleStudents.length ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-sm text-[#89859a]">
                      {loadingPreview
                        ? "Memuat pratinjau nilai..."
                        : preview
                          ? "Belum ada siswa pada kelas ini."
                          : "Pilih mata pelajaran dan kelas yang aktif."}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[#ebe8f5] px-4 py-3 text-[10px] text-[#89859a]">
            <span>
              Menampilkan {pageStart}–{pageEnd} dari {preview?.totalStudents ?? 0} siswa
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={page === 0}
                onClick={() => setPage((value) => Math.max(value - 1, 0))}
                className="rounded border border-[#dedbed] p-1.5 hover:bg-[#f5f2ff] disabled:opacity-40"
              >
                <ChevronLeft size={13} />
              </button>
              <span className="rounded bg-[#3210bd] px-2.5 py-1.5 font-semibold text-white">
                {totalPages ? page + 1 : 0}
              </span>
              <button
                type="button"
                aria-label="Halaman berikutnya"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((value) => Math.min(value + 1, totalPages - 1))}
                className="rounded border border-[#dedbed] p-1.5 hover:bg-[#f5f2ff] disabled:opacity-40"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-xl border border-[#e6e2f2] bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#302568]">Laporan yang Baru Dibuat</h2>
            <p className="mt-1 text-[10px] text-[#89859a]">Riwayat laporan tersimpan di database.</p>
          </div>
          <span className="text-[10px] text-[#77728e]">Maksimal 20 laporan terbaru</span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {history.slice(0, 3).map((report) => (
            <article key={report.id} className="rounded-lg border border-[#e2dff0] bg-[#f6f7ff] p-3">
              <div className="flex gap-2">
                <span className="rounded-md bg-white p-2 text-[#3210bd]"><FileText size={17} /></span>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-xs font-medium text-[#302b48]">{report.title}</p>
                  <p className="mt-1 text-[10px] text-[#89859a]">
                    CSV · {report.rowCount} siswa · {formatDate(report.createdAt)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void downloadArchivedReport(report)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3210bd] hover:underline"
                >
                  <Download size={12} /> Unduh laporan
                </button>
                <button
                  type="button"
                  onClick={() => void deleteArchivedReport(report)}
                  aria-label={`Hapus arsip ${report.title}`}
                  className="rounded-md p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
          {!history.length ? (
            <p className="col-span-full py-5 text-center text-xs text-[#89859a]">
              Belum ada laporan yang dibuat.
            </p>
          ) : null}
        </div>
      </section>
      {notice ? <p role="status" className="mt-3 rounded-lg bg-[#f0efff] px-3 py-2 text-xs text-[#4022c4]">{notice}</p> : null}
    </div>
  );
}
