"use client";

import { useMemo, useState } from "react";
import {
  CalendarCheck,
  FileText,
  Printer,
  Search,
  Users,
} from "lucide-react";
import type { TeacherPerformanceData } from "@/lib/teacher-performance";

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

export function TeacherPerformanceReport({
  data,
  onReportGenerated,
}: {
  data: TeacherPerformanceData;
  onReportGenerated?: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const visibleTeachers = useMemo(
    () => data.teachers.filter((teacher) =>
      `${teacher.name} ${teacher.nip}`.toLowerCase().includes(search.toLowerCase()),
    ),
    [data.teachers, search],
  );

  async function exportCsv() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/Kepsek/laporan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportType: "teacher-performance" }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setNotice(result.message ?? "Laporan gagal dibuat.");
        return;
      }

      const filename = response.headers
        .get("Content-Disposition")
        ?.match(/filename="([^"]+)"/)?.[1] ?? "laporan-kinerja-guru.csv";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      try {
        await onReportGenerated?.();
        setNotice("Laporan berhasil dibuat, diunduh, dan disimpan ke arsip.");
      } catch (error) {
        console.error("Laporan berhasil dibuat, tetapi arsip belum diperbarui:", error);
        setNotice("Laporan sudah diunduh, tetapi arsip belum dapat diperbarui.");
      }
    } catch (error) {
      console.error("Gagal membuat laporan kinerja guru:", error);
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
            Laporan Kinerja Guru
          </h1>
          <p className="mt-1 text-sm text-[#69746c]">
            Rekap presensi siswa yang dicatat guru dan materi pada tahun ajaran {data.academicYear}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#dce4dd] bg-white px-4 py-2.5 text-sm font-semibold text-[#4c5c50] hover:bg-[#f5f8f5]"
          >
            <Printer size={16} /> Ekspor PDF
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-[#087b24] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06651d] disabled:opacity-60"
          >
            <FileText size={16} /> {busy ? "Memproses..." : "Ekspor Laporan CSV"}
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-[#e1e8e1] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm text-[#68746a]">
            Guru Aktif <Users size={20} className="text-[#16823a]" />
          </div>
          <p className="mt-3 text-3xl font-bold">{data.teacherCount}</p>
          <p className="mt-1 text-xs text-[#829087]">Akun guru aktif di database</p>
        </article>
        <article className="rounded-2xl border border-[#e1e8e1] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm text-[#68746a]">
            Kehadiran Siswa <CalendarCheck size={20} className="text-[#4d65d9]" />
          </div>
          <p className="mt-3 text-3xl font-bold">
            {data.attendanceRate === null ? "--" : `${data.attendanceRate}%`}
          </p>
          <p className="mt-1 text-xs text-[#829087]">
            Dari {data.attendanceRecordCount.toLocaleString("id-ID")} catatan presensi
          </p>
        </article>
        <article className="rounded-2xl border border-[#e1e8e1] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm text-[#68746a]">
            Total Materi Terunggah <FileText size={20} className="text-[#c3a500]" />
          </div>
          <p className="mt-3 text-3xl font-bold">{data.materialCount.toLocaleString("id-ID")}</p>
          <p className="mt-1 text-xs text-[#829087]">Materi tahun ajaran aktif</p>
        </article>
      </div>

      <article className="mt-5 overflow-hidden rounded-2xl border border-[#dce5dc] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#e8eee8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-[#29332c]">Daftar Kinerja Guru</h2>
            <p className="mt-1 text-xs text-[#829087]">
              Persentase kehadiran adalah kehadiran siswa pada catatan presensi yang dibuat guru.
            </p>
          </div>
          <label className="relative block w-full sm:max-w-[270px]">
            <span className="sr-only">Cari nama atau NIP guru</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7b867d]" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama/NIP..."
              className="h-10 w-full rounded-lg border border-[#dce4dd] bg-[#fbfcfb] pl-9 pr-3 text-xs outline-none focus:border-[#55a432]"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#f3f5f3] text-[#647067]">
              <tr>
                <th className="px-5 py-3 font-semibold">Nama Guru</th>
                <th className="px-4 py-3 font-semibold">NIP</th>
                <th className="px-4 py-3 font-semibold">Kehadiran Siswa (%)</th>
                <th className="px-4 py-3 text-center font-semibold">Materi Terunggah</th>
                <th className="px-5 py-3 font-semibold">Status Presensi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1ed]">
              {visibleTeachers.map((teacher) => (
                <tr key={teacher.id} className="hover:bg-[#fafcfa]">
                  <td className="px-5 py-3.5 font-semibold text-[#303a32]">{teacher.name}</td>
                  <td className="px-4 py-3.5 font-mono text-[#68746a]">{teacher.nip || "-"}</td>
                  <td className="px-4 py-3.5">
                    {teacher.attendanceRate === null ? (
                      <span className="text-[#89938b]">Belum ada data</span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="w-10 font-semibold">{teacher.attendanceRate}%</span>
                        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[#e7ece7]">
                          <span
                            className={`block h-full rounded-full ${
                              teacher.attendanceRate >= 95
                                ? "bg-[#087b24]"
                                : teacher.attendanceRate >= 90
                                  ? "bg-[#51b658]"
                                  : "bg-[#c6a900]"
                            }`}
                            style={{ width: `${teacher.attendanceRate}%` }}
                          />
                        </span>
                        <span className="text-[10px] text-[#89938b]">
                          {teacher.attendanceRecords.toLocaleString("id-ID")} catatan
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center">{teacher.materialCount}</td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-md px-2.5 py-1 text-[10px] font-semibold ${
                      teacher.status === "Sangat Baik"
                        ? "bg-[#e2f2e0] text-[#276d31]"
                        : teacher.status === "Baik"
                          ? "bg-[#eaf5e6] text-[#438c2d]"
                          : teacher.status === "Perlu Perhatian"
                            ? "bg-[#fff4cc] text-[#806900]"
                            : "bg-[#f0f2f0] text-[#68746a]"
                    }`}>
                      {teacher.status}
                    </span>
                  </td>
                </tr>
              ))}
              {!visibleTeachers.length ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-[#829087]">
                    {data.teachers.length
                      ? "Tidak ada guru yang cocok dengan pencarian."
                      : "Belum ada guru aktif yang terdaftar."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[#edf1ed] px-5 py-3 text-[10px] text-[#89938b]">
          Data diperbarui {formatDate(data.generatedAt)} · Kehadiran guru tidak dicatat pada sistem saat ini.
        </div>
      </article>
      {notice ? <p role="status" className="mt-3 rounded-lg bg-[#f0f8ec] px-3 py-2 text-xs text-[#397d25]">{notice}</p> : null}
    </section>
  );
}
