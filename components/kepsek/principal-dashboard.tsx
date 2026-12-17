"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  FileText,
  GraduationCap,
  Trash2,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { SchoolReportType } from "@/models";
import type { TeacherPerformanceData } from "@/lib/teacher-performance";
import { TeacherPerformanceReport } from "@/components/kepsek/teacher-performance-report";

type ReportEntry = {
  id: string;
  title: string;
  reportType: SchoolReportType;
  format: "csv";
  rowCount: number;
  createdAt: string;
  createdBy: string;
};

export type PrincipalDashboardData = {
  currentUserId: string;
  principal: string;
  academicYear: string;
  generatedAt: string;
  studentCount: number;
  teacherCount: number;
  classroomCount: number;
  schoolAverage: number | null;
  kkmRate: number | null;
  attendanceRate: number | null;
  topPerformers: { id: string; name: string; classroom: string; score: number }[];
  teacherPerformance: TeacherPerformanceData;
  reports: ReportEntry[];
};

const reportOptions: { id: SchoolReportType; label: string; category: string }[] = [
  { id: "teachers", label: "Rekap Data Guru", category: "Operasional" },
  { id: "teacher-performance", label: "Laporan Kinerja Guru", category: "Operasional" },
  { id: "student-performance", label: "Detail Performa Siswa", category: "Akademik" },
  { id: "monitoring", label: "Monitoring Aktivitas", category: "Operasional" },
  { id: "students", label: "Data Siswa per Kelas", category: "Akademik" },
  { id: "grades", label: "Nilai Akademik", category: "Akademik" },
  { id: "attendance", label: "Kehadiran Siswa", category: "Operasional" },
];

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

function saveDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PrincipalDashboard({ data }: { data: PrincipalDashboardData }) {
  const [reports, setReports] = useState(data.reports);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const visibleReports = useMemo(
    () => reports.filter((report) =>
      `${report.title} ${reportOptions.find((option) => option.id === report.reportType)?.category ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
    [reports, search],
  );
  async function generateReport(reportType: SchoolReportType) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/Kepsek/laporan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportType }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setNotice(result.message ?? "Laporan gagal dibuat.");
        return;
      }

      const fileName = response.headers
        .get("Content-Disposition")
        ?.match(/filename="([^"]+)"/)?.[1] ?? "laporan-sekolah.csv";
      saveDownload(await response.blob(), fileName);
      const archiveResponse = await fetch("/api/Kepsek/laporan");
      if (!archiveResponse.ok) {
        setNotice("Laporan sudah diunduh, tetapi arsip belum dapat diperbarui.");
        return;
      }
      const archive = await archiveResponse.json() as { reports: ReportEntry[] };
      setReports(archive.reports);
      setNotice("Laporan berhasil dibuat, diunduh, dan disimpan ke arsip.");
    } catch (error) {
      console.error("Gagal membuat laporan Kepsek:", error);
      setNotice("Tidak dapat menghubungi server untuk membuat laporan.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshArchivedReports() {
    const response = await fetch("/api/Kepsek/laporan");
    if (!response.ok) throw new Error("Arsip laporan gagal dimuat.");
    const archive = await response.json() as { reports: ReportEntry[] };
    setReports(archive.reports);
  }

  async function downloadArchivedReport(report: ReportEntry) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/Kepsek/laporan/${report.id}`);
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setNotice(result.message ?? "Arsip laporan gagal diunduh.");
        return;
      }
      saveDownload(await response.blob(), `${report.id}.csv`);
    } catch (error) {
      console.error("Gagal mengunduh arsip Kepsek:", error);
      setNotice("Tidak dapat menghubungi server untuk mengunduh arsip.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteArchivedReport(report: ReportEntry) {
    if (!window.confirm(`Hapus arsip "${report.title}"?`)) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/Kepsek/laporan/${report.id}`, { method: "DELETE" });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        setNotice(result.message ?? "Arsip laporan gagal dihapus.");
        return;
      }
      setReports((current) => current.filter((item) => item.id !== report.id));
      setNotice(result.message ?? "Arsip laporan berhasil dihapus.");
    } catch (error) {
      console.error("Gagal menghapus arsip Kepsek:", error);
      setNotice("Tidak dapat menghubungi server untuk menghapus arsip.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px]">
      <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#202923] sm:text-[38px]">
            Selamat Datang, {data.principal}
          </h1>
          <p className="mt-2 text-sm text-[#69746c]">
            Ringkasan performa akademik dan operasional SMK Citra Negara
          </p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#fff0a8] px-3 py-1.5 text-[11px] font-bold text-[#5b4b00]">
            <ShieldCheck size={14} /> KEPSEK · Pemantau Utama
          </span>
        </div>
        <label className="relative block w-full md:max-w-[330px]">
          <span className="sr-only">Cari arsip laporan</span>
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#657267]" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari laporan..."
            className="h-11 w-full rounded-full border border-[#dce4dd] bg-white pl-11 pr-4 text-sm outline-none focus:border-[#55a432]"
          />
        </label>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <article className="rounded-[22px] border border-[#e1e8e1] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf7e9] text-[#48a32a]"><GraduationCap size={21} /></span>
            <span className="rounded-md bg-[#f0f3ef] px-2 py-1 text-[10px] font-semibold text-[#68746a]">{data.academicYear}</span>
          </div>
          <p className="mt-5 text-sm text-[#68746a]">Capaian KKM</p>
          <p className="mt-1 text-3xl font-bold text-[#202923]">{data.kkmRate === null ? "--" : `${data.kkmRate}%`}</p>
          <p className="mt-1 text-xs text-[#8a948c]">Dari nilai mata pelajaran yang tercatat</p>
        </article>
        <article className="rounded-[22px] border border-[#e1e8e1] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff7df] text-[#dda900]"><Users size={20} /></span>
            <span className="rounded-md bg-[#f0f3ef] px-2 py-1 text-[10px] font-semibold text-[#68746a]">{data.studentCount.toLocaleString("id-ID")} siswa</span>
          </div>
          <p className="mt-5 text-sm text-[#68746a]">Kehadiran Siswa</p>
          <p className="mt-1 text-3xl font-bold text-[#202923]">{data.attendanceRate === null ? "--" : `${data.attendanceRate}%`}</p>
          <p className="mt-1 text-xs text-[#8a948c]">Berdasarkan catatan absensi tersimpan</p>
        </article>
        <article className="rounded-[22px] border border-[#e1e8e1] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf0ed] text-[#44584a]"><FileText size={20} /></span>
            <span className="rounded-md bg-[#f0f3ef] px-2 py-1 text-[10px] font-semibold text-[#68746a]">{data.classroomCount} kelas aktif</span>
          </div>
          <p className="mt-5 text-sm text-[#68746a]">Rata-rata Nilai Sekolah</p>
          <p className="mt-1 text-3xl font-bold text-[#202923]">{data.schoolAverage === null ? "--" : data.schoolAverage.toFixed(1)}</p>
          <p className="mt-1 text-xs text-[#8a948c]">{data.teacherCount} guru aktif · rerata per siswa dan mata pelajaran</p>
        </article>
      </section>

      <section id="prestasi" className="mt-6 scroll-mt-5 overflow-hidden rounded-[22px] border border-[#dce5dc] bg-white shadow-sm">
        <div className="border-b border-[#e8eee8] px-5 py-4">
          <h2 className="font-semibold text-[#29332c]">Siswa dengan Capaian Tertinggi</h2>
          <p className="mt-1 text-xs text-[#829087]">Berdasarkan rerata nilai berbobot pada tahun ajaran aktif</p>
        </div>
        <div className="grid gap-3 p-4 md:grid-cols-3">
          {data.topPerformers.length ? data.topPerformers.map((student, index) => (
            <article key={student.id} className={`flex items-center gap-3 rounded-xl border p-3 ${index === 0 ? "border-[#f2d875] bg-[#fffdf3]" : "border-[#e8eee8] bg-white"}`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e8f4e3] text-sm font-bold text-[#469b2a]">
                {student.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#303a32]">{student.name}</p>
                <p className="truncate text-[11px] text-[#818c83]">{student.classroom}</p>
              </div>
              <strong className="text-lg text-[#469b2a]">{student.score.toFixed(1)}</strong>
            </article>
          )) : (
            <p className="col-span-full py-8 text-center text-sm text-[#829087]">Belum ada nilai untuk dihitung pada tahun ajaran ini.</p>
          )}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <article className="rounded-[22px] border border-[#dce5dc] bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold text-[#29332c]">Laporan Guru</h2>
              <p className="mt-1 text-xs text-[#829087]">Daftar akun guru aktif yang tersimpan di sistem.</p>
            </div>
            <button
              type="button"
              onClick={() => generateReport("teachers")}
              disabled={busy}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#4b9f2d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3f8b25] disabled:opacity-60"
            >
              <ArrowDownToLine size={15} /> {busy ? "Memproses..." : "Ekspor CSV"}
            </button>
          </div>
        </article>
        <article id="laporan-siswa" className="scroll-mt-5 rounded-[22px] border border-[#dce5dc] bg-white p-5 shadow-sm">
          <div>
            <h2 className="font-semibold text-[#29332c]">Laporan Siswa</h2>
            <p className="mt-1 text-xs text-[#829087]">Buat laporan siswa, nilai akademik, atau kehadiran.</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {reportOptions.filter((option) => option.id !== "teachers").map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => generateReport(option.id)}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg border border-[#dce4dd] px-3 py-2 text-xs font-semibold text-[#4c5c50] hover:bg-[#f5f8f5] disabled:opacity-60"
              >
                <ArrowDownToLine size={14} /> {option.label}
              </button>
            ))}
          </div>
        </article>
        <article className="flex items-center justify-between gap-4 rounded-[22px] border border-[#dce5dc] bg-white p-5 shadow-sm lg:col-span-2">
          <div>
            <h2 className="font-semibold text-[#29332c]">Ekspor Ringkasan Dashboard</h2>
            <p className="mt-1 text-xs text-[#829087]">Cetak halaman ini atau simpan sebagai PDF melalui browser.</p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-[#dce4dd] px-3 py-2 text-xs font-semibold text-[#4c5c50] hover:bg-[#f5f8f5] print:hidden"
          >
            <FileText size={15} /> Ekspor PDF
          </button>
        </article>
      </section>
      {notice ? <p role="status" className="mt-3 rounded-lg bg-[#f0f8ec] px-3 py-2 text-xs text-[#397d25]">{notice}</p> : null}

      <TeacherPerformanceReport
        data={data.teacherPerformance}
        onReportGenerated={refreshArchivedReports}
      />

      <section id="arsip" className="mt-6 scroll-mt-5 overflow-hidden rounded-[22px] border border-[#dce5dc] bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-[#e8eee8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-[#29332c]">Laporan Terbaru · Arsip Digital</h2>
            <p className="mt-1 text-xs text-[#829087]">Laporan yang sudah dibuat dan tersimpan di database.</p>
          </div>
          <Link href="#laporan-siswa" className="text-xs font-semibold text-[#4b9f2d] hover:underline">Kelola laporan</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[690px] text-left text-xs">
            <thead className="bg-[#f5f7f5] text-[10px] uppercase tracking-wide text-[#647067]">
              <tr>
                <th className="px-5 py-3 font-semibold">Nama Laporan</th>
                <th className="px-4 py-3 font-semibold">Kategori</th>
                <th className="px-4 py-3 font-semibold">Tanggal dibuat</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1ed]">
              {visibleReports.map((report) => (
                <tr key={report.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-[#303a32]">{report.title}</p>
                    <p className="mt-1 text-[10px] text-[#89938b]">{report.rowCount.toLocaleString("id-ID")} baris · CSV</p>
                  </td>
                  <td className="px-4 py-3.5">{reportOptions.find((option) => option.id === report.reportType)?.category ?? "Sekolah"}</td>
                  <td className="px-4 py-3.5 text-[#68746a]">{formatDate(report.createdAt)}</td>
                  <td className="px-4 py-3.5"><span className="rounded-full bg-[#eaf6e7] px-2.5 py-1 font-medium text-[#438c2d]">Tersimpan</span></td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => downloadArchivedReport(report)}
                      aria-label={`Unduh ${report.title}`}
                      className="rounded-lg p-2 text-[#4b9f2d] hover:bg-[#eff7ec] disabled:opacity-50"
                    >
                      <ArrowDownToLine size={16} />
                    </button>
                    {report.createdBy === data.currentUserId ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void deleteArchivedReport(report)}
                        aria-label={`Hapus arsip ${report.title}`}
                        className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!visibleReports.length ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-[#829087]">{reports.length ? "Tidak ada laporan yang cocok dengan pencarian." : "Belum ada laporan diarsipkan. Buat laporan untuk memulai arsip digital."}</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 text-[10px] text-[#89938b]">
          Menampilkan sampai 20 laporan terbaru · Tahun ajaran {data.academicYear} · Data ringkasan diperbarui {formatDate(data.generatedAt)}
        </div>
      </section>
    </div>
  );
}
