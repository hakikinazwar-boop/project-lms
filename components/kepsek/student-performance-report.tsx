"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, Info, Printer, Search } from "lucide-react";
import type { StudentPerformanceData } from "@/lib/student-performance";

const PAGE_SIZE = 5;

export function StudentPerformanceReport({ data }: { data: StudentPerformanceData }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const filteredStudents = useMemo(
    () => data.students.filter((student) =>
      `${student.name} ${student.nisn} ${student.classroom}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
    [data.students, search],
  );
  const pageCount = Math.ceil(filteredStudents.length / PAGE_SIZE);
  const visibleStudents = filteredStudents.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const firstItem = filteredStudents.length ? page * PAGE_SIZE + 1 : 0;
  const lastItem = Math.min((page + 1) * PAGE_SIZE, filteredStudents.length);

  async function exportCsv() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/Kepsek/laporan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportType: "student-performance" }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setNotice(result.message ?? "Laporan gagal dibuat.");
        return;
      }

      const filename = response.headers
        .get("Content-Disposition")
        ?.match(/filename="([^"]+)"/)?.[1] ?? "laporan-performa-siswa.csv";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Laporan berhasil dibuat, diunduh, dan disimpan ke arsip.");
    } catch (error) {
      console.error("Gagal membuat laporan performa siswa:", error);
      setNotice("Tidak dapat menghubungi server untuk membuat laporan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#202923] sm:text-3xl">
            Detail Laporan Siswa (Eksekutif)
          </h1>
          <p className="mt-1 text-sm text-[#69746c]">
            Tinjauan performa akademik siswa semester {data.semester}, tahun ajaran {data.academicYear}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#087b24] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06651d]"
          >
            <Printer size={16} /> Ekspor Laporan PDF
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg border border-[#dce4dd] bg-white px-4 py-2.5 text-sm font-semibold text-[#4c5c50] hover:bg-[#f5f8f5] disabled:opacity-60"
          >
            <FileText size={16} /> {busy ? "Memproses..." : "Ekspor CSV"}
          </button>
        </div>
      </div>

      <article className="mt-6 overflow-hidden rounded-xl border border-[#dce5dc] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#e8eee8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-[#59665c]">
            <Info size={14} /> Mode Baca Saja
          </div>
          <span className="text-xs text-[#68746a]">
            Menampilkan Top 10 Siswa · {data.rankedCount} siswa memiliki nilai semester ini
          </span>
        </div>
        <div className="flex flex-col gap-3 border-b border-[#e8eee8] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#68746a]">
            Tahun ajaran {data.academicYear} · Semester {data.semester}
          </p>
          <label className="relative block w-full sm:max-w-[270px] print:hidden">
            <span className="sr-only">Cari nama, NISN, atau kelas</span>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7b867d]" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="Cari nama, NISN, kelas..."
              className="h-9 w-full rounded-lg border border-[#dce4dd] bg-[#fbfcfb] pl-9 pr-3 text-xs outline-none focus:border-[#55a432]"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#f3f5f3] text-[#647067]">
              <tr>
                <th className="px-5 py-3 font-semibold">Peringkat</th>
                <th className="px-4 py-3 font-semibold">Nama Siswa</th>
                <th className="px-4 py-3 font-semibold">NISN</th>
                <th className="px-4 py-3 font-semibold">Kelas</th>
                <th className="px-5 py-3 text-right font-semibold">Rata-rata Nilai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1ed]">
              {visibleStudents.map((student) => (
                <tr key={student.id} className="hover:bg-[#fafcfa]">
                  <td className="px-5 py-3.5">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      student.rank === 1
                        ? "bg-[#f1d735] text-[#574900]"
                        : "bg-[#eef1ee] text-[#49534b]"
                    }`}>
                      {student.rank}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-[#303a32]">{student.name}</td>
                  <td className="px-4 py-3.5 font-mono text-[#68746a]">{student.nisn}</td>
                  <td className="px-4 py-3.5 text-[#68746a]">{student.classroom}</td>
                  <td className="px-5 py-3.5 text-right">
                    <span className={`rounded-md px-2 py-1 font-bold ${
                      student.rank === 1 ? "bg-[#4caf50] text-white" : "text-[#303a32]"
                    }`}>
                      {student.average.toFixed(2)}
                    </span>
                  </td>
                </tr>
              ))}
              {!visibleStudents.length ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-[#829087]">
                    {data.students.length
                      ? "Tidak ada siswa yang cocok dengan pencarian."
                      : "Belum ada nilai untuk semester ini."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#e8eee8] bg-[#fbfcfb] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[10px] text-[#89938b]">
            Menampilkan {firstItem}–{lastItem} dari {filteredStudents.length} siswa · Total siswa aktif: {data.studentCount}
          </p>
          <div className="flex items-center justify-end gap-1 print:hidden">
            <button
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(current - 1, 0))}
              className="rounded p-1.5 text-[#68746a] hover:bg-[#edf2ed] disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: pageCount }, (_, index) => (
              <button
                key={index}
                type="button"
                aria-current={page === index ? "page" : undefined}
                onClick={() => setPage(index)}
                className={`h-7 min-w-7 rounded px-2 text-xs ${
                  page === index
                    ? "bg-[#087b24] font-semibold text-white"
                    : "text-[#4c5c50] hover:bg-[#edf2ed]"
                }`}
              >
                {index + 1}
              </button>
            ))}
            <button
              type="button"
              aria-label="Halaman berikutnya"
              disabled={page >= pageCount - 1}
              onClick={() => setPage((current) => Math.min(current + 1, pageCount - 1))}
              className="rounded p-1.5 text-[#68746a] hover:bg-[#edf2ed] disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </article>
      {notice ? <p role="status" className="mt-3 rounded-lg bg-[#f0f8ec] px-3 py-2 text-xs text-[#397d25]">{notice}</p> : null}
    </section>
  );
}
